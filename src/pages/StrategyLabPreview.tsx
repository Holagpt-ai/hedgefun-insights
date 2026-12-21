import { useRef, useState, type ChangeEvent } from "react";
import { serializeRadarReplayCapture } from "@/lib/nautilus/radar-replay-capture";
import { readStrategyLabResult } from "@/lib/nautilus/read-result";
import type { StrategyLabResult } from "@/lib/nautilus/contracts";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export default function StrategyLabPreview() {
  const [result, setResult] = useState<StrategyLabResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [captureError, setCaptureError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const request = useRef(0);
  const last = result?.equity_curve.at(-1);

  async function load(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const id = ++request.current;
    setResult(null);
    setError("");
    setLoading(true);
    try {
      const next = await readStrategyLabResult(file);
      if (id === request.current) setResult(next);
    } catch (cause) {
      if (id === request.current) {
        setError(cause instanceof SyntaxError ? "Choose a valid JSON result file." :
          cause instanceof Error ? cause.message : "Could not read the result.");
      }
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  async function prepareReplay(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setCaptureError("");
    setPreparing(true);
    try {
      if (file.size > 1024 * 1024) throw new Error("Choose a Radar capture under 1 MiB.");
      const replay = serializeRadarReplayCapture(JSON.parse(await file.text()));
      const url = URL.createObjectURL(new Blob([replay], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "stocksist-radar-replay.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setCaptureError(cause instanceof SyntaxError ? "Choose a valid Radar capture JSON file." :
        cause instanceof Error ? cause.message : "Could not prepare the replay export.");
    } finally {
      setPreparing(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">Strategy Lab</h1>
        <p className="text-muted-foreground">Delayed paper simulation. Open a worker result to review fills and reconciliation.</p>
      </header>
      <section className="space-y-2 rounded-lg border p-4" aria-label="Prepare Radar replay">
        <label className="block text-sm font-medium">
          Radar capture JSON
          <input className="mt-2 block max-w-full" type="file" accept=".json,application/json"
            disabled={preparing} onChange={prepareReplay} />
        </label>
        <p className="text-sm text-muted-foreground">Select a captured Radar event and its minute bars to download worker input.</p>
        {captureError && <p role="alert" className="text-destructive">{captureError}</p>}
      </section>
      <label className="block text-sm font-medium">
        Replay result JSON
        <input className="mt-2 block max-w-full" type="file" accept=".json,application/json" onChange={load} />
      </label>
      {loading && <p role="status">Reading result…</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {result && (
        <section className="space-y-6" aria-label="Replay result">
          <div>
            <p className="text-sm text-muted-foreground">
              {result.engine === "nautilus-backtest-node" ? "Nautilus BacktestNode" : "Stage A replay"} · {result.strategy_version}
            </p>
            <p className="break-all text-sm text-muted-foreground">Run {result.engine_run_id}</p>
          </div>
          <dl className="grid gap-4 rounded-lg border p-4 sm:grid-cols-3">
            <div><dt>Closed P&amp;L</dt><dd className="text-xl font-semibold tabular-nums">{usd.format(result.closed_positions_pnl)}</dd></div>
            <div><dt>Ending equity</dt><dd className="text-xl font-semibold tabular-nums">{last ? usd.format(last.equity) : "Unavailable"}</dd></div>
            <div><dt>Reconciliation</dt><dd className="text-xl font-semibold">{result.reconciliation_ok ? "Passed" : "Failed"}</dd></div>
          </dl>
          {result.reconciliation_notes.length > 0 && (
            <ul className="list-disc pl-5">{result.reconciliation_notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="pb-2 text-left text-lg font-semibold">Fills</caption>
              <thead><tr className="border-b">
                <th scope="col">Time (UTC)</th><th scope="col">Symbol</th><th scope="col">Side</th>
                <th scope="col">Shares</th><th scope="col">Price</th><th scope="col">Fees</th><th scope="col">Reason</th>
              </tr></thead>
              <tbody>
                {result.trades.map((fill) => (
                  <tr key={fill.trade_id} className="border-b tabular-nums">
                    <td className="py-2 pr-4">{fill.market_timestamp}</td><td>{fill.symbol}</td>
                    <td>{fill.side}</td><td>{fill.quantity}</td>
                    <td>{usd.format(fill.price)}</td><td>{usd.format(fill.fees)}</td>
                    <td>{fill.reason.replaceAll("_", " ")}</td>
                  </tr>
                ))}
                {result.trades.length === 0 && <tr><td colSpan={7} className="py-2">No fills</td></tr>}
              </tbody>
            </table>
          </div>
          {result.rejected_signals.length > 0 && (
            <section aria-label="Rejected signals">
              <h2 className="text-lg font-semibold">Rejected signals</h2>
              <ul className="list-disc pl-5">{result.rejected_signals.map((signal, index) =>
                <li key={index}>{signal.signal_id} · {signal.reason.replaceAll("_", " ")}</li>)}</ul>
            </section>
          )}
        </section>
      )}
    </main>
  );
}
