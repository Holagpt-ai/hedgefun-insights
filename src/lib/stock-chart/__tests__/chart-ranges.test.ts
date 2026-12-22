import { expect, it } from "vitest";
import { resolveChartAggregateRequest } from "../chart-ranges";

it("requests daily bars across the entire one-month window", () => {
  const now = new Date("2026-12-22T21:38:49Z");

  expect(resolveChartAggregateRequest("1M", now)).toEqual({
    rangeId: "1M",
    from: "2026-11-22",
    to: "2026-12-22",
    multiplier: 1,
    timespan: "day",
    granularity: "daily",
  });
  expect(resolveChartAggregateRequest("1D", now).timespan).toBe("minute");
});
