import labels from "../../internal/swisseph/data/planet-labels.json";
import type { Position } from "./types";

/** signLord returns the classical sign ruler shared with the calculation engine. */
export function signLord(sign: number): string {
  return Number.isInteger(sign) ? labels.sign_lords[sign - 1] || "" : "";
}

/** nakshatraLord uses the recorded star number, or its saved name for older reports, without rounding positions. */
export function nakshatraLord(position: Position): string {
  const stars = ["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha","Magha","Purva Phalguni","Uttara Phalguni","Hasta","Chitra","Swati","Vishakha","Anuradha","Jyeshtha","Mula","Purva Ashadha","Uttara Ashadha","Shravana","Dhanishtha","Shatabhisha","Purva Bhadrapada","Uttara Bhadrapada","Revati"];
  const number = position.nakshatra_number ?? stars.indexOf(position.nakshatra) + 1;
  return Number.isInteger(number) && number >= 1 && number <= 27 ? labels.nakshatra_lords[(number - 1) % 9] : "";
}

/** naturalSignRelationship shares classical friendship and Guruji-approved Phaladeepika 2.35 node sign relationships with the engine. */
export function naturalSignRelationship(planet: string, sign: number): string {
  const lord = signLord(sign);
  if (!lord) return "Not assigned";
  if (planet === lord) return "Own sign";
  const from = labels.planets.indexOf(planet), to = labels.planets.indexOf(lord);
  const nodeRelations = labels.node_sign_relations as Record<string, number[]>;
  if (to < 0 || (from < 0 && !nodeRelations[planet])) return "Not assigned";
  const relation = from < 0 ? nodeRelations[planet][to] : labels.natural_relations[from][to];
  return relation > 0 ? "Friend sign" : relation < 0 ? "Enemy sign" : "Neutral sign";
}
