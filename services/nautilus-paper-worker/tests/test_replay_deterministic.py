from __future__ import annotations

import json
from pathlib import Path

import pytest

from stocksist_nautilus.cli import load_fixture
from stocksist_nautilus.paper_engine import replay_breakout

FIXTURE = Path(__file__).parent / "fixtures" / "breakout_replay_v1.json"
GOLDEN = Path(__file__).parent / "fixtures" / "expected_closed_pnl_v1.json"


@pytest.fixture
def fixture_data():
    return load_fixture(FIXTURE)


def test_replay_is_deterministic(fixture_data):
    bars, signal, config, session_close = fixture_data
    a = replay_breakout(
        engine_run_id="run-a",
        bars=bars,
        signal=signal,
        config=config,
        nautilus_release="1.231.0",
        session_close_utc_ms=session_close,
    )
    b = replay_breakout(
        engine_run_id="run-b",
        bars=bars,
        signal=signal,
        config=config,
        nautilus_release="1.231.0",
        session_close_utc_ms=session_close,
    )
    assert a.closed_positions_pnl == b.closed_positions_pnl
    assert a.reconciliation_ok
    assert len(a.trades) == 2
    assert a.trades[0].side == "BUY"
    assert a.trades[1].side == "SELL"
    assert a.trades[1].reason == "target"


def test_replay_matches_golden_pnl(fixture_data):
    bars, signal, config, session_close = fixture_data
    result = replay_breakout(
        engine_run_id="golden-run",
        bars=bars,
        signal=signal,
        config=config,
        nautilus_release="1.231.0",
        session_close_utc_ms=session_close,
    )
    golden = json.loads(GOLDEN.read_text(encoding="utf-8"))
    assert result.closed_positions_pnl == golden["closed_positions_pnl"]
    assert result.reconciliation_ok == golden["reconciliation_ok"]


def test_rejected_below_vwap(fixture_data):
    bars, signal, config, session_close = fixture_data
    signal.price = 9.5
    result = replay_breakout(
        engine_run_id="reject",
        bars=bars,
        signal=signal,
        config=config,
        nautilus_release="1.231.0",
        session_close_utc_ms=session_close,
    )
    assert result.closed_positions_pnl == 0
    assert result.rejected_signals[0]["reason"] == "below_vwap"