import { VisualIntelligenceAction } from "@/components/charts/VisualIntelligenceAction";
import type { IntelligenceContextEnvelope } from "@/lib/visual-intelligence/envelope";
import type { VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";

export function ContextualExplainButton({
  envelope,
  question,
  lang = "en",
  className = "inline-flex items-center rounded border border-border px-2 py-1 text-xs",
  label,
}: {
  envelope: IntelligenceContextEnvelope | null;
  question: string;
  lang?: VisualIntelligenceLang;
  className?: string;
  label?: string;
}) {
  if (!envelope) return null;
  return (
    <VisualIntelligenceAction
      envelope={envelope}
      question={question}
      lang={lang}
      className={className}
      intent="explain"
    />
  );
}