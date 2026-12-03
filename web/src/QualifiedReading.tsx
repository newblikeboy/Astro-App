import type { Report, SourceReadingExcerpt, SourceReadingTopic } from "./types";
import { t, useLanguage } from "./i18n";
import { hindiPlanets } from "./Chart";
import { SourceInline, sourceTextFingerprint } from "./SourcePassageText";
import { sourceGroupLabels } from "./source-topics";

/** QualifiedSource prints only server-selected exact source ranges; stale or rewritten ranges fail closed. */
function QualifiedSource({report, excerpt}:{report:Report;excerpt:SourceReadingExcerpt}) {
  const entry=report.source_readings?.[excerpt.reference];
  if(!entry||!excerpt.parts.length||excerpt.parts.some(part=>entry.text.slice(part.start,part.end)!==part.text))return null;
  const identity=`${entry.category}:${entry.key}:${entry.pages[0]}:${entry.pages[1]}:${sourceTextFingerprint(entry.text)}`;
  return <div className="guruji-topic-excerpt" data-source-id={identity} data-source-reference={excerpt.reference} data-source-category={entry.category} data-source-key={entry.key} lang="hi">
    {excerpt.parts.map(part=>["title","heading","subheading","subtitle"].includes(part.kind)?<h5 className="guruji-reading-source-heading" key={part.start} data-source-start={part.start} data-source-end={part.end}><SourceInline text={part.text} heading /></h5>:<p className="guruji-reading-paragraph" key={part.start} data-source-start={part.start} data-source-end={part.end} data-source-tone={part.tone}><SourceInline text={part.text}/></p>)}
  </div>;
}

/** QualifiedReading presents selected source prose while keeping decision summaries and reasons internal. */
export default function QualifiedReading({report,topic}:{report:Report;topic:SourceReadingTopic}) {
  const {language}=useLanguage();
  const birthReadings=topic.birth_readings||[];
  if(!topic.findings.length&&!topic.house_readings.length&&!birthReadings.length)return <p>{language==="hi"?"इस विषय का फलादेश उपलब्ध नहीं है।":"A reading for this subject is unavailable."}</p>;
  return <div className="guruji-qualified-reading" data-reading-assessment={topic.assessment}>
    {birthReadings.map(excerpt=>{
      const entry=report.source_readings?.[excerpt.reference];
      if(!entry)return null;
      return <section className="guruji-birth-reading" key={excerpt.reference}><h4 className="guruji-source-group">{sourceGroupLabels[entry.category]?.[language]||entry.category} · {t(entry.key)}</h4><div className="guruji-reading-prose"><QualifiedSource report={report} excerpt={excerpt}/></div></section>;
    })}
    {topic.category==="dasha"&&<h4 className="guruji-source-group">{language==="hi"?"भावफल":"Bhavphal"}</h4>}
    {topic.findings.map(finding=><section className="guruji-actor-reading" key={finding.planet} data-reading-planet={finding.planet} data-actor-assessment={finding.assessment} data-actor-role={finding.role}>
      <header><h4>{finding.period_level && `${finding.period_level.split(" / ").map(level=>t(level)).join(" / ")} · `}{t(hindiPlanets[finding.planet]||finding.planet)}</h4></header>
      <div className="guruji-reading-prose">{finding.excerpts.map(excerpt=><QualifiedSource report={report} excerpt={excerpt} key={excerpt.reference}/>)}</div>
    </section>)}
    {topic.category==="dasha"&&topic.house_readings.length>0&&<h4 className="guruji-source-group">{language==="hi"?"ग्रहों का फल":"Graha reading"}</h4>}
    {topic.house_readings.map(excerpt=><QualifiedSource report={report} excerpt={excerpt} key={excerpt.reference}/>)}
  </div>;
}
