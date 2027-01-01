import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronDown, Moon, Sun } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { AuthModals } from "@/components/auth/AuthModals";
import { trackAuthHandoff } from "@/lib/analytics/public-events";
import Disclaimer from "@/components/layout/Disclaimer";
import { useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { PUBLIC_MARKET_DATA_DELAY_DISCLOSURE } from "@/lib/price-utils";
import { PUBLIC_EXTENDED_HOURS_POSITIONING } from "@/lib/public/public-market-copy";
import { BRAND } from "@/config/brand";

export function MobileFooter() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { lang, copy } = useHomepageCopy();
  const es = lang === "es";
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);

  const groups: [string, [string, string][]][] = [
    [es ? "Mercados" : "Markets", [["/stocks", t("stocks")], ["/ipos/recent", t("ipos")], ["/etfs", t("etfs")], ["/articles", t("articles")]]],
    [es ? "Servicios" : "Services", [["/pro", t("hedgefunPro")], ["/newsletter", t("freeNewsletter")], ["/download", t("downloadApp")], ["/advertise", t("advertise")], ["/affiliates", t("affiliateProgram")]]],
    [es ? "Empresa" : "Company", [["/about", t("about")], ["/contact", t("contactUs")], ["/sitemap", t("sitemap")]]],
    [es ? "Soporte" : "Support", [["/support", t("getSupport")], ["/faq", t("faq")]]],
    ["Legal", [["/terms", t("termsOfUse")], ["/privacy", t("privacyPolicy")], ["/disclaimer", t("dataDisclaimer")]]],
  ];

  return (
    <footer className="m-footer">
      {groups.map(([title, links]) => (
        <details key={title}>
          <summary>{title}<ChevronDown aria-hidden="true" className="h-4 w-4" /></summary>
          {links.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
        </details>
      ))}
      <div className="m-stack pt-3">
        {!user && (
          <div className="m-grid-2">
            {(["login", "signup"] as const).map((mode) => (
              <button key={mode} type="button" className="m-button" onClick={() => { trackAuthHandoff({ mode, returnPath: "/", source: `homepage_v21_footer_${mode}` }); setAuthMode(mode); }}>
                {mode === "login" ? t("logIn") : t("createAccount")}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); navigate("/newsletter"); }}>
          <label className="text-sm font-bold" htmlFor="m-footer-email">{t("marketNewsletter")}</label>
          <p className="m-note">{copy.footerNewsletterNote}</p>
          <div className="mt-2 flex gap-2">
            <input id="m-footer-email" type="email" className="m-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("emailPlaceholder")} />
            <button type="submit" className="m-button m-button-primary">{t("subscribe")}</button>
          </div>
          <p className="m-note mt-1">{copy.footerNewsletterDeferred}</p>
        </form>
        <button type="button" className="m-button" onClick={toggleTheme}>
          {theme === "light" ? <Moon aria-hidden="true" className="h-4 w-4" /> : <Sun aria-hidden="true" className="h-4 w-4" />}
          {theme === "light" ? t("darkMode") : t("lightMode")}
        </button>
        <p className="m-note">{PUBLIC_MARKET_DATA_DELAY_DISCLOSURE} · {PUBLIC_EXTENDED_HOURS_POSITIONING}</p>
        <Disclaimer />
        <p className="m-note">© {new Date().getFullYear()} {BRAND.displayDomain}. {t("allRightsReserved")}</p>
      </div>
      <AuthModals mode={authMode} onClose={() => setAuthMode(null)} onSwitch={setAuthMode} />
    </footer>
  );
}
