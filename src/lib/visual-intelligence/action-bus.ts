import type { IntelligenceContextEnvelope } from "./envelope";

export type VisualIntelligenceIntent = "explain" | "ask";

export interface VisualIntelligenceAction {
  intent: VisualIntelligenceIntent;
  envelope: IntelligenceContextEnvelope;
  question: string;
}

type Listener = (action: VisualIntelligenceAction) => void;

const listeners = new Set<Listener>();

export function subscribeVisualIntelligence(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publishVisualIntelligence(action: VisualIntelligenceAction): void {
  for (const listener of listeners) listener(action);
}

export function resetVisualIntelligenceBusForTests(): void {
  listeners.clear();
}
