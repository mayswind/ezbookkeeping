package middlewares

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/patrickmn/go-cache"

	"github.com/mayswind/ezbookkeeping/pkg/core"
)

type cachedResponse struct {
	status      int
	data        []byte
	contentType string
}

type responseCacheWriter struct {
	gin.ResponseWriter
	data   []byte
	failed bool
}

// Write writes the data to the connection as part of an HTTP reply and caches it if successful
func (w *responseCacheWriter) Write(data []byte) (int, error) {
	n, err := w.ResponseWriter.Write(data)

	if err != nil {
		w.failed = true
	} else {
		w.data = append(w.data, data[:n]...)
	}

	return n, err
}

// WriteString writes the string data to the connection as part of an HTTP reply and caches it if successful
func (w *responseCacheWriter) WriteString(data string) (int, error) {
	n, err := w.ResponseWriter.WriteString(data)

	if err != nil {
		w.failed = true
	} else {
		w.data = append(w.data, data[:n]...)
	}

	return n, err
}

// ResponseCache caches successful responses by request URI without extending their expiration on cache hits
func ResponseCache(expiration time.Duration) core.MiddlewareHandlerFunc {
	return responseCache(cache.New(expiration, time.Minute))
}

func responseCache(store *cache.Cache) core.MiddlewareHandlerFunc {
	return func(c *core.WebContext) {
		key := c.Request.URL.RequestURI()
		value, found := store.Get(key)

		if found {
			response := value.(cachedResponse)
			c.Data(response.status, response.contentType, response.data)
			c.Abort()
			return
		}

		originalWriter := c.Writer
		writer := &responseCacheWriter{
			ResponseWriter: originalWriter,
		}
		c.Writer = writer

		defer func() {
			c.Writer = originalWriter
		}()

		c.Next()

		if c.IsAborted() {
			store.Delete(key)
		} else if writer.Written() && !writer.failed && writer.Status() < http.StatusMultipleChoices {
			store.Set(key, cachedResponse{
				status:      writer.Status(),
				data:        writer.data,
				contentType: writer.Header().Get("Content-Type"),
			}, cache.DefaultExpiration)
		}
	}
}
