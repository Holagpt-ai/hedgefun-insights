import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseEdgarDailyMasterIndex } from "./daily-index.ts";
import {
  emptySecSummary,
  parseCompanyTickersExchangeJson,
  partitionSecIngestRows,
  toCatalystRowsFromSec,
} from "./ingest.ts";

const OFFICIAL_INDEX = `CIK|Company Name|Form Type|Date Filed|File Name
--------------------------------------------------------------------------------
320193|Apple Inc.|8-K|20261026|edgar/data/320193/0000320193-26-000111.txt
320193|Apple Inc.|8-K|20261026|edgar/data/320193/0000320193-26-000222.txt
`;

Deno.test("official YYYYMMDD daily index normalizes into catalyst rows and dedupes", () => {
  const parsed = parseEdgarDailyMasterIndex(OFFICIAL_INDEX);
  assertEquals(parsed.entries.length, 2);
  assertEquals(parsed.entries[0]?.filing_date, "2026-10-26");
  assertEquals(parsed.entries[0]?.accepted_at, null);
  assertEquals(parsed.entries[0]?.cik, "0000320193");

  const map = parseCompanyTickersExchangeJson({
    data: [[320193, "Apple Inc.", "AAPL", "Nasdaq"]],
  });
  const summary = emptySecSummary();
  const rows = toCatalystRowsFromSec(parsed.entries, map, summary);
  assertEquals(summary.relevant_forms_found, 2);
  assertEquals(summary.rows_validated, 2);
  assertEquals(rows.length, 2);
  assertEquals(rows[0]?.event_date, "2026-10-26");
  assertEquals(rows[0]?.provider, "sec_edgar");
  assertEquals(rows[0]?.provider_article_id, "0000320193-26-000111");

  const existing = new Map([[rows[0]!.dedupe_key, "provider_reported"]]);
  const parts = partitionSecIngestRows(rows, existing);
  assertEquals(parts.existing.length, 1);
  assertEquals(parts.incoming.length, 1);
  assertEquals(parts.incoming[0]?.provider_article_id, "0000320193-26-000222");
});