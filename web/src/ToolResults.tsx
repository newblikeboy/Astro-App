import { ArrowRight, Eye, EyeOff, Flame, Moon, RotateCcw, Sunrise, Sunset } from "lucide-react";
import { useEffect, useState } from "react";
import { t, useLanguage } from "./i18n";
import AstroSymbol from "./AstroSymbol";
import ZodiacMark from "./ZodiacMark";
import EclipseArt from "./EclipseArt";
import PanchangDetails, { LunarFacts } from "./PanchangDetails";
import TimeRange from "./TimeRange";
import { minuteTimestamp } from "./time-display";
import { toolSign } from "./tool-page-data";
import type { ToolDay, ToolPlanet, ToolTransition } from "./tool-page-data";
import type { DailyPeriod } from "./panchang-types";
import type { EclipseEvent } from "./eclipse-summary";
import "./panchang.css";
import "./panchang-refresh.css";
import "./sky.css";

/** PlanetPositions presents one comparable row per recorded planet, reflowing into individual mobile cards. */
export function PlanetPositions({planets,at}:{planets:ToolPlanet[];at:string}){
  const {language}=useLanguage();
  return <section className="tool-result-card" aria-labelledby="planet-results-heading"><div className="tool-result-heading"><div><span className="tool-eyebrow">{t("Planet positions")}</span><h2 id="planet-results-heading">{t("नौ ग्रह, एक नज़र में")}</h2></div><time dateTime={at}>{minuteTimestamp(at,"Asia/Kolkata",language)}</time></div>
    <table className="tool-planet-table"><caption className="sr-only">{t("Planet positions")}</caption><thead><tr>{["ग्रह","Zodiac sign","Degree in sign","Nakshatra","Motion"].map(label=><th scope="col" key={label}>{t(label)}</th>)}</tr></thead><tbody>{planets.map(planet=><tr key={planet.name} data-planet={planet.name}>
      <th scope="row"><AstroSymbol name={planet.name}/><strong>{t(planet.name)}</strong></th>
      <td data-label={t("Zodiac sign")}><span className="tool-sign"><ZodiacMark sign={planet.rashi_number}/>{t(toolSign(planet.rashi))}</span></td>
      <td data-label={t("Degree in sign")}>{planet.degree_dms}</td>
      <td data-label={t("Nakshatra")}><strong>{t(planet.nakshatra)}</strong><small>{t("Pada")} {planet.pada}</small></td>
      <td data-label={t("Motion")}><span className={`tool-motion ${planet.retrograde?"is-retrograde":""}`}>{planet.retrograde?<RotateCcw size={12} aria-hidden="true"/>:<ArrowRight size={12} aria-hidden="true"/>}{t(planet.retrograde?"Retrograde":"Direct")}</span><small>{planet.longitude_speed_deg_per_day.toFixed(4)} {t("deg/day")}</small></td>
    </tr>)}</tbody></table>
  </section>;
}

/** PlanetTimeline groups exact native events by India-local month with distinct ingress, combustion and motion presentations. */
export function PlanetTimeline({events,kind,year}:{events:ToolTransition[];kind:string;year:number}){
  const {language}=useLanguage();const locale=language==="hi"?"hi-IN":"en-IN";
  const months=new Map<string,ToolTransition[]>();
  for(const event of events){const key=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit"}).format(new Date(event.at));months.set(key,[...(months.get(key)||[]),event]);}
  return <section className="tool-event-results" aria-labelledby="event-results-heading"><div className="tool-result-heading"><div><span className="tool-eyebrow">{year}</span><h2 id="event-results-heading">{t(kind==="transits"?"राशि परिवर्तन कैलेंडर":kind==="combustion"?"अस्त और उदय कैलेंडर":"वक्री और मार्गी कैलेंडर")}</h2></div><span className="tool-count">{events.length} {t("events in this year")}</span></div>
    {!events.length&&<div className="tool-empty"><h3>{t("इस चयन में कोई घटना नहीं है")}</h3><p>{t("दूसरा ग्रह या वर्ष चुनकर देखें।")}</p></div>}
    {[...months.entries()].map(([key,items])=><section className="tool-month" key={key}><h3>{new Intl.DateTimeFormat(locale,{timeZone:"Asia/Kolkata",month:"long",year:"numeric"}).format(new Date(items[0].at))}<span>{items.length}</span></h3><ol>{items.map((event,index)=><li key={`${event.planet}-${event.at}-${index}`} data-event-kind={event.kind}>
      <div className="tool-event-date"><strong>{new Intl.DateTimeFormat(locale,{timeZone:"Asia/Kolkata",day:"2-digit"}).format(new Date(event.at))}</strong><span>{new Intl.DateTimeFormat(locale,{timeZone:"Asia/Kolkata",weekday:"short"}).format(new Date(event.at))}</span></div>
      <AstroSymbol name={event.planet}/><div className="tool-event-copy"><h4>{t(event.planet)} <span>{t(event.kind)}</span></h4>{event.kind==="Sign ingress"?<p>{t(toolSign(event.from_sign))}<ArrowRight size={15} aria-label={t("to")}/>{t(toolSign(event.to_sign))}</p>:<p>{t(toolSign(event.to_sign))}</p>}<time dateTime={event.at}>{minuteTimestamp(event.at,"Asia/Kolkata",language)}</time></div>
      <span className={`tool-event-status ${event.kind==="Combustion begins"||event.kind==="Retrograde begins"?"is-attention":""}`}>{kind==="combustion"?<Flame size={14} aria-hidden="true"/>:<RotateCcw size={14} aria-hidden="true"/>}{t(kind==="combustion"?(event.kind==="Combustion begins"?"Combust":"Not combust"):(event.retrograde?"Retrograde":"Direct"))}</span>
    </li>)}</ol></section>)}
  </section>;
}

/** EclipseCalendar keeps global type, local visibility and local maximum separate in a city-specific annual card grid. */
export function EclipseCalendar({events,city,year}:{events:EclipseEvent[];city:string;year:number}){
  const {language}=useLanguage();
  return <section aria-labelledby="eclipse-results-heading"><div className="tool-result-heading"><div><span className="tool-eyebrow">{year}</span><h2 id="eclipse-results-heading">{t("ग्रहण कैलेंडर")}</h2></div><span className="tool-count">{events.length} {t("ग्रहण")}</span></div>
    {!events.length&&<div className="tool-empty"><h3>{t("इस चयन में कोई घटना नहीं है")}</h3><p>{t("दूसरा वर्ष चुनें या दृश्यता का फ़िल्टर बदलें।")}</p></div>}
    <div className="tool-eclipse-grid">{events.map(event=><article className={`tool-eclipse-card ${event.kind==="Lunar"?"is-lunar":""}`} key={`${event.kind}-${event.maximum}`} data-eclipse-kind={event.kind}>
      <EclipseArt kind={event.kind} type={event.type}/><div className="tool-eclipse-copy"><span className="tool-eyebrow">{t(event.kind==="Solar"?"Solar eclipse":"Lunar eclipse")}</span><h3>{new Intl.DateTimeFormat(language==="hi"?"hi-IN":"en-IN",{timeZone:"Asia/Kolkata",day:"numeric",month:"long",year:"numeric"}).format(new Date(event.maximum))}</h3>
        <dl><div><dt>{t("Worldwide type")}</dt><dd>{t(event.type)}</dd></div><div><dt>{t("वैश्विक अधिकतम")}</dt><dd><time dateTime={event.maximum}>{minuteTimestamp(event.maximum,"Asia/Kolkata",language)}</time></dd></div></dl>
        <p className={`tool-visibility ${event.visible?"is-visible":""}`}>{event.visible?<Eye size={16} aria-hidden="true"/>:<EyeOff size={16} aria-hidden="true"/>}{t(event.visible?"Visible from {v0}":"Not visible from {v0}",{v0:city})}</p>
        {event.visible&&event.local&&<p className="tool-local-eclipse">{t("Local eclipse type")}: {t(event.local.type)}<br/>{t("स्थानीय अधिकतम")}: <time dateTime={event.local.maximum}>{minuteTimestamp(event.local.maximum,"Asia/Kolkata",language)}</time></p>}
      </div>
    </article>)}</div>{events.length>0&&<p className="tool-footnote">{t("Eclipse illustrations are schematic.")}</p>}
  </section>;
}

/** PanchangDay displays dedicated limb cards or daylight/night timing columns without the former combined tab interface. */
export function PanchangDay({data,kind}:{data:ToolDay;kind:string}){
  const {language}=useLanguage();const locale=language==="hi"?"hi-IN":"en-IN";const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer);},[]);
  /** stamp preserves minute-only clocks and labels intervals that cross into another India-local date. */
  function stamp(value:string){
    const at=new Date(Math.round(Date.parse(value)/60000)*60000);
    const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(at);
    const date=["year","month","day"].map(key=>parts.find(part=>part.type===key)!.value).join("-");
    return new Intl.DateTimeFormat(locale,{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit"}).format(at)+(date!==data.date?" · "+new Intl.DateTimeFormat(locale,{timeZone:"Asia/Kolkata",day:"numeric",month:"short",...(date.slice(0,4)!==data.date.slice(0,4)?{year:"numeric"}: {})}).format(at):"");
  }
  /** rows retains every supplied interval, including explicit caution overlaps and after-midnight boundaries. */
  function rows(periods:DailyPeriod[]){return <ol className="tool-period-list">{periods.map((period,index)=><li key={index} aria-current={now>=Date.parse(period.start)&&now<Date.parse(period.end)?"time":undefined}><div className="tool-period-top"><AstroSymbol name={period.name}/><strong>{t(period.name)}</strong>{period.quality&&<span className={`tool-quality ${period.quality.toLowerCase()}`}>{t(period.quality)}</span>}</div><TimeRange start={period.start} end={period.end} format={stamp}/>{!!period.cautions?.length&&<p className="tool-period-cautions">{t("Overlaps / exceptions")}: {period.cautions.map(name=>t(name)).join(" · ")}</p>}</li>)}</ol>;}
  const limbs:[string,DailyPeriod[]][]=[["Tithi",data.tithi],["Nakshatra",data.nakshatra],["Yoga",data.yoga],["Karana",data.karana]];
  return <section className="tool-day-results" aria-labelledby="day-results-heading"><div className="tool-result-heading"><div><span className="tool-eyebrow">{t(kind==="panchang"?"The day's essentials":"Daily timings")}</span><h2 id="day-results-heading">{new Intl.DateTimeFormat(locale,{timeZone:"Asia/Kolkata",weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date(`${data.date}T12:00:00+05:30`))}</h2></div></div>
    <div className="tool-solar-strip"><span><Sunrise size={18} aria-hidden="true"/>{t("Sunrise")} <strong>{stamp(data.sunrise)}</strong></span><span><Sunset size={18} aria-hidden="true"/>{t("Sunset")} <strong>{stamp(data.sunset)}</strong></span></div>
    {kind==="panchang"?<><div className="tool-limb-grid">{limbs.map(([label,periods])=><section className="tool-limb-card" key={label}><h3><AstroSymbol name={label}/>{t(label)}</h3>{periods.map((period,index)=><div className="tool-limb-interval" key={index}><strong>{t(period.name)}</strong><TimeRange start={period.start} end={period.end} format={stamp}/></div>)}</section>)}</div>{data.details&&<details className="tool-panchang-details"><summary>{t("Explore the detailed Panchang")}</summary><LunarFacts details={data.details} stamp={stamp}/><PanchangDetails details={data.details} stamp={stamp}/></details>}</>
      :kind==="timings"?rows(data.timings):<div className="tool-day-night"><section><h3><Sunrise size={19} aria-hidden="true"/>{t("Daytime")}</h3>{rows(kind==="hora"?data.hora_day:data.choghadiya_day)}</section><section className="tool-night"><h3><Moon size={19} aria-hidden="true"/>{t("Night · until next sunrise")}</h3>{rows(kind==="hora"?data.hora_night:data.choghadiya_night)}</section></div>}
    {kind!=="panchang"&&<p className="tool-footnote">{t("All times are local to the selected place. Night timings show the next date after midnight. These general periods do not replace an event-specific Muhurat.")}</p>}
  </section>;
}
