import { visualIntelligenceCopy, type VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";
import { chartCopilotActivationState } from "@/lib/visual-intelligence/copilot";

export function ChartCopilotPanel({ lang = "en" }: { lang?: VisualIntelligenceLang }) {
  const copy = visualIntelligenceCopy[lang];
  const state = chartCopilotActivationState();
  return (
    <aside
      className="rounded border border-border bg-muted/30 p-3 text-xs text-muted-foreground"
      data-testid="chart-copilot-panel"
      data-copilot-state={state}
    >
      <p>{copy.copilotIsolated}</p>
      {state === "disabled" ? <p className="mt-1">{copy.copilotOff}</p> : null}
    </aside>
  );
}
