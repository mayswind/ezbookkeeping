package ole2

import (
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"sort"
	"strings"
	"unicode/utf16"
)

const (
	// sectorSize is the sector size of a version 3 compound document, the only
	// version this writer emits.
	sectorSize = 512
	// miniSectorSize is the fixed mini sector size of the format.
	miniSectorSize = 64
	// miniCutoff is the stream size below which a stream lives in the mini
	// stream. Readers decide where to look by this number, so it is not a
	// choice: a smaller stream stored in regular sectors would be read from the
	// mini stream and come back as garbage.
	miniCutoff = 4096
	// dirEntrySize and entriesPerSector describe the directory layout.
	dirEntrySize     = 128
	entriesPerSector = sectorSize / dirEntrySize
	// fatEntriesPerSector is the number of sector numbers one FAT sector holds.
	fatEntriesPerSector = sectorSize / 4
	// difatPerSector is the number of FAT sector numbers a DIFAT sector holds;
	// the last entry of the sector links to the next DIFAT sector.
	difatPerSector = fatEntriesPerSector - 1
	// headerDifat is the number of FAT sector numbers stored in the header.
	headerDifat = 109
	// maxNameLen is the longest stream name the format allows.
	maxNameLen = 31

	difSector = uint32(0xFFFFFFFC)
	fatSector = uint32(0xFFFFFFFD)
	noStream  = uint32(0xFFFFFFFF)
)

// ErrStreamExists is returned when a stream name is used twice.
var ErrStreamExists = errors.New("ole2: stream already exists")

// Writer assembles a compound document from in memory streams.
type Writer struct {
	streams []writeStream
}

type writeStream struct {
	name string
	data []byte
}

// NewWriter returns an empty writer.
func NewWriter() *Writer {
	return new(Writer)
}

// CreateStream adds a top level stream. The name must be at most 31 characters
// and is compared case insensitively, as the format requires, so "Workbook" and
// "workbook" name the same stream. The data is copied, so the caller may reuse
// its buffer.
func (w *Writer) CreateStream(name string, data []byte) error {
	if err := checkName(name); err != nil {
		return err
	}
	for _, s := range w.streams {
		if strings.EqualFold(s.name, name) {
			return fmt.Errorf("%w: %q", ErrStreamExists, name)
		}
	}
	w.streams = append(w.streams, writeStream{name: name, data: append([]byte(nil), data...)})
	return nil
}

func checkName(name string) error {
	runes := []rune(name)
	if len(runes) == 0 || len(runes) > maxNameLen {
		return fmt.Errorf("ole2: stream name %q must be 1 to %d characters", name, maxNameLen)
	}
	if strings.ContainsAny(name, `/\:!`) {
		return fmt.Errorf("ole2: stream name %q contains a reserved character", name)
	}
	return nil
}

// WriteTo writes the compound document to out and reports how many bytes were
// written. At least one stream is required, because a compound document is
// addressed through its directory.
func (w *Writer) WriteTo(out io.Writer) (int64, error) {
	if len(w.streams) == 0 {
		return 0, errors.New("ole2: a compound document needs at least one stream")
	}
	l := w.layout()

	var written int64
	write := func(bts []byte) error {
		n, err := out.Write(bts)
		written += int64(n)
		return err
	}

	if err := write(l.header()); err != nil {
		return written, err
	}
	for _, s := range l.fat {
		if err := write(s); err != nil {
			return written, err
		}
	}
	for _, s := range l.difat {
		if err := write(s); err != nil {
			return written, err
		}
	}
	for _, s := range l.dir {
		if err := write(s); err != nil {
			return written, err
		}
	}
	for _, s := range l.miniFat {
		if err := write(s); err != nil {
			return written, err
		}
	}
	for _, s := range l.miniStream {
		if err := write(s); err != nil {
			return written, err
		}
	}
	for _, s := range l.regular {
		if err := write(s); err != nil {
			return written, err
		}
	}
	return written, nil
}

// document is a compound document laid out into sectors, ready to be written.
type document struct {
	fat        [][]byte
	difat      [][]byte
	dir        [][]byte
	miniFat    [][]byte
	miniStream [][]byte
	regular    [][]byte

	fatSectors      int
	difatSectors    int
	dirStart        uint32
	miniFatStart    uint32
	miniStreamStart uint32
	miniFatCount    int
	miniStreamSize  int
	starts          []uint32
	sizes           []uint32
}

// layout places every stream in the sector map: the FAT sectors, the DIFAT
// sectors, the directory, the mini FAT, the mini stream and finally the regular
// streams, in that order.
func (w *Writer) layout() *document {
	n := len(w.streams)
	d := &document{
		starts: make([]uint32, n),
		sizes:  make([]uint32, n),
	}

	// Split the streams between the mini stream and the regular sectors.
	miniFat := make([]uint32, 0, 0)
	var miniData []byte
	regCounts := make([]int, n)
	regSectors := 0
	for i, s := range w.streams {
		d.sizes[i] = uint32(len(s.data))
		if len(s.data) == 0 {
			d.starts[i] = ENDOFCHAIN
			continue
		}
		if len(s.data) < miniCutoff {
			count := (len(s.data) + miniSectorSize - 1) / miniSectorSize
			start := uint32(len(miniFat))
			for k := 0; k < count; k++ {
				if k == count-1 {
					miniFat = append(miniFat, ENDOFCHAIN)
				} else {
					miniFat = append(miniFat, start+uint32(k)+1)
				}
			}
			d.starts[i] = start
			miniData = append(miniData, s.data...)
			miniData = append(miniData, make([]byte, count*miniSectorSize-len(s.data))...)
		} else {
			regCounts[i] = (len(s.data) + sectorSize - 1) / sectorSize
			regSectors += regCounts[i]
		}
	}
	d.miniStreamSize = len(miniData)
	d.miniFatCount = len(miniFat)

	// A directory entry fills the whole sector, so the count of sectors follows
	// from the number of entries.
	dirSectors := (1 + n + entriesPerSector - 1) / entriesPerSector
	miniFatSectors := (len(miniFat)*4 + sectorSize - 1) / sectorSize
	miniSectors := (len(miniData) + sectorSize - 1) / sectorSize

	// The number of FAT and DIFAT sectors depends on the total sector count,
	// which in turn depends on them. A few rounds are enough: each round can
	// only make the document larger, never smaller.
	fatSectors, difatSectors := 1, 0
	for round := 0; ; round++ {
		total := fatSectors + difatSectors + dirSectors + miniFatSectors + miniSectors + regSectors
		needFat := (total + fatEntriesPerSector - 1) / fatEntriesPerSector
		needDifat := 0
		if needFat > headerDifat {
			needDifat = (needFat - headerDifat + difatPerSector - 1) / difatPerSector
		}
		if (needFat <= fatSectors && needDifat <= difatSectors) || round > 64 {
			fatSectors, difatSectors = needFat, needDifat
			break
		}
		fatSectors, difatSectors = needFat, needDifat
	}
	d.fatSectors, d.difatSectors = fatSectors, difatSectors

	// Hand out sector numbers in the order the sectors are written.
	next := uint32(0)
	fatIDs := make([]uint32, fatSectors)
	for i := range fatIDs {
		fatIDs[i] = next
		next++
	}
	difatIDs := make([]uint32, difatSectors)
	for i := range difatIDs {
		difatIDs[i] = next
		next++
	}
	d.dirStart = next
	next += uint32(dirSectors)
	if miniFatSectors > 0 {
		d.miniFatStart = next
		next += uint32(miniFatSectors)
	} else {
		d.miniFatStart = ENDOFCHAIN
	}
	if miniSectors > 0 {
		d.miniStreamStart = next
		next += uint32(miniSectors)
	} else {
		d.miniStreamStart = ENDOFCHAIN
	}
	for i := range w.streams {
		if regCounts[i] == 0 {
			continue
		}
		d.starts[i] = next
		next += uint32(regCounts[i])
	}

	// The FAT itself.
	fat := make([]uint32, fatSectors*fatEntriesPerSector)
	for i := range fat {
		fat[i] = FREESECT
	}
	for _, id := range fatIDs {
		fat[id] = fatSector
	}
	for _, id := range difatIDs {
		fat[id] = difSector
	}
	chain := func(start uint32, count int) {
		for i := 0; i < count; i++ {
			if i == count-1 {
				fat[start+uint32(i)] = ENDOFCHAIN
			} else {
				fat[start+uint32(i)] = start + uint32(i) + 1
			}
		}
	}
	chain(d.dirStart, dirSectors)
	if miniFatSectors > 0 {
		chain(d.miniFatStart, miniFatSectors)
	}
	if miniSectors > 0 {
		chain(d.miniStreamStart, miniSectors)
	}
	for i := range w.streams {
		if regCounts[i] > 0 {
			chain(d.starts[i], regCounts[i])
		}
	}
	d.fat = packSectors(fat)

	// The DIFAT sectors hold the FAT sector numbers past the ones the header
	// has room for. The last entry of a DIFAT sector links to the next DIFAT
	// sector, so it can only be filled once the sector numbers are known.
	var difat []uint32
	if len(fatIDs) > headerDifat {
		rest := fatIDs[headerDifat:]
		for len(rest) > 0 {
			take := len(rest)
			if take > difatPerSector {
				take = difatPerSector
			}
			part := make([]uint32, fatEntriesPerSector)
			for i := range part {
				part[i] = FREESECT
			}
			copy(part, rest[:take])
			part[fatEntriesPerSector-1] = ENDOFCHAIN
			rest = rest[take:]
			difat = append(difat, part...)
		}
		for k := 0; k+1 < difatSectors; k++ {
			difat[k*fatEntriesPerSector+fatEntriesPerSector-1] = difatIDs[k+1]
		}
	}
	d.difat = packSectors(difat)

	d.miniFat = packSectors(miniFat)
	d.miniStream = packBytes(miniData, sectorSize)

	d.dir = packDir(w.dirEntries(d))
	d.regular = make([][]byte, 0, regSectors)
	for i, s := range w.streams {
		if regCounts[i] == 0 {
			continue
		}
		d.regular = append(d.regular, packBytes(s.data, sectorSize)...)
	}
	return d
}

// header fills the 512 byte document header.
func (d *document) header() []byte {
	h := new(Header)
	h.Id[0], h.Id[1] = 0xE011CFD0, 0xE11AB1A1
	h.Verminor = 0x3E
	h.Verdll = 0x03
	h.Byteorder = 0xFFFE
	h.Lsectorb = 9
	h.Lssectorb = 6
	h.Cfat = uint32(d.fatSectors)
	h.Dirstart = d.dirStart
	h.Sectorcutoff = miniCutoff
	h.Sfatstart = d.miniFatStart
	h.Csfat = uint32(len(d.miniFat))
	h.Cdif = uint32(d.difatSectors)
	if d.difatSectors > 0 {
		// The first DIFAT sector follows the FAT sectors.
		h.Difstart = uint32(d.fatSectors)
	} else {
		h.Difstart = ENDOFCHAIN
	}
	for i := range h.Msat {
		h.Msat[i] = FREESECT
	}
	for i := 0; i < d.fatSectors && i < headerDifat; i++ {
		h.Msat[i] = uint32(i)
	}
	return headerBytes(h)
}

func headerBytes(h *Header) []byte {
	bts := make([]byte, sectorSize)
	// The header is written field by field by the binary package, which keeps
	// the blank fields at zero and ignores their memory layout.
	buf := newByteWriter(bts)
	binary.Write(buf, binary.LittleEndian, h)
	return bts
}

// dirEntries builds the directory: the root entry, then every stream, linked
// into a balanced binary tree as the format requires. A tree is not optional,
// because readers reach a stream only by walking from the root.
func (w *Writer) dirEntries(d *document) []dirEntry {
	entries := make([]dirEntry, 1+len(w.streams))
	entries[0] = dirEntry{
		name:  "Root Entry",
		typ:   ROOT,
		start: d.miniStreamStart,
		size:  uint32(d.miniStreamSize),
	}
	for i, s := range w.streams {
		entries[i+1] = dirEntry{
			name:  s.name,
			typ:   USERSTREAM,
			start: d.starts[i],
			size:  d.sizes[i],
		}
	}
	order := make([]int, len(w.streams))
	for i := range order {
		order[i] = i + 1
	}
	sort.Slice(order, func(a, b int) bool {
		return nameLess(entries[order[a]].name, entries[order[b]].name)
	})
	entries[0].child = uint32(arrange(entries, order))
	return entries
}

// nameLess orders names the way the format does: by length first, then case
// insensitively.
func nameLess(a, b string) bool {
	ra, rb := utf16.Encode([]rune(a)), utf16.Encode([]rune(b))
	if len(ra) != len(rb) {
		return len(ra) < len(rb)
	}
	ua, ub := strings.ToUpper(a), strings.ToUpper(b)
	if ua != ub {
		return ua < ub
	}
	return a < b
}

// arrange links the sorted entries into a balanced tree and returns the index
// of its root. Every node is marked black; readers walk the tree by name and do
// not inspect the colour, which only matters for the balancing rules of the
// format.
func arrange(entries []dirEntry, order []int) int {
	if len(order) == 0 {
		return -1
	}
	mid := len(order) / 2
	idx := order[mid]
	entries[idx].left = uint32(arrange(entries, order[:mid]))
	entries[idx].right = uint32(arrange(entries, order[mid+1:]))
	entries[idx].color = 1
	return idx
}

type dirEntry struct {
	name  string
	typ   byte
	color byte
	left  uint32
	right uint32
	child uint32
	start uint32
	size  uint32
}

// packDir turns the entries into sectors. Unused slots stay empty, which is how
// a reader knows the directory ended.
func packDir(entries []dirEntry) [][]byte {
	count := (len(entries) + entriesPerSector - 1) / entriesPerSector
	sectors := make([][]byte, count)
	for i := range sectors {
		sectors[i] = make([]byte, sectorSize)
		for j := 0; j < entriesPerSector; j++ {
			slot := i*entriesPerSector + j
			if slot >= len(entries) {
				empty := sectors[i][j*dirEntrySize : (j+1)*dirEntrySize]
				binary.LittleEndian.PutUint32(empty[68:], noStream)
				binary.LittleEndian.PutUint32(empty[72:], noStream)
				binary.LittleEndian.PutUint32(empty[76:], noStream)
				continue
			}
			putDirEntry(sectors[i][j*dirEntrySize:(j+1)*dirEntrySize], entries[slot])
		}
	}
	return sectors
}

func putDirEntry(bts []byte, e dirEntry) {
	runes := utf16.Encode([]rune(e.name))
	for i, r := range runes {
		binary.LittleEndian.PutUint16(bts[i*2:], r)
	}
	binary.LittleEndian.PutUint16(bts[64:], uint16((len(runes)+1)*2))
	bts[66] = e.typ
	bts[67] = e.color
	binary.LittleEndian.PutUint32(bts[68:], e.left)
	binary.LittleEndian.PutUint32(bts[72:], e.right)
	binary.LittleEndian.PutUint32(bts[76:], e.child)
	binary.LittleEndian.PutUint32(bts[116:], e.start)
	binary.LittleEndian.PutUint32(bts[120:], e.size)
}

// packSectors turns a word array into sectors. A sector that is not filled
// stays at zero, which the format treats as free space.
func packSectors(words []uint32) [][]byte {
	count := (len(words)*4 + sectorSize - 1) / sectorSize
	sectors := make([][]byte, count)
	for i := range sectors {
		sectors[i] = make([]byte, sectorSize)
		for j := 0; j < fatEntriesPerSector; j++ {
			index := i*fatEntriesPerSector + j
			if index >= len(words) {
				binary.LittleEndian.PutUint32(sectors[i][j*4:], FREESECT)
				continue
			}
			binary.LittleEndian.PutUint32(sectors[i][j*4:], words[index])
		}
	}
	return sectors
}

// packBytes splits data into sectors of the given size, zero filling the last
// one.
func packBytes(data []byte, size int) [][]byte {
	count := (len(data) + size - 1) / size
	sectors := make([][]byte, count)
	for i := range sectors {
		sector := make([]byte, size)
		end := (i + 1) * size
		if end > len(data) {
			end = len(data)
		}
		copy(sector, data[i*size:end])
		sectors[i] = sector
	}
	return sectors
}

// byteWriter adapts a byte slice to io.Writer so the header can be encoded
// without an intermediate buffer.
type byteWriter struct {
	bts []byte
	pos int
}

func newByteWriter(bts []byte) *byteWriter {
	return &byteWriter{bts: bts}
}

func (b *byteWriter) Write(p []byte) (int, error) {
	if b.pos+len(p) > len(b.bts) {
		return 0, io.ErrShortBuffer
	}
	copy(b.bts[b.pos:], p)
	b.pos += len(p)
	return len(p), nil
}
