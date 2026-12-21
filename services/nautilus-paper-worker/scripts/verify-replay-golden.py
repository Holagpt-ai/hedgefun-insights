#!/usr/bin/env python3
"""CI/local gate: StrategyLabResult matches golden closed P&L and reconciliation."""
from __future__ import annotations

import json
import sys
from pathlib import Path

GOLDEN_PNL = 243.1914


def main() -> None:
    path = Path(sys.argv[1] if len(sys.argv) > 1 else "replay-result.json")
    data = json.loads(path.read_text(encoding="utf-8"))
    pnl = data["closed_positions_pnl"]
    ok = data["reconciliation_ok"]
    if pnl != GOLDEN_PNL:
        raise SystemExit(f"golden PnL mismatch: {pnl} != {GOLDEN_PNL}")
    if ok is not True:
        raise SystemExit(f"reconciliation_ok expected true, got {ok!r}")
    print(json.dumps({"closed_positions_pnl": pnl, "reconciliation_ok": ok}))


if __name__ == "__main__":
    main()