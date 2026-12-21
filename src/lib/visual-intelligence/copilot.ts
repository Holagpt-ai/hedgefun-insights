import { isChartCopilotEnabled } from "@/config/chart-renderer.config";
import { envelopeOmitsScreenshots, type IntelligenceContextEnvelope } from "./envelope";

export const CHART_COPILOT_ROUTE = "chart-copilot";
export const PUBLIC_ANALYST_ROUTE = "chat";

export interface ChartCopilotRequest {
  route: typeof CHART_COPILOT_ROUTE;
  envelope: IntelligenceContextEnvelope;
  question: string;
}

export function assertCopilotIsolatedFromPublicAnalyst(route: string): boolean {
  return route !== PUBLIC_ANALYST_ROUTE;
}

export function prepareChartCopilotRequest(
  envelope: IntelligenceContextEnvelope,
  question: string,
  env?: Record<string, string | boolean | undefined>,
): ChartCopilotRequest | null {
  if (!isChartCopilotEnabled(env)) return null;
  if (!envelopeOmitsScreenshots(envelope)) return null;
  if (!question.trim()) return null;
  return {
    route: CHART_COPILOT_ROUTE,
    envelope,
    question: question.trim(),
  };
}

/**
 * Chart Copilot reuses homepage-intelligence eligibility/quotas when explicitly enabled.
 * It remains isolated from the public AI Analyst `chat` route.
 */
export function chartCopilotActivationState(
  env?: Record<string, string | boolean | undefined>,
): "disabled" | "prepared" {
  return isChartCopilotEnabled(env) ? "prepared" : "disabled";
}
