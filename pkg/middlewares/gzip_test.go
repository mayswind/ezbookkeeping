package middlewares

import (
	"bytes"
	"compress/gzip"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
)

type gzipTestContext struct {
	router            *gin.Engine
	config            *settings.Config
	filePath          string
	originalContent   string
	compressedContent []byte
}

func initializeGZipTest(t *testing.T, fileName string) *gzipTestContext {
	t.Helper()
	testContext := &gzipTestContext{
		config: &settings.Config{
			StaticRootPath:   t.TempDir(),
			EnableGZip:       true,
			EnableGZipStatic: true,
		},
		originalContent: "const message = 'gzip test';\n",
	}
	testContext.filePath = filepath.Join(testContext.config.StaticRootPath, fileName)

	if err := os.MkdirAll(filepath.Dir(testContext.filePath), 0700); err != nil {
		t.Fatal(err)
	}

	if err := os.WriteFile(testContext.filePath, []byte(testContext.originalContent), 0600); err != nil {
		t.Fatal(err)
	}

	var compressed bytes.Buffer
	writer := gzip.NewWriter(&compressed)
	writer.Comment = "precompressed"

	if _, err := writer.Write([]byte(testContext.originalContent)); err != nil {
		t.Fatal(err)
	}

	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}

	testContext.compressedContent = compressed.Bytes()

	if err := os.WriteFile(testContext.filePath+".gz", testContext.compressedContent, 0600); err != nil {
		t.Fatal(err)
	}

	router := gin.New()
	middleware := GZip(testContext.config)
	router.Use(func(c *gin.Context) {
		middleware(core.WrapWebContext(c, nil))
	})
	router.Static("/js", filepath.Join(testContext.config.StaticRootPath, "js"))
	router.Static("/fonts", filepath.Join(testContext.config.StaticRootPath, "fonts"))
	router.Static("/img", filepath.Join(testContext.config.StaticRootPath, "img"))
	router.Static("/desktop/css", filepath.Join(testContext.config.StaticRootPath, "css"))
	router.Static("/mobile/js", filepath.Join(testContext.config.StaticRootPath, "js"))
	router.StaticFile("/", filepath.Join(testContext.config.StaticRootPath, "index.html"))
	router.StaticFile("/desktop", filepath.Join(testContext.config.StaticRootPath, "desktop.html"))
	router.StaticFile("/mobile", filepath.Join(testContext.config.StaticRootPath, "mobile.html"))
	router.StaticFile("/sw.js", filepath.Join(testContext.config.StaticRootPath, "sw.js"))
	router.StaticFile("/manifest.json", filepath.Join(testContext.config.StaticRootPath, "manifest.json"))
	router.StaticFile("/favicon.ico", filepath.Join(testContext.config.StaticRootPath, "favicon.ico"))
	router.StaticFile("/mobile/favicon.png", filepath.Join(testContext.config.StaticRootPath, "favicon.png"))
	router.StaticFile("/desktop/touchicon.png", filepath.Join(testContext.config.StaticRootPath, "touchicon.png"))
	router.GET("/api/status", func(c *gin.Context) {
		c.String(http.StatusOK, "dynamic response")
	})
	router.GET("/api/v1/data/export.tsv", func(c *gin.Context) {
		c.Data(http.StatusOK, "text/tab-separated-values", []byte("date\tamount\n2026-12-13\t123"))
	})
	imageHandler := func(c *gin.Context) {
		contentType := "image/png"

		if strings.HasSuffix(c.Param("fileName"), ".jpg") {
			contentType = "image/jpeg"
		}

		c.Data(http.StatusOK, contentType, []byte("dynamic image response"))
	}
	router.GET("/avatar/:fileName", imageHandler)
	router.GET("/pictures/:fileName", imageHandler)
	router.GET("/proxy/map/tile/:zoomLevel/:coordinateX/:fileName", imageHandler)
	testContext.router = router
	return testContext
}

func requestGZipTest(testContext *gzipTestContext, method string, url string, acceptEncoding string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(method, url, nil)
	request.Header.Set("Accept-Encoding", acceptEncoding)
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	return response
}

func readGZipTestResponse(t *testing.T, response *httptest.ResponseRecorder) string {
	t.Helper()
	reader, err := gzip.NewReader(bytes.NewReader(response.Body.Bytes()))

	if err != nil {
		t.Fatal(err)
	}

	defer reader.Close()
	content, err := io.ReadAll(reader)

	if err != nil {
		t.Fatal(err)
	}

	return string(content)
}

func TestGZip_PrecompressedStaticFile(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js?v=1", "br, gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, []string{"Accept-Encoding"}, response.Result().Header.Values("Vary"))
	assert.Contains(t, response.Header().Get("Content-Type"), "javascript")
	assert.Equal(t, strconv.Itoa(len(testContext.compressedContent)), response.Header().Get("Content-Length"))
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
	assert.Equal(t, testContext.originalContent, readGZipTestResponse(t, response))
}

func TestGZip_DesktopStaticFileAlias(t *testing.T) {
	testContext := initializeGZipTest(t, "css/app.css")
	response := requestGZipTest(testContext, http.MethodGet, "/desktop/css/app.css", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Contains(t, response.Header().Get("Content-Type"), "text/css")
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_MobileStaticFileAlias(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/mobile/js/app.js", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_IndexPage(t *testing.T) {
	testContext := initializeGZipTest(t, "index.html")
	response := requestGZipTest(testContext, http.MethodGet, "/", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Contains(t, response.Header().Get("Content-Type"), "text/html")
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_DesktopPage(t *testing.T) {
	testContext := initializeGZipTest(t, "desktop.html")
	response := requestGZipTest(testContext, http.MethodGet, "/desktop", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_MobilePage(t *testing.T) {
	testContext := initializeGZipTest(t, "mobile.html")
	response := requestGZipTest(testContext, http.MethodGet, "/mobile", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_ServiceWorker(t *testing.T) {
	testContext := initializeGZipTest(t, "sw.js")
	response := requestGZipTest(testContext, http.MethodGet, "/sw.js", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_Manifest(t *testing.T) {
	testContext := initializeGZipTest(t, "manifest.json")
	response := requestGZipTest(testContext, http.MethodGet, "/manifest.json", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Contains(t, response.Header().Get("Content-Type"), "application/json")
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_TrueTypeFont(t *testing.T) {
	testContext := initializeGZipTest(t, "fonts/icons.ttf")
	response := requestGZipTest(testContext, http.MethodGet, "/fonts/icons.ttf", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.NotContains(t, response.Header().Get("Content-Type"), "gzip")
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_EmbeddedOpenTypeFont(t *testing.T) {
	testContext := initializeGZipTest(t, "fonts/icons.eot")
	response := requestGZipTest(testContext, http.MethodGet, "/fonts/icons.eot", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.NotContains(t, response.Header().Get("Content-Type"), "gzip")
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_WebOpenFont(t *testing.T) {
	testContext := initializeGZipTest(t, "fonts/icons.woff")
	response := requestGZipTest(testContext, http.MethodGet, "/fonts/icons.woff", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_WebOpenFont2(t *testing.T) {
	testContext := initializeGZipTest(t, "fonts/icons.woff2")
	response := requestGZipTest(testContext, http.MethodGet, "/fonts/icons.woff2", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_RealTimeCompression(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.NotEqual(t, testContext.compressedContent, response.Body.Bytes())
	assert.Equal(t, testContext.originalContent, readGZipTestResponse(t, response))
}

func TestGZip_PngPrecompressedFile(t *testing.T) {
	testContext := initializeGZipTest(t, "img/image.png")
	response := requestGZipTest(testContext, http.MethodGet, "/img/image.png", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/png", response.Header().Get("Content-Type"))
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_PngRealTimeCompression(t *testing.T) {
	testContext := initializeGZipTest(t, "img/image.png")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/img/image.png", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.NotEqual(t, testContext.compressedContent, response.Body.Bytes())
	assert.Equal(t, testContext.originalContent, readGZipTestResponse(t, response))
}

func TestGZip_Favicon(t *testing.T) {
	testContext := initializeGZipTest(t, "favicon.ico")
	response := requestGZipTest(testContext, http.MethodGet, "/favicon.ico", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_MobileFavicon(t *testing.T) {
	testContext := initializeGZipTest(t, "favicon.png")
	response := requestGZipTest(testContext, http.MethodGet, "/mobile/favicon.png", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_DesktopTouchIcon(t *testing.T) {
	testContext := initializeGZipTest(t, "touchicon.png")
	response := requestGZipTest(testContext, http.MethodGet, "/desktop/touchicon.png", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_JpgPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/image.jpg")
	response := requestGZipTest(testContext, http.MethodGet, "/img/image.jpg", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_JpegRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/image.JPEG")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/img/image.JPEG", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_GifPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/image.gif")
	response := requestGZipTest(testContext, http.MethodGet, "/img/image.gif", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_GifRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/image.gif")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/img/image.gif", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_WebpPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/image.webp")
	response := requestGZipTest(testContext, http.MethodGet, "/img/image.webp", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_WebpRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/image.webp")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/img/image.webp", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_AvifPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/image.avif")
	response := requestGZipTest(testContext, http.MethodGet, "/img/image.avif", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_AvifRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/image.avif")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/img/image.avif", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_WebOpenFontRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "fonts/icons.woff")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/fonts/icons.woff", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_WebOpenFont2RealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "fonts/icons.woff2")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/fonts/icons.woff2", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_UnknownExtensionPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/data.bin")
	response := requestGZipTest(testContext, http.MethodGet, "/img/data.bin", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_UnknownExtensionRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/data.bin")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/img/data.bin", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_StaticFileWithoutExtensionPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/data")
	response := requestGZipTest(testContext, http.MethodGet, "/img/data", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_StaticFileWithoutExtensionRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "img/data")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/img/data", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_TsvPrecompressedFile(t *testing.T) {
	testContext := initializeGZipTest(t, "js/data.tsv")
	response := requestGZipTest(testContext, http.MethodGet, "/js/data.tsv", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Contains(t, response.Result().Header.Get("Content-Type"), "text/tab-separated-values")
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_TsvRealTimeCompression(t *testing.T) {
	testContext := initializeGZipTest(t, "js/data.tsv")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/js/data.tsv", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.NotEqual(t, testContext.compressedContent, response.Body.Bytes())
	assert.Equal(t, testContext.originalContent, readGZipTestResponse(t, response))
}

func TestGZip_TsvExportPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "api/v1/data/export.tsv")
	response := requestGZipTest(testContext, http.MethodGet, "/api/v1/data/export.tsv", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, "date\tamount\n2026-12-13\t123", readGZipTestResponse(t, response))
}

func TestGZip_TsvExportRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "api/v1/data/export.tsv")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/api/v1/data/export.tsv", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, "date\tamount\n2026-12-13\t123", readGZipTestResponse(t, response))
}

func TestGZip_StaticFileTrailingSlash(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js/", "gzip")
	assert.Equal(t, http.StatusMovedPermanently, response.Code)
	assert.Equal(t, "../app.js", response.Result().Header.Get("Location"))
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
}

func TestGZip_MobileStaticFileTrailingSlash(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/mobile/js/app.js/", "gzip")
	assert.Equal(t, http.StatusMovedPermanently, response.Code)
	assert.Equal(t, "../app.js", response.Result().Header.Get("Location"))
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
}

func TestGZip_StaticDirectoryIndex(t *testing.T) {
	testContext := initializeGZipTest(t, "js/index.html")
	response := requestGZipTest(testContext, http.MethodGet, "/js/index.html", "gzip")
	assert.Equal(t, http.StatusMovedPermanently, response.Code)
	assert.Equal(t, "./", response.Result().Header.Get("Location"))
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
}

func TestGZip_StaticFileBackslashPath(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/sub%5C..%5Capp.js", "gzip")
	assert.Equal(t, http.StatusNotFound, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.NotEqual(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_StaticFileParentPathWithinRoot(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/sub/../app.js", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_MissingPrecompressedFile(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	err := os.Remove(testContext.filePath + ".gz")
	assert.Equal(t, nil, err)
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, []string{"Accept-Encoding"}, response.Result().Header.Values("Vary"))
	assert.Equal(t, testContext.originalContent, readGZipTestResponse(t, response))
}

func TestGZip_NoAcceptEncoding(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_NoAcceptEncodingRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_OtherAcceptEncoding(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "br, deflate")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_ZeroQuality(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "gzip;q=0, *;q=1")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_WildcardEncoding(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "*")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_WildcardEncodingRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "*")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_WildcardEncodingDynamicResponse(t *testing.T) {
	testContext := initializeGZipTest(t, "api/status")
	response := requestGZipTest(testContext, http.MethodGet, "/api/status", "*")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, "dynamic response", response.Body.String())
}

func TestGZip_WildcardWithExplicitGZip(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "*, gzip;q=0.5")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_ConnectionUpgradePrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	request := httptest.NewRequest(http.MethodGet, "/js/app.js", nil)
	request.Header.Set("Accept-Encoding", "gzip")
	request.Header.Set("Connection", "Upgrade")
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_ConnectionUpgradeRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	testContext.config.EnableGZipStatic = false
	request := httptest.NewRequest(http.MethodGet, "/js/app.js", nil)
	request.Header.Set("Accept-Encoding", "gzip")
	request.Header.Set("Connection", "keep-alive, upgrade")
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_ConnectionUpgradeDynamicResponse(t *testing.T) {
	testContext := initializeGZipTest(t, "api/status")
	request := httptest.NewRequest(http.MethodGet, "/api/status", nil)
	request.Header.Set("Accept-Encoding", "x-gzip")
	request.Header.Set("Connection", "upgrade")
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, "dynamic response", response.Body.String())
}

func TestGZip_ConnectionUpgradeMultipleHeaderValues(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	request := httptest.NewRequest(http.MethodGet, "/js/app.js", nil)
	request.Header.Set("Accept-Encoding", "gzip")
	request.Header.Add("Connection", "keep-alive")
	request.Header.Add("Connection", "UPGRADE")
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_ConnectionWithoutUpgradeToken(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	request := httptest.NewRequest(http.MethodGet, "/js/app.js", nil)
	request.Header.Set("Accept-Encoding", "gzip")
	request.Header.Set("Connection", "not-upgrade")
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_XGZipPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "x-gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_XGZipRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "x-gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.NotEqual(t, testContext.compressedContent, response.Body.Bytes())
	assert.Equal(t, testContext.originalContent, readGZipTestResponse(t, response))
}

func TestGZip_XGZipDynamicResponse(t *testing.T) {
	testContext := initializeGZipTest(t, "api/status")
	response := requestGZipTest(testContext, http.MethodGet, "/api/status", "x-gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, "dynamic response", readGZipTestResponse(t, response))
}

func TestGZip_XGZipCaseInsensitiveRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "X-GZIP")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, testContext.originalContent, readGZipTestResponse(t, response))
}

func TestGZip_XGZipZeroQuality(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "x-gzip;q=0, *;q=1")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Empty(t, response.Result().Header.Get("Vary"))
	assert.Equal(t, testContext.originalContent, response.Body.String())
}

func TestGZip_XGZipMissingPrecompressedFile(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	err := os.Remove(testContext.filePath + ".gz")
	assert.Equal(t, nil, err)
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "x-gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, []string{"Accept-Encoding"}, response.Result().Header.Values("Vary"))
	assert.Equal(t, testContext.originalContent, readGZipTestResponse(t, response))
}

func TestGZip_IfModifiedSinceOriginalFile(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	originalTime := time.Unix(1700000000, 0).UTC()
	compressedTime := originalTime.Add(time.Hour)
	err := os.Chtimes(testContext.filePath, originalTime, originalTime)
	assert.Equal(t, nil, err)
	err = os.Chtimes(testContext.filePath+".gz", compressedTime, compressedTime)
	assert.Equal(t, nil, err)
	request := httptest.NewRequest(http.MethodGet, "/js/app.js", nil)
	request.Header.Set("Accept-Encoding", "gzip")
	request.Header.Set("If-Modified-Since", originalTime.Format(http.TimeFormat))
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, compressedTime.Format(http.TimeFormat), response.Result().Header.Get("Last-Modified"))
	assert.Equal(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_IfMatchFailure(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	request := httptest.NewRequest(http.MethodGet, "/js/app.js", nil)
	request.Header.Set("Accept-Encoding", "gzip")
	request.Header.Set("If-Match", "\"missing-etag\"")
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusPreconditionFailed, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Contains(t, []string{"", "0"}, response.Result().Header.Get("Content-Length"))
	assert.Empty(t, response.Body.Bytes())
}

func TestGZip_IfUnmodifiedSinceFailure(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	originalTime := time.Unix(1700000000, 0).UTC()
	compressedTime := originalTime.Add(time.Hour)
	err := os.Chtimes(testContext.filePath, originalTime, originalTime)
	assert.Equal(t, nil, err)
	err = os.Chtimes(testContext.filePath+".gz", compressedTime, compressedTime)
	assert.Equal(t, nil, err)
	request := httptest.NewRequest(http.MethodGet, "/js/app.js", nil)
	request.Header.Set("Accept-Encoding", "gzip")
	request.Header.Set("If-Unmodified-Since", originalTime.Format(http.TimeFormat))
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusPreconditionFailed, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Contains(t, []string{"", "0"}, response.Result().Header.Get("Content-Length"))
	assert.Empty(t, response.Body.Bytes())
}

func TestGZip_ByteRange(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	request := httptest.NewRequest(http.MethodGet, "/js/app.js", nil)
	request.Header.Set("Accept-Encoding", "gzip")
	request.Header.Set("Range", "bytes=0-9")
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusPartialContent, response.Code)
	assert.Equal(t, "gzip", response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, "10", response.Result().Header.Get("Content-Length"))
	assert.Equal(t, "bytes 0-9/"+strconv.Itoa(len(testContext.compressedContent)), response.Result().Header.Get("Content-Range"))
	assert.Equal(t, testContext.compressedContent[:10], response.Body.Bytes())
}

func TestGZip_InvalidByteRange(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	request := httptest.NewRequest(http.MethodGet, "/js/app.js", nil)
	request.Header.Set("Accept-Encoding", "gzip")
	request.Header.Set("Range", "bytes=9999-10000")
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusRequestedRangeNotSatisfiable, response.Code)
	assert.Empty(t, response.Result().Header.Get("Content-Encoding"))
	assert.Equal(t, "bytes */"+strconv.Itoa(len(testContext.compressedContent)), response.Result().Header.Get("Content-Range"))
	assert.Contains(t, []string{"", strconv.Itoa(response.Body.Len())}, response.Result().Header.Get("Content-Length"))
	assert.NotEmpty(t, response.Body.Bytes())
}

func TestGZip_HeadRequest(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	response := requestGZipTest(testContext, http.MethodHead, "/js/app.js", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, strconv.Itoa(len(testContext.compressedContent)), response.Header().Get("Content-Length"))
	assert.Empty(t, response.Body.Bytes())
}

func TestGZip_NotModified(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	info, err := os.Stat(testContext.filePath + ".gz")
	assert.Equal(t, nil, err)
	request := httptest.NewRequest(http.MethodGet, "/js/app.js", nil)
	request.Header.Set("Accept-Encoding", "gzip")
	request.Header.Set("If-Modified-Since", info.ModTime().UTC().Format(http.TimeFormat))
	response := httptest.NewRecorder()
	testContext.router.ServeHTTP(response, request)
	assert.Equal(t, http.StatusNotModified, response.Code)
	assert.Empty(t, response.Body.Bytes())
}

func TestGZip_MissingOriginalFile(t *testing.T) {
	testContext := initializeGZipTest(t, "js/app.js")
	err := os.Remove(testContext.filePath)
	assert.Equal(t, nil, err)
	response := requestGZipTest(testContext, http.MethodGet, "/js/app.js", "gzip")
	assert.Equal(t, http.StatusNotFound, response.Code)
	assert.NotEqual(t, testContext.compressedContent, response.Body.Bytes())
}

func TestGZip_AvatarPngPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "avatar/avatar.png")
	response := requestGZipTest(testContext, http.MethodGet, "/avatar/avatar.png?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/png", response.Header().Get("Content-Type"))
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", readGZipTestResponse(t, response))
}

func TestGZip_AvatarPngRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "avatar/avatar.png")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/avatar/avatar.png?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/png", response.Header().Get("Content-Type"))
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", readGZipTestResponse(t, response))
}

func TestGZip_AvatarJpgPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "avatar/avatar.jpg")
	response := requestGZipTest(testContext, http.MethodGet, "/avatar/avatar.jpg?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/jpeg", response.Header().Get("Content-Type"))
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", response.Body.String())
}

func TestGZip_AvatarJpgRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "avatar/avatar.jpg")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/avatar/avatar.jpg?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/jpeg", response.Header().Get("Content-Type"))
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", response.Body.String())
}

func TestGZip_PicturePngPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "pictures/picture.png")
	response := requestGZipTest(testContext, http.MethodGet, "/pictures/picture.png?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/png", response.Header().Get("Content-Type"))
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", readGZipTestResponse(t, response))
}

func TestGZip_PicturePngRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "pictures/picture.png")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/pictures/picture.png?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/png", response.Header().Get("Content-Type"))
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", readGZipTestResponse(t, response))
}

func TestGZip_PictureJpgPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "pictures/picture.jpg")
	response := requestGZipTest(testContext, http.MethodGet, "/pictures/picture.jpg?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/jpeg", response.Header().Get("Content-Type"))
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", response.Body.String())
}

func TestGZip_PictureJpgRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "pictures/picture.jpg")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/pictures/picture.jpg?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/jpeg", response.Header().Get("Content-Type"))
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", response.Body.String())
}

func TestGZip_MapTilePngPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "proxy/map/tile/12/345/filename.png")
	response := requestGZipTest(testContext, http.MethodGet, "/proxy/map/tile/12/345/filename.png?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/png", response.Header().Get("Content-Type"))
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", readGZipTestResponse(t, response))
}

func TestGZip_MapTilePngRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "proxy/map/tile/12/345/filename.png")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/proxy/map/tile/12/345/filename.png?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/png", response.Header().Get("Content-Type"))
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", readGZipTestResponse(t, response))
}

func TestGZip_MapTileJpgPrecompressedMode(t *testing.T) {
	testContext := initializeGZipTest(t, "proxy/map/tile/12/345/filename.jpg")
	response := requestGZipTest(testContext, http.MethodGet, "/proxy/map/tile/12/345/filename.jpg?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/jpeg", response.Header().Get("Content-Type"))
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", response.Body.String())
}

func TestGZip_MapTileJpgRealTimeMode(t *testing.T) {
	testContext := initializeGZipTest(t, "proxy/map/tile/12/345/filename.jpg")
	testContext.config.EnableGZipStatic = false
	response := requestGZipTest(testContext, http.MethodGet, "/proxy/map/tile/12/345/filename.jpg?token=test-token", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "image/jpeg", response.Header().Get("Content-Type"))
	assert.Empty(t, response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic image response", response.Body.String())
}

func TestGZip_DynamicResponse(t *testing.T) {
	testContext := initializeGZipTest(t, "api/status")
	response := requestGZipTest(testContext, http.MethodGet, "/api/status", "gzip")
	assert.Equal(t, http.StatusOK, response.Code)
	assert.Equal(t, "gzip", response.Header().Get("Content-Encoding"))
	assert.Equal(t, "dynamic response", readGZipTestResponse(t, response))
}

func TestGZip_PathTraversal(t *testing.T) {
	testContext := initializeGZipTest(t, "private.js")
	response := requestGZipTest(testContext, http.MethodGet, "/js/../private.js", "gzip")
	assert.Equal(t, http.StatusNotFound, response.Code)
	assert.NotEqual(t, testContext.compressedContent, response.Body.Bytes())
}
