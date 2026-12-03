package platform

import (
	"astroapp/backend/internal/gurujitext"
	_ "embed"
	"encoding/json"
	"unicode/utf16"
)

//go:embed data/guruji-birth-reading-sections.json
var birthReadingSectionsJSON []byte

type birthReadingSection struct {
	Source int                  `json:"source"`
	SHA256 string               `json:"sha256"`
	Length int                  `json:"length"`
	Parts  [][4]json.RawMessage `json:"parts"`
}

var birthReadingSections = func() map[string]birthReadingSection {
	var sections map[string]birthReadingSection
	if err := json.Unmarshal(birthReadingSectionsJSON, &sections); err != nil {
		panic(err)
	}
	return sections
}()

var birthReadingNames = map[string]GurujiWording{
	"लग्न": {"लग्न फल", "Lagna reading"}, "राशिफल": {"राशि फल", "Rashi reading"},
	"नक्षत्र": {"नक्षत्र फल", "Nakshatra reading"}, "वारफल": {"वार फल", "Weekday reading"}, "तिथिफल": {"तिथि फल", "Tithi reading"},
}

// birthReadingParts selects verified original birth-factor sections for exactly the requested subject.
func birthReadingParts(entry gurujitext.Reference, category string) []SourceReadingPart {
	bits := map[string]int{"general": 1, "personality": 2, "education": 4, "career": 8, "finance": 16, "relationships": 32, "family": 64, "wellbeing": 128}
	bit := bits[category]
	layout, ok := birthReadingSections[readingIdentity(entry)]
	units := utf16.Encode([]rune(entry.Text))
	if !ok || bit == 0 || layout.Source != entry.Source || layout.SHA256 != entry.SHA256 || layout.Length != len(units) {
		return nil
	}
	out := []SourceReadingPart{}
	for _, row := range layout.Parts {
		var start, end, mask int
		var kind string
		if json.Unmarshal(row[0], &start) != nil || json.Unmarshal(row[1], &end) != nil || json.Unmarshal(row[2], &kind) != nil || json.Unmarshal(row[3], &mask) != nil || start < 0 || end <= start || end > len(units) {
			return nil
		}
		if mask&bit != 0 {
			out = append(out, SourceReadingPart{Start: start, End: end, Kind: kind, Tone: "context", Text: string(utf16.Decode(units[start:end]))})
		}
	}
	return out
}

// birthReadingExcerpts preserves birth-factor order while excluding cross-topic articles and umbrella titles.
func birthReadingExcerpts(r *Report, category string) []SourceReadingExcerpt {
	out := []SourceReadingExcerpt{}
	for reference, entry := range r.SourceReadings {
		if parts := birthReadingParts(entry, category); len(parts) > 0 {
			out = append(out, SourceReadingExcerpt{Reference: reference, Parts: parts})
		}
	}
	return out
}
