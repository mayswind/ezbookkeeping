package ole2

import (
	"bytes"
	"io"
	"testing"
)

// chain is the sector allocation table of a four sector stream: every sector
// names the sector that follows it.
func chain() []uint32 {
	return []uint32{1, 2, 3, ENDOFCHAIN}
}

// Reading a stream in small pieces must return the same bytes as reading it
// in one piece.
func TestStreamReaderPiecewise(t *testing.T) {
	src := bytes.NewReader(make([]byte, 64))
	r := &StreamReader{sat: chain(), start: 0, reader: src, offset_of_sector: 0, size_sector: 4, size: 12, sector_pos: testPos}
	whole := make([]byte, 12)
	if _, err := io.ReadFull(r, whole); err != nil {
		t.Fatalf("read whole: %v", err)
	}
	for _, size := range []int{1, 2, 3, 5, 12} {
		r2 := &StreamReader{sat: chain(), start: 0, reader: bytes.NewReader(make([]byte, 64)), offset_of_sector: 0, size_sector: 4, size: 12, sector_pos: testPos}
		got := make([]byte, 0, 12)
		buf := make([]byte, size)
		for len(got) < 12 {
			n, err := r2.Read(buf)
			got = append(got, buf[:n]...)
			if err != nil {
				break
			}
		}
		if !bytes.Equal(got, whole) {
			t.Errorf("piece size %d: got %v, want %v", size, got, whole)
		}
	}
}

// A seek away from the sector the reader holds must not serve stale bytes.
func TestStreamReaderSeekResetsSector(t *testing.T) {
	payload := make([]byte, 16)
	for i := range payload {
		payload[i] = byte(i + 1)
	}
	r := &StreamReader{sat: chain(), start: 0, reader: bytes.NewReader(payload), offset_of_sector: 0, size_sector: 4, size: 16, sector_pos: testPos}
	first := make([]byte, 4)
	if _, err := io.ReadFull(r, first); err != nil {
		t.Fatalf("first read: %v", err)
	}
	if !bytes.Equal(first, payload[:4]) {
		t.Errorf("first read got %v, want %v", first, payload[:4])
	}
	if _, err := r.Seek(8, io.SeekStart); err != nil {
		t.Fatalf("seek: %v", err)
	}
	second := make([]byte, 4)
	if _, err := io.ReadFull(r, second); err != nil {
		t.Fatalf("second read: %v", err)
	}
	if !bytes.Equal(second, payload[8:12]) {
		t.Errorf("after seek got %v, want %v", second, payload[8:12])
	}
}
