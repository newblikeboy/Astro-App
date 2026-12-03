import { useEffect } from "react";
import type { DailyTool } from "./daily-tool-navigation";
import { navigate, useAppLocation } from "./routing";
import { t } from "./i18n";

/** LegacyDailyToolRedirect preserves old combined-panel bookmarks without loading their former interface. */
export default function LegacyDailyToolRedirect({tool}:{tool:DailyTool}){
  const route=useAppLocation();
  useEffect(()=>{const params=new URLSearchParams(route.search);params.delete("tool");navigate(tool.path+(params.size?`?${params}`:""),true);},[tool.path,route.search]);
  return <main className="boot" role="status">{t("Opening your workspace…")}</main>;
}
