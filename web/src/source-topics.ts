import type { Report, SourcePassage } from "./types";
import { sourceTextFingerprint } from "./SourcePassageText";

export const readingTopics = [
  { id: "general", name: "General", title: { hi: "सामान्य फलादेश", en: "General reading" } },
  { id: "personality", name: "Personality", title: { hi: "आपका स्वभाव", en: "Your nature" } },
  { id: "education", name: "Education", title: { hi: "पढ़ाई और सीखना", en: "Learning & direction" } },
  { id: "career", name: "Career", title: { hi: "काम और करियर", en: "Work & career" } },
  { id: "finance", name: "Finance", title: { hi: "पैसे और बचत", en: "Money & resources" } },
  { id: "relationships", name: "Relationships", title: { hi: "प्यार और साझेदारी", en: "Love & partnership" } },
  { id: "family", name: "Family", title: { hi: "घर और परिवार", en: "Home & family" } },
  { id: "wellbeing", name: "Wellbeing", title: { hi: "रोज की आदतें और आराम", en: "Balance & routine" } },
  { id: "dasha", name: "Dasha", title: { hi: "दशा का फलादेश", en: "Dasha reading" } },
];
type Part = { start: number; end: number; kind: string; text: string };
export type TopicExcerpt = { entry: SourcePassage; identity: string; parts: Part[] };
export const sourceGroupLabels: Record<string, {hi:string;en:string}> = {
  "लग्न": {hi:"लग्न फल",en:"Lagna reading"}, "राशिफल": {hi:"राशि फल",en:"Rashi reading"},
  "नक्षत्र": {hi:"नक्षत्र फल",en:"Nakshatra reading"}, "वारफल": {hi:"वार फल",en:"Weekday reading"}, "तिथिफल": {hi:"तिथि फल",en:"Tithi reading"},
  "भावफल": {hi:"भावफल",en:"Bhavphal"}, "ग्रहों का फला देश": {hi:"ग्रहों का फल",en:"Graha reading"}, "उपाय": {hi:"उपाय",en:"Remedies"},
};

/** sourceTopicExcerpts renders only server-selected General introductions and rejects changed source ranges. */
export function sourceTopicExcerpts(report: Report, category: string): TopicExcerpt[] {
  if (category !== "general") return [];
  return (report.source_interpretation?.general_readings || []).flatMap(excerpt => {
    const entry=report.source_readings?.[excerpt.reference];
    if(!entry||!excerpt.parts.length||excerpt.parts.some(part=>entry.text.slice(part.start,part.end)!==part.text))return [];
    const identity = `${entry.category}:${entry.key}:${entry.pages[0]}:${entry.pages[1]}:${sourceTextFingerprint(entry.text)}`;
    return [{ entry, identity, parts:excerpt.parts }];
  });
}
