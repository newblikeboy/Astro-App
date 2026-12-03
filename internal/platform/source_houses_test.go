package platform

import (
	"astroapp/backend/internal/swisseph"
	"bytes"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

// TestSourceHouseRoutes distinguishes occupied, empty and unresolved houses while preserving the saved snapshot.
func TestSourceHouseRoutes(t *testing.T) {
	r := &Report{Chart: &swisseph.Kundali{Lagna: swisseph.ZodiacPosition{RashiNumber: 1}, Planets: []swisseph.Graha{
		{Name: "Sun", House: 7}, {Name: "Moon", House: 3}, {Name: "Mars", House: 3}, {Name: "Venus", House: 5},
	}}}
	before, _ := json.Marshal(r)
	routes := sourceHouseRoutes(r)
	if len(routes) != 12 {
		t.Fatal("missing house routes")
	}
	// Fourth is empty: use only its ruler Moon in the third, not Mars sharing the third.
	fourth := routes[3]
	if fourth.Lord != "Moon" || fourth.LordHouse != 3 || fourth.ReadingHouse != 3 || len(fourth.Planets) != 1 || fourth.Planets[0] != "Moon" {
		t.Fatal("wrong empty-house route", fourth)
	}
	// Seventh has Sun: retain that placement instead of substituting its ruler Venus in the fifth.
	seventh := routes[6]
	if seventh.ReadingHouse != 7 || len(seventh.Occupants) != 1 || seventh.Planets[0] != "Sun" {
		t.Fatal("occupied house not retained", seventh)
	}
	// Ninth's Jupiter is absent: never invent a location or follow a chain of lords.
	if routes[8].ReadingHouse != 0 || len(routes[8].Planets) != 0 {
		t.Fatal("missing ruler invented a reading")
	}
	view := sourceOnlyReport(r)
	if len(view.SourceHouseRoutes) != 12 || view.SourceReadingVersion != sourceReadingVersion {
		t.Fatal("saved presentation omitted routing")
	}
	after, _ := json.Marshal(r)
	if !bytes.Equal(before, after) {
		t.Fatal("saved snapshot mutated")
	}
	r.Birth.Unknown = true
	if len(sourceHouseRoutes(r)) != 0 {
		t.Fatal("unknown time invented house routes")
	}
}

// TestPDFReadingOrderAndPlanetLabels checks source-document order, conditional coverage and the enriched natal table labels.
func TestPDFReadingOrderAndPlanetLabels(t *testing.T) {
	start, end := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	r := &Report{Chart: &swisseph.Kundali{Lagna: swisseph.ZodiacPosition{RashiNumber: 1}, Planets: []swisseph.Graha{{Name: "Moon", House: 3, ZodiacPosition: swisseph.ZodiacPosition{RashiNumber: 3}}, {Name: "Venus", House: 7, ZodiacPosition: swisseph.ZodiacPosition{RashiNumber: 7}}}}, Dasha: &swisseph.Vimshottari{CurrentLord: "Moon", CurrentSubLord: "Venus", AsOf: start.AddDate(0, 6, 0), Periods: []swisseph.DashaPeriod{{Lord: "Moon", Start: start, End: end, Antardashas: []swisseph.DashaPeriod{{Lord: "Venus", Start: start, End: end}}}}}}
	l := pdfLocale{"hi"}
	book := l.book(r, time.UTC, nil)
	view := sourceOnlyReport(r)
	topic := readingTestTopic(t, view, "dasha")
	if len(topic.Findings) != 2 || len(topic.HouseReadings) != 2 {
		t.Fatal("missing qualified active-ruler sources", topic)
	}
	note := book.Periods.Blocks[len(book.Periods.Blocks)-1].Note
	if strings.Index(note, "भावफल") < 0 || strings.Index(note, "ग्रहों का फल") <= strings.Index(note, "भावफल") {
		t.Fatal("Dasha PDF reversed source order")
	}
	if len(view.SourceHouseRoutes) != 12 {
		t.Fatal("backend omitted house category routes")
	}
	for _, want := range []string{"उच्च राशि", "स्वराशि", "बुध"} {
		if !strings.Contains(l.planetSignStatus("Mercury", 6), want) {
			t.Errorf("missing natal label %s", want)
		}
	}
	for _, name := range []string{"Rahu", "Ketu"} {
		for _, tc := range []struct {
			sign int
			want string
		}{{7, "मित्र राशि"}, {5, "शत्रु राशि"}, {1, "सम राशि"}} {
			if !strings.Contains(l.planetSignStatus(name, tc.sign), tc.want) {
				t.Fatalf("missing approved node friendship: %s/sign %d", name, tc.sign)
			}
		}
	}
	if status := l.planetSignStatus("Rahu", 2); !strings.Contains(status, "उच्च राशि") || !strings.Contains(status, "मित्र राशि") {
		t.Fatal("node friendship replaced board dignity", status)
	}
	if status := (pdfLocale{"en"}).planetSignStatus("Ketu", 8); !strings.Contains(status, "Exaltation sign") || !strings.Contains(status, "Neutral sign") {
		t.Fatal("English PDF lost node dignity/relationship", status)
	}
}

// TestSavedNodeSignLabels refreshes legacy node labels without altering saved charts or analysis slices.
func TestSavedNodeSignLabels(t *testing.T) {
	r := &Report{Chart: &swisseph.Kundali{Lagna: swisseph.ZodiacPosition{RashiNumber: 1}, Planets: []swisseph.Graha{{Name: "Rahu", House: 7, ZodiacPosition: swisseph.ZodiacPosition{RashiNumber: 7}}, {Name: "Ketu", House: 1, ZodiacPosition: swisseph.ZodiacPosition{RashiNumber: 1}}}}, Details: &KundliExpansion{Analysis: swisseph.PlanetAnalysis{Conditions: []swisseph.PlanetCondition{{Name: "Rahu", Dignity: "Not assigned"}, {Name: "Ketu", Dignity: "Not assigned"}}}}}
	before, _ := json.Marshal(r)
	view := sourceOnlyReport(r)
	if view.Details.Analysis.Conditions[0].Dignity != "Friend sign" || view.Details.Analysis.Conditions[1].Dignity != "Neutral sign" {
		t.Fatal("saved node labels not refreshed")
	}
	after, _ := json.Marshal(r)
	if !bytes.Equal(before, after) {
		t.Fatal("saved node label refresh mutated its snapshot")
	}
	if view.SourceReadingVersion != sourceReadingVersion || view.SourceReadingVersion == "guruji-house-routing-2026-12-03-v1" {
		t.Fatal("legacy cached PDFs not invalidated")
	}
}

// TestSourceReadingOrder protects the requested birth-factor order before any house/planet content.
func TestSourceReadingOrder(t *testing.T) {
	r := &Report{Chart: &swisseph.Kundali{Lagna: swisseph.ZodiacPosition{RashiNumber: 1}, Planets: []swisseph.Graha{{Name: "Sun", House: 1}, {Name: "Moon", House: 2, ZodiacPosition: swisseph.ZodiacPosition{RashiNumber: 2, NakshatraNumber: 4}}}}, Details: &KundliExpansion{Birth: swisseph.BirthDetails{HinduWeekday: 1, Limbs: []swisseph.PanchangPeriod{{Number: 1}}}}}
	entries := sourceReadings(r)
	for i, want := range []string{"लग्न", "राशिफल", "नक्षत्र", "वारफल", "तिथिफल"} {
		if entries[i].Category != want {
			t.Fatalf("position %d: %s, want %s", i, entries[i].Category, want)
		}
	}
	houseReferenceSeen := false
	for _, entry := range entries {
		if entry.Category == "ग्रहों का फला देश" {
			houseReferenceSeen = true
		}
		if entry.Category == "भावफल" && houseReferenceSeen {
			t.Fatal("Bhavphal followed Grahon ka Faladesh")
		}
	}
}
