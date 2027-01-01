import { useEffect, useState } from "react";
import { Home, Star, SlidersHorizontal, LayoutDashboard, Sparkles } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { useIsPhone } from "@/components/mobile/useIsPhone";
import "@/components/mobile/mobile.css";

const leadingTabs = [
  { labelKey: "home", icon: Home, route: "/" },
  { labelKey: "watchlist", icon: Star, route: "/watchlist" },
];

const trailingTabs = [
  { labelKey: "screener", icon: SlidersHorizontal, route: "/screener" },
  { labelKey: "dashboard", icon: LayoutDashboard, route: "/dashboard" },
];

/** True while an on-screen keyboard covers a large part of the viewport. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setOpen(viewport.scale <= 1.01 && window.innerHeight - viewport.height > 150);
    viewport.addEventListener("resize", update);
    return () => viewport.removeEventListener("resize", update);
  }, []);
  return open;
}

export function MobileBottomNav({ onAskAi, askOpen = false }: { onAskAi: () => void; askOpen?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, language } = useLanguage();
  const isPhone = useIsPhone();
  const keyboardOpen = useKeyboardOpen();
  if (!isPhone || keyboardOpen) return null;

  const tab = ({ labelKey, icon: Icon, route }: (typeof leadingTabs)[number]) => (
    <button key={route} type="button" onClick={() => navigate(route)} aria-current={location.pathname === route ? "page" : undefined}>
      <Icon aria-hidden="true" className="h-5 w-5" />
      <span>{language === "es" && labelKey === "watchlist" ? "Lista" : t(labelKey)}</span>
    </button>
  );

  return (
    <nav className="m-scope m-nav" aria-label={language === "es" ? "Principal" : "Primary"}>
      {leadingTabs.map(tab)}
      <button type="button" className="m-nav-ai" onClick={onAskAi} aria-haspopup="dialog" aria-expanded={askOpen}>
        <i aria-hidden="true"><Sparkles className="h-4 w-4" /></i>
        <span>{language === "es" ? "Preguntar IA" : "Ask AI"}</span>
      </button>
      {trailingTabs.map(tab)}
    </nav>
  );
}
