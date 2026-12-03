package swisseph

import "testing"

// TestPlanetLabels checks star boundaries, directional friendships, own signs and the approved node relationships.
func TestPlanetLabels(t *testing.T) {
	for _, tc := range []struct {
		planet string
		sign   int
		want   string
	}{
		{"Moon", 3, "Friend sign"}, {"Mercury", 4, "Enemy sign"},
		{"Sun", 10, "Enemy sign"}, {"Saturn", 3, "Friend sign"},
		{"Jupiter", 10, "Neutral sign"}, {"Mercury", 6, "Own sign"},
		{"Sun", 5, "Own sign"}, {"Rahu", 2, "Friend sign"}, {"Ketu", 8, "Neutral sign"}, {"Sun", 0, "Not assigned"},
	} {
		if got := NaturalSignRelationship(tc.planet, tc.sign); got != tc.want {
			t.Errorf("%s/%d: %q, want %q", tc.planet, tc.sign, got, tc.want)
		}
	}
	for _, tc := range []struct {
		number int
		want   string
	}{{1, "Ketu"}, {9, "Mercury"}, {10, "Ketu"}, {18, "Mercury"}, {19, "Ketu"}, {27, "Mercury"}, {0, ""}, {28, ""}} {
		if got := NakshatraLord(tc.number); got != tc.want {
			t.Errorf("star %d: %s, want %s", tc.number, got, tc.want)
		}
	}
	if SignLord(1) != "Mars" || SignLord(12) != "Jupiter" || SignLord(13) != "" {
		t.Fatal("incorrect sign rulers")
	}
}

// TestApprovedNodeSignRelationships checks every sign against the user-approved rule and keeps node states/aspects separate.
func TestApprovedNodeSignRelationships(t *testing.T) {
	want := []string{"Neutral sign", "Friend sign", "Friend sign", "Enemy sign", "Enemy sign", "Friend sign", "Friend sign", "Neutral sign", "Enemy sign", "Friend sign", "Friend sign", "Enemy sign"}
	for sign, expected := range want {
		chart := Kundali{Lagna: ZodiacPosition{RashiNumber: 1}, Planets: []Graha{{Name: "Sun", ZodiacPosition: ZodiacPosition{RashiNumber: 1}}, {Name: "Rahu", ZodiacPosition: ZodiacPosition{RashiNumber: sign + 1}}, {Name: "Ketu", ZodiacPosition: ZodiacPosition{RashiNumber: sign + 1}}}}
		analysis := CalculatePlanetAnalysis(chart)
		for _, name := range []string{"Rahu", "Ketu"} {
			if got := NaturalSignRelationship(name, sign+1); got != expected {
				t.Errorf("%s/sign %d: %q, want %q", name, sign+1, got, expected)
			}
			for _, condition := range analysis.Conditions {
				if condition.Name == name && (condition.Dignity != expected || condition.Baladi != "Not assigned" || condition.Combust != nil) {
					t.Fatalf("incorrect node condition: %+v", condition)
				}
			}
			for _, aspect := range analysis.Aspects {
				if aspect.Planet == name {
					t.Fatal("sign friendship invented a node aspect")
				}
			}
		}
	}
	if NaturalSignRelationship("Unknown", 7) != "Not assigned" || NaturalSignRelationship("Rahu", 13) != "Not assigned" {
		t.Fatal("invalid planet/sign classified")
	}
}
