import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { homepageIntelligenceCopy, homepageQuestion, type HomepageContext } from "@/lib/homepage/homepage-intelligence";
import { useHomepageCopy } from "./HomepageTabs";

type Request = { id: number; context: HomepageContext | null; question: string };
const Context = createContext<{ request: Request | null; explain: (context: HomepageContext | null, question: string) => void } | null>(null);

export function HomepageIntelligenceProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const sequence = useRef(0);
  const explain = (context: HomepageContext | null, question: string) => setRequest({ id: ++sequence.current, context, question });
  return <Context.Provider value={{ request, explain }}>{children}</Context.Provider>;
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

export function HomepageMarketExplainButton() {
  const { explain } = useHomepageIntelligence();
  const { lang } = useHomepageCopy();
  const label = lang === "es" ? "Explicar el mercado" : "Explain the market";
  return <button type="button" className="hp-control" onClick={() => explain(null,
    lang === "es" ? "¿Qué datos importan hoy en el mercado?" : "What matters in the market today?")}>{label}</button>;
}
