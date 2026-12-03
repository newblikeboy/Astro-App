export type PlanetToolView = "positions" | "transits" | "combustion" | "retrograde";
export type DailyToolSelection = { index: number; id: number; planetView?: PlanetToolView };

export type DailyTool = { id: string; label: string; path: string; description: string; index: number; planetView?: PlanetToolView };
export const dailyToolLinks: DailyTool[] = [
  { id: "panchang", label: "आज का पंचांग", path: "/panchang", description: "तिथि, नक्षत्र और दिन का पूरा पंचांग।", index: 0 },
  { id: "timings", label: "Daily timings", path: "/daily-timings", description: "राहुकाल और दिन के अन्य महत्वपूर्ण समय।", index: 1 },
  { id: "choghadiya", label: "Choghadiya", path: "/choghadiya", description: "दिन और रात के चौघड़िया एक साथ देखें।", index: 2 },
  { id: "hora", label: "Hora", path: "/hora", description: "सूर्योदय से अगले सूर्योदय तक ग्रहों की होरा।", index: 3 },
  { id: "positions", label: "ग्रह स्थिति", path: "/planet-positions", description: "चुने हुए समय पर नौ ग्रहों की राशि और नक्षत्र।", index: 4, planetView: "positions" },
  { id: "transits", label: "ग्रह गोचर", path: "/planet-transits", description: "साल भर में ग्रहों के राशि परिवर्तन की तिथियाँ।", index: 4, planetView: "transits" },
  { id: "combustion", label: "ग्रह अस्त", path: "/planet-combustion", description: "ग्रहों के अस्त और उदय होने का वार्षिक कैलेंडर।", index: 4, planetView: "combustion" },
  { id: "retrograde", label: "वक्री ग्रह", path: "/planet-retrograde", description: "ग्रहों के वक्री और मार्गी होने की तिथियाँ।", index: 4, planetView: "retrograde" },
  { id: "eclipses", label: "सूर्य और चंद्र ग्रहण", path: "/eclipses", description: "ग्रहण का समय और आपके शहर से उसकी दृश्यता।", index: 5 },
];

/** dailyToolPath resolves the dedicated page for an implemented daily or planetary service. */
export function dailyToolPath(id: string) {
  return (dailyToolLinks.find(tool => tool.id === id) || dailyToolLinks[0]).path;
}

/** dailyToolSelection accepts only implemented tool IDs and defaults to the Panchang overview. */
export function dailyToolSelection(value: string | null): DailyToolSelection {
  const tool = dailyToolLinks.find(item => item.id === value) || dailyToolLinks[0];
  return { index: tool.index, id: 0, planetView: tool.planetView };
}
