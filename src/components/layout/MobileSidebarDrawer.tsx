import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, LayoutDashboard, LifeBuoy, LogIn, LogOut, Moon, Sparkles, Sun, User, Globe, UserPlus } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { BRAND } from "@/config/brand";
import { navItems } from "./AppSidebar";
import "@/components/mobile/mobile.css";

const byKey = new Map(navItems.map((item) => [item.labelKey, item]));
const stocks = byKey.get("stocks")!;
const PROMOTED = new Set(["/screener", "/earnings", "/calendar"]);

type Entry = { key: string; label: string; route: string; icon?: React.ElementType; children?: { labelKey: string; route: string }[] };

export function MobileSidebarDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t, language, setLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { user, signOut } = useAuth();
  const es = language === "es";
  const [expanded, setExpanded] = useState<string | null>(null);

  const go = (route: string) => { onOpenChange(false); navigate(route); };
  const fromNav = (key: string, children = byKey.get(key)!.children): Entry => {
    const item = byKey.get(key)!;
    return { key, label: t(key), route: item.route, icon: item.icon, children };
  };

  const groups: { title: string; entries: Entry[] }[] = [
    {
      title: es ? "Principal" : "Primary",
      entries: [
        fromNav("home"),
        { key: "dashboard", label: t("dashboard"), route: "/dashboard", icon: LayoutDashboard },
        fromNav("watchlist"),
        fromNav("stockJournal"),
      ],
    },
    {
      title: es ? "Mercados" : "Markets",
      entries: [
        fromNav("stocks", stocks.children!.filter((child) => !PROMOTED.has(child.route))),
        fromNav("etfs"),
        fromNav("ipos"),
        fromNav("marketMovers"),
        fromNav("trending"),
        { key: "stockScreener", label: t("stockScreener"), route: "/screener" },
        fromNav("technicalChart"),
        { key: "earningsCalendar", label: t("earningsCalendar"), route: "/earnings" },
        { key: "catalystCalendar", label: t("catalystCalendar"), route: "/calendar" },
      ],
    },
    {
      title: es ? "Inteligencia" : "Intelligence",
      entries: [
        fromNav("news"),
        fromNav("articles"),
        { key: "aiAnalyst", label: es ? "Analista IA" : "AI Analyst", route: "/dashboard/ai", icon: Sparkles },
        fromNav("marketNewsletter"),
      ],
    },
    {
      title: es ? "Cuenta y herramientas" : "Account and tools",
      entries: [
        fromNav("hedgefunPro"),
        fromNav("tools"),
        ...(user ? [{ key: "account", label: es ? "Cuenta" : "Account", route: "/account", icon: User }] : []),
        { key: "support", label: t("getSupport"), route: "/support", icon: LifeBuoy },
      ],
    },
  ];

  const row = (entry: Entry) => {
    const Icon = entry.icon;
    const isOpen = expanded === entry.key;
    return (
      <li key={entry.key}>
        <div className="flex">
          <button type="button" className="m-drawer-row" aria-current={pathname === entry.route ? "page" : undefined} onClick={() => go(entry.route)}>
            {Icon ? <Icon aria-hidden="true" className="h-4 w-4 shrink-0" /> : <span className="w-4 shrink-0" />}
            <span className="min-w-0 truncate">{entry.label}</span>
          </button>
          {entry.children && (
            <button type="button" className="m-icon-button" aria-expanded={isOpen} aria-label={`${isOpen ? (es ? "Contraer" : "Collapse") : (es ? "Expandir" : "Expand")} ${entry.label}`} onClick={() => setExpanded(isOpen ? null : entry.key)}>
              <ChevronDown aria-hidden="true" className={`h-4 w-4 ${isOpen ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
        {entry.children && isOpen && (
          <ul className="pl-7">
            {entry.children.map((child) => (
              <li key={child.route}>
                <button type="button" className="m-drawer-row font-normal" aria-current={pathname === child.route ? "page" : undefined} onClick={() => go(child.route)}>
                  {t(child.labelKey)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  const control = (label: string, Icon: React.ElementType, onClick: () => void) => (
    <li><button type="button" className="m-drawer-row" onClick={onClick}><Icon aria-hidden="true" className="h-4 w-4" />{label}</button></li>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" aria-describedby={undefined} className="m-scope m-drawer w-[min(320px,86vw)] overflow-y-auto overscroll-contain p-0 md:hidden">
        <SheetTitle className="px-4 pt-4 pb-1">{BRAND.name}</SheetTitle>
        <nav aria-label={es ? "Navegación" : "Navigation"}>
          {groups.map((group, index) => (
            <div key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.entries.map(row)}
                {index === groups.length - 1 && (
                  <>
                    {control(es ? "Language: English" : "Idioma: Español", Globe, () => setLanguage(es ? "en" : "es"))}
                    {control(theme === "light" ? t("darkMode") : t("lightMode"), theme === "light" ? Moon : Sun, toggleTheme)}
                    {user
                      ? control(t("signOut"), LogOut, () => { onOpenChange(false); void signOut(); })
                      : <>{control(t("logIn"), LogIn, () => go("/login"))}{control(t("signUp"), UserPlus, () => go("/signup"))}</>}
                  </>
                )}
              </ul>
            </div>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
