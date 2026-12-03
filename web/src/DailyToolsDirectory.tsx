import { ArrowUpRight, CalendarDays, Clock3, Eclipse, Flame, Grid2X2, Orbit, RotateCcw, Sunrise } from "lucide-react";
import { dailyToolLinks } from "./daily-tool-navigation";
import { followRoute } from "./routing";
import { t } from "./i18n";
import "./tool-pages.css";

export const toolPageIcons={panchang:CalendarDays,timings:Clock3,choghadiya:Grid2X2,hora:Sunrise,positions:Orbit,transits:Orbit,combustion:Flame,retrograde:RotateCcw,eclipses:Eclipse};

/** DailyToolsDirectory introduces independent services on the homepage instead of embedding every tool in one tab panel. */
export default function DailyToolsDirectory(){
  return <section className="tool-directory section-space" id="panchang" aria-labelledby="tool-directory-title"><div className="container"><div className="tool-directory-heading"><span>{t("Daily almanac")}</span><h2 id="tool-directory-title">{t("अपने दिन और ग्रहों को जानें")}</h2><p>{t("जिस जानकारी की जरूरत हो, उसका पेज सीधे खोलें।")}</p></div><div className="tool-directory-grid">{dailyToolLinks.map(tool=>{
    const Icon=toolPageIcons[tool.id as keyof typeof toolPageIcons];
    return <a key={tool.id} className="tool-directory-card" href={tool.path} onClick={event=>followRoute(event,tool.path)}><span className="tool-directory-icon"><Icon size={24} strokeWidth={1.6} aria-hidden="true"/></span><h3>{t(tool.label)}</h3><p>{t(tool.description)}</p><ArrowUpRight size={18} aria-hidden="true"/></a>;
  })}</div></div></section>;
}
