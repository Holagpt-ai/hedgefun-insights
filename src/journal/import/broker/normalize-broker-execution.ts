import type { BrokerHistoricalExecution } from "@/lib/broker-connectivity/types";
import { validateSymbol } from "@/journal/calc";
import type { Direction, ExecutionInput, TradeInput } from "@/journal/calc/types";
import { brokerExecutionIdentityKey, IMPORT_SOURCE_BROKER } from "./broker-import-identity";

export type NormalizedBrokerImportRow = {
  externalExecutionId: string;
  identityKey: string;
  trade: TradeInput | null;
  errors: string[];
};

function mapSideToDirection(side: "buy" | "sell"): Direction {
  return side === "sell" ? "short" : "long";
}

export function normalizeBrokerExecutionToTrade(input: {
  execution: BrokerHistoricalExecution;
  userId: string;
  providerId: string;
  journalAccountId: string;
}): NormalizedBrokerImportRow {
  const errors: string[] = [];
  const symbol = validateSymbol(input.execution.symbol);
  if (!symbol) errors.push("invalid_symbol");
  if (!Number.isFinite(input.execution.quantity) || input.execution.quantity <= 0) {
    errors.push("invalid_qty");
  }
  if (!Number.isFinite(input.execution.price) || input.execution.price <= 0) {
    errors.push("invalid_price");
  }
  if (!input.execution.executedAt?.trim()) errors.push("invalid_timestamp");

  const externalExecutionId = input.execution.externalExecutionId.trim();
  const identityKey = brokerExecutionIdentityKey({
    userId: input.userId,
    providerId: input.providerId,
    journalAccountId: input.journalAccountId,
    externalExecutionId,
  });

  if (errors.length > 0) {
    return { externalExecutionId, identityKey, trade: null, errors };
  }

  const direction = mapSideToDirection(input.execution.side);
  const execution: ExecutionInput = {
    id: `${IMPORT_SOURCE_BROKER}-${externalExecutionId}`,
    timestamp: input.execution.executedAt,
    timestampUtc: input.execution.executedAt,
    originalTimezone: "UTC",
    action: input.execution.side === "buy" ? "buy" : "sell",
    quantity: input.execution.quantity,
    price: input.execution.price,
    commission: input.execution.fees,
    feeCurrency: input.execution.currency,
    source: IMPORT_SOURCE_BROKER,
    externalExecutionId,
    idempotencyKey: identityKey,
  };

  const trade: TradeInput = {
    id: `import-${identityKey}`,
    accountId: input.journalAccountId,
    assetClass: "stock",
    instrument: symbol!,
    symbol: symbol!,
    direction,
    status: "closed",
    sessionDate: input.execution.executedAt.slice(0, 10),
    executions: [execution],
    source: "import",
    externalId: externalExecutionId,
  };

  return { externalExecutionId, identityKey, trade, errors: [] };
}