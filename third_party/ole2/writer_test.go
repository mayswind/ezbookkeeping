package ole2

import (
	"bytes"
	"testing"
)

func TestArrangeEmpty(t *testing.T) {
	if got := uint32(arrange(nil, nil)); got != noStream {
		t.Fatalf("empty tree root = %#x, want %#x", got, noStream)
	}
}

// readStreams opens a written document and returns every stream by name.
func readStreams(t *testing.T, bts []byte) map[string][]byte {
	t.Helper()
	ole, err := Open(bytes.NewReader(bts), "utf-8")
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	dir, err := ole.ListDir()
	if err != nil {
		t.Fatalf("ListDir: %v", err)
	}
	var root *File
	for _, f := range dir {
		if f.Name() == "Root Entry" {
			root = f
		}
	}
	if root == nil {
		t.Fatal("no root entry")
	}
	out := make(map[string][]byte, len(dir))
	for _, f := range dir {
		if f.Type != USERSTREAM {
			continue
		}
		rs := ole.OpenFile(f, root)
		data := make([]byte, f.Size)
		if _, err := readFull(rs, data); err != nil {
			t.Fatalf("read %q: %v", f.Name(), err)
		}
		out[f.Name()] = data
	}
	return out
}

func readFull(r interface{ Read([]byte) (int, error) }, bts []byte) (int, error) {
	total := 0
	for total < len(bts) {
		n, err := r.Read(bts[total:])
		total += n
		if err != nil {
			return total, err
		}
	}
	return total, nil
}

// A document holds streams of both kinds: the large one lives in regular
// sectors and the small one in the mini stream, and both must come back byte
// for byte.
func TestWriterRoundTrip(t *testing.T) {
	big := make([]byte, 700*16)
	for i := range big {
		big[i] = byte(i % 251)
	}
	small := []byte("a small stream")

	w := NewWriter()
	if err := w.CreateStream("Workbook", big); err != nil {
		t.Fatalf("CreateStream: %v", err)
	}
	if err := w.CreateStream("Book", small); err != nil {
		t.Fatalf("CreateStream: %v", err)
	}

	var buf bytes.Buffer
	n, err := w.WriteTo(&buf)
	if err != nil {
		t.Fatalf("WriteTo: %v", err)
	}
	if n != int64(buf.Len()) {
		t.Fatalf("WriteTo reported %d bytes, wrote %d", n, buf.Len())
	}

	got := readStreams(t, buf.Bytes())
	if len(got) != 2 {
		t.Fatalf("read %d streams, want 2", len(got))
	}
	if !bytes.Equal(got["Workbook"], big) {
		t.Fatal("the large stream did not survive the round trip")
	}
	if !bytes.Equal(got["Book"], small) {
		t.Fatalf("the small stream = %q, want %q", got["Book"], small)
	}
}

// The cutoff decides where a stream is stored, and a stream of exactly 4096
// bytes belongs to the regular sectors.
func TestWriterStreamAtCutoff(t *testing.T) {
	at := make([]byte, miniCutoff)
	for i := range at {
		at[i] = byte(i)
	}
	below := make([]byte, miniCutoff-1)
	for i := range below {
		below[i] = byte(i)
	}

	w := NewWriter()
	if err := w.CreateStream("At", at); err != nil {
		t.Fatal(err)
	}
	if err := w.CreateStream("Below", below); err != nil {
		t.Fatal(err)
	}

	var buf bytes.Buffer
	if _, err := w.WriteTo(&buf); err != nil {
		t.Fatal(err)
	}
	got := readStreams(t, buf.Bytes())
	if !bytes.Equal(got["At"], at) {
		t.Fatal("the stream at the cutoff did not survive the round trip")
	}
	if !bytes.Equal(got["Below"], below) {
		t.Fatal("the stream below the cutoff did not survive the round trip")
	}
}

// An empty stream carries no sectors at all.
func TestWriterEmptyStream(t *testing.T) {
	w := NewWriter()
	if err := w.CreateStream("Empty", nil); err != nil {
		t.Fatal(err)
	}
	if err := w.CreateStream("Data", []byte("payload")); err != nil {
		t.Fatal(err)
	}

	var buf bytes.Buffer
	if _, err := w.WriteTo(&buf); err != nil {
		t.Fatal(err)
	}
	got := readStreams(t, buf.Bytes())
	if data, ok := got["Empty"]; !ok || len(data) != 0 {
		t.Fatalf("empty stream = %v, want an empty entry", data)
	}
	if string(got["Data"]) != "payload" {
		t.Fatalf("Data = %q, want payload", got["Data"])
	}
}

// Names are unique case insensitively, and a document without streams has no
// directory to point at.
func TestWriterRejectsBadInput(t *testing.T) {
	w := NewWriter()
	if err := w.CreateStream("Workbook", nil); err != nil {
		t.Fatal(err)
	}
	if err := w.CreateStream("workbook", nil); err == nil {
		t.Fatal("a duplicate name was accepted")
	}
	if err := w.CreateStream("", nil); err == nil {
		t.Fatal("an empty name was accepted")
	}
	if err := w.CreateStream("a/b", nil); err == nil {
		t.Fatal("a reserved character was accepted")
	}

	var buf bytes.Buffer
	if _, err := NewWriter().WriteTo(&buf); err == nil {
		t.Fatal("a document without streams was written")
	}
}

// Many streams force a directory of several sectors and a tree that spans it.
func TestWriterManyStreams(t *testing.T) {
	w := NewWriter()
	want := make(map[string]string)
	for i := 0; i < 20; i++ {
		name := "S" + string(rune('a'+i))
		value := "value " + name
		want[name] = value
		if err := w.CreateStream(name, []byte(value)); err != nil {
			t.Fatal(err)
		}
	}

	var buf bytes.Buffer
	if _, err := w.WriteTo(&buf); err != nil {
		t.Fatal(err)
	}
	got := readStreams(t, buf.Bytes())
	if len(got) != len(want) {
		t.Fatalf("read %d streams, want %d", len(got), len(want))
	}
	for name, value := range want {
		if string(got[name]) != value {
			t.Fatalf("stream %q = %q, want %q", name, got[name], value)
		}
	}
}

// A stream large enough to need more FAT sectors than the header has room for
// pushes the allocation table into DIFAT sectors.
func TestWriterUsesDifat(t *testing.T) {
	size := (headerDifat + 2) * fatEntriesPerSector * sectorSize
	big := make([]byte, size)
	for i := range big {
		big[i] = byte(i % 253)
	}

	w := NewWriter()
	if err := w.CreateStream("Workbook", big); err != nil {
		t.Fatal(err)
	}
	var buf bytes.Buffer
	if _, err := w.WriteTo(&buf); err != nil {
		t.Fatal(err)
	}
	// Guard the test itself: without more FAT sectors than the header holds,
	// the DIFAT path would not be exercised at all.
	ole, err := Open(bytes.NewReader(buf.Bytes()), "utf-8")
	if err != nil {
		t.Fatal(err)
	}
	if ole.header.Cfat <= headerDifat || ole.header.Cdif == 0 {
		t.Fatalf("FAT sectors %d, DIFAT sectors %d: the DIFAT path was not used",
			ole.header.Cfat, ole.header.Cdif)
	}
	if got := readStreams(t, buf.Bytes()); !bytes.Equal(got["Workbook"], big) {
		t.Fatal("the large stream did not survive the round trip")
	}
}
