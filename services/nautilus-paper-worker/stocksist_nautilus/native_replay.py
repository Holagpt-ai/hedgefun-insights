"""One-instrument, bar-close paper strategy executed by Nautilus BacktestNode."""

from datetime import datetime
from decimal import Decimal
from tempfile import TemporaryDirectory

from nautilus_trader.backtest.config import (
    BacktestDataConfig, BacktestEngineConfig, BacktestRunConfig, BacktestVenueConfig,
    ImportableFeeModelConfig,
)
from nautilus_trader.backtest.models import FeeModel
from nautilus_trader.backtest.node import BacktestNode
from nautilus_trader.config import LoggingConfig, NautilusConfig
from nautilus_trader.model.currencies import USD
from nautilus_trader.model.data import Bar, BarType
from nautilus_trader.model.enums import OrderSide
from nautilus_trader.model.identifiers import InstrumentId, Symbol
from nautilus_trader.model.instruments import Equity
from nautilus_trader.model.objects import Money, Price, Quantity
from nautilus_trader.persistence.catalog import ParquetDataCatalog
from nautilus_trader.trading.strategy import Strategy

from stocksist_nautilus.models import EquityPoint, PaperTrade, SimulationEvent, StrategyLabResult
from stocksist_nautilus.paper_engine import _iso, qualify_breakout
from stocksist_nautilus.replay_input import ReplayExport


class PerShareFeeConfig(NautilusConfig, frozen=True):
    rate: str


class PerShareFeeModel(FeeModel):
    def __init__(self, config: PerShareFeeConfig):
        self.rate = Decimal(config.rate)

    def get_commission(self, order, fill_qty, fill_px, instrument):
        return Money(fill_qty.as_decimal() * self.rate, USD)


class BreakoutStrategy(Strategy):
    def __init__(self, export: ReplayExport, bar_type: BarType, run_id: str):
        super().__init__()
        self.export = export
        self.bar_type = bar_type
        self.run_id = run_id
        self.signal = export.signal
        self.policy = export.strategy_config
        self.detected_ms = int(datetime.fromisoformat(self.signal.detected_at).timestamp() * 1000)
        self.last_ms = export.bars[-1].utc_ms + 60_000
        self.events: list[SimulationEvent] = []
        self.fills: list[PaperTrade] = []
        self.rejections: list[dict[str, str]] = []
        self.intents = {}
        self.stop_price = 0.0
        self.target_price = 0.0
        self.entry_submitted = False
        self.exit_submitted = False

    def record(self, lifecycle, ms, reason=None):
        self.events.append(SimulationEvent(
            engine_run_id=self.run_id, strategy_version=self.policy.strategy_version,
            risk_policy_version=self.policy.risk_policy_version, input_signal_id=self.signal.signal_id,
            lifecycle=lifecycle, market_timestamp=_iso(ms), processing_timestamp=_iso(ms),
            fee_model="nautilus_per_share", slippage_model="nautilus_bar_close",
            latency_model=f"entry_eligibility_ms_{self.policy.latency_ms}",
            rejection_or_exit_reason=reason, sequence=len(self.events) + 1,
        ))

    def reject(self, ms, reason):
        self.rejections.append({"signal_id": self.signal.signal_id, "reason": reason})
        self.record("rejected", ms, reason)

    def on_start(self):
        self.record("signal", self.detected_ms)
        qualified, reason = qualify_breakout(self.signal, self.policy)
        if not qualified:
            self.reject(self.detected_ms, reason)
            return
        self.record("qualified", self.detected_ms)
        self.subscribe_bars(self.bar_type)

    def submit(self, side, quantity, ms, reason):
        order = self.order_factory.market(
            instrument_id=self.bar_type.instrument_id, order_side=side,
            quantity=Quantity.from_int(quantity), reduce_only=side == OrderSide.SELL,
        )
        self.intents[order.client_order_id] = reason
        self.record("order", ms, reason)
        self.submit_order(order)

    def on_bar(self, bar):
        ms = bar.ts_event // 1_000_000
        price = float(bar.close)
        if self.rejections or self.exit_submitted:
            return
        if not self.entry_submitted:
            if ms <= self.detected_ms or ms < self.detected_ms + self.policy.latency_ms:
                return
            if ms >= self.last_ms:
                self.reject(ms, "no_bar_for_entry_and_exit")
                return
            self.stop_price = min(self.signal.lod or price, price * (1 - self.policy.stop_buffer_pct))
            risk = max(price - self.stop_price, 0.01)
            quantity = min(
                int(self.policy.account_equity * self.policy.risk_per_trade_pct / risk),
                int(float(bar.volume) * self.policy.participation_cap_pct),
                int(self.policy.account_equity / (price + self.policy.fee_per_share)),
            )
            if quantity < 1:
                self.reject(ms, "size_below_one_share")
                return
            self.entry_submitted = True
            self.submit(OrderSide.BUY, quantity, ms, "breakout_entry")
            return
        net_quantity = int(self.portfolio.net_position(self.bar_type.instrument_id))
        if net_quantity <= 0:
            return
        reason = ("stop" if price <= self.stop_price else "target" if price >= self.target_price else
                  "replay_end" if ms >= self.last_ms else None)
        if reason:
            self.exit_submitted = True
            self.submit(OrderSide.SELL, net_quantity, ms, reason)

    def on_order_filled(self, event):
        ms = event.ts_event // 1_000_000
        side = "BUY" if event.order_side == OrderSide.BUY else "SELL"
        reason = self.intents[event.client_order_id]
        price = float(event.last_px)
        self.fills.append(PaperTrade(
            trade_id=str(event.trade_id), signal_id=self.signal.signal_id, symbol=self.signal.symbol,
            side=side, quantity=int(event.last_qty), price=price, fees=float(event.commission),
            market_timestamp=_iso(ms), reason=reason,
        ))
        self.record("fill", ms, reason)
        if side == "BUY":
            self.target_price = price + (price - self.stop_price) * self.policy.target_r_multiple
            self.record("position", ms)
        else:
            self.record("exit", ms, reason)

    def on_order_rejected(self, event):
        self.reject(event.ts_event // 1_000_000, "nautilus_order_rejected")

    def on_order_denied(self, event):
        self.reject(event.ts_event // 1_000_000, "nautilus_order_denied")


def run_native_replay(export: ReplayExport, run_id: str, release: str) -> StrategyLabResult:
    policy = export.strategy_config
    if not (
        0 < policy.account_equity <= 100_000_000
        and 0 < policy.risk_per_trade_pct <= 1
        and 0 <= policy.fee_per_share <= 1
        and 0 <= policy.latency_ms <= 60_000
        and 0 < policy.stop_buffer_pct < 1
        and 0 < policy.target_r_multiple <= 100
        and 0 < policy.participation_cap_pct <= 1
        and policy.max_positions >= 1
    ):
        raise ValueError("Native replay risk policy is out of bounds")
    if policy.slippage_bps != 0:
        raise ValueError("Native bar-close replay requires slippage_bps=0")
    instrument_id = InstrumentId.from_str(f"{export.symbol}.{export.venue}")
    instrument = Equity(
        instrument_id, Symbol(export.symbol), USD, 4, Price.from_str("0.0001"),
        Quantity.from_int(1), 0, 0,
    )
    bar_type = BarType.from_str(f"{instrument_id}-1-MINUTE-LAST-EXTERNAL")
    bars = []
    for row in export.bars:
        # Canonical chart timestamps mark the open. The completed bar is visible one minute later.
        close_ms = row.utc_ms + 60_000
        if close_ms > export.session_close_utc_ms:
            raise ValueError("A completed native replay bar exceeds session close")
        ns = close_ms * 1_000_000
        bars.append(Bar(
            bar_type, Price(row.open, 4), Price(row.high, 4), Price(row.low, 4),
            Price(row.close, 4), Quantity.from_int(int(row.volume)), ns, ns,
        ))
    with TemporaryDirectory(prefix="stocksist-replay-") as directory:
        catalog = ParquetDataCatalog(directory)
        catalog.write_data([instrument, *bars])
        config = BacktestRunConfig(
            engine=BacktestEngineConfig(logging=LoggingConfig(bypass_logging=True)),
            venues=[BacktestVenueConfig(
                name=export.venue, oms_type="NETTING", account_type="CASH", base_currency="USD",
                starting_balances=[f"{policy.account_equity} USD"],
                fee_model=ImportableFeeModelConfig(
                    fee_model_path="stocksist_nautilus.native_replay:PerShareFeeModel",
                    config_path="stocksist_nautilus.native_replay:PerShareFeeConfig",
                    config={"rate": str(policy.fee_per_share)},
                ),
            )],
            data=[BacktestDataConfig(
                catalog_path=directory, data_cls="nautilus_trader.model.data:Bar",
                instrument_id=instrument_id, bar_spec="1-MINUTE-LAST",
            )],
            raise_exception=True, dispose_on_completion=False,
        )
        node = BacktestNode([config])
        try:
            node.build()
            engine = node.get_engine(config.id)
            strategy = BreakoutStrategy(export, bar_type, run_id)
            engine.add_strategy(strategy)
            node.run()
            positions = engine.cache.positions_closed(instrument_id=instrument_id)
            pnl = round(sum(float(position.realized_pnl) for position in positions), 4)
            cash = float(engine.portfolio.account(instrument_id.venue).balance_total(USD))
            quantity = int(engine.portfolio.net_position(instrument_id))
        finally:
            node.dispose()
    reconciled = quantity == 0 and abs(cash - policy.account_equity - pnl) <= 0.011
    return StrategyLabResult(
        engine_run_id=run_id, engine="nautilus-backtest-node", strategy_version=policy.strategy_version,
        risk_policy_version=policy.risk_policy_version, data_delay_label="delayed paper simulation",
        nautilus_release=release, events=strategy.events, trades=strategy.fills,
        closed_positions_pnl=pnl, rejected_signals=strategy.rejections,
        equity_curve=[EquityPoint(
            market_timestamp=_iso(strategy.last_ms), cash=cash,
            equity=cash + quantity * export.bars[-1].close,
            unrealized_pnl=float(quantity) * (export.bars[-1].close - strategy.fills[0].price) if quantity else 0,
        )],
        reconciliation_ok=reconciled,
        reconciliation_notes=[] if reconciled else ["Closing cash, realized P&L or remaining position did not reconcile"],
    )
