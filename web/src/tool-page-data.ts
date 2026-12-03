import type { Place } from "./types";
import type { DailyPeriod, PanchangDetailsData } from "./panchang-types";
import type { EclipseEvent } from "./eclipse-summary";
import { MIN_CALCULATION_DATE, MAX_CALCULATION_DATE } from "./calculation-dates";

export type ToolPlanet = { name:string; rashi:string; rashi_number:number; degree_dms:string; nakshatra:string; pada:number; retrograde:boolean; longitude_speed_deg_per_day:number };
export type ToolTransition = { planet:string; kind:string; at:string; from_sign:string; to_sign:string; retrograde:boolean };
export type ToolSky = { at?:string; planets?:ToolPlanet[]; events?:ToolTransition[] };
export type ToolEclipses = { events:EclipseEvent[] };
export type ToolDay = { date:string; place:Place; sunrise:string; sunset:string; next_sunrise:string; tithi:DailyPeriod[]; nakshatra:DailyPeriod[]; yoga:DailyPeriod[]; karana:DailyPeriod[]; timings:DailyPeriod[]; choghadiya_day:DailyPeriod[]; choghadiya_night:DailyPeriod[]; hora_day:DailyPeriod[]; hora_night:DailyPeriod[]; details?:PanchangDetailsData };
export const toolBodies = ["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"];
const toolSigns:Record<string,string>={Mesh:"Aries",Vrishabh:"Taurus",Mithun:"Gemini",Kark:"Cancer",Simha:"Leo",Kanya:"Virgo",Tula:"Libra",Vrishchik:"Scorpio",Dhanu:"Sagittarius",Makar:"Capricorn",Kumbh:"Aquarius",Meen:"Pisces"};

/** toolSign names an API zodiac key without changing the supplied astronomical position. */
export function toolSign(value:string){return toolSigns[value]||value;}

/** toolNow supplies an India-local date and minute clock independent of browser timezone. */
export function toolNow(){
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
  const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return {date:`${values.year}-${values.month}-${values.day}`,clock:`${values.hour}:${values.minute}`};
}

/** validToolDate rejects out-of-range and impossible civil dates before requesting native calculations. */
export function validToolDate(value:string|null):value is string{
  if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<MIN_CALCULATION_DATE||value>MAX_CALCULATION_DATE)return false;
  const at=new Date(`${value}T12:00:00Z`);
  return Number.isFinite(at.getTime())&&at.toISOString().slice(0,10)===value;
}

/** toolJSON retrieves cancellable, read-only calculation data with a user-facing failure. */
export async function toolJSON<T>(path:string,signal:AbortSignal):Promise<T>{
  const response=await fetch(`/api${path}`,{signal});
  if(!response.ok)throw new Error("Calculations unavailable. Please try again.");
  return response.json() as Promise<T>;
}
