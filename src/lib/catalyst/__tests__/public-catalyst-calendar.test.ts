import { describe, expect, it, vi } from "vitest";
import {
  PUBLIC_CATALYST_MAX_RANGE_DAYS,
  assertPublicCatalystRange,
  fetchPublicCatalystCalendarRange,
} from "@/lib/catalyst/public-catalyst-calendar";

describe("public catalyst calendar range", () => {
  it("accepts valid bounded window", () => {
    expect(() => assertPublicCatalystRange("2026-11-01", "2026-11-30")).not.toThrow();
  });

  it("rejects inverted range", () => {
    expect(() => assertPublicCatalystRange("2026-11-30", "2026-11-01")).toThrow("inverted_range");
  });

  it("rejects oversized window", () => {
    expect(() => assertPublicCatalystRange("2026-01-01", "2026-04-01")).toThrow("range_too_large");
    expect(PUBLIC_CATALYST_MAX_RANGE_DAYS).toBe(62);
  });

  it("rejects invalid date format", () => {
    expect(() => assertPublicCatalystRange("11-01-2026", "2026-11-30")).toThrow("invalid_date");
  });
});
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

it("reads all pages for Calendar beyond 6,000 rows, including the trailing week", async () => {
  const count = 18_776;
  rpc.mockReset();
  let inFlight = 0;
  let peak = 0;
  rpc.mockImplementation(async (_fn, { p_limit, p_offset }) => {
    peak = Math.max(peak, ++inFlight);
    await Promise.resolve();
    inFlight -= 1;
    const length = Math.min(p_limit, count - p_offset);
    return {
      data: {
        rows: Array.from({ length }, (_, index) => {
          const id = p_offset + index;
          return {
            id: String(id), dedupe_key: String(id), title: `Filing ${id}`,
            symbol: "TEST", event_type: "sec_filing_news", provider: "sec_edgar",
            event_date: id < 6000 ? "2026-12-01" : id < count - 1 ? "2026-12-31" : "2027-01-03",
          };
        }),
        total_count: count,
        has_more: p_offset + length < count,
      },
      error: null,
    };
  });

  const range = ["2026-12-01", "2027-01-03"] as const;
  const complete = await fetchPublicCatalystCalendarRange(...range, { complete: true });
  expect(complete).toMatchObject({ catalystFetchedCount: count, totalCount: count, coverageIncomplete: false });
  expect(complete.events.at(-1)).toMatchObject({ id: "18775", event_date: "2027-01-03" });
  expect(rpc).toHaveBeenCalledTimes(38);
  expect(peak).toBe(6);
  expect(rpc.mock.lastCall?.[1]).toMatchObject({ p_offset: 18500 });

  peak = 0;
  const bounded = await fetchPublicCatalystCalendarRange(...range);
  expect(bounded).toMatchObject({ catalystFetchedCount: 6000, coverageIncomplete: true });
  expect(peak).toBe(1);
});

it("restarts sequentially when a page count changes during a wave", async () => {
  rpc.mockReset();
  let reads = 0;
  rpc.mockImplementation(async (_fn, { p_offset }) => {
    const count = ++reads > 1 ? 501 : 502;
    const length = Math.max(0, Math.min(500, count - p_offset));
    return {
      data: {
        total_count: count,
        has_more: p_offset + length < count,
        rows: Array.from({ length }, (_, index) => ({
          id: String(p_offset + index), dedupe_key: String(p_offset + index),
          symbol: "TEST", title: "Filing", event_type: "sec_filing_news",
          event_date: "2026-12-31", provider: "sec_edgar",
        })),
      },
      error: null,
    };
  });

  const result = await fetchPublicCatalystCalendarRange("2026-12-01", "2026-12-31", { complete: true });
  expect(rpc.mock.calls.map(([, args]) => args.p_offset)).toEqual([0, 500, 0, 500]);
  expect(result).toMatchObject({ totalCount: 501, catalystFetchedCount: 501, coverageIncomplete: false });
});
