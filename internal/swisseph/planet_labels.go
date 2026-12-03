package swisseph

import (
	_ "embed"
	"encoding/json"
)

//go:embed data/planet-labels.json
var planetLabelsJSON []byte

type planetLabelCatalog struct {
	Planets           []string          `json:"planets"`
	SignLords         []string          `json:"sign_lords"`
	NakshatraLords    []string          `json:"nakshatra_lords"`
	NaturalRelations  [7][7]int         `json:"natural_relations"`
	NodeSignRelations map[string][7]int `json:"node_sign_relations"`
}

var planetLabels = func() planetLabelCatalog {
	var labels planetLabelCatalog
	if err := json.Unmarshal(planetLabelsJSON, &labels); err != nil || len(labels.Planets) != 7 || len(labels.SignLords) != 12 || len(labels.NakshatraLords) != 9 || len(labels.NodeSignRelations) != 2 {
		panic("invalid planetary labels")
	}
	return labels
}()

// SignLord returns the classical ruler of a recorded sign; invalid signs have no inferred lord.
func SignLord(sign int) string {
	if sign < 1 || sign > 12 {
		return ""
	}
	return planetLabels.SignLords[sign-1]
}

// NakshatraLord names the Vimshottari ruler of a recorded birth star without rounding its longitude.
func NakshatraLord(number int) string {
	if number < 1 || number > 27 {
		return ""
	}
	return planetLabels.NakshatraLords[(number-1)%9]
}

// NaturalSignRelationship uses directional sign-lord friendship, including Guruji-approved Phaladeepika 2.35 for nodes.
func NaturalSignRelationship(planet string, sign int) string {
	lord := SignLord(sign)
	if lord == "" {
		return "Not assigned"
	}
	if planet == lord {
		return "Own sign"
	}
	if relations, ok := planetLabels.NodeSignRelations[planet]; ok {
		for to, ruler := range planetLabels.Planets {
			if ruler == lord {
				return relationName(relations[to]) + " sign"
			}
		}
	}
	for from, name := range planetLabels.Planets {
		if name != planet {
			continue
		}
		for to, ruler := range planetLabels.Planets {
			if ruler == lord {
				return relationName(naturalRelations[from][to]) + " sign"
			}
		}
	}
	return "Not assigned"
}
