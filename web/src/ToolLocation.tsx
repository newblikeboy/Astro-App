import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { t, useLanguage } from "./i18n";
import { searchPlaceSuggestions } from "./place-search";
import type { Place } from "./types";
import { keepLocationInputFocus } from "./location-interaction";

/** ToolLocation selects a trusted Indian city with cancellable suggestions and keyboard navigation. */
export default function ToolLocation({place,onSelect}:{place:Place|null;onSelect:(place:Place)=>void}){
  const {language}=useLanguage();
  const [query,setQuery]=useState(""),[open,setOpen]=useState(false),[active,setActive]=useState(-1),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
  const [places,setPlaces]=useState<Place[]>([]);
  const input=useRef<HTMLInputElement>(null);
  const search=useRef<AbortController|null>(null);
  useEffect(()=>{
    if(!open)return;
    const abort=new AbortController();search.current=abort;setBusy(true);setFailed(false);setPlaces([]);setActive(-1);
    const timer=setTimeout(()=>{
      searchPlaceSuggestions(query,abort.signal)
        .then(values=>{if(!abort.signal.aborted)setPlaces(values.filter(value=>value.zone==="Asia/Kolkata"));})
        .catch(()=>{if(!abort.signal.aborted)setFailed(true);})
        .finally(()=>{if(!abort.signal.aborted)setBusy(false);});
    },100);
    return()=>{clearTimeout(timer);abort.abort();};
  },[query,open]);
  useEffect(()=>{if(active>=0)document.getElementById(`tool-place-${active}`)?.scrollIntoView({block:"nearest"});},[active]);
  /** choose applies a trusted result and preserves focus on the city control. */
  function choose(value:Place){search.current?.abort();onSelect(value);setOpen(false);setActive(-1);input.current?.focus();}
  return <div className="tool-location" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}>
    <label htmlFor="tool-city"><MapPin size={15} aria-hidden="true"/>{t("Location in India")}</label>
    <input id="tool-city" ref={input} role="combobox" autoComplete="off" maxLength={100} placeholder={t("Search for a city")} aria-autocomplete="list" aria-expanded={open} aria-controls={open?"tool-places":undefined} aria-activedescendant={open&&active>=0?`tool-place-${active}`:undefined}
      value={open?query:place?(language==="hi"&&place.hindi?place.hindi:place.name):""}
      onFocus={()=>{search.current?.abort();setQuery("");setPlaces([]);setActive(-1);setOpen(true);}} onChange={event=>{search.current?.abort();setQuery(event.target.value);setPlaces([]);setActive(-1);setBusy(true);setOpen(true);}}
      onKeyDown={event=>{
        if(event.key==="Escape"){setOpen(false);setActive(-1);}
        if(event.key==="ArrowDown"||event.key==="ArrowUp"){
          event.preventDefault();setOpen(true);setActive(value=>places.length?(value<0?(event.key==="ArrowDown"?0:places.length-1):(value+(event.key==="ArrowDown"?1:-1)+places.length)%places.length):-1);
        }
        if(event.key==="Enter"&&open){event.preventDefault();if(places[active])choose(places[active]);}
      }}/>
    {open&&<div className="tool-place-results"><ul id="tool-places" role="listbox" aria-label={t("Location suggestions")}>{places.map((value,index)=><li key={value.id} id={`tool-place-${index}`} role="option" aria-selected={active===index} onMouseDown={keepLocationInputFocus} onClick={()=>choose(value)}>{language==="hi"&&value.hindi?value.hindi:value.name}</li>)}</ul><p role="status">{t(busy?"Searching locations…":failed?"Location search unavailable. Try again.":places.length?"Use arrow keys and Enter to choose.":"No locations found. Try a nearby town.")}</p></div>}
  </div>;
}
