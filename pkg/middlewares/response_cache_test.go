package middlewares

import (
	"bytes"
	"compress/gzip"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/patrickmn/go-cache"
	"github.com/stretchr/testify/assert"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
	"github.com/mayswind/ezbookkeeping/pkg/utils"
)

type responseCacheTestContext struct {
	router *gin.Engine
	config *settings.Config
	store  *cache.Cache
}

type failedResponseCacheTestWriter struct {
	gin.ResponseWriter
}

func (w *failedResponseCacheTestWriter) Write(data []byte) (int, error) {
	return 0, io.ErrClosedPipe
}

func (w *failedResponseCacheTestWriter) WriteString(data string) (int, error) {
	return 0, io.ErrClosedPipe
}

func initializeResponseCacheTest() *responseCacheTestContext {
	return &responseCacheTestContext{
		router: gin.New(),
		config: &settings.Config{},
		store:  cache.New(time.Minute, time.Minute),
	}
}

func wrapResponseCacheTestMiddleware(middleware core.MiddlewareHandlerFunc) gin.HandlerFunc {
	return func(c *gin.Context) {
		middleware(core.WrapWebContext(c, nil))
	}
}

func (c *responseCacheTestContext) middleware() gin.HandlerFunc {
	return wrapResponseCacheTestMiddleware(responseCache(c.store))
}

func requestResponseCacheTest(testContext *responseCacheTestContext, url string, acceptEncoding string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(http.MethodGet, url, nil)
	request.Header.Set("Accept-Encoding", acceptEncoding)

	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	return response
}

func TestResponseCache(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	testContext.router.GET("/server_settings.js", wrapResponseCacheTestMiddleware(ResponseCache(time.Minute)), func(c *gin.Context) {
		calls++
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("settings"))
	})

	first := requestResponseCacheTest(testContext, "/server_settings.js", "")
	second := requestResponseCacheTest(testContext, "/server_settings.js", "")

	assert.Equal(t, 1, calls)
	assert.Equal(t, "settings", first.Body.String())
	assert.Equal(t, first.Body.String(), second.Body.String())
}

func TestResponseCache_CacheHit(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	testContext.router.GET("/server_settings.js", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("window.settings = {};"))
	})

	before := time.Now()
	first := requestResponseCacheTest(testContext, "/server_settings.js", "")
	after := time.Now()

	_, expiration, found := testContext.store.GetWithExpiration("/server_settings.js")
	assert.True(t, found)
	assert.False(t, expiration.Before(before.Add(time.Minute)))
	assert.False(t, expiration.After(after.Add(time.Minute)))

	second := requestResponseCacheTest(testContext, "/server_settings.js", "")
	_, actualExpiration, found := testContext.store.GetWithExpiration("/server_settings.js")
	assert.True(t, found)
	assert.Equal(t, expiration, actualExpiration)
	assert.Equal(t, 1, calls)
	assert.Equal(t, http.StatusOK, first.Code)
	assert.Equal(t, http.StatusOK, second.Code)
	assert.Equal(t, "text/javascript; charset=utf-8", second.Header().Get("Content-Type"))
	assert.Equal(t, "window.settings = {};", second.Body.String())
}

func TestResponseCache_RequestURI(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	handler := func(c *gin.Context) {
		calls++
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte(c.Request.URL.RequestURI()))
	}
	testContext.router.GET("/server_settings.js", testContext.middleware(), handler)
	testContext.router.GET("/mobile/server_settings.js", testContext.middleware(), handler)
	testContext.router.GET("/desktop/server_settings.js", testContext.middleware(), handler)

	first := requestResponseCacheTest(testContext, "/server_settings.js?a=1&b=2", "")
	second := requestResponseCacheTest(testContext, "/server_settings.js?b=2&a=1", "")
	mobile := requestResponseCacheTest(testContext, "/mobile/server_settings.js?a=1&b=2", "")
	desktop := requestResponseCacheTest(testContext, "/desktop/server_settings.js?a=1&b=2", "")
	repeated := requestResponseCacheTest(testContext, "/server_settings.js?a=1&b=2", "")

	assert.Equal(t, 4, calls)
	assert.Equal(t, "/server_settings.js?a=1&b=2", first.Body.String())
	assert.Equal(t, "/server_settings.js?b=2&a=1", second.Body.String())
	assert.Equal(t, "/mobile/server_settings.js?a=1&b=2", mobile.Body.String())
	assert.Equal(t, "/desktop/server_settings.js?a=1&b=2", desktop.Body.String())
	assert.Equal(t, first.Body.String(), repeated.Body.String())
}

func TestResponseCache_HostDoesNotChangeCacheKey(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	testContext.router.GET("/server_settings.js", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("settings"))
	})

	first := requestResponseCacheTest(testContext, "http://first.example/server_settings.js", "")
	second := requestResponseCacheTest(testContext, "http://second.example/server_settings.js", "")
	assert.Equal(t, 1, calls)
	assert.Equal(t, first.Body.String(), second.Body.String())
}

func TestResponseCache_Expired(t *testing.T) {
	testContext := initializeResponseCacheTest()
	testContext.store = cache.NewFrom(time.Minute, time.Minute, map[string]cache.Item{
		"/server_settings.js": {
			Object:     cachedResponse{status: http.StatusOK, data: []byte("old settings"), contentType: "text/javascript"},
			Expiration: time.Now().Add(-time.Minute).UnixNano(),
		},
	})
	calls := 0
	testContext.router.GET("/server_settings.js", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("new settings"))
	})

	first := requestResponseCacheTest(testContext, "/server_settings.js", "")
	second := requestResponseCacheTest(testContext, "/server_settings.js", "")
	assert.Equal(t, 1, calls)
	assert.Equal(t, "new settings", first.Body.String())
	assert.Equal(t, "new settings", second.Body.String())
}

func TestResponseCache_ErrorNotCached(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	testContext.router.GET("/server_settings.js", testContext.middleware(), func(c *gin.Context) {
		calls++

		if calls == 1 {
			utils.PrintDataErrorResult(core.WrapWebContext(c, nil), "text/javascript", errs.ErrOperationFailed)
			return
		}

		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("settings"))
	})

	first := requestResponseCacheTest(testContext, "/server_settings.js", "")
	_, found := testContext.store.Get("/server_settings.js")
	assert.False(t, found)
	assert.Equal(t, errs.ErrOperationFailed.HttpStatusCode, first.Code)
	assert.Equal(t, "text/javascript", first.Header().Get("Content-Type"))
	assert.Equal(t, errs.ErrOperationFailed.Error(), first.Body.String())

	second := requestResponseCacheTest(testContext, "/server_settings.js", "")
	third := requestResponseCacheTest(testContext, "/server_settings.js", "")
	assert.Equal(t, 2, calls)
	assert.Equal(t, "settings", second.Body.String())
	assert.Equal(t, "settings", third.Body.String())
}

func TestResponseCache_ClientErrorWithoutAbortNotCached(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	testContext.router.GET("/data", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Data(http.StatusBadRequest, "text/plain", []byte("bad request"))
		assert.False(t, c.IsAborted())
	})

	first := requestResponseCacheTest(testContext, "/data", "")
	second := requestResponseCacheTest(testContext, "/data", "")
	_, found := testContext.store.Get("/data")
	assert.False(t, found)
	assert.Equal(t, 2, calls)
	assert.Equal(t, http.StatusBadRequest, first.Code)
	assert.Equal(t, http.StatusBadRequest, second.Code)
	assert.Equal(t, "bad request", first.Body.String())
	assert.Equal(t, first.Body.String(), second.Body.String())
}

func TestResponseCache_ServerErrorWithoutAbortNotCached(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	testContext.router.GET("/data", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Data(http.StatusInternalServerError, "text/plain", []byte("server error"))
		assert.False(t, c.IsAborted())
	})

	first := requestResponseCacheTest(testContext, "/data", "")
	second := requestResponseCacheTest(testContext, "/data", "")
	_, found := testContext.store.Get("/data")
	assert.False(t, found)
	assert.Equal(t, 2, calls)
	assert.Equal(t, http.StatusInternalServerError, first.Code)
	assert.Equal(t, http.StatusInternalServerError, second.Code)
	assert.Equal(t, "server error", first.Body.String())
	assert.Equal(t, first.Body.String(), second.Body.String())
}

func TestResponseCache_AbortedNotCached(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	testContext.router.GET("/server_settings.js", testContext.middleware(), func(c *gin.Context) {
		calls++
		testContext.store.Set(c.Request.URL.RequestURI(), cachedResponse{status: http.StatusOK, data: []byte("settings"), contentType: "text/javascript"}, cache.DefaultExpiration)
		c.Abort()
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("settings"))
	})

	first := requestResponseCacheTest(testContext, "/server_settings.js", "")
	second := requestResponseCacheTest(testContext, "/server_settings.js", "")
	_, found := testContext.store.Get("/server_settings.js")
	assert.False(t, found)
	assert.Equal(t, 2, calls)
	assert.Equal(t, first.Body.String(), second.Body.String())
}

func TestResponseCache_Image(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	expectedValue := []byte{0x89, 0x50, 0x4e, 0x47, 0x00, 0xff}
	testContext.router.GET("/qrcode/mobile_url.png", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Data(http.StatusOK, "image/png", expectedValue)
	})

	first := requestResponseCacheTest(testContext, "/qrcode/mobile_url.png", "")
	second := requestResponseCacheTest(testContext, "/qrcode/mobile_url.png", "")
	assert.Equal(t, 1, calls)
	assert.Equal(t, http.StatusOK, first.Code)
	assert.Equal(t, http.StatusOK, second.Code)
	assert.Equal(t, "image/png", second.Header().Get("Content-Type"))
	assert.Equal(t, expectedValue, second.Body.Bytes())
}

func TestResponseCache_ImageErrorNotCached(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	testContext.router.GET("/qrcode/mobile_url.png", testContext.middleware(), func(c *gin.Context) {
		calls++
		utils.PrintDataErrorResult(core.WrapWebContext(c, nil), "text/text", errs.ErrOperationFailed)
	})

	first := requestResponseCacheTest(testContext, "/qrcode/mobile_url.png", "")
	second := requestResponseCacheTest(testContext, "/qrcode/mobile_url.png", "")
	assert.Equal(t, 2, calls)
	assert.Equal(t, errs.ErrOperationFailed.HttpStatusCode, second.Code)
	assert.Equal(t, "text/text", second.Header().Get("Content-Type"))
	assert.Equal(t, first.Body.String(), second.Body.String())
}

func TestResponseCache_StoreIsolation(t *testing.T) {
	firstContext := initializeResponseCacheTest()
	secondContext := initializeResponseCacheTest()
	firstContext.router.GET("/server_settings.js", firstContext.middleware(), func(c *gin.Context) {
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("first settings"))
	})
	secondContext.router.GET("/server_settings.js", secondContext.middleware(), func(c *gin.Context) {
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("second settings"))
	})

	first := requestResponseCacheTest(firstContext, "/server_settings.js", "")
	second := requestResponseCacheTest(secondContext, "/server_settings.js", "")
	assert.Equal(t, "first settings", first.Body.String())
	assert.Equal(t, "second settings", second.Body.String())
}

func TestResponseCache_GZipThenPlain(t *testing.T) {
	testContext := initializeResponseCacheTest()
	testContext.router.Use(wrapResponseCacheTestMiddleware(GZip(testContext.config)))
	requestID := 0
	testContext.router.Use(func(c *gin.Context) {
		requestID++
		c.Header("X-Request-ID", strconv.Itoa(requestID))
	})
	calls := 0
	testContext.router.GET("/server_settings.js", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("settings"))
	})

	compressed := requestResponseCacheTest(testContext, "/server_settings.js", "gzip")
	reader, err := gzip.NewReader(bytes.NewReader(compressed.Body.Bytes()))
	assert.Equal(t, nil, err)

	if err != nil {
		return
	}

	defer reader.Close()
	data, err := io.ReadAll(reader)
	assert.Equal(t, nil, err)
	assert.Equal(t, "settings", string(data))
	assert.Equal(t, "gzip", compressed.Header().Get("Content-Encoding"))

	plain := requestResponseCacheTest(testContext, "/server_settings.js", "")
	assert.Equal(t, 1, calls)
	assert.Equal(t, "settings", plain.Body.String())
	assert.Empty(t, plain.Header().Get("Content-Encoding"))
	assert.Equal(t, "1", compressed.Header().Get("X-Request-ID"))
	assert.Equal(t, "2", plain.Header().Get("X-Request-ID"))
}

func TestResponseCache_PlainThenGZip(t *testing.T) {
	testContext := initializeResponseCacheTest()
	testContext.router.Use(wrapResponseCacheTestMiddleware(GZip(testContext.config)))
	calls := 0
	testContext.router.GET("/server_settings.js", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("settings"))
	})

	plain := requestResponseCacheTest(testContext, "/server_settings.js", "")
	compressed := requestResponseCacheTest(testContext, "/server_settings.js", "gzip")
	reader, err := gzip.NewReader(bytes.NewReader(compressed.Body.Bytes()))
	assert.Equal(t, nil, err)

	if err != nil {
		return
	}

	defer reader.Close()
	data, err := io.ReadAll(reader)
	assert.Equal(t, nil, err)
	assert.Equal(t, 1, calls)
	assert.Equal(t, "settings", plain.Body.String())
	assert.Empty(t, plain.Header().Get("Content-Encoding"))
	assert.Equal(t, "gzip", compressed.Header().Get("Content-Encoding"))
	assert.Equal(t, plain.Body.String(), string(data))
}

func TestResponseCache_ConcurrentMisses(t *testing.T) {
	testContext := initializeResponseCacheTest()
	entered := make(chan struct{}, 2)
	release := make(chan struct{})
	var releaseOnce sync.Once
	releaseHandlers := func() {
		releaseOnce.Do(func() {
			close(release)
		})
	}
	defer releaseHandlers()
	var calls atomic.Int32
	testContext.router.GET("/server_settings.js", testContext.middleware(), func(c *gin.Context) {
		calls.Add(1)
		entered <- struct{}{}
		<-release
		c.Data(http.StatusOK, "text/javascript; charset=utf-8", []byte("settings"))
	})

	firstDone := make(chan *httptest.ResponseRecorder, 1)
	secondDone := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		firstDone <- requestResponseCacheTest(testContext, "/server_settings.js", "")
	}()
	go func() {
		secondDone <- requestResponseCacheTest(testContext, "/server_settings.js", "")
	}()

	select {
	case <-entered:
	case <-time.After(5 * time.Second):
		t.Fatal("first cache miss did not reach the handler")
	}

	select {
	case <-entered:
	case <-time.After(5 * time.Second):
		t.Fatal("concurrent cache misses were serialized")
	}

	releaseHandlers()
	first := <-firstDone
	second := <-secondDone
	assert.Equal(t, int32(2), calls.Load())
	assert.Equal(t, "settings", first.Body.String())
	assert.Equal(t, "settings", second.Body.String())

	repeated := requestResponseCacheTest(testContext, "/server_settings.js", "")
	assert.Equal(t, int32(2), calls.Load())
	assert.Equal(t, "settings", repeated.Body.String())
}

func TestResponseCache_MultipleWrites(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	testContext.router.GET("/data", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Status(http.StatusCreated)
		c.Header("Content-Type", "text/plain; charset=utf-8")
		_, _ = c.Writer.Write([]byte("first "))
		_, _ = c.Writer.WriteString("second")
	})

	first := requestResponseCacheTest(testContext, "/data", "")
	second := requestResponseCacheTest(testContext, "/data", "")
	assert.Equal(t, 1, calls)
	assert.Equal(t, http.StatusCreated, first.Code)
	assert.Equal(t, http.StatusCreated, second.Code)
	assert.Equal(t, "text/plain; charset=utf-8", second.Header().Get("Content-Type"))
	assert.Equal(t, "first second", first.Body.String())
	assert.Equal(t, first.Body.String(), second.Body.String())
}

func TestResponseCache_WriteErrorNotCached(t *testing.T) {
	testContext := initializeResponseCacheTest()
	requests := 0
	testContext.router.Use(func(c *gin.Context) {
		requests++

		if requests == 1 {
			c.Writer = &failedResponseCacheTestWriter{ResponseWriter: c.Writer}
		}
	})
	calls := 0
	testContext.router.GET("/data", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Writer.WriteHeaderNow()
		_, _ = c.Writer.Write([]byte("settings"))
	})

	first := requestResponseCacheTest(testContext, "/data", "")
	_, found := testContext.store.Get("/data")
	assert.False(t, found)
	assert.Empty(t, first.Body.String())

	second := requestResponseCacheTest(testContext, "/data", "")
	third := requestResponseCacheTest(testContext, "/data", "")
	assert.Equal(t, 2, calls)
	assert.Equal(t, "settings", second.Body.String())
	assert.Equal(t, second.Body.String(), third.Body.String())
}

func TestResponseCache_WriteStringErrorNotCached(t *testing.T) {
	testContext := initializeResponseCacheTest()
	requests := 0
	testContext.router.Use(func(c *gin.Context) {
		requests++

		if requests == 1 {
			c.Writer = &failedResponseCacheTestWriter{ResponseWriter: c.Writer}
		}
	})
	calls := 0
	testContext.router.GET("/data", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Writer.WriteHeaderNow()
		_, _ = c.Writer.WriteString("settings")
	})

	first := requestResponseCacheTest(testContext, "/data", "")
	_, found := testContext.store.Get("/data")
	assert.False(t, found)
	assert.Empty(t, first.Body.String())

	second := requestResponseCacheTest(testContext, "/data", "")
	third := requestResponseCacheTest(testContext, "/data", "")
	assert.Equal(t, 2, calls)
	assert.Equal(t, "settings", second.Body.String())
	assert.Equal(t, second.Body.String(), third.Body.String())
}

func TestResponseCache_PanicRestoresWriterAndDoesNotCache(t *testing.T) {
	testContext := initializeResponseCacheTest()
	panics := 0
	testContext.router.Use(func(c *gin.Context) {
		originalWriter := c.Writer

		defer func() {
			if value := recover(); value != nil {
				panics++
				assert.Equal(t, "handler panic", value)
			}

			assert.Same(t, originalWriter, c.Writer)
		}()

		c.Next()
	})
	calls := 0
	testContext.router.GET("/data", testContext.middleware(), func(c *gin.Context) {
		calls++

		if calls == 1 {
			c.Data(http.StatusOK, "text/plain", []byte("partial settings"))
			panic("handler panic")
		}

		c.Data(http.StatusOK, "text/plain", []byte("settings"))
	})

	first := requestResponseCacheTest(testContext, "/data", "")
	_, found := testContext.store.Get("/data")
	assert.False(t, found)
	assert.Equal(t, 1, panics)
	assert.Equal(t, "partial settings", first.Body.String())

	second := requestResponseCacheTest(testContext, "/data", "")
	third := requestResponseCacheTest(testContext, "/data", "")
	assert.Equal(t, 2, calls)
	assert.Equal(t, 1, panics)
	assert.Equal(t, "settings", second.Body.String())
	assert.Equal(t, second.Body.String(), third.Body.String())
}

func TestResponseCache_RedirectNotCached(t *testing.T) {
	testContext := initializeResponseCacheTest()
	calls := 0
	testContext.router.GET("/redirect", testContext.middleware(), func(c *gin.Context) {
		calls++
		c.Redirect(http.StatusFound, "/destination")
	})

	first := requestResponseCacheTest(testContext, "/redirect", "")
	second := requestResponseCacheTest(testContext, "/redirect", "")
	assert.Equal(t, 2, calls)
	assert.Equal(t, http.StatusFound, first.Code)
	assert.Equal(t, http.StatusFound, second.Code)
	assert.Equal(t, "/destination", second.Header().Get("Location"))
}
