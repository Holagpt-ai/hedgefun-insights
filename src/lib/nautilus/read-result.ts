import { z } from "zod";
import type { StrategyLabResult } from "./contracts";

const timestamp = z.iso.datetime({ offset: true });
const trade = z.object({
  trade_id: z.string(),
  signal_id: z.string(),
  symbol: z.string(),
  side: z.enum(["BUY", "SELL"]),
  quantity: z.number().int().positive(),
  price: z.number().positive(),
  fees: z.number().nonnegative(),
  market_timestamp: timestamp,
  reason: z.string(),
});
const event = z.object({
  schema_version: z.literal("1"),
  engine_run_id: z.string(),
  strategy_version: z.string(),
  risk_policy_version: z.string(),
  input_signal_id: z.string(),
  lifecycle: z.enum(["signal", "qualified", "rejected", "order", "fill", "position", "exit"]),
  market_timestamp: timestamp,
  processing_timestamp: timestamp,
  fee_model: z.string(),
  slippage_model: z.string(),
  latency_model: z.string(),
  rejection_or_exit_reason: z.string().nullish(),
  sequence: z.number().int().positive(),
});
const result = z.object({
  schema_version: z.literal("1"),
  engine: z.enum(["stage-a", "nautilus-backtest-node"]).optional(),
  engine_run_id: z.string().min(1),
  strategy_version: z.string(),
  risk_policy_version: z.string(),
  data_delay_label: z.literal("delayed paper simulation"),
  nautilus_release: z.string(),
  events: z.array(event).max(10_000),
  trades: z.array(trade).max(10_000),
  closed_positions_pnl: z.number(),
  rejected_signals: z.array(z.object({ signal_id: z.string(), reason: z.string() })),
  equity_curve: z.array(z.object({
    market_timestamp: timestamp,
    equity: z.number(),
    cash: z.number(),
    unrealized_pnl: z.number(),
  })),
  reconciliation_ok: z.boolean(),
  reconciliation_notes: z.array(z.string()),
});

export async function readStrategyLabResult(file: File): Promise<StrategyLabResult> {
  if (file.size > 1024 * 1024) {
    throw new Error("Choose a replay result under 1 MiB.");
  }

  const parsed = result.safeParse(JSON.parse(await file.text()));
  if (!parsed.success) {
    throw new Error("This file does not match the Strategy Lab result format.");
  }
  return parsed.data;
}
