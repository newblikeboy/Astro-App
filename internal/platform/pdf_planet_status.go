package platform

import (
	"astroapp/backend/internal/swisseph"
	_ "embed"
	"encoding/json"
	"strings"
)

//go:embed data/guruji-graha-signs.json
var gurujiGrahaSignsJSON []byte

var gurujiGrahaSigns = func() []struct {
	Planet      string `json:"planet"`
	Exalted     []int  `json:"exalted_signs"`
	Debilitated []int  `json:"debilitated_signs"`
} {
	var data struct {
		Records []struct {
			Planet      string `json:"planet"`
			Exalted     []int  `json:"exalted_signs"`
			Debilitated []int  `json:"debilitated_signs"`
		} `json:"records"`
	}
	if err := json.Unmarshal(gurujiGrahaSignsJSON, &data); err != nil {
		panic(err)
	}
	return data.Records
}()

// planetSignStatus keeps Guruji's board dignity alongside the directional natural sign-lord relationship.
func (l pdfLocale) planetSignStatus(planet string, sign int) string {
	parts := []string{}
	for _, record := range gurujiGrahaSigns {
		if record.Planet != planet {
			continue
		}
		for _, number := range record.Exalted {
			if sign == number {
				parts = append(parts, l.text("Exaltation sign"))
			}
		}
		for _, number := range record.Debilitated {
			if sign == number {
				parts = append(parts, l.text("Debilitation sign"))
			}
		}
	}
	parts = append(parts, l.text(swisseph.NaturalSignRelationship(planet, sign)), l.text("राशि स्वामी")+": "+l.text(swisseph.SignLord(sign)))
	return strings.Join(parts, " · ")
}
