package platform

import (
	"bytes"
	"compress/gzip"
	"io"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// TestPublicAssetNegotiation verifies compressed/plain/HEAD delivery and versioned cache behavior against identical bytes.
func TestPublicAssetNegotiation(t *testing.T) {
	file := filepath.Join(t.TempDir(), "bundle.js")
	body := []byte(strings.Repeat("export const message = 'public asset';\n", 100))
	if err := os.WriteFile(file, body, 0600); err != nil {
		t.Fatal(err)
	}
	var compressed bytes.Buffer
	writer := gzip.NewWriter(&compressed)
	_, _ = writer.Write(body)
	_ = writer.Close()
	if err := os.WriteFile(file+".gz", compressed.Bytes(), 0600); err != nil {
		t.Fatal(err)
	}
	for _, item := range []struct {
		encoding   string
		compressed bool
	}{
		{"", false}, {"br, gzip", true}, {"gzip;q=0", false}, {"*;q=1, gzip;q=0", false},
		{"gzip;q=0.5", true}, {"*;q=1", true}, {"gzip;q=invalid", false},
	} {
		t.Run(item.encoding, func(t *testing.T) {
			r := httptest.NewRequest("GET", "/assets/bundle-Abcd1234.js", nil)
			r.Header.Set("Accept-Encoding", item.encoding)
			w := httptest.NewRecorder()
			servePublicFile(w, r, file)
			if w.Code != 200 || !strings.Contains(w.Header().Get("Cache-Control"), "immutable") || w.Header().Get("Vary") != "Accept-Encoding" {
				t.Fatal("invalid static delivery headers")
			}
			got := w.Body.Bytes()
			if item.compressed {
				if w.Header().Get("Content-Encoding") != "gzip" {
					t.Fatal("missing compression header")
				}
				reader, err := gzip.NewReader(bytes.NewReader(got))
				if err != nil {
					t.Fatal(err)
				}
				got, err = io.ReadAll(reader)
				_ = reader.Close()
				if err != nil {
					t.Fatal(err)
				}
			} else if w.Header().Get("Content-Encoding") != "" {
				t.Fatal("compressed despite client exclusion")
			}
			if !bytes.Equal(got, body) {
				t.Fatal("asset content changed")
			}
		})
	}
	r := httptest.NewRequest("HEAD", "/assets/bundle-Abcd1234.js", nil)
	r.Header.Set("Accept-Encoding", "gzip")
	w := httptest.NewRecorder()
	servePublicFile(w, r, file)
	if w.Body.Len() != 0 || w.Header().Get("Content-Encoding") != "gzip" {
		t.Fatal("invalid HEAD response")
	}
	w = httptest.NewRecorder()
	index := filepath.Join(t.TempDir(), "index.html")
	if err := os.WriteFile(index, []byte("<!doctype html><title>Current build</title>"), 0600); err != nil {
		t.Fatal(err)
	}
	servePublicFile(w, httptest.NewRequest("GET", "/", nil), index)
	if w.Header().Get("Cache-Control") != "no-cache" {
		t.Fatal("HTML must revalidate after deployments")
	}
}

// TestPublicJSONDelivery checks stateless result compression while preserving private account delivery.
func TestPublicJSONDelivery(t *testing.T) {
	r := httptest.NewRequest("POST", "/api/kundli", nil)
	r.Header.Set("Accept-Encoding", "gzip")
	w := httptest.NewRecorder()
	w.Header().Set("Cache-Control", "no-store")
	value := strings.Repeat("calculated reading ", 1000)
	publicJSON(w, r, value)
	if w.Header().Get("Content-Encoding") != "gzip" || w.Header().Get("Cache-Control") != "no-store" || w.Body.Len() > len(value)/2 {
		t.Fatal("calculation result was not compressed privately")
	}
	a := testApp(t)
	putUser(t, a, "owner")
	cookie, _ := authorize(t, a, "owner", "customer")
	r = httptest.NewRequest("GET", "/api/me?summary=1", nil)
	r.Header.Set("Accept-Encoding", "gzip")
	r.AddCookie(cookie)
	w = httptest.NewRecorder()
	a.Handler().ServeHTTP(w, r)
	if w.Code != 200 || w.Header().Get("Content-Encoding") != "" || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("authenticated delivery changed")
	}
}
