package platform

import (
	"astroapp/backend/internal/gurujitext"
	"strings"
	"testing"
	"unicode/utf16"
)

// TestBirthReadingScopes checks all supplied birth articles for lossless ranges and exclusive General introductions.
func TestBirthReadingScopes(t *testing.T) {
	if len(birthReadingSections) != 75 {
		t.Fatal("missing birth-factor layouts")
	}
	for identity := range birthReadingSections {
		keys := strings.Split(identity, ":")
		var entry gurujitext.Reference
		for _, candidate := range gurujitext.Lookup(keys[0], keys[1]) {
			if readingIdentity(candidate) == identity {
				entry = candidate
			}
		}
		if entry.Text == "" {
			t.Fatal("unknown source identity", identity)
		}
		general := birthReadingParts(entry, "general")
		if len(general) != 1 || general[0].Kind != "paragraph" {
			t.Fatal("General must contain one introduction", identity)
		}
		units := utf16.Encode([]rune(entry.Text))
		for _, category := range []string{"general", "personality", "education", "career", "finance", "relationships", "family", "wellbeing"} {
			for _, part := range birthReadingParts(entry, category) {
				if part.Text != string(utf16.Decode(units[part.Start:part.End])) || part.Kind == "title" {
					t.Fatal("source changed or umbrella title leaked", identity, category)
				}
				if category != "general" && part.Start < general[0].End && part.End > general[0].Start {
					t.Fatal("General introduction duplicated as subject section", identity, category)
				}
			}
		}
		if len(birthReadingParts(entry, "dasha")) != 0 {
			t.Fatal("birth-factor prose became a current Dasha forecast")
		}
		entry.Text += "changed"
		if len(birthReadingParts(entry, "general")) != 0 {
			t.Fatal("modified source accepted")
		}
	}
}
