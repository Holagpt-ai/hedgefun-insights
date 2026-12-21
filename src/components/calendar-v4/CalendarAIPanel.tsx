import { Link, useLocation } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { getEffectiveLanguage } from "@/config/locale-v1.policy";
import type { VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";
import type { CalendarV4Event } from "@/lib/calendar-v4/contract";
import { buildCalendarAiAnalystHref, buildCalendarAiHandoffContext } from "@/lib/calendar-v4/ai-handoff";
import { ContextualExplainButton } from "@/components/visual-intelligence/ContextualExplainButton";
import { buildSymbolEnvelope, newsExplainQuestion } from "@/lib/visual-intelligence/envelope-builders";
import { buildIntelligenceContextEnvelope } from "@/lib/visual-intelligence/envelope";

interface Props {
  symbol: string;
  event: CalendarV4Event | null;
  quoteObservedAt: string | null;
}

export function CalendarAIPanel({ symbol, event, quoteObservedAt }: Props) {
  const { language } = useLanguage();
  const { pathname } = useLocation();
  const lang = getEffectiveLanguage(language, pathname) as VisualIntelligenceLang;
  const ctx = event ? buildCalendarAiHandoffContext(event, quoteObservedAt, symbol) : null;
  const href =
    ctx && event
      ? buildCalendarAiAnalystHref(ctx, event.status)
      : `/dashboard/ai?symbol=${encodeURIComponent(symbol)}`;

  const baseEnvelope = buildSymbolEnvelope({
    symbol,
    surface: "calendar",
    lang,
    rangeId: event?.eventDate,
  });
  const contextualEnvelope = baseEnvelope && event
    ? buildIntelligenceContextEnvelope({
        surface: baseEnvelope.surface,
        instrument: baseEnvelope.instrument,
        timeframe: baseEnvelope.timeframe,
        visibleWindow: baseEnvelope.visibleWindow,
        session: baseEnvelope.session,
        indicators: baseEnvelope.indicators,
        annotations: baseEnvelope.annotations,
        evidence: [{
          id: event.eventId,
          kind: "catalyst",
          publishedAt: event.publishedAt ?? event.eventDate,
          sourceUrl: event.sourceUrl,
        }],
        user: baseEnvelope.user,
      })
    : baseEnvelope;

  return (
    <section className="rounded-lg border border-border p-3 bg-muted/20" aria-label="AI Analyst handoff">
      <h4 className="text-xs font-extrabold mb-1">AI Analyst</h4>
      <p className="text-xs text-muted-foreground mb-2">
        Opens AI Analyst with a structured prompt (symbol, catalyst, schedule, source, session). Free accounts
        prefill the prompt; Pro sends when you confirm.
      </p>
      {ctx ? (
        <ul className="text-[10px] text-muted-foreground list-disc pl-4 mb-2">
          <li>{ctx.eventTitle}</li>
          <li>
            {ctx.eventDate}
            {ctx.eventTime ? ` ${ctx.eventTime} ET` : ""}
          </li>
          <li>{ctx.source}</li>
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <ContextualExplainButton
          envelope={contextualEnvelope}
          question={newsExplainQuestion(lang)}
          lang={lang}
          className="rounded border border-border px-2 py-1 text-[11px]"
        />
        <Link to={href} className="text-xs font-bold text-[var(--cal-blue,#1663d9)]">
          Continue in AI Analyst →
        </Link>
      </div>
    </section>
  );
}