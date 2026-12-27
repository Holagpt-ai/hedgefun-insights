import { expect, it, vi } from "vitest";
import { fetchHomepageFilings } from "../homepage-filings";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/lib/homepage/calendar-month", () => ({ etTodayParts: () => ({ iso: "2026-12-27" }) }));

it("starts independent reads together and retains the newest six filings", async () => {
  let finishNewest!: (value: unknown) => void;
  rpc.mockImplementation((name, args) => {
    if (name === "public_sec_filing_coverage_v1") {
      return Promise.resolve({ data: { verified: true }, error: null });
    }
    if (args.p_from === "2026-12-27") return new Promise(resolve => { finishNewest = resolve; });
    if (args.p_from === "2026-12-26") return Promise.resolve({ data: { rows: [] }, error: null });
    return Promise.resolve({ data: null, error: new Error("unused older date") });
  });

  const pending = fetchHomepageFilings();
  expect(rpc.mock.calls.map(([name, args]) => args.p_from ?? name)).toEqual([
    "public_sec_filing_coverage_v1", "2026-12-27", "2026-12-26", "2026-12-25",
  ]);

  finishNewest({
    error: null,
    data: {
      rows: Array.from({ length: 6 }, (_, i) => ({
        id: String(i), symbol: "ADT", title: "ADT filed Form 8-K",
        dedupe_key: `sec:0001628280-26-08114${i}:ADT`,
        source_url: `https://www.sec.gov/Archives/edgar/data/1703056/0001628280-26-08114${i}.txt`,
        source_name: "SEC EDGAR", provider: "sec_edgar", event_date: "2026-12-27",
      })),
    },
  });
  const result = await pending;
  expect(result.rows).toHaveLength(6);
  expect(result.coverage).toMatchObject({ verified: true, latestFilingDate: "2026-12-27" });
});
