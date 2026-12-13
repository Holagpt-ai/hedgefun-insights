import { evaluateFreshFeedBridge } from "./gap-recovery-bridge.ts";
import { isRealCalendarDate } from "./gap-recovery.ts";

Deno.test("fresh-feed bridge requires every eligible filing before the recovered boundary", () => {
  const recovered = new Set(["0000320193-24-000123"]);
  const incomplete = evaluateFreshFeedBridge({
    entries: [
      { accession: "0001045810-26-000099", form_type: "8-K", cik: "0001045810" },
      { accession: "0000320193-24-000123", form_type: "10-Q", cik: "0000320193" },
    ],
    recoveredAccessions: recovered,
    persistedAccessions: recovered,
    pagesFetched: 1,
    exhaustedPageBudget: false,
    expectedRevision: 15,
    coverageEnd: "2026-12-03",
  });
  if (incomplete.ok || incomplete.error !== "BRIDGE_ELIGIBLE_UNPERSISTED") {
    throw new Error("one overlapping accession must not prove the newer filing was persisted");
  }

  const complete = evaluateFreshFeedBridge({
    entries: [
      { accession: "0001045810-26-000050", form_type: "4", cik: "0001045810" },
      { accession: "0001045810-26-000099", form_type: "8-K", cik: "0001045810" },
      { accession: "0000320193-24-000123", form_type: "10-Q", cik: "0000320193" },
    ],
    recoveredAccessions: recovered,
    persistedAccessions: new Set(["0000320193-24-000123", "0001045810-26-000099"]),
    pagesFetched: 1,
    exhaustedPageBudget: false,
    expectedRevision: 15,
    coverageEnd: "2026-12-03",
  });
  if (!complete.ok) throw new Error(complete.error);
  if (complete.evidence.excluded_forms !== 1 || complete.evidence.eligible_persisted !== 1) {
    throw new Error("excluded forms must not count as eligible filings");
  }
  if (complete.evidence.expected_revision !== 15 || complete.evidence.boundary_accession !== "0000320193-24-000123") {
    throw new Error("bridge evidence must stay bound to the recovery revision and boundary");
  }
});

Deno.test("fresh-feed bridge stops when the page budget cannot reach a recovered boundary", () => {
  const result = evaluateFreshFeedBridge({
    entries: [{ accession: "0001045810-26-000099", form_type: "8-K", cik: "0001045810" }],
    recoveredAccessions: new Set(["0000320193-24-000123"]),
    persistedAccessions: new Set(),
    pagesFetched: 20,
    exhaustedPageBudget: true,
    expectedRevision: 15,
    coverageEnd: "2026-12-03",
  });
  if (result.ok || result.error !== "BRIDGE_BUDGET_EXHAUSTED") throw new Error("budget exhaustion must block the bridge");
});

Deno.test("calendar validation rejects impossible dates", () => {
  if (isRealCalendarDate("2026-02-31")) throw new Error("February 31 is not a date");
  if (!isRealCalendarDate("2024-02-29")) throw new Error("a leap day is a real date");
});
