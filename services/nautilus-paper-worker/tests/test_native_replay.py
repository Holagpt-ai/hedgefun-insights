import json
from pathlib import Path

import pytest

pytest.importorskip("nautilus_trader")

from stocksist_nautilus.native_replay import run_native_replay
from stocksist_nautilus.replay_input import ReplayExport


def test_backtest_node_reconciles_completed_bar_fills():
    fixture = Path(__file__).parent / "fixtures" / "breakout_replay_v1.json"
    payload = json.loads(fixture.read_text(encoding="utf-8"))
    payload.update(schema_version="1", interval="1m", symbol="TEST", venue="XNAS")
    payload["strategy_config"]["slippage_bps"] = 0
    result = run_native_replay(ReplayExport.model_validate(payload), "native-test", "1.231.0")
    assert result.engine == "nautilus-backtest-node"
    assert [fill.market_timestamp for fill in result.trades] == [
        "2024-06-03T14:33:00Z", "2024-06-03T14:36:00Z",
    ]
    assert [fill.price for fill in result.trades] == [10.45, 11.0]
    assert [fill.quantity for fill in result.trades] == [192, 192]
    assert [fill.fees for fill in result.trades] == [0.96, 0.96]
    assert result.trades[-1].reason == "replay_end"
    assert result.closed_positions_pnl == pytest.approx(103.68)
    assert result.equity_curve[-1].cash == pytest.approx(25_103.68)
    assert result.reconciliation_ok
