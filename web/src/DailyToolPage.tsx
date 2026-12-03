import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, LoaderCircle, MapPin } from "lucide-react";
import type { DailyTool } from "./daily-tool-navigation";
import { toolPageIcons } from "./DailyToolsDirectory";
import { EclipseCalendar, PanchangDay, PlanetPositions, PlanetTimeline } from "./ToolResults";
import { toolBodies, toolJSON, toolNow, validToolDate } from "./tool-page-data";
import type { ToolDay, ToolEclipses, ToolSky } from "./tool-page-data";
import ToolLocation from "./ToolLocation";
import { PortalFooter, PortalHeader } from "./PortalShell";
import { followRoute, navigate, useAppLocation } from "./routing";
import { t, useLanguage } from "./i18n";
import { MAX_CALCULATION_DATE, MAX_CALCULATION_YEAR, MIN_CALCULATION_DATE, MIN_CALCULATION_YEAR } from "./calculation-dates";
import type { Place } from "./types";
import "./tool-pages.css";

/** savedToolPlace restores only a city ID; its coordinates and timezone are validated through the trusted place API. */
function savedToolPlace(){try{return localStorage.getItem("m4y-panchang-place")||"delhi";}catch{return "delhi";}}

/** DailyToolPage owns a standalone, URL-addressable service with relevant filters and its own results presentation. */
export default function DailyToolPage({tool}:{tool:DailyTool}){
  const {language}=useLanguage();const route=useAppLocation();
  const [initialNow]=useState(toolNow),[savedPlace]=useState(savedToolPlace);
  const isDaily=tool.index<4,isPositions=tool.id==="positions",isEclipse=tool.id==="eclipses";
  const requestedDate=route.searchParams.get("date");const date=validToolDate(requestedDate)?requestedDate:initialNow.date;
  const requestedTime=route.searchParams.get("time")||"";const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(requestedTime)?requestedTime:initialNow.clock;
  const requestedYear=route.searchParams.get("year")||date.slice(0,4);const year=/^\d{4}$/.test(requestedYear)&&Number(requestedYear)>=MIN_CALCULATION_YEAR&&Number(requestedYear)<=MAX_CALCULATION_YEAR?Number(requestedYear):Number(initialNow.date.slice(0,4));
  const placeID=route.searchParams.get("place_id")||savedPlace;
  const bodies=tool.id==="retrograde"?toolBodies.slice(2,7):tool.id==="combustion"?toolBodies.slice(1,7):toolBodies;
  const requestedPlanet=route.searchParams.get("planet")||"All planets";const planet=bodies.includes(requestedPlanet)?requestedPlanet:"All planets";
  const requestedKind=route.searchParams.get("kind");const eclipseKind=requestedKind==="Solar"||requestedKind==="Lunar"?requestedKind:"All";
  const visibleOnly=route.searchParams.get("visible")==="1";
  const [place,setPlace]=useState<Place|null>(null),[placeError,setPlaceError]=useState(false),[error,setError]=useState(false),[retry,setRetry]=useState(0);
  const [loaded,setLoaded]=useState<{key:string;value:ToolSky|ToolDay|ToolEclipses}|null>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const params=new URLSearchParams({place_id:placeID,...(isDaily||isPositions?{date}: {year:String(year)}),...(isPositions?{time:clock}:{})});
  const requestKey=isDaily?`/panchang?${params}&sunrise=upper-limb`:`/sky/${isEclipse?"eclipses":tool.id==="retrograde"?"transits":tool.id}?${params}`;
  const data=loaded?.key===requestKey?loaded.value:null;
  const city=place?(language==="hi"&&place.hindi?place.hindi:place.name):t("Choose a location");
  const Icon=toolPageIcons[tool.id as keyof typeof toolPageIcons];
  useEffect(()=>{heading.current?.focus({preventScroll:true});},[tool.id]);
  useEffect(()=>{
    const abort=new AbortController();setPlaceError(false);setPlace(value=>value?.id===placeID?value:null);
    toolJSON<Place>(`/places/${encodeURIComponent(placeID)}`,abort.signal).then(value=>{
      if(abort.signal.aborted)return;
      if(value.zone!=="Asia/Kolkata")throw new Error("unsupported place");setPlace(value);
    }).catch(()=>{if(!abort.signal.aborted)setPlaceError(true);});
    return()=>abort.abort();
  },[placeID,retry]);
  useEffect(()=>{
    setError(false);if(!place||place.id!==placeID||place.zone!=="Asia/Kolkata")return;
    const abort=new AbortController();
    toolJSON<ToolSky|ToolDay|ToolEclipses>(requestKey,abort.signal).then(value=>{
      if(abort.signal.aborted)return;
      if(!Array.isArray(isDaily?(value as ToolDay).tithi:isPositions?(value as ToolSky).planets:(value as ToolEclipses).events))throw new Error("unavailable");
      if(isPositions&&!Number.isFinite(Date.parse((value as ToolSky).at||"")))throw new Error("unavailable");
      setLoaded({key:requestKey,value});
    }).catch(()=>{if(!abort.signal.aborted)setError(true);});
    return()=>abort.abort();
  },[requestKey,place?.id,retry]);

  /** update preserves relevant filters in the page URL, so reload and browser history restore the same selection. */
  function update(patch:Record<string,string>){
    const next=new URLSearchParams(params);
    if(!isDaily&&!isPositions&&!isEclipse&&planet!=="All planets")next.set("planet",planet);
    if(isEclipse&&eclipseKind!=="All")next.set("kind",eclipseKind);
    if(isEclipse&&visibleOnly)next.set("visible","1");
    for(const [key,value]of Object.entries(patch)){if(value)next.set(key,value);else next.delete(key);}
    navigate(`${tool.path}?${next}`);
  }
  /** selectPlace applies a trusted city and keeps the shared visit-only city preference. */
  function selectPlace(value:Place){setPlace(value);try{localStorage.setItem("m4y-panchang-place",value.id);}catch{/* Preference only. */}update({place_id:value.id});}
  const sky=data as ToolSky|null;const day=data as ToolDay|null;
  const events=(sky?.events||[]).filter(event=>(planet==="All planets"||event.planet===planet)&&(tool.id==="transits"?event.kind==="Sign ingress":tool.id==="retrograde"?event.kind==="Retrograde begins"||event.kind==="Direct motion begins":true));
  const eclipses=((data as ToolEclipses|null)?.events||[]).filter(event=>(eclipseKind==="All"||event.kind===eclipseKind)&&(!visibleOnly||event.visible));
  return <div className={`tool-page tool-page-${tool.id}`}>
    <a className="skip" href="#main">{t("Skip to main content")}</a><PortalHeader navigation/>
    <main id="main" className="tool-page-main">
      <div className="tool-breadcrumb"><a href="/" onClick={event=>followRoute(event,"/")}>{t("Home")}</a><ArrowRight size={12} aria-hidden="true"/><span>{t(tool.index<4?"Panchang":"Planet tools")}</span></div>
      <header className="tool-page-banner"><div><span className="tool-eyebrow">{t("अपने शहर के अनुसार")}</span><h1 ref={heading} tabIndex={-1}>{t(tool.label)}</h1><p>{t(tool.description)}</p></div><span className="tool-hero-mark" aria-hidden="true"><Icon size={48} strokeWidth={1.2}/></span></header>
      <div className="tool-page-layout"><div className="tool-page-content">
        <section className="tool-filter-card" aria-labelledby="tool-filter-heading"><div className="tool-filter-heading"><h2 id="tool-filter-heading">{t("अपना चयन करें")}</h2><span><Clock3 size={13} aria-hidden="true"/>{t("Local time in India")}</span></div><div className="tool-filter-fields">
          <ToolLocation place={place?.id===placeID?place:null} onSelect={selectPlace}/>
          {isDaily||isPositions?<div className="tool-field"><label htmlFor="tool-date"><CalendarDays size={15} aria-hidden="true"/>{t("Date")}</label><input id="tool-date" type="date" min={MIN_CALCULATION_DATE} max={MAX_CALCULATION_DATE} value={date} onChange={event=>{if(validToolDate(event.target.value))update({date:event.target.value});}}/></div>:<div className="tool-field"><label htmlFor="tool-year">{t("Year")}</label><div className="tool-year-control"><button type="button" aria-label={t("Previous year")} disabled={year<=MIN_CALCULATION_YEAR} onClick={()=>update({year:String(year-1)})}><ChevronLeft size={17}/></button><select id="tool-year" value={year} onChange={event=>update({year:event.target.value})}>{Array.from({length:MAX_CALCULATION_YEAR-MIN_CALCULATION_YEAR+1},(_,index)=><option key={index}>{MIN_CALCULATION_YEAR+index}</option>)}</select><button type="button" aria-label={t("Next year")} disabled={year>=MAX_CALCULATION_YEAR} onClick={()=>update({year:String(year+1)})}><ChevronRight size={17}/></button></div></div>}
          {isPositions&&<><div className="tool-field"><label htmlFor="tool-time">{t("Local time in India")}</label><input id="tool-time" type="time" value={clock} onChange={event=>{if(/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(event.target.value))update({time:event.target.value});}}/></div><button type="button" className="tool-use-now" onClick={()=>{const now=toolNow();update({date:now.date,time:now.clock});}}>{t("Use current time")}</button></>}
          {!isDaily&&!isPositions&&!isEclipse&&<div className="tool-field"><label htmlFor="tool-planet">{t("ग्रह")}</label><select id="tool-planet" value={planet} onChange={event=>update({planet:event.target.value==="All planets"?"":event.target.value})}>{["All planets",...bodies].map(body=><option key={body} value={body}>{t(body)}</option>)}</select></div>}
          {isEclipse&&<><div className="tool-field"><label htmlFor="tool-eclipse-kind">{t("ग्रहण का प्रकार")}</label><select id="tool-eclipse-kind" value={eclipseKind} onChange={event=>update({kind:event.target.value==="All"?"":event.target.value})}><option value="All">{t("सभी ग्रहण")}</option><option value="Solar">{t("Solar eclipse")}</option><option value="Lunar">{t("Lunar eclipse")}</option></select></div><label className="tool-visible-only"><input type="checkbox" checked={visibleOnly} onChange={event=>update({visible:event.target.checked?"1":""})}/>{t("केवल मेरे शहर से दिखने वाले")}</label></>}
        </div>{placeError&&<p className="tool-form-error" role="alert">{t("यह स्थान उपलब्ध नहीं है। दूसरा शहर चुनें।")}</p>}</section>
        <div className="tool-live-context"><MapPin size={14} aria-hidden="true"/>{city}<span>·</span>{isDaily||isPositions?new Intl.DateTimeFormat(language==="hi"?"hi-IN":"en-IN",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",year:"numeric"}).format(new Date(`${date}T12:00:00Z`)):year}</div>
        {error||placeError?<div className="tool-status" role="alert"><h2>{t("Calculations unavailable. Please try again.")}</h2><button type="button" className="button secondary" onClick={()=>setRetry(value=>value+1)}>{t("Try again")}</button></div>:!data?<div className="tool-status" role="status"><LoaderCircle className="spin" size={26} aria-hidden="true"/><p>{t("आपके चयन के अनुसार जानकारी तैयार हो रही है…")}</p></div>:isDaily?<PanchangDay data={day!} kind={tool.id}/>:isPositions?<PlanetPositions planets={sky?.planets||[]} at={sky!.at!}/>:isEclipse?<EclipseCalendar events={eclipses} city={city} year={year}/>:<PlanetTimeline events={events} kind={tool.id} year={year}/>}
      </div></div>
    </main><PortalFooter/>
  </div>;
}
