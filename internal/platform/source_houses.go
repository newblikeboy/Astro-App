package platform

import (
	"astroapp/backend/internal/swisseph"
	_ "embed"
	"encoding/json"
)

const sourceReadingVersion = "guruji-qualified-reading-2026-12-03-v5"

//go:embed data/guruji-house-topics.json
var sourceHouseGuideJSON []byte

var sourceHouseGuide = func() struct {
	Houses   map[string][]int `json:"houses"`
	Subjects []string         `json:"subjects"`
} {
	var guide struct {
		Houses   map[string][]int `json:"houses"`
		Subjects []string         `json:"subjects"`
	}
	if err := json.Unmarshal(sourceHouseGuideJSON, &guide); err != nil || len(guide.Subjects) != 12 {
		panic("invalid source house guide")
	}
	return guide
}()

type SourceHouseRoute struct {
	House        int      `json:"house"`
	Sign         int      `json:"sign"`
	Lord         string   `json:"lord"`
	LordHouse    int      `json:"lord_house"`
	Occupants    []string `json:"occupants"`
	Planets      []string `json:"planets"`
	ReadingHouse int      `json:"reading_house"`
}

// sourceHouseRoutes keeps occupied houses local and routes an empty house to its lord's actual natal house once.
// Missing lords remain unresolved; this never follows another house's lord recursively.
func sourceHouseRoutes(r *Report) []SourceHouseRoute {
	if r == nil || r.Birth.Unknown || r.Chart == nil || r.Chart.Lagna.RashiNumber < 1 || r.Chart.Lagna.RashiNumber > 12 {
		return nil
	}
	out := make([]SourceHouseRoute, 0, 12)
	for house := 1; house <= 12; house++ {
		sign := (r.Chart.Lagna.RashiNumber+house-2)%12 + 1
		route := SourceHouseRoute{House: house, Sign: sign, Lord: swisseph.SignLord(sign), Occupants: []string{}, Planets: []string{}}
		for _, planet := range r.Chart.Planets {
			if planet.Name == route.Lord && planet.House >= 1 && planet.House <= 12 {
				route.LordHouse = planet.House
			}
			if planet.House == house {
				route.Occupants = append(route.Occupants, planet.Name)
			}
		}
		if len(route.Occupants) > 0 {
			route.ReadingHouse = house
			route.Planets = append(route.Planets, route.Occupants...)
		} else if route.LordHouse > 0 {
			route.ReadingHouse = route.LordHouse
			route.Planets = append(route.Planets, route.Lord)
		}
		out = append(out, route)
	}
	return out
}
