import { compareFilingDateIndex } from "./massive-cutover.ts";
import type { SecFeedEntry } from "./ingest.ts";

const date = "2026-12-23";
const accession = "0000320193-26-000001";
const index = `CIK|Company Name|Form Type|Date Filed|File Name
320193|Apple Inc.|8-K|20261223|edgar/data/320193/${accession}.txt
`;
const entry: SecFeedEntry = {
  accession_number: accession, cik: "0000320193", form_type: "8-K",
  filing_date: date, company_name: "Apple Inc.", accepted_at: null,
  filing_url: null, primary_document: null, sec_items: null,
};

Deno.test("independent daily index requires exact accession, CIK, form, and date", () => {
  const result = compareFilingDateIndex(date, index + "320193|Apple Inc.|UPLOAD|20261222|edgar/data/320193/0000320193-26-000099.txt\n", [entry]);
  if (!result.ok || result.count !== 1 || result.pairs[0] !== `${accession}|0000320193`) {
    throw new Error("exact official identity should pass");
  }
  for (const changed of [
    { ...entry, form_type: "10-Q" },
    { ...entry, cik: "0000320194" },
    { ...entry, accession_number: "0000320193-26-000002" },
  ]) {
    const mismatch = compareFilingDateIndex(date, index, [changed]);
    if (mismatch.ok || mismatch.error !== "OFFICIAL_INDEX_COVERAGE_MISMATCH") {
      throw new Error("changed identity must fail");
    }
  }
  if (compareFilingDateIndex("2026-12-24", index, [entry]).ok ||
      compareFilingDateIndex(date, index + "truncated", [entry]).ok) {
    throw new Error("wrong date or partial material must fail");
  }
});

Deno.test("official daily index accepts a complete final record without a newline", () => {
  const result = compareFilingDateIndex(date, index.trimEnd(), [entry]);
  if (!result.ok || result.count !== 1) throw new Error("complete final record must pass");
  const missing = compareFilingDateIndex(date, index.trimEnd(), [
    entry, { ...entry, accession_number: "0000320193-26-000002" },
  ]);
  if (missing.ok || missing.error !== "OFFICIAL_INDEX_COVERAGE_MISMATCH") {
    throw new Error("a missing filing must still fail");
  }
});
