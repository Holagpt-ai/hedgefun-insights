import { validateSymbol } from "@/journal/calc";
import type { BrokerAdapter } from "@/lib/execution/broker/broker-adapter";
import type {
  BrokerAccount,
  BrokerCapabilities,
  BrokerOrder,
  BrokerPosition,
  CancelOrderResult,
  ClosePositionRequest,
  MarketOrderRequest,
  OrderRequest,
  OrderResult,
} from "@/lib/execution/broker/types";

/** Extension hooks for later simulation fidelity (Sprint 0 stubs). */
export interface PaperBrokerSimulationHooks {
  slippageBps?: number;
  latencyMs?: number;
  rejectProbability?: number;
}

export interface PaperBrokerAdapterOptions {
  accountId?: string;
  initialBuyingPower?: number;
  hooks?: PaperBrokerSimulationHooks;
  now?: () => number;
  idFactory?: () => string;
}

const PAPER_CAPABILITIES: BrokerCapabilities = {
  supportsMarketOrders: true,
  supportsLimitOrders: true,
  supportsStopOrders: false,
  supportsStopLimitOrders: false,
  supportsTrailingStops: false,
  supportsExtendedHours: false,
  supportsFractionalShares: false,
  supportsOrderCancel: true,
  supportsPartialFills: false,
};

const SUPPORTED_TIF = new Set(["day", "gtc"]);

export class PaperBrokerAdapter implements BrokerAdapter {
  readonly adapterId = "paper";
  readonly displayName = "Stocksist Paper (simulated)";
  readonly executionSurface = "simulation" as const;

  private buyingPower: number;
  private readonly equity: number;
  private readonly accountId: string;
  private readonly hooks: PaperBrokerSimulationHooks;
  private readonly now: () => number;
  private readonly idFactory: () => string;
  private readonly orders = new Map<string, BrokerOrder>();
  private readonly positions = new Map<string, BrokerPosition>();
  private readonly lastPrices = new Map<string, number>();
  private readonly clientOrderIds = new Set<string>();
  private readonly issuedOrderIds = new Set<string>();

  constructor(options: PaperBrokerAdapterOptions = {}) {
    const hookError = validateSimulationHooks(options.hooks ?? {});
    if (hookError) {
      throw new Error(`INVALID_SIMULATION_CONFIG:${hookError}`);
    }
    this.accountId = options.accountId ?? "paper-default";
    this.buyingPower = options.initialBuyingPower ?? 100_000;
    this.equity = this.buyingPower;
    this.hooks = options.hooks ?? {};
    this.now = options.now ?? (() => Date.now());
    this.idFactory = options.idFactory ?? (() => `paper-${this.now()}`);
  }

  /** Test helper — seed reference price for fills. */
  setReferencePrice(symbol: string, price: number): void {
    this.lastPrices.set(symbol.toUpperCase(), price);
  }

  getCapabilities(): BrokerCapabilities {
    return { ...PAPER_CAPABILITIES };
  }

  async getAccount(): Promise<BrokerAccount> {
    return {
      accountId: this.accountId,
      displayName: "Stocksist Paper Simulation",
      currency: "USD",
      buyingPower: this.buyingPower,
      equity: this.equity,
      isSimulated: true,
    };
  }

  async getPositions(): Promise<BrokerPosition[]> {
    return [...this.positions.values()];
  }

  async getOrders(): Promise<BrokerOrder[]> {
    return [...this.orders.values()];
  }

  async getOrder(orderId: string): Promise<BrokerOrder | null> {
    return this.orders.get(orderId) ?? null;
  }

  async submitOrder(request: OrderRequest): Promise<OrderResult> {
    if (this.hooks.rejectProbability != null && Math.random() < this.hooks.rejectProbability) {
      return {
        ok: false,
        order: null,
        errorCode: "SIM_REJECTED",
        errorMessage: "Simulated rejection",
      };
    }

    const symbol = request.symbol?.trim().toUpperCase() ?? "";
    if (!isValidSimulatedSymbol(symbol)) {
      return failOrder("INVALID_SYMBOL", "Invalid symbol");
    }
    if (request.side !== "buy" && request.side !== "sell") {
      return failOrder("INVALID_SIDE", "Invalid side");
    }

    const qtyParsed = validateSimulatedQuantity(request.quantity, PAPER_CAPABILITIES.supportsFractionalShares);
    if (isOrderFailure(qtyParsed)) return qtyParsed;
    const qty = qtyParsed;

    if (request.clientOrderId) {
      const key = request.clientOrderId.trim();
      if (this.clientOrderIds.has(key)) {
        return failOrder("DUPLICATE_CLIENT_ORDER_ID", "Duplicate client order id");
      }
    }

    if (request.timeInForce && !SUPPORTED_TIF.has(request.timeInForce)) {
      return failOrder("UNSUPPORTED_TIF", "Unsupported time in force");
    }

    if (request.kind === "stop" || request.kind === "stop_limit") {
      return failOrder("UNSUPPORTED", "Paper broker does not support stop orders");
    }

    const ref =
      request.kind === "limit"
        ? request.limitPrice
        : (this.lastPrices.get(symbol) ?? null);
    const refParsed = validateSimulatedPrice(ref);
    if (isOrderFailure(refParsed)) return refParsed;
    const refPrice = refParsed;

    if (request.kind === "limit") {
      const limitParsed = validateSimulatedPrice(request.limitPrice);
      if (isOrderFailure(limitParsed)) return limitParsed;
    }

    if (request.side === "sell") {
      const pos = this.positions.get(symbol);
      if (!pos || pos.quantity < qty) {
        return failOrder(
          "INSUFFICIENT_POSITION",
          "Insufficient simulated position for sell",
        );
      }
    }

    const slip = (this.hooks.slippageBps ?? 0) / 10_000;
    const fillParsed = validateSimulatedPrice(
      request.side === "buy" ? refPrice * (1 + slip) : refPrice * (1 - slip),
    );
    if (isOrderFailure(fillParsed)) return fillParsed;
    const fillPrice = fillParsed;
    const notional = fillPrice * qty;
    if (!Number.isFinite(notional) || notional <= 0) {
      return failOrder("INVALID_NOTIONAL", "Invalid simulated notional");
    }

    if (request.side === "buy" && notional > this.buyingPower) {
      return failOrder(
        "INSUFFICIENT_BUYING_POWER",
        "Insufficient simulated buying power",
      );
    }

    const ts = new Date(this.now()).toISOString();
    const orderId = this.idFactory();
    if (this.issuedOrderIds.has(orderId)) {
      return failOrder("DUPLICATE_ORDER_ID", "Duplicate simulated order id");
    }
    if (request.clientOrderId) {
      this.clientOrderIds.add(request.clientOrderId.trim());
    }
    this.issuedOrderIds.add(orderId);

    const order: BrokerOrder = {
      orderId,
      clientOrderId: request.clientOrderId ?? null,
      symbol,
      side: request.side,
      status: "filled",
      quantity: qty,
      filledQuantity: qty,
      limitPrice: request.kind === "limit" ? request.limitPrice : null,
      stopPrice: null,
      submittedAt: ts,
      updatedAt: ts,
      isSimulated: true,
    };
    this.orders.set(orderId, order);
    this.applyFill(symbol, request.side, qty, fillPrice);
    return { ok: true, order, errorCode: null, errorMessage: null };
  }

  async cancelOrder(orderId: string): Promise<CancelOrderResult> {
    const order = this.orders.get(orderId);
    if (!order) {
      return { ok: false, order: null, errorCode: "NOT_FOUND", errorMessage: "Order not found" };
    }
    if (order.status === "filled") {
      return { ok: false, order, errorCode: "NOT_CANCELLABLE", errorMessage: "Filled order" };
    }
    const updated: BrokerOrder = {
      ...order,
      status: "cancelled",
      updatedAt: new Date(this.now()).toISOString(),
    };
    this.orders.set(orderId, updated);
    return { ok: true, order: updated, errorCode: null, errorMessage: null };
  }

  async closePosition(request: ClosePositionRequest): Promise<OrderResult> {
    const symbol = request.symbol.toUpperCase();
    const pos = this.positions.get(symbol);
    if (!pos || pos.quantity <= 0) {
      return {
        ok: false,
        order: null,
        errorCode: "NO_POSITION",
        errorMessage: "No open simulated position",
      };
    }
    const qty = request.quantity ?? pos.quantity;
    const closeQtyParsed = validateSimulatedQuantity(qty, PAPER_CAPABILITIES.supportsFractionalShares);
    if (isOrderFailure(closeQtyParsed) || closeQtyParsed > pos.quantity) {
      return failOrder(
        "INSUFFICIENT_POSITION",
        "Close quantity exceeds simulated position",
      );
    }
    const market: MarketOrderRequest = {
      kind: "market",
      symbol,
      side: pos.side === "long" ? "sell" : "buy",
      quantity: closeQtyParsed,
      clientOrderId: request.clientOrderId,
    };
    return this.submitOrder(market);
  }

  private applyFill(symbol: string, side: "buy" | "sell", qty: number, price: number): void {
    const existing = this.positions.get(symbol);
    if (side === "buy") {
      this.buyingPower -= price * qty;
      if (!existing) {
        this.positions.set(symbol, {
          symbol,
          quantity: qty,
          averageEntryPrice: price,
          marketValue: price * qty,
          unrealizedPnl: 0,
          side: "long",
        });
        return;
      }
      const newQty = existing.quantity + qty;
      const avg =
        (existing.averageEntryPrice * existing.quantity + price * qty) / newQty;
      this.positions.set(symbol, {
        ...existing,
        quantity: newQty,
        averageEntryPrice: avg,
        marketValue: avg * newQty,
      });
      return;
    }

    if (!existing || existing.quantity < qty) {
      throw new Error("paper_apply_fill_invariant");
    }
    this.buyingPower += price * qty;
    const remaining = existing.quantity - qty;
    if (remaining <= 0) {
      this.positions.delete(symbol);
      return;
    }
    this.positions.set(symbol, {
      ...existing,
      quantity: remaining,
      marketValue: existing.averageEntryPrice * remaining,
    });
  }
}

function failOrder(code: string, message: string): OrderResult {
  return { ok: false, order: null, errorCode: code, errorMessage: message };
}

function validateSimulationHooks(hooks: PaperBrokerSimulationHooks): string | null {
  if (hooks.slippageBps != null && (!Number.isFinite(hooks.slippageBps) || hooks.slippageBps < 0)) {
    return "invalid_slippage";
  }
  if (hooks.latencyMs != null && (!Number.isFinite(hooks.latencyMs) || hooks.latencyMs < 0)) {
    return "invalid_latency";
  }
  if (
    hooks.rejectProbability != null &&
    (!Number.isFinite(hooks.rejectProbability) ||
      hooks.rejectProbability < 0 ||
      hooks.rejectProbability > 1)
  ) {
    return "invalid_reject_probability";
  }
  return null;
}

function validateSimulatedQuantity(
  qty: number,
  supportsFractionalShares: boolean,
): number | OrderResult {
  if (!Number.isFinite(qty) || qty <= 0) {
    return failOrder("INVALID_QUANTITY", "Invalid quantity");
  }
  if (!supportsFractionalShares && !Number.isInteger(qty)) {
    return failOrder("FRACTIONAL_NOT_SUPPORTED", "Fractional quantity rejected");
  }
  return qty;
}

function validateSimulatedPrice(
  price: number | null | undefined,
): number | OrderResult {
  if (price == null || !Number.isFinite(price) || price <= 0) {
    return failOrder("INVALID_PRICE", "Invalid price");
  }
  return price;
}

function isOrderFailure(value: number | OrderResult): value is OrderResult {
  return typeof value === "object" && value !== null && "ok" in value && value.ok === false;
}

/** Journal import symbols plus execution synthetic fixtures (e.g. SYNTH_HVOL). */
function isValidSimulatedSymbol(symbol: string): boolean {
  if (validateSymbol(symbol)) return true;
  return /^[A-Z][A-Z0-9_]{2,15}$/.test(symbol);
}
