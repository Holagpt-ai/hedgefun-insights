from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class CanonicalBar(BaseModel):
    utc_ms: int = Field(alias="utcMs")
    open: float
    high: float
    low: float
    close: float
    volume: float

    model_config = {"populate_by_name": True}


class ScannerSignalEnvelope(BaseModel):
    signal_id: str
    schema_version: Literal["1"] = "1"
    strategy_candidate: str
    symbol: str
    venue: str
    detected_at: str
    event_at: str
    provider_at: str
    session: Literal["regular", "extended", "closed", "unknown"]
    data_delay: Literal["delayed", "unknown"]
    price: float | None = None
    vwap: float | None = None
    hod: float | None = None
    lod: float | None = None
    volume: float | None = None
    rvol: float | None = None
    catalyst_evidence_ids: list[str] = Field(default_factory=list)
    source_snapshot_version: str


class StrategyConfig(BaseModel):
    strategy_version: str
    risk_policy_version: str
    account_equity: float = 25_000.0
    risk_per_trade_pct: float = 0.005
    max_positions: int = 5
    slippage_bps: float = 5.0
    fee_per_share: float = 0.005
    latency_ms: int = 200
    stop_buffer_pct: float = 0.01
    target_r_multiple: float = 2.0
    min_price: float = 1.0
    participation_cap_pct: float = 0.02
    label: str = "delayed paper simulation"


class SimulationEvent(BaseModel):
    schema_version: Literal["1"] = "1"
    engine_run_id: str
    strategy_version: str
    risk_policy_version: str
    input_signal_id: str
    lifecycle: Literal[
        "signal",
        "qualified",
        "rejected",
        "order",
        "fill",
        "position",
        "exit",
    ]
    market_timestamp: str
    processing_timestamp: str
    fee_model: str
    slippage_model: str
    latency_model: str
    rejection_or_exit_reason: str | None = None
    sequence: int


class PaperTrade(BaseModel):
    trade_id: str
    signal_id: str
    symbol: str
    side: Literal["BUY", "SELL"]
    quantity: int
    price: float
    fees: float
    market_timestamp: str
    reason: str


class PaperPositionSnapshot(BaseModel):
    symbol: str
    quantity: int
    avg_price: float
    unrealized_pnl: float
    market_timestamp: str


class EquityPoint(BaseModel):
    market_timestamp: str
    equity: float
    cash: float
    unrealized_pnl: float


class StrategyLabResult(BaseModel):
    schema_version: Literal["1"] = "1"
    engine: Literal["stage-a", "nautilus-backtest-node"] = "stage-a"
    engine_run_id: str
    strategy_version: str
    risk_policy_version: str
    data_delay_label: str
    nautilus_release: str
    events: list[SimulationEvent]
    trades: list[PaperTrade]
    closed_positions_pnl: float
    rejected_signals: list[dict[str, str]]
    equity_curve: list[EquityPoint]
    reconciliation_ok: bool
    reconciliation_notes: list[str]
