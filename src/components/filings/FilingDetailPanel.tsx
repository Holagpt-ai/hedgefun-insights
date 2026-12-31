import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CornerDownRight, X } from "lucide-react";
import { useTickerQuickViewSeries } from "@/hooks/useTickerQuickViewSeries";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AuthModals } from "@/components/auth/AuthModals";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { filingCopy, suggestedFilingQuestions, type FilingLang } from "@/lib/filings/filing-copy";
import { extractFilingDocument } from "@/lib/filings/filing-document";
import { reviewedFilingTakeaway } from "@/lib/filings/reviewed-takeaway";
import { filingBriefQuery } from "@/lib/filings/filing-brief";
import { filingPreview, filingPublication } from "@/lib/filings/filing-preview";
import type { HomepageFiling } from "@/lib/homepage/homepage-filing-selection";
import { homepageIntelligenceCopy, safeHomepageSourceUrl, type HomepageAnswer } from "@/lib/homepage/homepage-intelligence";
import { useHomepageIntelligence } from "@/components/home/v21/HomepageIntelligenceContext";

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
  const filingId = filing?.id;
  const briefQuery = useQuery({
    ...filingBriefQuery(filingId ?? "", lang),
    enabled: open && Boolean(filingId),
  });
  const { data: brief, isPending: briefLoading } = briefQuery;
  const quote = useTickerQuickViewSeries(filing?.symbol ?? "", open && Boolean(filing));
  const bars = quote.data?.ohlcv ?? [];
  const lastClose = bars[bars.length - 1]?.close;
  const price = lastClose != null && Number.isFinite(lastClose) && lastClose > 0
    ? new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", {
      style: "currency", currency: "USD", maximumFractionDigits: lastClose < 1 ? 4 : 2,
    }).format(lastClose)
    : null;
  const answerRequest = useRef<AbortController | null>(null);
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
    setAnswer(null);
    setAnswerError("");
    setAnswerLoading(false);
    return () => answerRequest.current?.abort();
  }, [filingId, lang, open]);

  const questions = useMemo(() => filing ? suggestedFilingQuestions({
    symbol: filing.symbol, title: filing.title, kind: filing.kind, items: brief?.items, lang,
  }) : [], [brief?.items, filing, lang]);

  const ask = async (text: string) => {
    if (!filing) return;
    const q = text.trim().slice(0, 1500);
    if (!q) return;
    answerRequest.current?.abort();
    setAnswerLoading(false);
    setAnswer(null);
    setAnswerError("");
    if (!user) { setAnswerError("SIGNUP_PROMPT"); return; }
    if (availability !== "enabled") { setAnswerError(availability === "signed-out" ? "SIGNUP_PROMPT" : "GATED"); return; }
    const request = new AbortController();
    answerRequest.current = request;
    setAnswerLoading(true);
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (request.signal.aborted) return;
      if (error || !session) { setAnswerError("SIGNUP_PROMPT"); return; }
      const response = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/homepage-intelligence", {
        method: "POST",
        signal: request.signal,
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
      if (request.signal.aborted) return;
      if (!response.ok) { setAnswerError(typeof body.error === "string" ? body.error : "UNAVAILABLE"); return; }
      if (typeof body.answer !== "string" || !Array.isArray(body.sources)) { setAnswerError("UNAVAILABLE"); return; }
      setAnswer(body as HomepageAnswer);
    } catch {
      if (!request.signal.aborted) setAnswerError("UNAVAILABLE");
    } finally {
      if (answerRequest.current === request) {
        answerRequest.current = null;
        if (!request.signal.aborted) setAnswerLoading(false);
      }
    }
  };

  if (!filing) return null;
  const sourceUrl = safeHomepageSourceUrl(filing.url);
  const fallbackBullets = !brief?.bullets.length && filing.description
    ? extractFilingDocument(filing.description).bullets
    : [];
  const reviewedTakeaway = reviewedFilingTakeaway(filing);
  const showingReviewed = !brief?.bullets.length && Boolean(reviewedTakeaway);
  const takeaways = brief?.bullets.length ? brief.bullets : reviewedTakeaway ? [reviewedTakeaway] : [];
  const loadingTakeaways = briefLoading && !showingReviewed;
  const moreTakeaways = takeaways.slice(3);
  const publication = filingPublication(brief?.acceptedAt ?? filing.publishedAt, lang);
  const preview = filingPreview(filing, lang);
  const topic = filing.kind === "filing" && /\breverse stock split\b/i.test(takeaways.join(" "))
    ? copy.reverseSplit
    : preview ?? filing.title;
  const errorMessage = answerError === "SIGNUP_PROMPT" ? copy.signIn
    : answerError === "GATED" ? (mobile ? copy.gatedPublic : copy.gated)
    : answerError === "DAILY_LIMIT_REACHED" || answerError === "RATE_LIMITED" ? copy.rate
    : answerError ? copy.unavailable : "";

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side={mobile ? "bottom" : "right"}
          className={mobile
            ? "max-h-[90dvh] overflow-y-auto rounded-t-2xl pb-[calc(1.5rem+env(safe-area-inset-bottom))] data-[state=open]:!animate-none"
            : "w-full overflow-y-auto sm:max-w-lg data-[state=open]:!animate-none"}
          hideCloseButton
          onInteractOutside={(event) => event.preventDefault()}
          data-testid="filing-detail-panel"
        >
          <button
            type="button"
            aria-label={copy.close}
            className="absolute right-2 top-2 z-10 grid h-11 w-11 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => onOpenChange(false)}
          >
            <X aria-hidden="true" className="pointer-events-none h-5 w-5" />
          </button>
          <SheetHeader className="space-y-2 pr-9 text-left">
            <SheetTitle>{copy.detail}</SheetTitle>
            <div className="space-y-1 pr-5">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <strong>{filing.symbol}{filing.companyName ? ":" : ""}</strong>
                {filing.companyName && <span>{filing.companyName}</span>}
                {price && <span className="text-muted-foreground">{price} · {copy.delayedPrice}</span>}
              </p>
              <p className="text-xs text-muted-foreground">
                {filing.kind === "filing" ? copy.filingKind : copy.announcementKind} · {filing.date}
                {publication && <> · <time dateTime={publication.iso}>
                  {publication.easternDate === filing.date ? "" : publication.easternDate + " "}{publication.clock}
                </time> · {publication.age}</>}
              </p>
              <h3 className="text-sm font-semibold">{topic}</h3>
              {topic !== filing.title && <p className="text-xs text-muted-foreground">{filing.title}</p>}
            </div>
          </SheetHeader>
          <div className="mt-4 space-y-4 text-sm">
            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{copy.takeaways}</h4>
              {loadingTakeaways ? <p role="status">{copy.loading}</p>
                : takeaways.length ? <ul className="list-disc space-y-1 pl-5">{takeaways.slice(0, 3).map((item) => <li key={item}>{item}</li>)}</ul>
                : <p className="text-muted-foreground">{copy.sourceOnly}</p>}
              {showingReviewed && <p className="mt-2 text-xs text-muted-foreground">{copy.reviewedExcerpt}</p>}
              {moreTakeaways.length > 0 && (
                <details className="mt-3 rounded border border-border p-2">
                  <summary className="cursor-pointer font-medium">{copy.moreDisclosures}</summary>
                  <ul className="mt-2 list-disc space-y-2 pl-5">{moreTakeaways.map((item) => <li key={item}>{item}</li>)}</ul>
                </details>
              )}
              {!loadingTakeaways && !takeaways.length && fallbackBullets.length ? (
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
              <div className="flex flex-col divide-y divide-border border-y border-border">
                {questions.map((item) => (
                  <button key={item} type="button" className="flex items-start gap-2 px-2 py-3 text-left text-sm hover:bg-muted focus-visible:outline focus-visible:outline-ring" onClick={() => void ask(item)}>
                    <CornerDownRight aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <span>{item}</span>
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
