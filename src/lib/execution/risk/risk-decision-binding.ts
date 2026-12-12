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

  const intentSymbol = intent.symbol.trim().toUpperCase();
  const orderSymbol = order.symbol.trim().toUpperCase();

  if (decision.approvedSymbol && decision.approvedSymbol !== intentSymbol) {
    throw new RiskDecisionBindingError("RISK_DECISION_APPROVED_SYMBOL_DRIFT");
  }
  if (decision.approvedSide && decision.approvedSide !== intent.side) {
    throw new RiskDecisionBindingError("RISK_DECISION_APPROVED_SIDE_DRIFT");
  }
  if (intentSymbol !== orderSymbol) {
    throw new RiskDecisionBindingError("RISK_DECISION_SYMBOL_MISMATCH");
  }
  if (intent.side !== order.side) {
    throw new RiskDecisionBindingError("RISK_DECISION_SIDE_MISMATCH");
  }
  if (decision.approvedQuantity !== order.quantity) {
    throw new RiskDecisionBindingError("RISK_DECISION_QUANTITY_MISMATCH");
  }
  if (
    intent.requestedQuantity != null &&
    decision.approvedQuantity != null &&
    intent.requestedQuantity !== decision.approvedQuantity
  ) {
    throw new RiskDecisionBindingError("RISK_DECISION_INTENT_QUANTITY_DRIFT");
  }
}