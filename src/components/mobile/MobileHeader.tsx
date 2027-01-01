import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Menu, Search, User } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { getEffectiveLanguage } from "@/config/locale-v1.policy";
import { AuthModals } from "@/components/auth/AuthModals";
import { BrandMark } from "@/components/brand/BrandMark";
import { BRAND } from "@/config/brand";
import { trackAuthHandoff } from "@/lib/analytics/public-events";
import "./mobile.css";

const MobileSearchSheet = lazy(() => import("./MobileSearchSheet"));

/** Safe-area insets need viewport-fit=cover; scope it to the phone shell. */
function useViewportFitCover() {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta || meta.content.includes("viewport-fit")) return;
    const original = meta.content;
    meta.content = `${original}, viewport-fit=cover`;
    return () => { meta.content = original; };
  }, []);
}

export function MobileHeader({ onMenuToggle }: { onMenuToggle: () => void }) {
  useViewportFitCover();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { language } = useLanguage();
  const es = getEffectiveLanguage(language, pathname) === "es";
  const [searchOpen, setSearchOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);

  return (
    <>
      <header className="m-scope m-topbar">
        <button type="button" className="m-icon-button" aria-label={es ? "Menú" : "Menu"} onClick={onMenuToggle}>
          <Menu aria-hidden="true" className="h-5 w-5" />
        </button>
        <button type="button" aria-label={`${BRAND.name} ${es ? "inicio" : "home"}`} onClick={() => navigate("/")} className="grid h-11 w-9 flex-none place-items-center">
          <BrandMark size={32} decorative className="h-8 w-8 rounded-md" />
        </button>
        <button type="button" className="m-search-field" aria-haspopup="dialog" onClick={() => setSearchOpen(true)}>
          <Search aria-hidden="true" className="h-4 w-4 flex-none" />
          <span className="m-long">{es ? "Busca acciones o pregunta" : "Search stocks or ask Stocksist"}</span>
          <span className="m-short">{es ? "Buscar acciones" : "Search stocks"}</span>
        </button>
        <button
          type="button"
          className="m-icon-button"
          aria-label={user ? (es ? "Cuenta" : "Account") : (es ? "Iniciar sesión" : "Log in")}
          onClick={() => {
            if (user) { navigate("/account"); return; }
            trackAuthHandoff({ mode: "login", returnPath: pathname, source: "header_login" });
            setAuthMode("login");
          }}
        >
          <User aria-hidden="true" className="h-5 w-5" />
        </button>
      </header>
      {searchOpen && (
        <Suspense fallback={null}>
          <MobileSearchSheet onClose={() => setSearchOpen(false)} onSignIn={() => { setSearchOpen(false); setAuthMode("login"); }} />
        </Suspense>
      )}
      <AuthModals mode={authMode} onClose={() => setAuthMode(null)} onSwitch={setAuthMode} />
    </>
  );
}
