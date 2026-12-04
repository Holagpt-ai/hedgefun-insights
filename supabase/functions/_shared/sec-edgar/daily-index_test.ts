import {
  classifyDailyIndexHttpStatus,
  edgarArchivesFilingUrl,
  parseEdgarDailyMasterIndex,
} from "./daily-index.ts";

const FIXTURE = `Description:           Daily Index of EDGAR Dissemination Feed
CIK|Company Name|Form Type|Date Filed|File Name
1000045|NICHOLAS FINANCIAL INC|10-Q|2024-11-15|edgar/data/1000045/000110465924109123/0001104659-24-109123.txt
320193|Apple Inc.|8-K|2024-11-15|edgar/data/320193/000032019324000123/0000320193-24-000123.txt
`;

Deno.test("parseEdgarDailyMasterIndex extracts accession and form", () => {
  const parsed = parseEdgarDailyMasterIndex(FIXTURE);
  if (parsed.entries.length !== 2) throw new Error(`expected 2 entries, got ${parsed.entries.length}`);
  const eightK = parsed.entries.find((e) => e.form_type === "8-K");
  if (!eightK || eightK.accession_number !== "0000320193-24-000123") {
    throw new Error("8-K accession mismatch");
  }
});

Deno.test("edgarArchivesFilingUrl builds https Archives path", () => {
  const url = edgarArchivesFilingUrl("edgar/data/320193/000032019324000123/0000320193-24-000123.txt");
  if (!url?.includes("www.sec.gov/Archives/edgar/data/320193")) {
    throw new Error(`bad url ${url}`);
  }
});

Deno.test("classifyDailyIndexHttpStatus treats 404 as no_index", () => {
  if (classifyDailyIndexHttpStatus(404) !== "no_index") throw new Error("expected no_index");
});

Deno.test("classifyDailyIndexHttpStatus treats 403 as provider_error", () => {
  if (classifyDailyIndexHttpStatus(403) !== "provider_error") throw new Error("403 not no_index");
});