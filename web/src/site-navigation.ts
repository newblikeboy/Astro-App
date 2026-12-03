import { dailyToolLinks, dailyToolPath } from "./daily-tool-navigation";
import { devotionalCategories } from "./devotional-types";
import { pujaKinds } from "./puja-types";

export type SiteNavLink = { label: string; href: string };
export type SiteNavGroup = { id: string; label: string; alignEnd?: boolean; columns: { label?: string; links: SiteNavLink[] }[] };

export const siteNavGroups: SiteNavGroup[] = [
  { id: "kundli", label: "कुंडली", columns: [{ links: [
    { label: "निःशुल्क कुंडली", href: "/#kundli" },
    { label: "Kundli matching", href: "/kundli-matching" },
  ] }] },
  { id: "panchang", label: "Panchang", columns: [{ links: [
    ...dailyToolLinks.filter(item => item.index < 4).map(item => ({ label: item.label, href: dailyToolPath(item.id) })),
    { label: "Vivah Muhurat", href: "/vivah-muhurat" },
  ] }] },
  { id: "planets", label: "ग्रह", columns: [{ links: dailyToolLinks.filter(item => item.index >= 4).map(item => ({ label: item.label, href: dailyToolPath(item.id) })) }] },
  { id: "bhakti", label: "भक्ति और पूजा", alignEnd: true, columns: [
    { label: "भक्ति पाठ", links: [
      { label: "भक्ति संग्रह", href: "/bhakti" },
      ...devotionalCategories.map(item => ({ label: item.label, href: `/bhakti/${item.id}` })),
    ] },
    { label: "Puja Vidhi", links: [
      { label: "सभी पूजा विधियाँ", href: "/puja-vidhi" },
      ...pujaKinds.map(item => ({ label: item.label, href: `/puja-vidhi?category=${item.id}` })),
    ] },
  ] },
  { id: "gemstones", label: "Gemstones", alignEnd: true, columns: [{ links: [
    { label: "चुनिंदा रत्न", href: "/#gemstones" },
    { label: "सभी रत्न देखें", href: "/shop" },
    { label: "My stone orders", href: "/shop/orders" },
  ] }] },
];

/** siteLinkActive identifies the selected destination without marking unrelated daily tabs or parent categories current. */
export function siteLinkActive(href: string, current: URL, activeAnchor = "") {
  const target = new URL(href, current.origin);
  if (target.pathname !== current.pathname) {
    return target.pathname.split("/").length > 2 && current.pathname.startsWith(target.pathname + "/");
  }
  if (target.pathname === "/" && target.hash) {
    if ((activeAnchor || current.hash.slice(1)) !== target.hash.slice(1)) return false;
    return target.hash !== "#panchang" || (target.searchParams.get("tool") || "panchang") === (current.searchParams.get("tool") || "panchang");
  }
  if (target.pathname === "/") return !current.hash && !activeAnchor;
  if(dailyToolLinks.some(tool=>tool.path===target.pathname)&&!target.search)return true;
  return target.search === current.search;
}
