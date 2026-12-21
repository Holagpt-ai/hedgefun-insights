# stocksist-nautilus-paper-worker (QT-01)

Isolated **delayed paper simulation** service. Uses pinned `nautilus_trader==1.231.0` for instrument/bar type compatibility. Execution ledger and P&amp;L for paper mode are produced by the worker replay kernel—**no broker**, **no production Postgres writes**, **no Vercel bundle**.

## Boundaries

| Allowed | Not allowed |
| --- | --- |
| Historical fixture replay | Live broker adapters |
| Deterministic paper fills / fees / slippage | Real-money execution |
| Strategy Lab JSON contracts | Production secret deployment |
| Docker build + pytest in image | Automatic Fly deploy from CI |

## Quick start (local)

```bash
cd services/nautilus-paper-worker
pip install -e ".[dev]"
pytest -q
stocksist-paper-replay --fixture tests/fixtures/breakout_replay_v1.json
```

## Docker (from repo root)

```bash
docker build -f services/nautilus-paper-worker/Dockerfile -t stocksist-nautilus-paper-worker:qt01 .
```

The image runs `pytest` during build, then defaults to replaying the breakout fixture.

## Configuration

Versioned strategy JSON (`strategy_config` in fixtures). See `docs/release/qt-01-nautilus-paper-foundation-v1.md`.

## License

NautilusTrader is LGPL-3.0-or-later. See `docs/legal/nautilus-lgpl-notice.md`.

## QT-02 native replay

Serialize existing one-minute chart bars and a delayed scanner signal with
`serializeNativeReplayExport` from `src/lib/nautilus/replay-export.ts`. For a local
run, pass the resulting file to the isolated worker:

```sh
stocksist-paper-replay --native --replay-export export.json --output result.json
```

The native strategy observes completed bars, enters after detection, uses native
fills and per-share fees, and exits at a completed close. At the end of the replay
window it liquidates any open position. This bar-close model requires
`slippage_bps=0` and emits ending equity. The Stage A fixture keeps its separate
golden P&L of 243.1914. The native fixture uses 192 shares, entry 10.45,
exit 11.00, and fees 0.96 per fill, producing net P&L of 103.68.

In the Vite development server, open `/dev/strategy-lab` and select the worker's
result JSON. The viewer reads the file locally.
