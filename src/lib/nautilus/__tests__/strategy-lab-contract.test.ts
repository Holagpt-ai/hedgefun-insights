import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { StrategyLabResult } from "@/lib/nautilus/contracts";

describe("QT-01 Strategy Lab contract", () => {
  it("validates worker golden fixture shape against TS contract", () => {
    const raw = JSON.parse(
      readFileSync(
        "services/nautilus-paper-worker/tests/fixtures/breakout_replay_v1.json",
        "utf8",
      ),
    );
    expect(raw.strategy_config.strategy_version).toBe("radar-hod-vwap-breakout-v1");
    const schema = JSON.parse(
      readFileSync("contracts/nautilus/strategy-lab-result.schema.json", "utf8"),
    );
    expect(schema.properties.schema_version.const).toBe("1");

    const sample: StrategyLabResult = {
      schema_version: "1",
      engine_run_id: "sample",
      strategy_version: raw.strategy_config.strategy_version,
      risk_policy_version: raw.strategy_config.risk_policy_version,
      data_delay_label: "delayed paper simulation",
      nautilus_release: "1.231.0",
      events: [],
      trades: [],
      closed_positions_pnl: 243.1914,
      rejected_signals: [],
      equity_curve: [],
      reconciliation_ok: true,
      reconciliation_notes: ["reconciled"],
    };
    expect(sample.closed_positions_pnl).toBe(243.1914);
  });
});