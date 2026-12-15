import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  assembleUsGovernmentIngestResult,
  buildBlsMonthlyScheduleListUrl,
  countBlsSchedListDataRowsInWindow,
  ingestBlsSchedulePages,
  ingestFedMonthlyPages,
  isBlsAccessDeniedHtml,
  isRecognizableBlsScheduleHtml,
  parseBlsReleaseScheduleHtml,
  parseFedMonthlyNewsEventsHtml,
  summarizeUsGovernmentSyncOutcome,
  US_GOV_BLS_FETCH_TIMEOUT_MS,
  US_GOV_FED_FETCH_TIMEOUT_MS,
  evaluateBlsMonthCoverage,
  type UsGovernmentIngestResult,
} from "./us-government-economic-ingest.ts";
import { ECONOMIC_FETCH_TIMEOUT_MS } from "./finnhub-economic-calendar.ts";

const fedDec2026Html = await Deno.readTextFile(
  new URL("./fixtures/fed-2026-december.html", import.meta.url),
);
const blsOfficialHtml = await Deno.readTextFile(
  new URL("./fixtures/bls-release-list-official.html", import.meta.url),
);
const blsSchedListHtml = await Deno.readTextFile(
  new URL("./fixtures/bls-2026-12-sched-list.html", import.meta.url),
);
const blsEmptyTrackedHtml = await Deno.readTextFile(
  new URL("./fixtures/bls-2027-01-sched-list-no-tracked.html", import.meta.url),
);
const blsNov2026OfficialHtml = await Deno.readTextFile(
  new URL("./fixtures/bls-2026-11-sched-list-official.html", import.meta.url),
);
const blsAccessDeniedHtml = await Deno.readTextFile(
  new URL("./fixtures/bls-access-denied-akamai.html", import.meta.url),
);

Deno.test("buildBlsMonthlyScheduleListUrl is year/month dynamic", () => {
  assertEquals(
    buildBlsMonthlyScheduleListUrl(2027, 3),
    "https://www.bls.gov/schedule/2027/03_sched_list.htm",
  );
});

Deno.test("parses official BLS release-list rows in range", () => {
  const rows = parseBlsReleaseScheduleHtml(blsOfficialHtml, "2026-11-01", "2026-12-31");
  const employmentDec = rows.find(
    (r) => r.event_name === "Employment Situation" && r.event_date === "2026-12-04",
  );
  const cpiDec = rows.find((r) => r.event_name === "Consumer Price Index" && r.event_date === "2026-12-10");
  assertEquals(employmentDec?.event_time, "08:30:00");
  assertEquals(cpiDec?.event_time, "08:30:00");
  assertEquals(rows.some((r) => r.event_date === "2026-11-06" && r.event_name === "Employment Situation"), true);
  assertEquals(
    rows.some((r) => r.event_name === "Employment Situation" && r.event_date === "2026-11-26"),
    false,
  );
});

Deno.test("US government BLS/Fed fetch timeouts are independent halves", () => {
  assertEquals(US_GOV_BLS_FETCH_TIMEOUT_MS, Math.min(12_000, Math.floor(ECONOMIC_FETCH_TIMEOUT_MS * 0.5)));
  assertEquals(US_GOV_FED_FETCH_TIMEOUT_MS, US_GOV_BLS_FETCH_TIMEOUT_MS);
});

Deno.test("parses official Nov 2026 sched_list HTML with linked release titles", () => {
  const url = buildBlsMonthlyScheduleListUrl(2026, 11);
  const rows = parseBlsReleaseScheduleHtml(blsNov2026OfficialHtml, "2026-11-01", "2026-11-30", url);
  assertEquals(rows.some((r) => r.event_name === "Employment Situation" && r.event_date === "2026-11-06"), true);
  assertEquals(rows.some((r) => r.event_name === "Consumer Price Index" && r.event_date === "2026-11-10"), true);
  assertEquals(
    countBlsSchedListDataRowsInWindow(blsNov2026OfficialHtml, "2026-11-01", "2026-11-30") >= 6,
    true,
  );
});

Deno.test("Akamai Access Denied body is not recognizable BLS schedule", () => {
  assertEquals(isBlsAccessDeniedHtml(blsAccessDeniedHtml), true);
  assertEquals(isRecognizableBlsScheduleHtml(blsAccessDeniedHtml), false);
  const url = buildBlsMonthlyScheduleListUrl(2026, 11);
  const out = ingestBlsSchedulePages(
    [{ url, status: 200, html: blsAccessDeniedHtml }],
    "2026-11-01",
    "2026-11-30",
  );
  assertEquals(out.succeeded, false);
  assertEquals(out.errors[0]?.startsWith("bls_access_denied:"), true);
});

Deno.test("evaluateBlsMonthCoverage — sched rows + macro cues + zero tracked is not success", () => {
  const url = buildBlsMonthlyScheduleListUrl(2026, 11);
  const errors: string[] = [];
  const ok = evaluateBlsMonthCoverage(blsNov2026OfficialHtml, "2026-11-01", "2026-11-30", [], 3, url, errors);
  assertEquals(ok, false);
  assertEquals(errors, [`bls_parse_zero_tracked:${url}`]);
});

Deno.test("parses BLS monthly sched_list calendar rows with per-page source_url", () => {
  const url = buildBlsMonthlyScheduleListUrl(2026, 12);
  const rows = parseBlsReleaseScheduleHtml(blsSchedListHtml, "2026-12-01", "2026-12-31", url);
  const employment = rows.find((r) => r.event_name === "Employment Situation");
  assertEquals(employment?.event_date, "2026-12-04");
  assertEquals(employment?.event_time, "08:30:00");
  assertEquals(employment?.source_url, url);
  assertEquals(rows.some((r) => r.event_name === "Consumer Price Index"), true);
  assertEquals(rows.some((r) => r.event_name.includes("Christmas")), false);
});

Deno.test("recognizable BLS HTML with zero qualifying releases is valid schedule", () => {
  assertEquals(isRecognizableBlsScheduleHtml(blsEmptyTrackedHtml), true);
  const url = buildBlsMonthlyScheduleListUrl(2027, 1);
  const out = ingestBlsSchedulePages(
    [{ url, status: 200, html: blsEmptyTrackedHtml }],
    "2027-01-01",
    "2027-01-31",
  );
  assertEquals(out.succeeded, true);
  assertEquals(out.rows.length, 0);
  assertEquals(out.errors.length, 0);
});

Deno.test("ingestBlsSchedulePages — malformed HTTP 200 is not successful coverage", () => {
  const url = buildBlsMonthlyScheduleListUrl(2026, 12);
  const out = ingestBlsSchedulePages(
    [{ url, status: 200, html: "<html><body><p>No releases</p></body></html>" }],
    "2026-12-01",
    "2026-12-31",
  );
  assertEquals(out.succeeded, false);
  assertEquals(out.rows.length, 0);
  assertEquals(out.errors, [`bls_unrecognized_body:${url}`]);
});

Deno.test("ingestBlsSchedulePages — all HTTP errors fail closed", () => {
  const url = buildBlsMonthlyScheduleListUrl(2026, 11);
  const out = ingestBlsSchedulePages(
    [{ url, status: 404, html: undefined }],
    "2026-11-01",
    "2026-11-30",
  );
  assertEquals(out.succeeded, false);
  assertEquals(out.errors, [`bls_http_404:${url}`]);
});

Deno.test("ingestBlsSchedulePages — rejected fetch on one month does not block another", () => {
  const okUrl = buildBlsMonthlyScheduleListUrl(2026, 12);
  const badUrl = buildBlsMonthlyScheduleListUrl(2026, 11);
  const out = ingestBlsSchedulePages(
    [
      { url: badUrl, status: 0, fetchError: "error sending request" },
      { url: okUrl, status: 200, html: blsSchedListHtml },
    ],
    "2026-11-01",
    "2026-12-31",
  );
  assertEquals(out.succeeded, true);
  assertEquals(out.errors.length, 1);
  assertEquals(out.errors[0].startsWith("bls_fetch_rejected:"), true);
  assertEquals(out.rows.some((r) => r.event_name === "Employment Situation"), true);
});

Deno.test("ingestBlsSchedulePages — partial HTTP failure with one valid month", () => {
  const okUrl = buildBlsMonthlyScheduleListUrl(2026, 12);
  const badUrl = buildBlsMonthlyScheduleListUrl(2026, 11);
  const out = ingestBlsSchedulePages(
    [
      { url: badUrl, status: 404 },
      { url: okUrl, status: 200, html: blsSchedListHtml },
    ],
    "2026-11-01",
    "2026-12-31",
  );
  assertEquals(out.succeeded, true);
  assertEquals(out.errors.length, 1);
  assertEquals(out.rows.some((r) => r.event_name === "Employment Situation"), true);
});

Deno.test("ingestBlsSchedulePages — duplicate events across pages dedupe at finalize", () => {
  const url = buildBlsMonthlyScheduleListUrl(2026, 12);
  const duplicateHtml = `${blsSchedListHtml}${blsSchedListHtml}`;
  const parsed = ingestBlsSchedulePages(
    [{ url, status: 200, html: duplicateHtml }],
    "2026-12-01",
    "2026-12-31",
  ).rows;
  const employment = parsed.filter((r) => r.event_name === "Employment Situation");
  assertEquals(employment.length, 1);
});

Deno.test("assembleUsGovernmentIngestResult — Fed succeeds when all BLS fetches reject", () => {
  const blsUrl = buildBlsMonthlyScheduleListUrl(2026, 12);
  const fedUrl = "https://www.federalreserve.gov/newsevents/2026-december.htm";
  const bls = ingestBlsSchedulePages(
    [{ url: blsUrl, status: 0, fetchError: "connection reset" }],
    "2026-12-01",
    "2026-12-31",
  );
  const fed = ingestFedMonthlyPages(
    [{ url: fedUrl, year: 2026, month: 12, status: 200, html: fedDec2026Html }],
    "2026-12-01",
    "2026-12-31",
  );
  const gov = assembleUsGovernmentIngestResult(bls, fed, "2026-12-01", "2026-12-31");
  assertEquals(gov.sourcesSucceeded, ["federal_reserve_fomc"]);
  assertEquals(gov.sourcesFailed, ["bls_schedule"]);
  assertEquals(gov.partialCoverage, true);
  assertEquals(gov.rows.some((r) => r.event_name === "FOMC Statement"), true);
  assertEquals(summarizeUsGovernmentSyncOutcome(gov).shouldPersistSuccessMetadata, true);
});

Deno.test("ingestFedMonthlyPages — rejected fetch on one month does not block another", () => {
  const novUrl = "https://www.federalreserve.gov/newsevents/2026-november.htm";
  const decUrl = "https://www.federalreserve.gov/newsevents/2026-december.htm";
  const out = ingestFedMonthlyPages(
    [
      { url: novUrl, year: 2026, month: 11, status: 0, fetchError: "dns error" },
      { url: decUrl, year: 2026, month: 12, status: 200, html: fedDec2026Html },
    ],
    "2026-11-01",
    "2026-12-31",
  );
  assertEquals(out.succeeded, true);
  assertEquals(out.errors.length, 1);
  assertEquals(out.rows.some((r) => r.event_name === "FOMC Statement"), true);
});

Deno.test("FOMC statement uses announcement day Dec 9 14:00 ET for Dec 8-9 meeting", () => {
  const rows = parseFedMonthlyNewsEventsHtml(fedDec2026Html, "2026-12-01", "2026-12-31");
  const statement = rows.filter((r) => r.event_name === "FOMC Statement");
  assertEquals(statement.length, 1);
  assertEquals(statement[0].event_date, "2026-12-09");
  assertEquals(statement[0].event_time, "14:00:00");
  assertEquals(statement.some((r) => r.event_date === "2026-12-08"), false);
});

Deno.test("Fed monthly parser ignores unrelated December dates outside FOMC meeting rows", () => {
  const noisy = `${fedDec2026Html}<p>Hearing on Tuesday, December 8, 2026</p>`;
  const rows = parseFedMonthlyNewsEventsHtml(noisy, "2026-12-01", "2026-12-31");
  assertEquals(rows.filter((r) => r.event_date === "2026-12-08").length, 0);
});

Deno.test("US government sync outcome — all sources failed is not ok", () => {
  const gov: UsGovernmentIngestResult = {
    rows: [],
    sourcesSucceeded: [],
    sourcesFailed: ["bls_schedule", "federal_reserve_fomc"],
    errors: ["bls_http_403", "fed_http_500"],
    partialCoverage: false,
    allSourcesFailed: true,
  };
  const outcome = summarizeUsGovernmentSyncOutcome(gov);
  assertEquals(outcome.ok, false);
  assertEquals(outcome.shouldPersistSuccessMetadata, false);
});

Deno.test("US government sync outcome — partial coverage", () => {
  const gov: UsGovernmentIngestResult = {
    rows: [],
    sourcesSucceeded: ["bls_schedule"],
    sourcesFailed: ["federal_reserve_fomc"],
    errors: ["fed_http_500"],
    partialCoverage: true,
    allSourcesFailed: false,
  };
  const outcome = summarizeUsGovernmentSyncOutcome(gov);
  assertEquals(outcome.ok, true);
  assertEquals(outcome.partialCoverage, true);
  assertEquals(outcome.shouldPersistSuccessMetadata, true);
});

const december = {
  year: 2026, month: 12, status: 200, html: fedDec2026Html,
  url: "https://www.federalreserve.gov/newsevents/2026-december.htm",
};
const january = {
  year: 2027, month: 1, status: 404,
  url: "https://www.federalreserve.gov/newsevents/2027-january.htm",
};
const beforeMidnightET = new Date("2027-01-01T04:59:59Z");
const futureError = "fed_http_404:" + january.url;

Deno.test("ISS-070: pending future calendar stays observable without a false sync error", () => {
  for (const pages of [[january, december], [december, january]]) {
    const fed = ingestFedMonthlyPages(pages, "2026-12-01", "2027-01-15", beforeMidnightET);
    const result = assembleUsGovernmentIngestResult(
      { succeeded: true, rows: [], errors: [] }, fed, "2026-12-01", "2027-01-15",
    );
    assertEquals(result.pendingFedMonths, [january.url]);
    assertEquals(result.errors, []);
    assertEquals(result.sourcesFailed, []);
    assertEquals(result.rows.some((row) => row.event_date === "2026-12-09"), true);
  }
});

Deno.test("ISS-070: current and past 404s stay actionable from midnight ET", () => {
  for (const clock of ["2027-01-01T05:00:00Z", "2027-02-01T05:00:00Z"]) {
    const fed = ingestFedMonthlyPages([december, january], "2026-12-01", "2027-01-15", new Date(clock));
    assertEquals(fed.errors, [futureError]);
    assertEquals(fed.pendingFedMonths, undefined);
  }
});

Deno.test("ISS-070: no verified current calendar or failed BLS retains the 404", () => {
  for (const pages of [[january], [{ ...december, html: "<html>Denied</html>" }, january],
    [{ ...december, html: "<title>Calendar: November 2026</title>" }, january]]) {
    const fed = ingestFedMonthlyPages(pages, "2026-12-01", "2027-01-15", beforeMidnightET);
    assertEquals(fed.errors, [futureError]);
    assertEquals(fed.pendingFedMonths, undefined);
  }
  const fed = ingestFedMonthlyPages([december, january], "2026-12-01", "2027-01-15", beforeMidnightET);
  const result = assembleUsGovernmentIngestResult(
    { succeeded: false, rows: [], errors: ["bls_timeout"] }, fed, "2026-12-01", "2027-01-15",
  );
  assertEquals(result.errors, ["bls_timeout", futureError]);
  assertEquals(result.pendingFedMonths, undefined);
  assertEquals(result.partialCoverage, true);
});

Deno.test("ISS-070: other provider failures remain errors even on future months", () => {
  for (const status of [403, 429, 503]) {
    const fed = ingestFedMonthlyPages(
      [december, { ...january, status }], "2026-12-01", "2027-01-15", beforeMidnightET,
    );
    assertEquals(fed.errors, [`fed_http_${status}:${january.url}`]);
  }
});
