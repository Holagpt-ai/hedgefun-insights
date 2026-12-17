import type { KeyboardEvent } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLocation } from "react-router-dom";
import { getEffectiveLanguage } from "@/config/locale-v1.policy";
import { homepageV21Copy, type HomepageV21Lang } from "@/lib/homepage/homepage-v21-copy";

export function useHomepageCopy() {
  const { language } = useLanguage();
  const { pathname } = useLocation();
  const lang = getEffectiveLanguage(language, pathname) as HomepageV21Lang;
  return { lang, copy: homepageV21Copy(lang) };
}

export function HomepageTabs<T extends string>({ id, label, tabs, value, onChange }: {
  id: string; label: string; tabs: readonly { id: T; label: string }[]; value: T; onChange: (value: T) => void;
}) {
  const keyboard = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(tabs[next].id);
    document.getElementById(`${id}-tab-${tabs[next].id}`)?.focus();
  };
  return <div className="hp-tabs" role="tablist" aria-label={label}>
    {tabs.map((tab, index) => <button key={tab.id} type="button" role="tab" id={`${id}-tab-${tab.id}`}
      aria-controls={`${id}-panel-${tab.id}`} aria-selected={value === tab.id} tabIndex={value === tab.id ? 0 : -1}
      onClick={() => onChange(tab.id)} onKeyDown={(e) => keyboard(e, index)}>{tab.label}</button>)}
  </div>;
}
