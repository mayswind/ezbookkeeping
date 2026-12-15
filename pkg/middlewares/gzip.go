package middlewares

import (
	"mime"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"

	"github.com/gin-contrib/gzip"
	"github.com/gin-gonic/gin"
	"golang.org/x/net/http/httpguts"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
	"github.com/mayswind/ezbookkeeping/pkg/utils"
)

type gzipStaticResponseWriter struct {
	gin.ResponseWriter
}

func (w *gzipStaticResponseWriter) WriteHeader(statusCode int) {
	if statusCode == http.StatusOK || statusCode == http.StatusPartialContent {
		w.Header().Set("Content-Encoding", "gzip")
	}

	w.ResponseWriter.WriteHeader(statusCode)
}

// GZip serves precompressed static files or compresses responses in real time
func GZip(config *settings.Config) core.MiddlewareHandlerFunc {
	compress := gzip.Gzip(gzip.DefaultCompression, gzip.WithCustomShouldCompressFn(shouldCompressGZip))

	return func(c *core.WebContext) {
		staticFilePath := getGZipStaticFilePath(c, config.StaticRootPath)
		filePath := staticFilePath

		if filePath == "" {
			filePath = c.Request.URL.Path
		}

		extension := strings.ToLower(utils.GetFileNameExtension(filePath))

		switch extension {
		case "css", "csv", "eot", "html", "ico", "js", "json", "png", "svg", "tsv", "ttf", "txt":
			// Do nothing, these file types are allowed to be compressed
		default:
			if staticFilePath != "" || extension != "" {
				c.Next()
				return
			}
		}

		useGZipStatic := config.EnableGZipStatic && staticFilePath != "" && (c.Request.Method == http.MethodGet || c.Request.Method == http.MethodHead)

		if !shouldCompressGZip(c.Context) {
			c.Next()
			return
		}

		if useGZipStatic && serveGZipStaticFile(c, staticFilePath) {
			return
		}

		compress(c.Context)
	}
}

func shouldCompressGZip(c *gin.Context) bool {
	if httpguts.HeaderValuesContainsToken(c.Request.Header.Values("Connection"), "upgrade") {
		return false
	}

	return acceptsGZip(c.GetHeader("Accept-Encoding"))
}

func acceptsGZip(acceptEncoding string) bool {
	for _, encoding := range strings.Split(acceptEncoding, ",") {
		parts := strings.Split(encoding, ";")
		name := strings.TrimSpace(parts[0])
		quality := 1.0

		for _, parameter := range parts[1:] {
			key, value, found := strings.Cut(strings.TrimSpace(parameter), "=")

			if found && strings.EqualFold(strings.TrimSpace(key), "q") {
				parsedQuality, err := utils.StringToFloat64(strings.TrimSpace(value))

				if err != nil || parsedQuality < 0 || parsedQuality > 1 {
					quality = 0
				} else {
					quality = parsedQuality
				}
			}
		}

		if strings.EqualFold(name, "gzip") || strings.EqualFold(name, "x-gzip") {
			return quality > 0
		}
	}

	return false
}

func getGZipStaticFilePath(c *core.WebContext, staticRootPath string) string {
	route := c.FullPath()
	fileName := ""

	switch route {
	case "/":
		fileName = "index.html"
	case "/mobile", "/mobile#/*fragment", "/mobile#!/*fragment":
		fileName = "mobile.html"
	case "/desktop", "/desktop#/*fragment":
		fileName = "desktop.html"
	default:
		route = strings.TrimPrefix(strings.TrimPrefix(route, "/mobile/"), "/desktop/")
		route = strings.TrimPrefix(route, "/")

		switch route {
		case "js/*filepath", "css/*filepath", "img/*filepath", "fonts/*filepath":
			directory, _, _ := strings.Cut(route, "/")
			relativePath := strings.TrimPrefix(c.Param("filepath"), "/")

			if !filepath.IsLocal(relativePath) || strings.HasSuffix(c.Request.URL.Path, "/") || strings.HasSuffix(c.Request.URL.Path, "/index.html") {
				return ""
			}

			localPath, err := filepath.Localize(path.Clean(relativePath))

			if err != nil {
				return ""
			}

			fileName = filepath.Join(directory, localPath)
		case "robots.txt", "manifest.json", "sw.js", "favicon.ico", "favicon.png", "touchicon.png":
			fileName = route
		default:
			return ""
		}
	}

	return filepath.Join(staticRootPath, fileName)
}

func serveGZipStaticFile(c *core.WebContext, filePath string) bool {
	originalInfo, err := os.Stat(filePath)

	if err != nil || !originalInfo.Mode().IsRegular() {
		return false
	}

	compressedFile, err := os.Open(filePath + ".gz")

	if err != nil {
		return false
	}

	defer compressedFile.Close()
	compressedInfo, err := compressedFile.Stat()

	if err != nil || !compressedInfo.Mode().IsRegular() {
		return false
	}

	c.Writer.Header().Add("Vary", "Accept-Encoding")

	extension := utils.GetFileNameExtension(filePath)
	contentType := mime.TypeByExtension("." + extension)

	if contentType == "" {
		switch strings.ToLower(extension) {
		case "ttf":
			contentType = "font/ttf"
		case "eot":
			contentType = "application/vnd.ms-fontobject"
		case "tsv":
			contentType = "text/tab-separated-values; charset=utf-8"
		}
	}

	if contentType != "" {
		c.Header("Content-Type", contentType)
	}

	writer := &gzipStaticResponseWriter{ResponseWriter: c.Writer}
	http.ServeContent(writer, c.Request, originalInfo.Name(), compressedInfo.ModTime(), compressedFile)
	c.Abort()
	return true
}
