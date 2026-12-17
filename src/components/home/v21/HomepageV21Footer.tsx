import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sun, Moon, Apple, Play } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { AuthModals } from "@/components/auth/AuthModals";
import { trackAuthHandoff } from "@/lib/analytics/public-events";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLocation } from "react-router-dom";
import { getEffectiveLanguage } from "@/config/locale-v1.policy";
import { homepageV21Copy, type HomepageV21Lang } from "@/lib/homepage/homepage-v21-copy";
import { BRAND } from "@/config/brand";

export function HomepageV21Footer() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { t, language } = useLanguage();
  const lang = getEffectiveLanguage(language, pathname) as HomepageV21Lang;
  const v21 = homepageV21Copy(lang);
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);
  const [email, setEmail] = useState("");

  const LINK_SECTIONS = [
    {
      title: t("footerSections"),
      links: [
        { label: t("stocks"), to: "/stocks" },
        { label: t("ipos"), to: "/ipos/recent" },
        { label: t("etfs"), to: "/etfs" },
        { label: t("articles"), to: "/articles" },
      ],
    },
    {
      title: t("footerServices"),
      links: [
        { label: t("hedgefunPro"), to: "/pro" },
        { label: t("freeNewsletter"), to: "/newsletter" },
        { label: t("getSupport"), to: "/support" },
        { label: t("downloadApp"), to: "/download" },
      ],
    },
    {
      title: t("footerWebsite"),
      links: [
        { label: t("logIn"), to: "__auth_login__" },
        { label: t("createAccount"), to: "__auth_signup__" },
        { label: t("sitemap"), to: "/sitemap" },
        { label: t("advertise"), to: "/advertise" },
        { label: t("faq"), to: "/faq" },
      ],
    },
    {
      title: t("footerCompany"),
      links: [
        { label: t("about"), to: "/about" },
        { label: t("contactUs"), to: "/contact" },
        { label: t("termsOfUse"), to: "/terms" },
        { label: t("privacyPolicy"), to: "/privacy" },
        { label: t("dataDisclaimer"), to: "/disclaimer" },
        { label: t("affiliateProgram"), to: "/affiliates" },
      ],
    },
  ];

  const handleLinkClick = (to: string) => {
    if (to === "__auth_login__") {
      trackAuthHandoff({ mode: "login", returnPath: "/", source: "homepage_v21_footer_login" });
      setAuthMode("login");
    } else if (to === "__auth_signup__") {
      trackAuthHandoff({ mode: "signup", returnPath: "/", source: "homepage_v21_footer_signup" });
      setAuthMode("signup");
    } else {
      navigate(to);
    }
  };

  return (
    <footer className="hp-footer w-full">
      <div className="foot-in mx-auto max-w-[1460px] px-5 pt-10">
        <div className="foot-grid grid gap-6 md:grid-cols-2 lg:grid-cols-[repeat(4,1fr)_1.4fr]">
          {LINK_SECTIONS.map((section) => (
            <div key={section.title}>
              <h4 className="mb-3 text-xs font-semibold tracking-widest text-white uppercase">{section.title}</h4>
              <ul className="flex flex-col gap-2 text-[13.5px]">
                {section.links.map((link) => (
                  <li key={link.label}>
                    <button
                      type="button"
                      onClick={() => handleLinkClick(link.to)}
                      className="text-[#aebdd2] hover:text-white"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <button
              type="button"
              onClick={() => {
                trackAuthHandoff({ mode: "login", returnPath: "/", source: "homepage_v21_footer_google" });
                setAuthMode("login");
              }}
              className="google-btn mb-4 flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-gray-800"
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
              {t("signInGoogle")}
            </button>
            <div className="nl-label text-xs font-semibold tracking-widest text-white uppercase">
              {t("marketNewsletter")}
            </div>
            <p className="nl-note mt-1 text-sm text-[#aebdd2]">{v21.footerNewsletterNote}</p>
            <form
              className="nl-form mt-3 flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                navigate("/newsletter");
              }}
            >
              <label className="sr-only" htmlFor="hp-footer-email">{t("emailPlaceholder")}</label>
              <input id="hp-footer-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("emailPlaceholder")}
                aria-label={t("emailPlaceholder")}
                className="h-[42px] rounded-lg border border-[#26395a] bg-[#0f2038] px-3 text-sm text-white"
              />
              <button
                type="submit"
                className="hp-btn hp-btn-blue min-h-[42px] rounded-lg text-sm font-bold"
              >
                {t("subscribe")}
              </button>
            </form>
            <p className="mt-2 text-xs text-[#7186a5]">{v21.footerNewsletterDeferred}</p>
          </div>
        </div>
      </div>

      <div className="foot-bottom mx-auto mt-4 flex max-w-[1460px] flex-wrap items-center gap-2 border-t border-[#1b2c47] px-5 py-4 text-xs text-[#7186a5]">
        <span>
          © {new Date().getFullYear()} {BRAND.displayDomain}. {t("allRightsReserved")}
        </span>
        <span className="flex-1" />
        <button type="button" className="store-chip" onClick={() => navigate("/download")}>
          <Apple className="mr-1 h-3.5 w-3.5" />
          App Store
        </button>
        <button type="button" className="store-chip" onClick={() => navigate("/download")}>
          <Play className="mr-1 h-3.5 w-3.5" />
          Google Play
        </button>
        <button type="button" className="store-chip" onClick={toggleTheme}>
          <Sun className="mr-1 h-3.5 w-3.5" />
          {theme === "light" ? t("lightMode") : t("darkMode")}
          <Moon className="ml-1 h-3.5 w-3.5" />
        </button>
      </div>

      <AuthModals mode={authMode} onClose={() => setAuthMode(null)} onSwitch={setAuthMode} />
    </footer>
  );
}