package platform

import (
	"astroapp/backend/internal/gurujitext"
	"astroapp/backend/internal/swisseph"
	"bytes"
	"encoding/json"
	"html"
	"os"
	"strings"
	"testing"
	"time"
	"unicode/utf16"
)

// assertSelectedReadingPDFText checks scoped birth-factor paragraphs and selected planet/house blocks without whole-article fallbacks.
func assertSelectedReadingPDFText(t *testing.T, r *Report, markup string) {
	t.Helper()
	view := sourceOnlyReport(r)
	if view.SourceInterpretation == nil {
		return
	}
	for _, excerpt := range view.SourceInterpretation.GeneralReadings {
		for _, part := range excerpt.Parts {
			if !strings.Contains(markup, part.Text) {
				t.Fatal("general introduction omitted or rewritten")
			}
		}
	}
	for _, topic := range view.SourceInterpretation.Topics {
		excerpts := append([]SourceReadingExcerpt(nil), topic.HouseReadings...)
		excerpts = append(excerpts, topic.BirthReadings...)
		for _, finding := range topic.Findings {
			excerpts = append(excerpts, finding.Excerpts...)
		}
		for _, excerpt := range excerpts {
			for _, part := range excerpt.Parts {
				if !strings.Contains(markup, part.Text) {
					t.Fatal("qualified source omitted or rewritten", topic.Category, excerpt.Reference)
				}
			}
		}
	}
}

// readingTestTopic fails if the shared selector loses a required subject.
func readingTestTopic(t *testing.T, r *Report, category string) SourceReadingTopic {
	t.Helper()
	for _, topic := range r.SourceInterpretation.Topics {
		if topic.Category == category {
			return topic
		}
	}
	t.Fatal("missing topic", category)
	return SourceReadingTopic{}
}

// readingTestFinding finds an actual actor rather than treating a shared house as one undifferentiated outcome.
func readingTestFinding(t *testing.T, topic SourceReadingTopic, planet string) SourceReadingFinding {
	t.Helper()
	for _, finding := range topic.Findings {
		if finding.Planet == planet {
			return finding
		}
	}
	t.Fatal("missing finding", planet, topic.Category)
	return SourceReadingFinding{}
}

// TestQualifiedDarbhangaReading reproduces the reported contradiction using the real ephemeris and checks browser/PDF source decisions.
func TestQualifiedDarbhangaReading(t *testing.T) {
	a := testApp(t)
	birth := Birth{Name: "Rule regression", Date: "1995-11-29", Time: "12:35", PlaceID: "geonames-1273491"}
	r, err := calculate(a.Config, birth, nil, time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC))
	if err != nil {
		t.Fatal(err)
	}
	if r.Chart.Lagna.RashiNumber != 11 {
		t.Fatal("regression chart changed")
	}
	if len(r.SourceInterpretation.GeneralReadings) != 5 {
		t.Fatal("missing ordered General introductions")
	}
	general := ""
	for _, excerpt := range r.SourceInterpretation.GeneralReadings {
		if len(excerpt.Parts) != 1 || excerpt.Parts[0].Kind != "paragraph" {
			t.Fatal("General contains a whole article or subject heading")
		}
		general += excerpt.Parts[0].Text
	}
	for category, heading := range map[string]string{
		"personality":   "कुंभ लग्न वालों का व्यक्तित्व कैसा होता है?",
		"education":     "कुंभ लग्न वालों की सोच और बुद्धिमत्ता",
		"career":        "कुंभ लग्न वालों के लिए कौन-से व्यवसाय अच्छे हो सकते हैं?",
		"finance":       "कुंभ लग्न वालों की आर्थिक स्थिति",
		"relationships": "कुंभ लग्न वालों का वैवाहिक जीवन",
		"family":        "संतान के संबंध में",
		"wellbeing":     "कुंभ लग्न वालों का स्वास्थ्य",
	} {
		if strings.Contains(general, heading) {
			t.Fatal("subject section leaked into General", category)
		}
		found := false
		for _, excerpt := range readingTestTopic(t, r, category).BirthReadings {
			for _, part := range excerpt.Parts {
				found = found || strings.TrimSpace(part.Text) == heading
			}
		}
		if !found {
			t.Fatal("birth section missing from its category", category)
		}
	}
	personality := readingTestTopic(t, r, "personality")
	saturn := readingTestFinding(t, personality, "Saturn")
	moon := readingTestFinding(t, personality, "Moon")
	if saturn.Role != "karak" || saturn.SignStatus != "own" || saturn.Assessment != "mixed" || moon.Role != "marak" || moon.Assessment != "attention" || personality.Assessment != "mixed" {
		t.Fatalf("role/sign conflict ignored: %+v / %+v", saturn, moon)
	}
	dasha := readingTestTopic(t, r, "dasha")
	if !dasha.PeriodValid || len(dasha.Findings) != 2 || dasha.Findings[0].Planet != "Saturn" || dasha.Findings[1].Planet != "Mercury" || len(dasha.HouseReadings) != 0 {
		t.Fatal("Dasha still emits contradictory house branches", dasha)
	}
	mercury := readingTestFinding(t, dasha, "Mercury")
	reasons, _ := json.Marshal(mercury.Reasons)
	if mercury.Role != "karak" || mercury.Assessment != "mixed" || !bytes.Contains(reasons, []byte("अस्त है")) || !bytes.Contains(reasons, []byte("ग्रहबल")) {
		t.Fatal("known Mercury limitations ignored", mercury)
	}
	if mercury.CapacitySupported || !mercury.WeakCondition {
		t.Fatal("combust weak Mercury treated as strong")
	}
	for _, excerpt := range mercury.Excerpts {
		for _, part := range excerpt.Parts {
			if strings.Contains(part.Text, "बलवान बुध") {
				t.Fatal("false strong-Mercury source condition selected")
			}
		}
	}
	career := readingTestTopic(t, r, "career")
	sun := readingTestFinding(t, career, "Sun")
	jupiter := readingTestFinding(t, career, "Jupiter")
	if sun.Role != "marak" || sun.Relationship != "Friend sign" || sun.Assessment != "attention" || jupiter.Role != "karak" {
		t.Fatal("friend sign replaced Guruji role", sun, jupiter)
	}
	education := readingTestTopic(t, r, "education")
	edMercury := readingTestFinding(t, education, "Mercury")
	if len(edMercury.RelatedHouses) != 1 || edMercury.RelatedHouses[0] != 5 || edMercury.House != 10 {
		t.Fatal("empty fifth lost its own lord", edMercury)
	}
	for _, topic := range r.SourceInterpretation.Topics {
		for _, f := range topic.Findings {
			for _, excerpt := range f.Excerpts {
				entry := r.SourceReadings[excerpt.Reference]
				units := utf16.Encode([]rune(entry.Text))
				for _, part := range excerpt.Parts {
					if part.Text != string(utf16.Decode(units[part.Start:part.End])) {
						t.Fatal("source words rewritten")
					}
					if f.Assessment == "attention" && part.Tone == "supportive" {
						t.Fatal("Marak got unqualified positive source")
					}
				}
			}
		}
	}
	before, _ := json.Marshal(r)
	renderer := ChromePDF{FontPath: a.Config.FontPath, Origin: a.Config.Origin}
	for _, language := range []string{"hi", "en"} {
		markup, err := renderer.documentLanguage(&Order{ID: "darbhanga-regression", Snapshot: r}, language)
		if err != nil {
			t.Fatal(err)
		}
		decoded := html.UnescapeString(string(markup))
		for _, entry := range r.SourceReadings {
			if entry.Category == "ग्रहों का फला देश" && (entry.Key == "1" || entry.Key == "10") && strings.Contains(decoded, entry.Text) {
				t.Fatal("unqualified opposing house source leaked into PDF", entry.Title)
			}
		}
		assertSelectedReadingPDFText(t, r, decoded)
		for _, topic := range r.SourceInterpretation.Topics {
			if strings.Contains(decoded, (pdfLocale{language}).gurujiWording(topic.Conclusion)) {
				t.Fatal("internal decision summary leaked into customer PDF", topic.Category)
			}
			for _, f := range topic.Findings {
				for _, reason := range f.Reasons {
					if strings.Contains(decoded, (pdfLocale{language}).gurujiWording(reason)) {
						t.Fatal("internal decision reason leaked into customer PDF", topic.Category, f.Planet)
					}
				}
			}
		}
		if strings.Contains(decoded, "source-house-guide") {
			t.Fatal("internal house routing guide leaked into customer PDF")
		}
	}
	after, _ := json.Marshal(r)
	if !bytes.Equal(before, after) {
		t.Fatal("presentation mutated saved calculation")
	}
	if path := os.Getenv("QUALIFIED_READING_TEST_OUTPUT"); path != "" {
		if err := os.WriteFile(path, before, 0600); err != nil {
			t.Fatal(err)
		}
	}
}

// TestQualifiedRoleSignAndPeriodBoundaries checks outcome direction, unlisted nodes and exclusive period endings independently.
func TestQualifiedRoleSignAndPeriodBoundaries(t *testing.T) {
	r := &Report{Chart: &swisseph.Kundali{Lagna: swisseph.ZodiacPosition{RashiNumber: 11}, Planets: []swisseph.Graha{{Name: "Saturn", House: 1, ZodiacPosition: swisseph.ZodiacPosition{RashiNumber: 11}}, {Name: "Sun", House: 7, ZodiacPosition: swisseph.ZodiacPosition{RashiNumber: 5}}, {Name: "Rahu", House: 9, ZodiacPosition: swisseph.ZodiacPosition{RashiNumber: 7}}}}}
	r.SourceReadings = sourceReadings(r)
	r.SourceHouseRoutes = sourceHouseRoutes(r)
	if f := readingFinding(r, r.Chart.Planets[0], []int{1}, "personality", ""); f.Assessment != "supportive" {
		t.Fatal("own-sign Karak unsupported", f)
	}
	if f := readingFinding(r, r.Chart.Planets[1], []int{7}, "relationships", ""); f.Role != "marak" || f.Assessment != "attention" {
		t.Fatal("own-sign Marak became supportive", f)
	}
	r.Chart.Planets[1].RashiNumber = 1
	r.Chart.Planets[1].House = 3
	if f := readingFinding(r, r.Chart.Planets[1], []int{3}, "personality", ""); f.Role != "marak" || f.SignStatus != "exalted" || f.Assessment != "attention" {
		t.Fatal("exalted Marak became supportive", f)
	}
	debilitatedMercury := swisseph.Graha{Name: "Mercury", House: 2, ZodiacPosition: swisseph.ZodiacPosition{RashiNumber: 12}}
	if f := readingFinding(r, debilitatedMercury, []int{2}, "finance", ""); f.Role != "karak" || f.Assessment != "mixed" || !f.WeakCondition {
		t.Fatal("debilitated Karak lost qualification", f)
	}
	if f := readingFinding(r, r.Chart.Planets[2], []int{9}, "education", ""); f.Assessment != "context" || f.Role != "unlisted" {
		t.Fatal("friendly node acquired a role", f)
	}
	start := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	end := start.AddDate(1, 0, 0)
	boundary := start.AddDate(0, 6, 0)
	r.Dasha = &swisseph.Vimshottari{AsOf: boundary.Add(-time.Nanosecond), CurrentLord: "Saturn", CurrentSubLord: "Sun", Periods: []swisseph.DashaPeriod{{Lord: "Saturn", Start: start, End: end, Antardashas: []swisseph.DashaPeriod{{Lord: "Sun", Start: start, End: boundary}}}}}
	if len(activeReadingPeriods(r)) != 2 {
		t.Fatal("valid period suppressed")
	}
	r.Dasha.AsOf = boundary
	if len(activeReadingPeriods(r)) != 0 {
		t.Fatal("expired sub-period retained")
	}
	r.Dasha.AsOf = boundary.Add(-time.Nanosecond)
	r.Dasha.Periods[0].Antardashas[0].Start = time.Time{}
	if len(activeReadingPeriods(r)) != 0 {
		t.Fatal("missing period start accepted")
	}
}

// TestReadingSectionCoverage protects exact reconstruction of all planet/house sections and rejects altered source layouts.
func TestReadingSectionCoverage(t *testing.T) {
	count := 0
	for _, planet := range []string{"सूर्य", "चंद्रमा", "मंगल", "बुध", "गुरु", "शुक्र", "शनि", "राहु", "केतु"} {
		for _, entry := range gurujitext.Lookup("भावफल", planet) {
			if entry.House == 0 {
				continue
			}
			parts := readingParts(entry)
			var text strings.Builder
			for _, part := range parts {
				text.WriteString(part.Text)
			}
			if text.String() != entry.Text {
				t.Fatal("lossy source section", entry.Title)
			}
			entry.Text += "changed"
			if len(readingParts(entry)) != 0 {
				t.Fatal("stale source accepted")
			}
			count++
		}
	}
	if count != 108 {
		t.Fatal("missing source layouts", count)
	}
}
