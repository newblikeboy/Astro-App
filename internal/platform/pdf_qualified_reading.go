package platform

import "strings"

// qualifiedPDFParagraphs presents the same selected source prose as the browser, excluding internal decision explanations.
func (l pdfLocale) qualifiedPDFParagraphs(r *Report, topic SourceReadingTopic) []string {
	if len(topic.Findings) == 0 && len(topic.HouseReadings) == 0 && len(topic.BirthReadings) == 0 {
		return []string{l.text("इस विषय का फलादेश उपलब्ध नहीं है।")}
	}
	out := []string{}
	for _, excerpt := range topic.BirthReadings {
		entry := r.SourceReadings[excerpt.Reference]
		out = append(out, l.gurujiWording(birthReadingNames[entry.Category])+" · "+l.text(entry.Key))
		for _, part := range excerpt.Parts {
			out = append(out, part.Text)
		}
	}
	if topic.Category == "dasha" {
		out = append(out, l.text("भावफल"))
	}
	for _, f := range topic.Findings {
		title := l.text(f.Planet)
		if f.PeriodLevel != "" {
			levels := []string{}
			for _, level := range strings.Split(f.PeriodLevel, " / ") {
				levels = append(levels, l.text(level))
			}
			title = strings.Join(levels, " / ") + " · " + title
		}
		out = append(out, title)
		for _, excerpt := range f.Excerpts {
			for _, part := range excerpt.Parts {
				out = append(out, part.Text)
			}
		}
	}
	if topic.Category == "dasha" && len(topic.HouseReadings) > 0 {
		out = append(out, l.text("ग्रहों का फल"))
	}
	for _, excerpt := range topic.HouseReadings {
		for _, part := range excerpt.Parts {
			out = append(out, part.Text)
		}
	}
	return out
}
