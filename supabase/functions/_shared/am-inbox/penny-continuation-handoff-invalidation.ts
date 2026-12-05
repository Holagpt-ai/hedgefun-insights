/**
 * Penny handoff invalidation — revoke only with evaluator invalidation evidence.
 */

import type { PennyContinuationInput } from "../screeners/penny-continuation-types.ts";
import { pennyContinuationInvalidators } from "../screeners/penny-continuation-signals.ts";
import type { PennyReasonCode } from "../screeners/penny-continuation-types.ts";
import type { PennyContinuationIntegrationResult } from "../screeners/penny-continuation-integration-types.ts";

const REVOKE_INVALIDATION_REASONS = new Set<PennyReasonCode>([
  "CATALYST_INVALIDATED",
  "CONTINUATION_INVALIDATED",
  "SPREAD_WIDE",
]);

export function pennyHandoffRevocationSymbolsFromIntegration(
  integration: PennyContinuationIntegrationResult,
): string[] {
  const out: string[] = [];
  for (const rejection of integration.rejections) {
    if (rejection.symbol === "*") continue;
    const reasons = rejection.result?.reasons ?? [];
    const hasRevokeEvidence = reasons.some((r) => REVOKE_INVALIDATION_REASONS.has(r));
    if (hasRevokeEvidence) out.push(rejection.symbol);
  }
  return out;
}

export function pennyHandoffRevocationSymbolsFromInput(
  input: PennyContinuationInput,
): string[] {
  const invalidators = pennyContinuationInvalidators(input);
  if (invalidators.some((r) => REVOKE_INVALIDATION_REASONS.has(r))) {
    return [input.symbol];
  }
  return [];
}