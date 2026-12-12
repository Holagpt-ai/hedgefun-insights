import { describe, expect, it } from "vitest";
import { ExecutionRouter } from "@/lib/execution/router/execution-router";
import { createInMemoryTradingEventLog } from "@/lib/execution/events/trading-event-log";
import { PaperBrokerAdapter } from "@/lib/execution/broker/adapters/paper-broker-adapter";
import type { BrokerAdapter } from "@/lib/execution/broker/broker-adapter";
import type { BrokerCapabilities, OrderRequest, OrderResult } from "@/lib/execution/broker/types";
import { assertRiskDecisionMatchesExecution, RiskDecisionBindingError } from "@/lib/execution/risk/risk-decision-binding";
import { buildCatalystMomentumTradeIntent, SYNTH_HIGH_VOL_SYMBOL } from "@/lib/execution/__tests__/fixtures/catalyst-momentum-v1.fixture";
import type { RiskDecision } from "@/lib/execution/risk/risk-decision";

class FakeLiveBrokerAdapter implements BrokerAdapter {
  readonly adapterId = "fake-live";
  readonly displayName = "Fake Live";
  readonly executionSurface = "live" as const;
  getCapabilities(): BrokerCapabilities {
    return {
      supportsMarketOrders: true,
      supportsLimitOrders: false,
      supportsStopOrders: false,
      supportsStopLimitOrders: false,
      supportsTrailingStops: false,
      supportsExtendedHours: false,
      supportsFractionalShares: false,
      supportsOrderCancel: false,
      supportsPartialFills: false,
    };
  }
  getAccount() { return Promise.resolve({ accountId: "x", displayName: "x", currency: "USD", buyingPower: 0, equity: 0, isSimulated: false }); }
  getPositions() { return Promise.resolve([]); }
  getOrders() { return Promise.resolve([]); }
  getOrder() { return Promise.resolve(null); }
  submitOrder(_: OrderRequest): Promise<OrderResult> {
    return Promise.resolve({ ok: true, order: null, errorCode: null, errorMessage: null });
  }
  cancelOrder() { return Promise.resolve({ ok: false, order: null, errorCode: "NO", errorMessage: null }); }
  closePosition() { return Promise.resolve({ ok: false, order: null, errorCode: "NO", errorMessage: null }); }
}

function approvedDecision(intentId: string, qty: number, intent = buildCatalystMomentumTradeIntent({ correlationId: "x", triggerPrice: 10, quantity: qty })): RiskDecision {
  return {
    id: "risk-1",
    tradeIntentId: intentId,
    approved: true,
    reasonCodes: ["APPROVED"],
    approvedSymbol: intent.symbol.toUpperCase(),
    approvedSide: intent.side,
    approvedQuantity: qty,
    approvedNotional: null,
    approvedStopPrice: null,
    evaluatedAt: new Date().toISOString(),
  };
}

describe("execution safety R09", () => {
  it("paper mode rejects non-simulation adapter", async () => {
    const log = createInMemoryTradingEventLog();
    const router = new ExecutionRouter({
      eventLog: log,
      resolveMode: () => "paper",
      resolveBrokerAdapter: () => new FakeLiveBrokerAdapter(),
    });
    const intent = buildCatalystMomentumTradeIntent({ correlationId: "x", triggerPrice: 10, quantity: 1 });
    await expect(router.executeApproved({ intent, decision: approvedDecision(intent.id, 1) }))
      .rejects.toThrow("NON_SIMULATION_BROKER_IN_PAPER_MODE");
  });

  it("rejects mismatched risk decision quantity", () => {
    const intent = buildCatalystMomentumTradeIntent({ correlationId: "bind", triggerPrice: 10, quantity: 5 });
    const decision = approvedDecision(intent.id, 3, intent);
    expect(() =>
      assertRiskDecisionMatchesExecution(intent, decision, {
        symbol: intent.symbol,
        side: intent.side,
        quantity: 5,
      }),
    ).toThrow(RiskDecisionBindingError);
  });

  it("rejects modified intent with reused risk approval snapshot", () => {
    const intent = buildCatalystMomentumTradeIntent({ correlationId: "drift", triggerPrice: 10, quantity: 5 });
    const decision = approvedDecision(intent.id, 5, intent);
    intent.symbol = "OTHER";
    expect(() =>
      assertRiskDecisionMatchesExecution(intent, decision, {
        symbol: "OTHER",
        side: intent.side,
        quantity: 5,
      }),
    ).toThrow(RiskDecisionBindingError);
  });

  it("does not log unknown submissions as rejected orders", async () => {
    const log = createInMemoryTradingEventLog();
    class AmbiguousAdapter implements BrokerAdapter {
      readonly adapterId = "ambiguous";
      readonly displayName = "Ambiguous";
      readonly executionSurface = "simulation" as const;
      getCapabilities() { return new FakeLiveBrokerAdapter().getCapabilities(); }
      getAccount() { return new FakeLiveBrokerAdapter().getAccount(); }
      getPositions() { return Promise.resolve([]); }
      getOrders() { return Promise.resolve([]); }
      getOrder() { return Promise.resolve(null); }
      cancelOrder() { return Promise.resolve({ ok: false, order: null, errorCode: "NO", errorMessage: null }); }
      closePosition() { return Promise.resolve({ ok: false, order: null, errorCode: "NO", errorMessage: null }); }
      submitOrder(): Promise<OrderResult> {
        return Promise.resolve({ ok: true, order: null, errorCode: "AMBIGUOUS", errorMessage: null });
      }
    }
    const router = new ExecutionRouter({
      eventLog: log,
      resolveMode: () => "paper",
      resolveBrokerAdapter: () => new AmbiguousAdapter(),
    });
    const intent = buildCatalystMomentumTradeIntent({ correlationId: "ambig", triggerPrice: 10, quantity: 1 });
    const result = await router.executeApproved({ intent, decision: approvedDecision(intent.id, 1, intent) });
    expect(result.lifecycle).toBe("unknown");
    expect(result.requiresReconciliation).toBe(true);
    expect(log.getEvents().some((e) => e.eventType === "SYSTEM_ERROR")).toBe(true);
    expect(log.getEvents().some((e) => e.eventType === "ORDER_REJECTED")).toBe(false);
  });

  it("paper oversized sell does not mutate position", async () => {
    const paper = new PaperBrokerAdapter({ initialBuyingPower: 10_000 });
    paper.setReferencePrice("ZZZ", 10);
    await paper.submitOrder({ kind: "market", symbol: "ZZZ", side: "buy", quantity: 5 });
    const sell = await paper.submitOrder({ kind: "market", symbol: "ZZZ", side: "sell", quantity: 100 });
    expect(sell.ok).toBe(false);
    expect(sell.errorCode).toBe("INSUFFICIENT_POSITION");
    const positions = await paper.getPositions();
    expect(positions[0]?.quantity).toBe(5);
  });

  it("emits ORDER_ACCEPTED for pending orders", async () => {
    const log = createInMemoryTradingEventLog();
    const paper = new PaperBrokerAdapter();
    paper.setReferencePrice(SYNTH_HIGH_VOL_SYMBOL, 20);
    const submit = await paper.submitOrder({
      kind: "limit",
      symbol: SYNTH_HIGH_VOL_SYMBOL,
      side: "buy",
      quantity: 1,
      limitPrice: 1,
    });
    expect(submit.ok).toBe(true);
    if (!submit.order) throw new Error("missing order");
    submit.order.status = "pending";
    class PendingPaperStub implements BrokerAdapter {
      readonly adapterId = "paper";
      readonly displayName = "Paper stub";
      readonly executionSurface = "simulation" as const;
      getCapabilities() { return paper.getCapabilities(); }
      getAccount() { return paper.getAccount(); }
      getPositions() { return paper.getPositions(); }
      getOrders() { return paper.getOrders(); }
      getOrder(id: string) { return paper.getOrder(id); }
      cancelOrder(id: string) { return paper.cancelOrder(id); }
      closePosition(req) { return paper.closePosition(req); }
      submitOrder() {
        return Promise.resolve({ ok: true, order: submit.order, errorCode: null, errorMessage: null });
      }
    }
    const router = new ExecutionRouter({
      eventLog: log,
      resolveMode: () => "paper",
      resolveBrokerAdapter: () => new PendingPaperStub(),
    });
    const intent = buildCatalystMomentumTradeIntent({ correlationId: "pending", triggerPrice: 20, quantity: 1 });
    const result = await router.executeApproved({ intent, decision: approvedDecision(intent.id, 1) });
    expect(result.lifecycle).toBe("submitted");
    expect(log.getEvents().some((e) => e.eventType === "ORDER_ACCEPTED")).toBe(true);
    expect(log.getEvents().some((e) => e.eventType === "ORDER_FILLED")).toBe(false);
  });
});