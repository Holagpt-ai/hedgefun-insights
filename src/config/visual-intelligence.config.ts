/** Site-wide contextual explain + chart panel (homepage-intelligence route). */
export const VISUAL_INTELLIGENCE_ENV = "VITE_STOCKSIST_VISUAL_INTELLIGENCE_ENABLED";

export function isVisualIntelligenceClientEnabled(
  env: Record<string, string | boolean | undefined> = import.meta.env as Record<string, string | boolean | undefined>,
): boolean {
  const raw = env[VISUAL_INTELLIGENCE_ENV];
  if (raw === "false") return false;
  return true;
}