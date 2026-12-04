package platform

import (
	"compress/gzip"
	"encoding/json"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

var fingerprintedAsset = regexp.MustCompile(`^/assets/[^/]+-[A-Za-z0-9_-]{8,}\.(?:js|css|json|svg)$`)

// acceptsGzip honours explicit gzip exclusions, quality values and wildcard preferences.
func acceptsGzip(value string) bool {
	wildcard := false
	for _, entry := range strings.Split(value, ",") {
		parts := strings.Split(entry, ";")
		coding, quality := strings.TrimSpace(strings.ToLower(parts[0])), 1.0
		for _, parameter := range parts[1:] {
			key, raw, found := strings.Cut(strings.TrimSpace(parameter), "=")
			if found && strings.EqualFold(key, "q") {
				parsed, err := strconv.ParseFloat(raw, 64)
				if err != nil || parsed < 0 || parsed > 1 {
					quality = 0
				} else {
					quality = parsed
				}
			}
		}
		if coding == "gzip" {
			return quality > 0
		}
		if coding == "*" {
			wildcard = quality > 0
		}
	}
	return wildcard
}

// servePublicFile serves build-time compressed assets with negotiated encoding and safe versioned caching.
// HTML revalidates, allowing a new deployment to reference new immutable asset names.
func servePublicFile(w http.ResponseWriter, r *http.Request, path string) {
	if filepath.Ext(path) == ".html" {
		w.Header().Set("Cache-Control", "no-cache")
	} else if fingerprintedAsset.MatchString(r.URL.Path) {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		w.Header().Set("Cache-Control", "public, max-age=86400")
	}
	if stat, err := os.Stat(path + ".gz"); err == nil && !stat.IsDir() {
		w.Header().Add("Vary", "Accept-Encoding")
		if acceptsGzip(r.Header.Get("Accept-Encoding")) {
			w.Header().Set("Content-Type", mime.TypeByExtension(filepath.Ext(path)))
			w.Header().Set("Content-Encoding", "gzip")
			http.ServeFile(w, r, path+".gz")
			return
		}
	}
	http.ServeFile(w, r, path)
}

// publicJSON compresses large stateless calculation results, which contain no session/CSRF secrets.
// Authenticated account and payment responses retain their existing delivery and no-store behavior.
func publicJSON(w http.ResponseWriter, r *http.Request, value any) {
	w.Header().Add("Vary", "Accept-Encoding")
	if !acceptsGzip(r.Header.Get("Accept-Encoding")) {
		jsonOut(w, value)
		return
	}
	body, err := json.Marshal(value)
	if err != nil {
		fail(w, http.StatusInternalServerError, err)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	if len(body) < 1024 {
		_, _ = w.Write(body)
		return
	}
	w.Header().Set("Content-Encoding", "gzip")
	compressed, _ := gzip.NewWriterLevel(w, gzip.BestSpeed)
	_, _ = compressed.Write(body)
	_ = compressed.Close()
}
