package ole2

import (
	"unicode/utf16"
)

const (
	EMPTY       = iota
	USERSTORAGE = iota
	USERSTREAM  = iota
	LOCKBYTES   = iota
	PROPERTY    = iota
	ROOT        = iota
)

type File struct {
	NameBts   [32]uint16
	Bsize     uint16
	Type      byte
	Flag      byte
	Left      uint32
	Right     uint32
	Child     uint32
	Guid      [8]uint16
	Userflags uint32
	Time      [2]uint64
	Sstart    uint32
	Size      uint32
	Proptype  uint32
}

// Name returns the name of the stream or storage. The length of the name is
// stored in the file, so a crafted document can name a length the field does
// not hold: the name is cut to what the field can carry instead of making the
// reader panic. The length counts the terminating null, so the name itself
// holds one unit less than the length names.
func (d *File) Name() string {
	units := int(d.Bsize) / 2
	if units > len(d.NameBts) {
		units = len(d.NameBts)
	}
	if units == 0 {
		return ""
	}
	runes := utf16.Decode(d.NameBts[:units-1])
	for i, r := range runes {
		if r == 0 {
			runes = runes[:i]
			break
		}
	}
	return string(runes)
}
