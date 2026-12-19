import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { homepageIntelligenceCopy, homepageQuestion, type HomepageContext } from "@/lib/homepage/homepage-intelligence";
import { useHomepageCopy } from "./HomepageTabs";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

type Request = { id: number; context: HomepageContext | null; question: string };
type Availability = "signed-out" | "checking" | "enabled" | "gated";
type HomepageIntelligenceValue = {
  request: Request | null;
  availability: Availability;
  enabled: boolean;
  explain: (context: HomepageContext | null, question: string) => void;
};
const Context = createContext<HomepageIntelligenceValue | null>(null);

export function HomepageIntelligenceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const { lang } = useHomepageCopy();
  const [request, setRequest] = useState<Request | null>(null);
  const [availability, setAvailability] = useState<Availability>(userId ? "checking" : "signed-out");
  const sequence = useRef(0);
  const explain = (context: HomepageContext | null, question: string) => setRequest({ id: ++sequence.current, context, question });
  useEffect(() => {
    let cancelled = false;
    setAvailability(userId ? "checking" : "signed-out");
    if (!userId) return () => { cancelled = true; };
    void (async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error || !session) { if (!cancelled) setAvailability("signed-out"); return; }
        const response = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/homepage-intelligence", {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + session.access_token },
          body: JSON.stringify({ action: "status", question: "Homepage AI availability", history: [], model: "fast", context: null, language: lang }),
        });
        const body = await response.json();
        if (!cancelled) setAvailability(response.ok && body?.enabled === true ? "enabled" : "gated");
      } catch { if (!cancelled) setAvailability("gated"); }
    })();
    return () => { cancelled = true; };
  }, [userId, lang]);
  return <Context.Provider value={{ request, availability, enabled: availability === "enabled", explain }}>{children}</Context.Provider>;
}

export function useHomepageIntelligence() {
  const value = useContext(Context);
  if (!value) throw new Error("HomepageIntelligenceProvider is required");
  return value;
}

export function HomepageExplainButton({ context, className = "hp-ask-icon", subject }: { context: HomepageContext; className?: string; subject?: string }) {
  const { explain } = useHomepageIntelligence();
  const { lang } = useHomepageCopy();
  const copy = homepageIntelligenceCopy[lang];
  const label = copy.explain + (context.kind === "symbol" ? " " + context.symbol : subject ? ": " + subject : "");
  return <button type="button" className={className} aria-label={label} title={label}
    onClick={() => explain(context, homepageQuestion(context, lang))}>✦</button>;
}

export function HomepageMarketExplainButton({ className = "hp-control", label: labelOverride, iconOnly = false }: { className?: string; label?: string; iconOnly?: boolean } = {}) {
  const { explain } = useHomepageIntelligence();
  const { lang } = useHomepageCopy();
  const label = labelOverride ?? (lang === "es" ? "Explicar el mercado" : "Explain the market");
  return <button type="button" className={className} aria-label={label} title={label} onClick={() => explain(null,
    lang === "es" ? "¿Qué datos importan hoy en el mercado?" : "What matters in the market today?")}>{iconOnly ? "✦" : label}</button>;
}
