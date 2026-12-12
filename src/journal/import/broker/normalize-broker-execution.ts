import type { BrokerHistoricalExecution } from "@/lib/broker-connectivity/types";
import { validateSymbol } from "@/journal/calc";
import type { AssetClass } from "@/journal/calc/types";
import { brokerExecutionIdentityKey, IMPORT_SOURCE_BROKER } from "./broker-import-identity";

export type BrokerStagingExecution = {
  externalExecutionId: string;
  externalAccountId: string;
  externalOrderId: string | null;
  providerId: string;
  journalAccountId: string;
  source: typeof IMPORT_SOURCE_BROKER;
  symbol: string;
  assetClass: AssetClass;
  side: "buy" | "sell";
  quantity: number;
  price: number;
  fees: number;
  currency: string;
  executedAt: string;
  executedAtUtc: string;
  originalTimezone: string;
  identityKey: string;
  tradeMaterialization: "disabled";
};

export type NormalizedBrokerImportRow = {
  externalExecutionId: string;
  identityKey: string;
  stagingExecution: BrokerStagingExecution | null;
  trade: null;
  errors: string[];
};

function isValidIsoTimestamp(value: string): boolean {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

function validateFees(fees: number): boolean {
  return Number.isFinite(fees) && fees >= 0;
}

function resolveAssetClass(
  execution: BrokerHistoricalExecution,
  symbolValid: boolean,
): AssetClass | null {
  if (execution.assetClass) return execution.assetClass;
  if (symbolValid) return "stock";
  return null;
}

export function normalizeBrokerExecution(input: {
  execution: BrokerHistoricalExecution;
  userId: string;
  providerId: string;
  journalAccountId: string;
  expectedExternalAccountId: string;
}): NormalizedBrokerImportRow {
  const errors: string[] = [];
  const externalExecutionId = input.execution.externalExecutionId?.trim() ?? "";
  if (!externalExecutionId) errors.push("missing_external_execution_id");

  if (!input.execution.externalAccountId?.trim()) {
    errors.push("missing_external_account_id");
  } else if (
    input.execution.externalAccountId.trim() !== input.expectedExternalAccountId.trim()
  ) {
    errors.push("external_account_mismatch");
  }

  if (!input.execution.executedAt?.trim() || !isValidIsoTimestamp(input.execution.executedAt)) {
    errors.push("invalid_timestamp");
  }

  if (!Number.isFinite(input.execution.quantity) || input.execution.quantity <= 0) {
    errors.push("invalid_qty");
  }
  if (!Number.isFinite(input.execution.price) || input.execution.price <= 0) {
    errors.push("invalid_price");
  }

  if (input.execution.side !== "buy" && input.execution.side !== "sell") {
    errors.push("invalid_side");
  }

  if (!input.execution.currency?.trim()) {
    errors.push("missing_currency");
  }

  if (!validateFees(input.execution.fees)) {
    errors.push("invalid_fee");
  }

  const symbol = validateSymbol(input.execution.symbol);
  if (!symbol) errors.push("invalid_symbol");

  const assetClass = resolveAssetClass(input.execution, Boolean(symbol));
  if (!assetClass) errors.push("unknown_asset_class");

  const identityKey = brokerExecutionIdentityKey({
    userId: input.userId,
    providerId: input.providerId,
    journalAccountId: input.journalAccountId,
    externalExecutionId: externalExecutionId || "missing",
  });

  if (errors.length > 0) {
    return {
      externalExecutionId,
      identityKey,
      stagingExecution: null,
      trade: null,
      errors,
    };
  }

  const stagingExecution: BrokerStagingExecution = {
    externalExecutionId,
    externalAccountId: input.execution.externalAccountId.trim(),
    externalOrderId: input.execution.externalOrderId,
    providerId: input.providerId,
    journalAccountId: input.journalAccountId,
    source: IMPORT_SOURCE_BROKER,
    symbol: symbol!,
    assetClass: assetClass!,
    side: input.execution.side,
    quantity: input.execution.quantity,
    price: input.execution.price,
    fees: input.execution.fees,
    currency: input.execution.currency.trim().toUpperCase(),
    executedAt: input.execution.executedAt,
    executedAtUtc: input.execution.executedAt,
    originalTimezone: "UTC",
    identityKey,
    tradeMaterialization: "disabled",
  };

  return {
    externalExecutionId,
    identityKey,
    stagingExecution,
    trade: null,
    errors: [],
  };
}

/** @deprecated Use {@link normalizeBrokerExecution} */
export const normalizeBrokerExecutionToTrade = normalizeBrokerExecution;