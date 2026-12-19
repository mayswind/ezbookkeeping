package ole2

import (
	"strings"
	"testing"
)

// The name length comes from the file, so a crafted document can name a
// length the name field does not hold. Reading such a name used to slice
// past the end of the field and crash the process.
func TestFileNameLengthOutOfRange(t *testing.T) {
	abc := &File{Bsize: 8}
	for i, r := range []rune("abc") {
		abc.NameBts[i] = uint16(r)
	}
	full := &File{Bsize: 64}
	for i := range full.NameBts {
		full.NameBts[i] = 'x'
	}

	cases := []struct {
		name string
		file *File
		want string
	}{
		{"empty length", &File{Bsize: 0}, ""},
		{"length of one byte", &File{Bsize: 1}, ""},
		{"length of a null terminator", &File{Bsize: 2}, ""},
		{"length of a name", abc, "abc"},
		{"length of the whole field", full, strings.Repeat("x", 31)},
		{"length beyond the field", &File{Bsize: 100}, ""},
		{"length of the largest value", &File{Bsize: 0xffff}, ""},
	}
	for _, c := range cases {
		got := c.file.Name()
		if got != c.want {
			t.Errorf("%s: Name() = %q, want %q", c.name, got, c.want)
		}
	}
}
