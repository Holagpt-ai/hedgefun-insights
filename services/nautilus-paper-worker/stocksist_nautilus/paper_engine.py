from __future__ import annotations

import math
import uuid
from datetime import datetime, timezone

from stocksist_nautilus.bars import bar_at_or_after, bars_after, sort_bars
from stocksist_nautilus.models import (
    CanonicalBar,
    EquityPoint,
    PaperTrade,
    ScannerSignalEnvelope,
    SimulationEvent,
    StrategyConfig,
    StrategyLabResult,
)
from stocksist_nautilus.reconcile import reconcile_run


def _iso(ms: int) -> str:
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).isoformat().replace("+00:00", "Z")


def _slippage(price: float, bps: float, side: str) -> float:
    mult = 1 + (bps / 10_000) if side == "BUY" else 1 - (bps / 10_000)
    return round(price * mult, 4)


def qualify_breakout(signal: ScannerSignalEnvelope, config: StrategyConfig) -> tuple[bool, str | None]:
    if signal.session != "regular":
        return False, "outside_regular_session"
    if signal.data_delay != "delayed":
        return False, "requires_delayed_feed_label"
    price = signal.price
    vwap = signal.vwap
    hod = signal.hod
    if price is None or vwap is None or hod is None:
        return False, "missing_price_vwap_hod"
    if price < config.min_price:
        return False, "below_min_price"
    if price < vwap:
        return False, "below_vwap"
    if price < hod:
        return False, "below_hod"
    return True, None


def replay_breakout(
    *,
    engine_run_id: str,
    bars: list[CanonicalBar],
    signal: ScannerSignalEnvelope,
    config: StrategyConfig,
    nautilus_release: str,
    session_close_utc_ms: int | None = None,
) -> StrategyLabResult:
    """Deterministic delayed-data paper replay for one Radar breakout signal."""
    ordered = sort_bars(bars)
    events: list[SimulationEvent] = []
    trades: list[PaperTrade] = []
    rejected: list[dict[str, str]] = []
    sequence = 0

    def emit(
        lifecycle: str,
        market_ms: int,
        signal_id: str,
        reason: str | None = None,
    ) -> None:
        nonlocal sequence
        sequence += 1
        events.append(
            SimulationEvent(
                engine_run_id=engine_run_id,
                strategy_version=config.strategy_version,
                risk_policy_version=config.risk_policy_version,
                input_signal_id=signal_id,
                lifecycle=lifecycle,
                market_timestamp=_iso(market_ms),
                processing_timestamp=_iso(market_ms + config.latency_ms),
                fee_model=f"per_share_{config.fee_per_share}",
                slippage_model=f"bps_{config.slippage_bps}",
                latency_model=f"fixed_ms_{config.latency_ms}",
                rejection_or_exit_reason=reason,
                sequence=sequence,
            )
        )

    detected_ms = int(
        datetime.fromisoformat(signal.detected_at.replace("Z", "+00:00")).timestamp() * 1000
    )
    emit("signal", detected_ms, signal.signal_id)

    ok, reject_reason = qualify_breakout(signal, config)
    if not ok:
        emit("rejected", detected_ms, signal.signal_id, reject_reason)
        rejected.append({"signal_id": signal.signal_id, "reason": reject_reason or "rejected"})
        notes, ok_recon = reconcile_run(cash=config.account_equity, trades=trades, closed_pnl=0.0)
        return StrategyLabResult(
            engine_run_id=engine_run_id,
            strategy_version=config.strategy_version,
            risk_policy_version=config.risk_policy_version,
            data_delay_label=config.label,
            nautilus_release=nautilus_release,
            events=events,
            trades=trades,
            closed_positions_pnl=0.0,
            rejected_signals=rejected,
            equity_curve=[EquityPoint(market_timestamp=_iso(detected_ms), equity=config.account_equity, cash=config.account_equity, unrealized_pnl=0.0)],
            reconciliation_ok=ok_recon,
            reconciliation_notes=notes,
        )

    emit("qualified", detected_ms, signal.signal_id)
    entry_bar = bar_at_or_after(ordered, detected_ms + config.latency_ms)
    if entry_bar is None:
        emit("rejected", detected_ms, signal.signal_id, "no_bar_for_entry")
        rejected.append({"signal_id": signal.signal_id, "reason": "no_bar_for_entry"})
        notes, ok_recon = reconcile_run(cash=config.account_equity, trades=trades, closed_pnl=0.0)
        return StrategyLabResult(
            engine_run_id=engine_run_id,
            strategy_version=config.strategy_version,
            risk_policy_version=config.risk_policy_version,
            data_delay_label=config.label,
            nautilus_release=nautilus_release,
            events=events,
            trades=trades,
            closed_positions_pnl=0.0,
            rejected_signals=rejected,
            equity_curve=[EquityPoint(market_timestamp=_iso(detected_ms), equity=config.account_equity, cash=config.account_equity, unrealized_pnl=0.0)],
            reconciliation_ok=ok_recon,
            reconciliation_notes=notes,
        )

    entry_px = _slippage(entry_bar.open, config.slippage_bps, "BUY")
    lod = signal.lod if signal.lod is not None else entry_px * (1 - config.stop_buffer_pct)
    stop_px = round(min(lod, entry_px * (1 - config.stop_buffer_pct)), 4)
    risk_dollars = config.account_equity * config.risk_per_trade_pct
    risk_per_share = max(entry_px - stop_px, 0.01)
    qty = int(math.floor(risk_dollars / risk_per_share))
    if qty < 1:
        emit("rejected", entry_bar.utc_ms, signal.signal_id, "size_below_one_share")
        rejected.append({"signal_id": signal.signal_id, "reason": "size_below_one_share"})
        notes, ok_recon = reconcile_run(cash=config.account_equity, trades=trades, closed_pnl=0.0)
        return StrategyLabResult(
            engine_run_id=engine_run_id,
            strategy_version=config.strategy_version,
            risk_policy_version=config.risk_policy_version,
            data_delay_label=config.label,
            nautilus_release=nautilus_release,
            events=events,
            trades=trades,
            closed_positions_pnl=0.0,
            rejected_signals=rejected,
            equity_curve=[EquityPoint(market_timestamp=_iso(detected_ms), equity=config.account_equity, cash=config.account_equity, unrealized_pnl=0.0)],
            reconciliation_ok=ok_recon,
            reconciliation_notes=notes,
        )

    max_participation = max(int(entry_bar.volume * config.participation_cap_pct), 1)
    if qty > max_participation:
        qty = max_participation
        if qty < 1:
            emit("rejected", entry_bar.utc_ms, signal.signal_id, "participation_cap")
            rejected.append({"signal_id": signal.signal_id, "reason": "participation_cap"})
            notes, ok_recon = reconcile_run(cash=config.account_equity, trades=trades, closed_pnl=0.0)
            return StrategyLabResult(
                engine_run_id=engine_run_id,
                strategy_version=config.strategy_version,
                risk_policy_version=config.risk_policy_version,
                data_delay_label=config.label,
                nautilus_release=nautilus_release,
                events=events,
                trades=trades,
                closed_positions_pnl=0.0,
                rejected_signals=rejected,
                equity_curve=[EquityPoint(market_timestamp=_iso(detected_ms), equity=config.account_equity, cash=config.account_equity, unrealized_pnl=0.0)],
                reconciliation_ok=ok_recon,
                reconciliation_notes=notes,
            )

    emit("order", entry_bar.utc_ms, signal.signal_id)
    entry_fees = round(qty * config.fee_per_share, 4)
    emit("fill", entry_bar.utc_ms, signal.signal_id)
    trades.append(
        PaperTrade(
            trade_id=f"{engine_run_id}-entry",
            signal_id=signal.signal_id,
            symbol=signal.symbol,
            side="BUY",
            quantity=qty,
            price=entry_px,
            fees=entry_fees,
            market_timestamp=_iso(entry_bar.utc_ms),
            reason="breakout_entry",
        )
    )
    emit("position", entry_bar.utc_ms, signal.signal_id)

    target_px = round(entry_px + (entry_px - stop_px) * config.target_r_multiple, 4)
    cash = config.account_equity - (entry_px * qty) - entry_fees
    exit_px: float | None = None
    exit_ms: int | None = None
    exit_reason = "open"

    close_ms = session_close_utc_ms or ordered[-1].utc_ms
    for bar in bars_after(ordered, entry_bar.utc_ms):
        if bar.low <= stop_px:
            exit_px = _slippage(stop_px, config.slippage_bps, "SELL")
            exit_ms = bar.utc_ms
            exit_reason = "stop"
            break
        if bar.high >= target_px:
            exit_px = _slippage(target_px, config.slippage_bps, "SELL")
            exit_ms = bar.utc_ms
            exit_reason = "target"
            break
        if bar.utc_ms >= close_ms:
            exit_px = _slippage(bar.close, config.slippage_bps, "SELL")
            exit_ms = bar.utc_ms
            exit_reason = "eod_liquidation"
            break

    closed_pnl = 0.0
    if exit_px is not None and exit_ms is not None:
        exit_fees = round(qty * config.fee_per_share, 4)
        emit("exit", exit_ms, signal.signal_id, exit_reason)
        trades.append(
            PaperTrade(
                trade_id=f"{engine_run_id}-exit",
                signal_id=signal.signal_id,
                symbol=signal.symbol,
                side="SELL",
                quantity=qty,
                price=exit_px,
                fees=exit_fees,
                market_timestamp=_iso(exit_ms),
                reason=exit_reason,
            )
        )
        closed_pnl = round((exit_px - entry_px) * qty - entry_fees - exit_fees, 4)
        cash += exit_px * qty - exit_fees

    equity = round(cash + (0 if exit_px else entry_px * qty), 4)
    unrealized = 0.0 if exit_px else round((ordered[-1].close - entry_px) * qty, 4)
    curve = [
        EquityPoint(
            market_timestamp=_iso(exit_ms or ordered[-1].utc_ms),
            equity=equity if exit_px else round(cash + ordered[-1].close * qty, 4),
            cash=round(cash, 4),
            unrealized_pnl=unrealized,
        )
    ]
    notes, ok_recon = reconcile_run(cash=cash, trades=trades, closed_pnl=closed_pnl)
    return StrategyLabResult(
        engine_run_id=engine_run_id,
        strategy_version=config.strategy_version,
        risk_policy_version=config.risk_policy_version,
        data_delay_label=config.label,
        nautilus_release=nautilus_release,
        events=events,
        trades=trades,
        closed_positions_pnl=closed_pnl,
        rejected_signals=rejected,
        equity_curve=curve,
        reconciliation_ok=ok_recon,
        reconciliation_notes=notes,
    )


def new_engine_run_id() -> str:
    return str(uuid.uuid4())