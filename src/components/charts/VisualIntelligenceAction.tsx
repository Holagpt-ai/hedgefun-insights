import { visualIntelligenceCopy, type VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";
import { publishVisualIntelligence } from "@/lib/visual-intelligence/action-bus";
import type { IntelligenceContextEnvelope } from "@/lib/visual-intelligence/envelope";

export function VisualIntelligenceAction({
  envelope,
  question,
  lang = "en",
  intent = "explain",
  className = "inline-flex items-center rounded border border-border px-2 py-1 text-xs",
}: {
  envelope: IntelligenceContextEnvelope;
  question: string;
  lang?: VisualIntelligenceLang;
  intent?: "explain" | "ask";
  className?: string;
}) {
  const copy = visualIntelligenceCopy[lang];
  const label = intent === "ask" ? copy.askAi : copy.explain;
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      title={label}
      onClick={() => publishVisualIntelligence({ intent, envelope, question })}
    >
      {label}
    </button>
  );
}
