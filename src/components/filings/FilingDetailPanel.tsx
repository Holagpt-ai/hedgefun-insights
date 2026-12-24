import { useEffect, useMemo, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AuthModals } from "@/components/auth/AuthModals";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { filingCopy, suggestedFilingQuestions, type FilingLang } from "@/lib/filings/filing-copy";
import { extractFilingDocument } from "@/lib/filings/filing-document";
import type { HomepageFiling } from "@/lib/homepage/homepage-filing-selection";
import { homepageIntelligenceCopy, safeHomepageSourceUrl, type HomepageAnswer } from "@/lib/homepage/homepage-intelligence";
import { useHomepageIntelligence } from "@/components/home/v21/HomepageIntelligenceContext";

type FilingBrief = {
  documentAvailable: boolean;
  bullets: string[];
  items: string[];
  sourceOnly: boolean;
};

async function fetchFilingBrief(id: string, language: FilingLang): Promise<FilingBrief> {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const response = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/homepage-intelligence", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({ action: "filing_brief", id, language }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || typeof body !== "object") {
    return { documentAvailable: false, bullets: [], items: [], sourceOnly: true };
  }
  const bullets = Array.isArray(body.bullets) ? body.bullets.filter((item: unknown) => typeof item === "string") : [];
  const items = Array.isArray(body.items) ? body.items.filter((item: unknown) => typeof item === "string") : [];
  const documentAvailable = body.documentAvailable === true && bullets.length > 0;
  return { documentAvailable, bullets, items, sourceOnly: !documentAvailable };
}

export function FilingDetailPanel({
  filing,
  lang,
  open,
  onOpenChange,
}: {
  filing: HomepageFiling | null;
  lang: FilingLang;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const copy = filingCopy[lang];
  const aiCopy = homepageIntelligenceCopy[lang];
  const { user } = useAuth();
  const { availability } = useHomepageIntelligence();
  const [brief, setBrief] = useState<FilingBrief | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<HomepageAnswer | null>(null);
  const [answerError, setAnswerError] = useState("");
  const [answerLoading, setAnswerLoading] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!open || !filing) return;
    let cancelled = false;
    setBrief(null);
    setAnswer(null);
    setAnswerError("");
    setQuestion("");
    setBriefLoading(true);
    void fetchFilingBrief(filing.id, lang).then((result) => {
      if (!cancelled) setBrief(result);
    }).finally(() => { if (!cancelled) setBriefLoading(false); });
    return () => { cancelled = true; };
  }, [filing, lang, open]);

  const questions = useMemo(() => filing ? suggestedFilingQuestions({
    symbol: filing.symbol, title: filing.title, kind: filing.kind, items: brief?.items, lang,
  }) : [], [brief?.items, filing, lang]);

  const ask = async (text: string) => {
    if (!filing) return;
    const q = text.trim().slice(0, 1500);
    if (!q) return;
    setQuestion(q);
    setAnswer(null);
    setAnswerError("");
    if (!user) { setAnswerError("SIGNUP_PROMPT"); return; }
    if (availability !== "enabled") { setAnswerError(availability === "signed-out" ? "SIGNUP_PROMPT" : "GATED"); return; }
    setAnswerLoading(true);
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error || !session) { setAnswerError("SIGNUP_PROMPT"); return; }
      const response = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/homepage-intelligence", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: "Bearer " + session.access_token,
        },
        body: JSON.stringify({
          question: q, history: [], model: "fast", language: lang,
          context: { kind: "filing", id: filing.id },
        }),
      });
      const body = await response.json();
      if (!response.ok) { setAnswerError(typeof body.error === "string" ? body.error : "UNAVAILABLE"); return; }
      if (typeof body.answer !== "string" || !Array.isArray(body.sources)) { setAnswerError("UNAVAILABLE"); return; }
      setAnswer(body as HomepageAnswer);
    } catch {
      setAnswerError("UNAVAILABLE");
    } finally {
      setAnswerLoading(false);
    }
  };

  if (!filing) return null;
  const sourceUrl = safeHomepageSourceUrl(filing.url);
  const fallbackBullets = !brief?.documentAvailable && filing.description
    ? extractFilingDocument(filing.description).bullets
    : [];
  const takeaways = brief?.documentAvailable ? brief.bullets : [];
  const errorMessage = answerError === "SIGNUP_PROMPT" ? copy.signIn
    : answerError === "GATED" ? copy.gated
    : answerError === "DAILY_LIMIT_REACHED" || answerError === "RATE_LIMITED" ? copy.rate
    : answerError ? copy.unavailable : "";

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side={mobile ? "bottom" : "right"}
          className={mobile ? "max-h-[90vh] overflow-y-auto rounded-t-2xl" : "w-full overflow-y-auto sm:max-w-lg"}
          data-testid="filing-detail-panel"
        >
          <SheetHeader className="space-y-2 text-left">
            <SheetTitle>{copy.detail}</SheetTitle>
            <p className="text-sm text-muted-foreground">
              {filing.symbol} · {filing.kind === "filing" ? copy.filingKind : copy.announcementKind} · {filing.date}
            </p>
          </SheetHeader>
          <div className="mt-4 space-y-4 text-sm">
            <div>
              <h3 className="font-semibold">{filing.title}</h3>
              {filing.companyName ? <p className="text-muted-foreground">{filing.companyName}</p> : null}
            </div>
            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{copy.takeaways}</h4>
              {briefLoading ? <p role="status">{copy.loading}</p>
                : takeaways.length ? <ul className="list-disc space-y-1 pl-5">{takeaways.map((item) => <li key={item}>{item}</li>)}</ul>
                : <p className="text-muted-foreground">{copy.sourceOnly}</p>}
              {!briefLoading && !takeaways.length && fallbackBullets.length ? (
                <ul className="mt-2 list-disc space-y-1 pl-5">{fallbackBullets.map((item) => <li key={item}>{item}</li>)}</ul>
              ) : null}
            </section>
            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{copy.originalSource}</h4>
              {sourceUrl ? (
                <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--hp-blue,#1663d9)] underline">
                  {filing.source} · {filing.title}
                </a>
              ) : <p>{filing.source}</p>}
            </section>
            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{copy.suggested}</h4>
              <div className="flex flex-col gap-2">
                {questions.map((item) => (
                  <button key={item} type="button" className="rounded border border-border px-3 py-2 text-left text-sm" onClick={() => void ask(item)}>
                    {item}
                  </button>
                ))}
              </div>
            </section>
            <section>
              <button type="button" className="rounded bg-[var(--hp-blue,#1663d9)] px-3 py-2 text-sm font-semibold text-white" onClick={() => void ask(questions[0] ?? filing.title)}>
                {copy.ask}
              </button>
              {answerLoading ? <p className="mt-2" role="status">{copy.asking}</p> : null}
              {errorMessage ? <p className="mt-2" role="status">{errorMessage}</p> : null}
              {answerError === "SIGNUP_PROMPT" ? (
                <button type="button" className="mt-2 text-sm underline" onClick={() => setAuthMode("login")}>{aiCopy.signup}</button>
              ) : null}
              {answer ? (
                <div className="mt-3 space-y-2">
                  <p>{answer.answer}</p>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{copy.sources}</h4>
                  {answer.sources.length ? (
                    <ul className="space-y-1">
                      {answer.sources.map((source) => {
                        const url = safeHomepageSourceUrl(source.url);
                        return <li key={source.id}>[{source.id}] {url ? <a href={url} target="_blank" rel="noopener noreferrer">{source.title}</a> : source.title}</li>;
                      })}
                    </ul>
                  ) : <p className="text-muted-foreground">{copy.noSources}</p>}
                </div>
              ) : null}
            </section>
          </div>
        </SheetContent>
      </Sheet>
      <AuthModals mode={authMode} onClose={() => setAuthMode(null)} onSwitch={setAuthMode} />
    </>
  );
}
