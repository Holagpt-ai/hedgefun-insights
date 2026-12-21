from __future__ import annotations

import argparse
import json
from pathlib import Path

from stocksist_nautilus.models import CanonicalBar, ScannerSignalEnvelope, StrategyConfig
from stocksist_nautilus.paper_engine import new_engine_run_id, replay_breakout
from stocksist_nautilus.replay_input import read_replay_export
from stocksist_nautilus.version import assert_pinned_nautilus


def load_fixture(path: Path) -> tuple[list[CanonicalBar], ScannerSignalEnvelope, StrategyConfig, int | None]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    bars = [CanonicalBar.model_validate(row) for row in payload["bars"]]
    signal = ScannerSignalEnvelope.model_validate(payload["signal"])
    config = StrategyConfig.model_validate(payload["strategy_config"])
    session_close = payload.get("session_close_utc_ms")
    return bars, signal, config, session_close


def main() -> None:
    parser = argparse.ArgumentParser(description="QT-01 deterministic paper replay (delayed, no broker)")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--fixture", type=Path)
    source.add_argument("--replay-export", type=Path)
    parser.add_argument("--native", action="store_true", help="Use Nautilus BacktestNode with --replay-export")
    parser.add_argument("--output", type=Path, required=False)
    args = parser.parse_args()

    if args.native and args.replay_export is None:
        parser.error("--native requires --replay-export")
    release = assert_pinned_nautilus()
    run_id = new_engine_run_id()
    if args.native:
        from stocksist_nautilus.native_replay import run_native_replay

        result = run_native_replay(read_replay_export(args.replay_export), run_id, release)
    else:
        if args.replay_export is not None:
            export = read_replay_export(args.replay_export)
            bars, signal = export.bars, export.signal
            config, session_close = export.strategy_config, export.session_close_utc_ms
        else:
            bars, signal, config, session_close = load_fixture(args.fixture)
        result = replay_breakout(
            engine_run_id=run_id, bars=bars, signal=signal, config=config,
            nautilus_release=release, session_close_utc_ms=session_close,
        )
    out = result.model_dump(mode="json")
    text = json.dumps(out, indent=2)
    if args.output:
        args.output.write_text(text + "\n", encoding="utf-8")
    else:
        print(text)


if __name__ == "__main__":
    main()
