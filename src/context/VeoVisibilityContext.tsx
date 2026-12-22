import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import ApiService from "../network/ApiService";

const VeoVisibilityContext = createContext<boolean | null>(null);

export function VeoVisibilityProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      new ApiService().get("webClient/veo-visibility")
        .then((data) => { if (active) setEnabled(data?.show_veo_on_old_homepage === true); })
        .catch(() => { if (active) setEnabled(false); });
    };
    refresh();
    window.addEventListener("focus", refresh);
    const interval = window.setInterval(refresh, 60_000);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.clearInterval(interval);
    };
  }, []);
  return <VeoVisibilityContext.Provider value={enabled}>{children}</VeoVisibilityContext.Provider>;
}

export function useVeoVisibility() {
  return useContext(VeoVisibilityContext);
}
