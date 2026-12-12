import type { OrderSide } from "@/lib/execution/broker/types";
import type { RiskDecision } from "@/lib/execution/risk/risk-decision";
import type { TradeIntent } from "@/lib/execution/intent/trade-intent";

export class RiskDecisionBindingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RiskDecisionBindingError";
  }
}

export function assertRiskDecisionMatchesExecution(
  intent: TradeIntent,
  decision: RiskDecision,
  order: { symbol: string; side: OrderSide; quantity: number },
): void {
  if (decision.tradeIntentId !== intent.id) {
    throw new RiskDecisionBindingError("RISK_DECISION_INTENT_MISMATCH");
  }
  if (intent.symbol.toUpperCase() !== order.symbol.toUpperCase()) {
    throw new RiskDecisionBindingError("RISK_DECISION_SYMBOL_MISMATCH");
  }
  if (intent.side !== order.side) {
    throw new RiskDecisionBindingError("RISK_DECISION_SIDE_MISMATCH");
  }
  if (decision.approvedQuantity !== order.quantity) {
    throw new RiskDecisionBindingError("RISK_DECISION_QUANTITY_MISMATCH");
  }
}