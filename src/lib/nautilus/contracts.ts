/**
 * QT-01 research contracts only. No worker, no production writes, no broker path.
 * Nautilus remains a future isolated Python runtime; these types must not be
 * imported into a live execution client.
 */

export const SCANNER_SIGNAL_SCHEMA_VERSION = "1";
export const SIMULATION_EVENT_SCHEMA_VERSION = "1";
export const PINNED_NAUTILUS_RELEASE = "1.231.0";

export interface ScannerSignalEnvelope {
  signal_id: string;
  schema_version: typeof SCANNER_SIGNAL_SCHEMA_VERSION;
  strategy_candidate: string;
  symbol: string;
  venue: string;
  detected_at: string;
  event_at: string;
  provider_at: string;
  session: "regular" | "extended" | "closed" | "unknown";
  data_delay: "delayed" | "unknown";
  price?: number;
  vwap?: number;
  hod?: number;
  lod?: number;
  volume?: number;
  rvol?: number;
  velocity?: number;
  acceleration?: number;
  float?: number;
  catalyst_evidence_ids: string[];
  source_snapshot_version: string;
}

export interface SimulationEvent {
  schema_version: typeof SIMULATION_EVENT_SCHEMA_VERSION;
  engine_run_id: string;
  strategy_version: string;
  risk_policy_version: string;
  input_signal_id: string;
  lifecycle: "signal" | "qualified" | "rejected" | "order" | "fill" | "position" | "exit";
  market_timestamp: string;
  processing_timestamp: string;
  fee_model: string;
  slippage_model: string;
  latency_model: string;
  rejection_or_exit_reason?: string | null;
  sequence: number;
}

export const NAUTILUS_V1_CONSTRAINTS = {
  liveExecutionClient: false,
  brokerCredentials: false,
  realMoneyPath: false,
  frontendBundle: false,
  productionWrites: false,
  paperBrokerFromTradeCanvas: false,
  delayedPaperLabel: "delayed paper simulation",
} as const;

export function nautilusAllowsLiveExecution(): false {
  return NAUTILUS_V1_CONSTRAINTS.liveExecutionClient;
}

/** Strategy Lab / paper visualization API (QT-01). Authoritative P&L lives in the worker. */
export const STRATEGY_LAB_RESULT_SCHEMA_VERSION = "1";

export interface PaperTradeRecord {
  trade_id: string;
  signal_id: string;
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  price: number;
  fees: number;
  market_timestamp: string;
  reason: string;
}

export interface EquityCurvePoint {
  market_timestamp: string;
  equity: number;
  cash: number;
  unrealized_pnl: number;
}

export interface StrategyLabResult {
  schema_version: typeof STRATEGY_LAB_RESULT_SCHEMA_VERSION;
  engine?: "stage-a" | "nautilus-backtest-node";
  engine_run_id: string;
  strategy_version: string;
  risk_policy_version: string;
  data_delay_label: string;
  nautilus_release: string;
  events: SimulationEvent[];
  trades: PaperTradeRecord[];
  closed_positions_pnl: number;
  rejected_signals: { signal_id: string; reason: string }[];
  equity_curve: EquityCurvePoint[];
  reconciliation_ok: boolean;
  reconciliation_notes: string[];
}
