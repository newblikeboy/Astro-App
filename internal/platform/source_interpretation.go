package platform

import (
	"astroapp/backend/internal/gurujitext"
	"astroapp/backend/internal/swisseph"
	_ "embed"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"unicode/utf16"
)

//go:embed data/guruji-lagna-roles.json
var readingRolesJSON []byte

//go:embed data/guruji-reading-sections.json
var readingSectionsJSON []byte

type readingRole struct {
	Lagna int      `json:"lagna"`
	Karak []string `json:"karak"`
	Marak []string `json:"marak"`
	Sam   []string `json:"sam"`
}

type readingSection struct {
	Source int               `json:"source"`
	SHA256 string            `json:"sha256"`
	Parts  []json.RawMessage `json:"parts"`
}

var readingRoles = func() []readingRole {
	var data struct {
		Records []readingRole `json:"records"`
	}
	if err := json.Unmarshal(readingRolesJSON, &data); err != nil {
		panic(err)
	}
	return data.Records
}()
var readingSections = func() map[string]readingSection {
	var data map[string]readingSection
	if err := json.Unmarshal(readingSectionsJSON, &data); err != nil {
		panic(err)
	}
	return data
}()

var readingPlanetHindi = map[string]string{"Sun": "सूर्य", "Moon": "चंद्रमा", "Mars": "मंगल", "Mercury": "बुध", "Jupiter": "गुरु", "Venus": "शुक्र", "Saturn": "शनि", "Rahu": "राहु", "Ketu": "केतु"}
var readingTopicNames = map[string]GurujiWording{
	"personality": {"स्वभाव और व्यक्तित्व", "Personality"}, "education": {"शिक्षा", "Education"}, "career": {"काम और करियर", "Work and career"}, "finance": {"धन और संसाधन", "Money and resources"}, "relationships": {"संबंध और साझेदारी", "Relationships"}, "family": {"घर और परिवार", "Home and family"}, "wellbeing": {"स्वास्थ्य और संतुलन", "Wellbeing"}, "dasha": {"चालू दशा", "Current Dasha"},
}

// Principal subject houses are read first; the supplied category membership itself remains unchanged.
var readingHousePriority = map[string][]int{"personality": {1, 3}, "education": {5, 4, 9}, "career": {10, 6, 7, 3}, "finance": {2, 11, 5, 4, 8, 12}, "relationships": {7, 5, 11, 12}, "family": {4, 2, 5, 3, 6, 7, 10, 11}, "wellbeing": {6, 1, 4, 8, 12}}

type SourceReadingPart struct {
	Start       int    `json:"start"`
	End         int    `json:"end"`
	Kind        string `json:"kind"`
	Tone        string `json:"tone"`
	Text        string `json:"text"`
	Requirement string `json:"requirement,omitempty"`
}
type SourceReadingExcerpt struct {
	Reference int                 `json:"reference"`
	Parts     []SourceReadingPart `json:"parts"`
}
type SourceReadingFinding struct {
	Planet             string                 `json:"planet"`
	House              int                    `json:"house"`
	RelatedHouses      []int                  `json:"related_houses"`
	OwnedHouses        []int                  `json:"owned_houses"`
	Role               string                 `json:"role"`
	SignStatus         string                 `json:"sign_status"`
	Relationship       string                 `json:"relationship"`
	Assessment         string                 `json:"assessment"`
	Reasons            []GurujiWording        `json:"reasons"` // Internal audit evidence; never customer reading prose.
	Excerpts           []SourceReadingExcerpt `json:"excerpts"`
	PeriodLevel        string                 `json:"period_level,omitempty"`
	CapacitySupported  bool                   `json:"capacity_supported"`
	WeakCondition      bool                   `json:"weak_condition"`
	AfflictedCondition bool                   `json:"afflicted_condition"`
}
type SourceReadingTopic struct {
	Category      string                 `json:"category"`
	Assessment    string                 `json:"assessment"`
	Conclusion    GurujiWording          `json:"conclusion"` // Internal decision summary; readers show selected excerpts instead.
	Findings      []SourceReadingFinding `json:"findings"`
	HouseReadings []SourceReadingExcerpt `json:"house_readings"`
	BirthReadings []SourceReadingExcerpt `json:"birth_readings"`
	PeriodValid   bool                   `json:"period_valid,omitempty"`
}
type SourceInterpretation struct {
	Version         string                 `json:"version"`
	Topics          []SourceReadingTopic   `json:"topics"`
	GeneralReadings []SourceReadingExcerpt `json:"general_readings"`
}

// readingRoleFor uses Guruji's natal Lagna list without inventing a role for unlisted planets or nodes.
func readingRoleFor(lagna int, planet string) string {
	name := readingPlanetHindi[planet]
	if planet == "Moon" {
		name = "चन्द्र"
	}
	for _, row := range readingRoles {
		if row.Lagna != lagna {
			continue
		}
		for _, value := range row.Karak {
			if value == name {
				return "karak"
			}
		}
		for _, value := range row.Marak {
			if value == name {
				return "marak"
			}
		}
		for _, value := range row.Sam {
			if value == name {
				return "neutral"
			}
		}
	}
	return "unlisted"
}

// readingSignStatus keeps the handwritten board's dignity independent of natural friendship and natal role.
func readingSignStatus(planet string, sign int) string {
	for _, row := range gurujiGrahaSigns {
		if row.Planet != planet {
			continue
		}
		for _, n := range row.Exalted {
			if n == sign {
				return "exalted"
			}
		}
		for _, n := range row.Debilitated {
			if n == sign {
				return "debilitated"
			}
		}
	}
	if swisseph.SignLord(sign) == planet {
		return "own"
	}
	return "ordinary"
}

// readingFingerprint matches source identities over UTF-16 units, including supplementary Unicode characters.
func readingFingerprint(text string) string {
	hash := uint32(2166136261)
	for _, unit := range utf16.Encode([]rune(text)) {
		hash = (hash ^ uint32(unit)) * 16777619
	}
	return fmt.Sprintf("%08x", hash)
}

// readingIdentity identifies an unmodified canonical passage, including branches sharing a page range.
func readingIdentity(entry gurujitext.Reference) string {
	return fmt.Sprintf("%s:%s:%d:%d:%s", entry.Category, entry.Key, entry.Pages[0], entry.Pages[1], readingFingerprint(entry.Text))
}

// readingParts reconstructs verified original blocks; absent or mismatched layouts never become a whole-article fallback.
func readingParts(entry gurujitext.Reference) []SourceReadingPart {
	layout, ok := readingSections[readingIdentity(entry)]
	if !ok || layout.Source != entry.Source || layout.SHA256 != entry.SHA256 {
		return nil
	}
	units := utf16.Encode([]rune(entry.Text))
	out := []SourceReadingPart{}
	for _, raw := range layout.Parts {
		var row []json.RawMessage
		if json.Unmarshal(raw, &row) != nil || len(row) != 5 {
			return nil
		}
		var part SourceReadingPart
		if json.Unmarshal(row[0], &part.Start) != nil || json.Unmarshal(row[1], &part.End) != nil || json.Unmarshal(row[2], &part.Kind) != nil || json.Unmarshal(row[3], &part.Tone) != nil || part.Start < 0 || part.End > len(units) || part.End <= part.Start {
			return nil
		}
		part.Text = string(utf16.Decode(units[part.Start:part.End]))
		if json.Unmarshal(row[4], &part.Requirement) != nil {
			return nil
		}
		out = append(out, part)
	}
	return out
}

// readingTopicMatch prefers source paragraphs about the selected subject without rewriting their wording.
func readingTopicMatch(text, category string) bool {
	words := map[string][]string{"personality": {"स्वभाव", "व्यक्तित्व", "आत्मविश्वास", "साहस"}, "education": {"शिक्षा", "विद्या", "पढ़ाई", "ज्ञान", "सीख"}, "career": {"करियर", "कर्म", "नौकरी", "व्यवसाय", "पेशेवर", "कार्यक्षेत्र"}, "finance": {"धन", "आय", "आर्थिक", "लाभ", "संपत्ति", "खर्च"}, "relationships": {"विवाह", "प्रेम", "संबंध", "साझेदारी", "जीवनसाथी"}, "family": {"परिवार", "माता", "पिता", "संतान", "भाई", "बहन", "घरेलू"}, "wellbeing": {"स्वास्थ्य", "शरीर", "मानसिक", "आराम", "रोग", "चिंता"}}
	for _, word := range words[category] {
		if strings.Contains(text, word) {
			return true
		}
	}
	return false
}

// selectedReadingParts chooses conditional source sections by the finding, retaining exact words and topic-relevant paragraphs.
func selectedReadingParts(entry gurujitext.Reference, finding SourceReadingFinding, category string) []SourceReadingPart {
	parts := readingParts(entry)
	selected := map[int]bool{}
	allowed := map[string]bool{"context": true}
	switch finding.Assessment {
	case "supportive":
		allowed["supportive"] = true
	case "attention":
		allowed["attention"] = true
	case "mixed":
		allowed["supportive"], allowed["attention"] = true, true
	}
	for _, tone := range []string{"context", "supportive", "attention"} {
		if !allowed[tone] {
			continue
		}
		limit := 2
		if tone == "context" {
			limit = 1
		}
		candidates := []int{}
		for i, p := range parts {
			if p.Requirement == "review" || p.Requirement == "strong" && !finding.CapacitySupported || p.Requirement == "weak" && !finding.WeakCondition || p.Requirement == "afflicted" && !finding.AfflictedCondition {
				continue
			}
			if p.Tone == tone && p.Kind != "title" && p.Kind != "heading" && p.Kind != "subheading" && p.Kind != "space" && p.Kind != "divider" {
				candidates = append(candidates, i)
			}
		}
		sort.SliceStable(candidates, func(i, j int) bool {
			return readingTopicMatch(parts[candidates[i]].Text, category) && !readingTopicMatch(parts[candidates[j]].Text, category)
		})
		for _, i := range candidates {
			if limit == 0 {
				break
			}
			selected[i] = true
			limit--
		}
	}
	if len(selected) == 0 {
		return nil
	}
	out := []SourceReadingPart{}
	heading := -1
	for i, p := range parts {
		if p.Kind == "heading" || p.Kind == "subheading" {
			heading = i
		}
		if p.Kind == "title" {
			selected[i] = true
		}
		if selected[i] && heading >= 0 && allowed[parts[heading].Tone] {
			selected[heading] = true
		}
	}
	for i, p := range parts {
		if selected[i] {
			out = append(out, p)
		}
	}
	return out
}

// activeReadingPeriods validates both saved names against real nested intervals, never stale current_path labels.
func activeReadingPeriods(r *Report) []string {
	if r.Dasha == nil || r.Dasha.AsOf.IsZero() {
		return nil
	}
	at := r.Dasha.AsOf
	for _, major := range r.Dasha.Periods {
		if major.Start.IsZero() || major.End.IsZero() || !major.End.After(major.Start) || major.Lord != r.Dasha.CurrentLord || at.Before(major.Start) || !at.Before(major.End) {
			continue
		}
		for _, sub := range major.Antardashas {
			if !sub.Start.IsZero() && sub.End.After(sub.Start) && sub.Lord == r.Dasha.CurrentSubLord && !at.Before(sub.Start) && at.Before(sub.End) && !sub.Start.Before(major.Start) && !sub.End.After(major.End) {
				return []string{major.Lord, sub.Lord}
			}
		}
	}
	return nil
}

// readingFinding qualifies a selected actor using recorded role, dignity, combustion, strength and opposing same-house roles.
// Strength never converts Marak to Karak, and a limitation never asserts an event or an adverse outcome.
func readingFinding(r *Report, p swisseph.Graha, related []int, category string, periodLevel string) SourceReadingFinding {
	f := SourceReadingFinding{Planet: p.Name, House: p.House, RelatedHouses: related, OwnedHouses: []int{}, Role: readingRoleFor(r.Chart.Lagna.RashiNumber, p.Name), SignStatus: readingSignStatus(p.Name, p.RashiNumber), Relationship: swisseph.NaturalSignRelationship(p.Name, p.RashiNumber), Assessment: "context", Reasons: []GurujiWording{}, Excerpts: []SourceReadingExcerpt{}, PeriodLevel: periodLevel}
	name := readingPlanetHindi[p.Name]
	roleHi, roleEn := map[string]string{"karak": "कारक", "marak": "मारक", "neutral": "सम", "unlisted": "सूची में अनिर्दिष्ट"}[f.Role], map[string]string{"karak": "Karak", "marak": "Marak", "neutral": "neutral", "unlisted": "unlisted"}[f.Role]
	f.Reasons = append(f.Reasons, GurujiWording{fmt.Sprintf("इस लग्न में %s की भूमिका %s है। जन्मस्थिति भाव %d में है।", name, roleHi, p.House), fmt.Sprintf("%s is %s for the natal Lagna and occupies house %d.", p.Name, roleEn, p.House)})
	for house := 1; house <= 12; house++ {
		if swisseph.SignLord((r.Chart.Lagna.RashiNumber+house-2)%12+1) == p.Name {
			f.OwnedHouses = append(f.OwnedHouses, house)
		}
	}
	for _, route := range r.SourceHouseRoutes {
		for _, house := range related {
			if route.House == house && len(route.Occupants) == 0 {
				f.Reasons = append(f.Reasons, GurujiWording{fmt.Sprintf("भाव %d खाली है; उसके स्वामी %s के भाव %d में होने से यह संबंध लिया गया है।", house, name, p.House), fmt.Sprintf("House %d is empty; its lord %s is in natal house %d.", house, p.Name, p.House)})
			}
		}
	}
	limited := false
	statusHi := map[string]string{"exalted": "उच्च राशि", "debilitated": "नीच राशि", "own": "स्वराशि", "ordinary": "अन्य राशि"}[f.SignStatus]
	relHi := map[string]string{"Own sign": "स्वराशि", "Friend sign": "मित्र राशि", "Enemy sign": "शत्रु राशि", "Neutral sign": "सम राशि", "Not assigned": "अनिर्दिष्ट संबंध"}[f.Relationship]
	if f.SignStatus == "ordinary" {
		statusHi = relHi
	}
	statusEn := map[string]string{"exalted": "Exaltation sign", "debilitated": "Debilitation sign", "own": "Own sign", "ordinary": f.Relationship}[f.SignStatus]
	f.Reasons = append(f.Reasons, GurujiWording{fmt.Sprintf("राशि स्थिति: %s; राशि स्वामी से संबंध: %s।", statusHi, relHi), fmt.Sprintf("Sign status: %s; sign-lord relationship: %s.", statusEn, f.Relationship)})
	if f.SignStatus == "debilitated" || f.Relationship == "Enemy sign" {
		limited = true
		f.AfflictedCondition = true
		if f.SignStatus == "debilitated" {
			f.WeakCondition = true
		}
		f.Reasons = append(f.Reasons, GurujiWording{"नीच/शत्रु राशि क्षमता की सीमा है; इससे लग्न की कारक/मारक भूमिका नहीं बदली गई है।", "Debilitation or an enemy sign qualifies capacity without changing the natal Karak/Marak role."})
	}
	if r.Details != nil {
		if qualifications := r.Details.Qualifications; qualifications != nil {
			for _, row := range qualifications.Neechabhanga {
				if row.Planet == p.Name && row.Debilitated && row.Cancelled {
					f.Reasons = append(f.Reasons, GurujiWording{name + " के लिए नीचभंग की गणितीय स्थिति भी दर्ज है; नीच राशि को अकेले अंतिम निष्कर्ष नहीं बनाया गया है।", p.Name + " also has a recorded Neechabhanga condition, so debilitation alone is not treated as the final outcome."})
				}
			}
		}
		for _, c := range r.Details.Analysis.Conditions {
			if c.Name == p.Name && c.Combust != nil && *c.Combust {
				limited = true
				f.WeakCondition, f.AfflictedCondition = true, true
				f.Reasons = append(f.Reasons, GurujiWording{name + " अस्त है; कारक भूमिका होने पर भी इसके सहयोग को बिना सीमा का नहीं माना गया है।", p.Name + " is combust; a Karak role is therefore qualified rather than treated as unconditionally supportive."})
			}
		}
		if bala := r.Details.Shadbala; bala != nil {
			for _, row := range bala.Planets {
				if row.Planet == p.Name && row.MeetsRequirement {
					f.CapacitySupported = true
				}
				if row.Planet == p.Name && !row.MeetsRequirement {
					limited = true
					f.WeakCondition, f.AfflictedCondition = true, true
					f.Reasons = append(f.Reasons, GurujiWording{name + " का गणितीय ग्रहबल घोषित न्यूनतम मान से कम है; यह क्षमता की सीमा है, किसी घटना का प्रमाण नहीं।", p.Name + " is below the declared Shadbala requirement; this qualifies capacity without predicting an event."})
				}
			}
		}
		aspectCount := 0
		for _, aspect := range r.Details.Analysis.Aspects {
			if aspect.Planet != p.Name && aspect.Sign == p.RashiNumber && aspectCount < 2 {
				role := readingRoleFor(r.Chart.Lagna.RashiNumber, aspect.Planet)
				if role == "karak" || role == "marak" {
					roleHi := "कारक"
					if role == "marak" {
						roleHi = "मारक"
						f.AfflictedCondition = true
						if f.Role == "karak" {
							limited = true
						}
					}
					f.Reasons = append(f.Reasons, GurujiWording{fmt.Sprintf("इस भाव पर %s %s की दृष्टि भी है; इसे ग्रह की अपनी भूमिका के साथ पढ़ा गया है।", roleHi, readingPlanetHindi[aspect.Planet]), fmt.Sprintf("%s %s also aspects this natal sign; it is retained alongside the actor's own role.", role, aspect.Planet)})
					aspectCount++
				}
			}
		}
	}
	for _, peer := range r.Chart.Planets {
		if peer.Name != p.Name && peer.House == p.House && f.Role == "karak" && readingRoleFor(r.Chart.Lagna.RashiNumber, peer.Name) == "marak" {
			limited = true
			f.AfflictedCondition = true
			f.Reasons = append(f.Reasons, GurujiWording{fmt.Sprintf("इसी भाव में मारक %s भी है; इसलिए %s के सहायक पक्ष के साथ विरोधी प्रभाव भी रखा गया है।", readingPlanetHindi[peer.Name], name), fmt.Sprintf("Marak %s shares this natal house, so %s's supportive role is qualified by opposing context.", peer.Name, p.Name)})
		}
	}
	if f.WeakCondition || f.Relationship == "Enemy sign" {
		f.CapacitySupported = false
	}
	if f.Role == "karak" {
		f.Assessment = "supportive"
		if limited {
			f.Assessment = "mixed"
		}
	} else if f.Role == "marak" {
		f.Assessment = "attention"
		f.Reasons = append(f.Reasons, GurujiWording{"मित्र, स्व या उच्च राशि में होने से मारक भूमिका कारक नहीं बनी है; सावधानी वाला पक्ष किसी निश्चित हानि का दावा नहीं है।", "A friendly, own or exalted sign does not change Marak into Karak; attention is not a claim of certain harm."})
	} else {
		f.Reasons = append(f.Reasons, GurujiWording{"केवल राशि की मित्रता से अनिर्दिष्ट/सम भूमिका को शुभ या अशुभ फल में नहीं बदला गया है।", "Sign friendship alone does not supply an outcome direction for a neutral or unlisted role."})
	}
	for i, e := range r.SourceReadings {
		if e.Category == "भावफल" && e.Key == name && e.House == p.House {
			parts := selectedReadingParts(e, f, category)
			if len(parts) > 0 {
				f.Excerpts = append(f.Excerpts, SourceReadingExcerpt{Reference: i, Parts: parts})
			}
		}
	}
	return f
}

// combinedReadingAssessment retains opposing qualifications instead of subtracting scores or promising a single outcome.
func combinedReadingAssessment(findings []SourceReadingFinding) string {
	support, attention := false, false
	for _, f := range findings {
		support = support || f.Assessment == "supportive" || f.Assessment == "mixed"
		attention = attention || f.Assessment == "attention" || f.Assessment == "mixed"
	}
	if support && attention {
		return "mixed"
	}
	if support {
		return "supportive"
	}
	if attention {
		return "attention"
	}
	return "context"
}

// interpretedSourceReadings makes the server authoritative for scoped, source-backed readings shared by browser and PDF.
func interpretedSourceReadings(r *Report) *SourceInterpretation {
	if r == nil || r.Birth.Unknown || r.Chart == nil || r.Chart.Lagna.RashiNumber < 1 || r.Chart.Lagna.RashiNumber > 12 {
		return nil
	}
	out := &SourceInterpretation{Version: sourceReadingVersion, Topics: []SourceReadingTopic{}, GeneralReadings: birthReadingExcerpts(r, "general")}
	for _, category := range []string{"personality", "education", "career", "finance", "relationships", "family", "wellbeing", "dasha"} {
		topic := SourceReadingTopic{Category: category, Findings: []SourceReadingFinding{}, HouseReadings: []SourceReadingExcerpt{}, BirthReadings: birthReadingExcerpts(r, category)}
		related := map[string][]int{}
		order := []string{}
		levels := map[string]string{}
		if category == "dasha" {
			lords := activeReadingPeriods(r)
			topic.PeriodValid = len(lords) == 2
			for i, name := range lords {
				if _, seen := related[name]; !seen {
					order = append(order, name)
				}
				related[name] = []int{}
				level := []string{"महादशा", "अंतर्दशा"}[i]
				if levels[name] != "" {
					levels[name] += " / " + level
				} else {
					levels[name] = level
				}
			}
		} else {
			for _, house := range readingHousePriority[category] {
				for _, route := range r.SourceHouseRoutes {
					if route.House != house {
						continue
					}
					for _, name := range route.Planets {
						if _, seen := related[name]; !seen {
							order = append(order, name)
						}
						related[name] = append(related[name], house)
					}
				}
			}
		}
		for _, name := range order {
			for _, p := range r.Chart.Planets {
				if p.Name == name && p.House >= 1 && p.House <= 12 {
					topic.Findings = append(topic.Findings, readingFinding(r, p, related[name], category, levels[name]))
					break
				}
			}
		}
		topic.Assessment = combinedReadingAssessment(topic.Findings)
		name := readingTopicNames[category]
		conclusions := map[string]GurujiWording{"supportive": {"सहयोग का पक्ष प्रमुख है।", "Support is prominent."}, "attention": {"सावधानी वाला पक्ष प्रमुख है।", "Attention is prominent."}, "mixed": {"सहयोग और सीमाएँ दोनों हैं।", "Support and limitations both apply."}, "context": {"भूमिका उपलब्ध न होने पर एकतरफा फल नहीं चुना गया है।", "An unlisted or neutral role does not establish an outcome direction."}}
		topic.Conclusion = GurujiWording{name.Hindi + ": " + conclusions[topic.Assessment].Hindi, name.English + ": " + conclusions[topic.Assessment].English}
		for i, finding := range topic.Findings {
			if i >= 3 {
				break
			}
			topic.Conclusion.Hindi += " " + finding.Reasons[0].Hindi
			topic.Conclusion.English += " " + finding.Reasons[0].English
			for _, reason := range finding.Reasons {
				if strings.Contains(reason.Hindi, "अस्त है") || strings.Contains(reason.Hindi, "इसी भाव में मारक") {
					topic.Conclusion.Hindi += " " + reason.Hindi
					topic.Conclusion.English += " " + reason.English
					break
				}
			}
		}
		if category == "dasha" && !topic.PeriodValid {
			topic.Conclusion = GurujiWording{"सुरक्षित दशा की तारीखों से चालू महादशा और अंतर्दशा की पुष्टि उपलब्ध नहीं है; इसलिए वर्तमान समय का फल नहीं चुना गया है।", "Saved period intervals do not validate a current major/sub-period pair, so no current-period reading is selected."}
		}
		if category != "dasha" {
			out.Topics = append(out.Topics, topic)
			continue
		}
		// A short unconditional house branch is used only when every selected actor in that house agrees.
		seenHouses := map[int]bool{}
		for _, f := range topic.Findings {
			if seenHouses[f.House] {
				continue
			}
			seenHouses[f.House] = true
			actors := []SourceReadingFinding{}
			hasContext := false
			for _, other := range topic.Findings {
				if other.House == f.House {
					actors = append(actors, other)
					hasContext = hasContext || other.Assessment == "context"
				}
			}
			state := combinedReadingAssessment(actors)
			if hasContext || state == "mixed" || state == "context" {
				continue
			}
			condition := "सकारात्मक"
			if state == "attention" {
				condition = "नकारात्मक"
			}
			for i, e := range r.SourceReadings {
				if e.Category == "ग्रहों का फला देश" && e.Key == fmt.Sprint(f.House) && (e.Condition == condition || condition == "नकारात्मक" && e.Condition == "नाकारात्मक") {
					topic.HouseReadings = append(topic.HouseReadings, SourceReadingExcerpt{Reference: i, Parts: []SourceReadingPart{{Start: 0, End: len(utf16.Encode([]rune(e.Text))), Kind: "paragraph", Tone: state, Text: e.Text}}})
				}
			}
		}
		out.Topics = append(out.Topics, topic)
	}
	return out
}
