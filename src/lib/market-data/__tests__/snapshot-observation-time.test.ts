import { describe, expect, it } from "vitest";
import {
  formatSnapshotProviderUpdatedEt,
  snapshotProviderUpdatedIso,
  snapshotProviderUpdatedMs,
} from "@/lib/market-data/snapshot-observation-time";

const NOW = Date.parse("2026-12-03T15:00:00.000Z");

describe("snapshotProviderUpdatedMs", () => {
  it("accepts nanosecond provider updated timestamps", () => {
    const ms = snapshotProviderUpdatedMs({ updated: 1_735_000_000_000_000_000 }, NOW);
    expect(ms).toBe(1_735_000_000_000);
  });

  it("rejects empty, malformed, and invalid values", () => {
    expect(snapshotProviderUpdatedMs(null, NOW)).toBeNull();
    expect(snapshotProviderUpdatedMs({ updated: "" }, NOW)).toBeNull();
    expect(snapshotProviderUpdatedMs({ updated: "not-a-number" }, NOW)).toBeNull();
    expect(snapshotProviderUpdatedMs({ updated: 0 }, NOW)).toBeNull();
  });

  it("does not throw on invalid Date construction paths", () => {
    expect(snapshotProviderUpdatedIso({ updated: "99999999999999999999999" }, NOW)).toBeNull();
    expect(formatSnapshotProviderUpdatedEt({ updated: "bad" }, NOW)).toBeNull();
  });
});