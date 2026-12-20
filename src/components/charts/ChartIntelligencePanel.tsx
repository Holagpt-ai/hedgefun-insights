import { useMemo, useState } from "react";
import { isChartCopilotEnabled } from "@/config/chart-renderer.config";
import type { ChartFreshness, OHLCVData } from "@/lib/chart/types";
import { buildSymbolEnvelope } from "@/lib/visual-intelligence/envelope-builders";
import { visualIntelligenceCopy, type VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";
import { useVisualIntelligence } from "@/components/visual-intelligence/VisualIntelligenceProvider";

const SUGGESTED_EN = [
  "What do the visible bars show?",
  "What risks should I review before acting?",
  "What data is still missing for this symbol?",
];
const SUGGESTED_ES = [
  "¿Qué muestran las barras visibles?",
  "¿Qué riesgos debería revisar antes de actuar?",
  "¿Qué datos faltan para este símbolo?",
];

export function ChartIntelligencePanel({
  ticker,
  data,
  freshness,
  lang = "en",
  rangeId = "1D",
}: {
  ticker: string;
  data: OHLCVData[];
  freshness: ChartFreshness;
  lang?: VisualIntelligenceLang;
  rangeId?: string;
}) {
  const copy = visualIntelligenceCopy[lang];
  const copilotOn = isChartCopilotEnabled();
  const vi = useVisualIntelligence();
  const [localQuestion, setLocalQuestion] = useState("");
  const envelope = useMemo(
    () => buildSymbolEnvelope({
      symbol: ticker,
      surface: "chart",
      lang,
      interval: "5m",
      rangeId,
      series: data,
      freshness,
    }),
    [data, freshness, lang, rangeId, ticker],
  );

  const suggestions = lang === "es" ? SUGGESTED_ES : SUGGESTED_EN;

  if (!copilotOn) {
    return (
      <aside
        className="mt-3 rounded border border-border bg-muted/30 p-3 text-xs text-muted-foreground"
        data-testid="chart-intelligence-panel"
        data-chart-ai-state="disabled"
      >
        <p>{copy.copilotIsolated}</p>
        <p className="mt-1">{copy.copilotOff}</p>
        <p className="mt-1">{copy.delayed} · {copy.noRealtime}</p>
      </aside>
    );
  }

  const ask = (question: string) => {
    if (!envelope) return;
    vi.ask({ envelope, question });
  };

  return (
    <aside className="mt-3 space-y-2" data-testid="chart-intelligence-panel" data-chart-ai-state="enabled">
      <p className="text-[11px] text-muted-foreground">{copy.delayed} · {copy.noRealtime}</p>
      <div className="flex flex-wrap gap-1">
        {suggestions.map((q) => (
          <button
            key={q}
            type="button"
            className="rounded border border-border px-2 py-1 text-[11px] hover:border-accent-blue"
            onClick={() => ask(q)}
          >
            {q}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const q = localQuestion.trim();
          if (!q) return;
          ask(q);
          setLocalQuestion("");
        }}
      >
        <input
          type="text"
          value={localQuestion}
          onChange={(e) => setLocalQuestion(e.target.value)}
          className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-1 text-xs"
          placeholder={lang === "es" ? "Pregunta sobre el gráfico" : "Ask about this chart"}
          aria-label={copy.askAi}
        />
        <button type="submit" className="rounded border border-border px-2 py-1 text-xs">
          {copy.explain}
        </button>
      </form>
      <p className="text-[11px] text-muted-foreground">
        {lang === "es" ? "Las respuestas aparecen en el panel contextual." : "Answers appear in the contextual panel."}
      </p>
    </aside>
  );
}