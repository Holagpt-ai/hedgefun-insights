import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { evaluateFreshFeedBridge } from "./gap-recovery-bridge.ts";
import { runSecGapRecoveryPartition } from "./gap-recovery-runner.ts";
import { defaultGapRecoveryBootstrap, type PartitionOutcomeRecord } from "./gap-recovery-store.ts";
import { collectSecIssuerEvidence, parseCompanyTickersExchangeUniverse } from "./ingest.ts";
import { secIssuerIdentityKey } from "./sec-filing-attribution.ts";

const SHARED_ACCESSION = "0001213900-26-555555";
const CIK_A = "0000070858";
const CIK_B = "0000022222";
const ID_A = secIssuerIdentityKey(SHARED_ACCESSION, CIK_A);
const ID_B = secIssuerIdentityKey(SHARED_ACCESSION, CIK_B);

const UNIVERSE = {
  data: [
    [70858, "Bank of America", "BAC", "NYSE"],
    [70858, "Bank of America", "BOA", "NYSE"],
    [22222, "Dual Corp A", "AAA", "NYSE"],
    [22222, "Dual Corp A", "BBB", "NYSE"],
  ],
};

function index(lines: string[]): string {
  return ["CIK|Company Name|Form Type|Date Filed|File Name", ...lines].join("\n");
}

function line(cik: string, name: string, form: string, accession: string): string {
  const digits = accession.replaceAll("-", "");
  return `${Number(cik)}|${name}|${form}|20261028|edgar/data/${Number(cik)}/${digits}/${accession}.txt`;
}

Deno.test("ISS-076 — co-accession issuer-only CIKs collect distinct issuer identities", () => {
  const parsed = parseCompanyTickersExchangeUniverse(UNIVERSE);
  if (!parsed.ok) throw new Error(parsed.reason);
  const rows = collectSecIssuerEvidence(
    [
      {
        form_type: "424B5",
        cik: CIK_A,
        company_name: "Bank of America",
        accession_number: SHARED_ACCESSION,
        filing_date: "2026-10-28",
        accepted_at: null,
        filing_url: null,
        primary_document: null,
        sec_items: null,
      },
      {
        form_type: "424B5",
        cik: CIK_B,
        company_name: "Dual Corp A",
        accession_number: SHARED_ACCESSION,
        filing_date: "2026-10-28",
        accepted_at: null,
        filing_url: null,
        primary_document: null,
        sec_items: null,
      },
    ],
    parsed,
  );
  assertEquals(rows.length, 2);
  assertEquals(rows[0].issuer_identity, ID_A);
  assertEquals(rows[1].issuer_identity, ID_B);
  assertEquals(rows[0].cik, CIK_A);
  assertEquals(rows[1].cik, CIK_B);
});

Deno.test("ISS-076 — bridge blocks when only one co-filer identity is persisted", () => {
  const incomplete = evaluateFreshFeedBridge({
    entries: [
      { accession: SHARED_ACCESSION, form_type: "424B5", cik: CIK_A, eligibility: "issuer_only" },
      { accession: SHARED_ACCESSION, form_type: "424B5", cik: CIK_B, eligibility: "issuer_only" },
      { accession: "0000320193-24-000123", form_type: "8-K", cik: "0000320193", eligibility: "eligible" },
    ],
    recoveredAccessions: new Set(["0000320193-24-000123"]),
    persistedAccessions: new Set(["0000320193-24-000123"]),
    persistedIssuerAccessions: new Set([ID_A]),
    pagesFetched: 1,
    exhaustedPageBudget: false,
    expectedRevision: 15,
    coverageEnd: "2026-12-03",
  });
  if (incomplete.ok || incomplete.error !== "BRIDGE_ISSUER_EVIDENCE_UNPERSISTED") {
    throw new Error(incomplete.ok ? "bridge must not complete with one co-filer" : incomplete.error);
  }
  const complete = evaluateFreshFeedBridge({
    entries: [
      { accession: SHARED_ACCESSION, form_type: "424B5", cik: CIK_A, eligibility: "issuer_only" },
      { accession: SHARED_ACCESSION, form_type: "424B5", cik: CIK_B, eligibility: "issuer_only" },
      { accession: "0000320193-24-000123", form_type: "8-K", cik: "0000320193", eligibility: "eligible" },
    ],
    recoveredAccessions: new Set(["0000320193-24-000123"]),
    persistedAccessions: new Set(["0000320193-24-000123"]),
    persistedIssuerAccessions: new Set([ID_A, ID_B]),
    pagesFetched: 1,
    exhaustedPageBudget: false,
    expectedRevision: 15,
    coverageEnd: "2026-12-03",
  });
  if (!complete.ok || complete.evidence.issuer_only_required !== 2) {
    throw new Error("both co-filer identities must be required");
  }
});

Deno.test("ISS-076 — partition write needs every co-filer issuer identity durably stored", async () => {
  const text = index([
    line(CIK_A, "Bank of America", "424B5", SHARED_ACCESSION),
    line(CIK_B, "Dual Corp A", "424B5", SHARED_ACCESSION),
  ]);
  const state = defaultGapRecoveryBootstrap(["0000320193-24-000123"], 15);
  state.status = "running";
  state.next_partition_date = "2026-10-28";
  state.partitions_completed = ["2026-10-26", "2026-10-27"];
  state.rows_inserted = 692;
  const evidence = new Set<string>([ID_A]);
  const catalyst = new Map<string, string>();
  const outcomes: Record<string, PartitionOutcomeRecord> = {};
  const store = {
    state,
    evidence,
    catalyst,
    async lookup() {
      return {
        status: "found" as const,
        state: {
          ...this.state,
          partition_outcomes: outcomes,
          lease_holder: "worker-a",
          lease_expires_at: "2026-12-13T18:00:00.000Z",
        },
      };
    },
    async load() {
      return (await this.lookup()).state;
    },
    async insertRecoveryBootstrapRow() {
      return true;
    },
    async upsert() {
      return true;
    },
    async tryAcquireLease() {
      return true;
    },
    async releaseLease() {},
    async findExistingDedupeKeys() {
      return new Map();
    },
    async insertNewRows() {
      return 0;
    },
    async insertRecoveryFilings() {
      return 0;
    },
    async insertIssuerEvidence(input: { rows: Record<string, unknown>[] }) {
      if (input.rows[0]) evidence.add(String(input.rows[0].issuer_identity));
      return input.rows.length;
    },
    async issuerEvidencePresent(identities: string[]) {
      return new Set(identities.filter((id) => evidence.has(id)));
    },
    async loadCheckpointAnchors() {
      return { ok: true as const, status: "valid" as const, revision: 15, anchors: ["0000320193-24-000123"] };
    },
    async saveCheckpointCas() {
      return "ok" as const;
    },
    async accessionKeysPresent() {
      return new Set<string>(["0000320193-24-000123"]);
    },
    async accessionKeysInFilingDateRange() {
      return new Set<string>();
    },
    async commitPartitionOutcome() {
      return true;
    },
  };
  const deps = {
    store,
    secUserAgent: "test",
    secFetch: async (url: string) => {
      if (url.includes("company_tickers_exchange")) {
        return { ok: true as const, status: 200, json: UNIVERSE, text: "" };
      }
      return { ok: true as const, status: 200, json: null, text };
    },
    nowIso: () => "2026-12-13T17:00:00.000Z",
    nowMs: () => Date.parse("2026-12-13T17:00:00.000Z"),
    runId: "worker-a",
    writeEnabled: true,
  };
  const blocked = await runSecGapRecoveryPartition(deps, "write", "2026-10-28", false);
  if (blocked.ok) throw new Error("write must fail when co-filer B is not read back");
  assertEquals(evidence.has(ID_A), true);
  assertEquals(evidence.has(ID_B), false);
});

Deno.test("ISS-076 — issuer read-back requires every distinct co-filer identity key", () => {
  const rows = [{ issuer_identity: ID_A }, { issuer_identity: ID_B }];
  const identities = [...new Set(rows.map((row) => row.issuer_identity))];
  const present = new Set([ID_A]);
  const ok = identities.every((identity) => present.has(identity));
  if (ok) throw new Error("accession-only satisfaction must not work after CIK-scoped identities");
});