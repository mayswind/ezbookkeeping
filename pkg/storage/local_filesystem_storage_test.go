package storage

import (
	"io"
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
)

func TestLocalFileSystemObjectStorage_ValidPaths(t *testing.T) {
	baseDir := t.TempDir()
	storage, err := NewLocalFileSystemObjectStorage(&settings.Config{
		LocalFileSystemPath: baseDir,
	}, "avatars")
	assert.Nil(t, err)

	ctx := core.NewNullContext()

	for _, relPath := range []string{"123.jpg", filepath.Join("123", "456.jpg")} {
		err = storage.Save(ctx, relPath, newByteSliceObject([]byte("hello")))
		assert.Nil(t, err)

		exists, err := storage.Exists(ctx, relPath)
		assert.Nil(t, err)
		assert.True(t, exists)

		obj, found, err := storage.Read(ctx, relPath)
		assert.Nil(t, err)
		assert.True(t, found)
		data, readErr := io.ReadAll(obj)
		assert.Nil(t, readErr)
		assert.Nil(t, obj.Close())
		assert.Equal(t, []byte("hello"), data)

		err = storage.Delete(ctx, relPath)
		assert.Nil(t, err)

		exists, err = storage.Exists(ctx, relPath)
		assert.Nil(t, err)
		assert.False(t, exists)
	}
}

func TestLocalFileSystemObjectStorage_RejectsPathTraversal(t *testing.T) {
	baseDir := t.TempDir()
	outsideFile := filepath.Join(baseDir, "outside.txt")
	err := os.WriteFile(outsideFile, []byte("secret"), 0600)
	assert.Nil(t, err)

	storage, err := NewLocalFileSystemObjectStorage(&settings.Config{
		LocalFileSystemPath: baseDir,
	}, "avatars")
	assert.Nil(t, err)

	ctx := core.NewNullContext()

	for _, badPath := range []string{
		"../outside.txt",
		"sub/../../outside.txt",
		"..",
		".",
		"",
		outsideFile,
		"bad\x00name.txt",
	} {
		exists, err := storage.Exists(ctx, badPath)
		assert.Equal(t, errs.ErrParameterInvalid, err, badPath)
		assert.False(t, exists, badPath)

		obj, found, err := storage.Read(ctx, badPath)
		assert.Equal(t, errs.ErrParameterInvalid, err, badPath)
		assert.False(t, found, badPath)
		assert.Nil(t, obj, badPath)

		err = storage.Save(ctx, badPath, newByteSliceObject([]byte("tampered")))
		assert.Equal(t, errs.ErrParameterInvalid, err, badPath)

		err = storage.Delete(ctx, badPath)
		assert.Equal(t, errs.ErrParameterInvalid, err, badPath)
	}

	// Ensure outside file remained untouched.
	data, err := os.ReadFile(outsideFile)
	assert.Nil(t, err)
	assert.Equal(t, []byte("secret"), data)
}
