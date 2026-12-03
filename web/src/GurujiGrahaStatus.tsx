import source from "../../internal/platform/data/guruji-graha-signs.json";
import { t } from "./i18n";
import { naturalSignRelationship, signLord } from "./planet-labels";
import { hindiPlanets } from "./Chart";

/** GurujiGrahaStatus preserves board dignity and separately names the natural relationship with the actual sign lord. */
export default function GurujiGrahaStatus({ planet, sign }: { planet: string; sign: number }) {
  const record = source.records.find(entry => entry.planet === planet);
  const relationship = naturalSignRelationship(planet, sign);
  const naturalStatus = relationship === "Own sign" ? "own" : relationship === "Friend sign" ? "friend" : relationship === "Enemy sign" ? "enemy" : relationship === "Neutral sign" ? "neutral" : "unclassified";
  const status = record?.exalted_signs.includes(sign) ? "exalted" : record?.debilitated_signs.includes(sign) ? "debilitated" : naturalStatus;
  return <><span className="graha-sign-status" data-status={status}>
    {status === "exalted" ? t("उच्च राशि") : status === "debilitated" ? t("नीच राशि") : status === "unclassified" ? "—" : t(relationship)}
  </span><small className="graha-sign-relationship" data-relationship={relationship}>{t("राशि स्वामी")}: {t(hindiPlanets[signLord(sign)] || "—")}{(status === "exalted" || status === "debilitated" || status === "unclassified") && <> · {t(relationship)}</>}</small></>;
}
