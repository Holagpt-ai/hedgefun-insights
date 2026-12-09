import { describe, expect, it } from "vitest";
import { assessScannerProviderFreshness, resolveSessionContext, type SessionContext } from "@/lib/ops/freshness";
import { SCREENER_STALE_AFTER_MS } from "@/lib/screeners/contract";
import { buildPublicationOpsView, type FeedStateOpsRow } from "@/lib/ops/scanner";
import {
  V2_PUBLICATION_STALE_AFTER_MS,
  WORKER_CHECKPOINT_STALE_MS,
  buildWorkerOpsView,
  type RadarFeedOpsRow,
} from "@/lib/ops/worker";
import { classifyAttestedRuntime, parseAttestation, type AttestationRecord } from "@/lib/ops/release";

const RTH_NOW = Date.parse("2026-11-06T15:30:00Z");
const AH_NOW = Date.parse("2026-11-07T00:15:00Z");
const CLOSE_16 = Date.parse("2026-11-06T21:00:00Z");
const EARLY_CLOSE = Date.parse("2026-11-06T18:00:00Z");
const EARLY_AFTER = Date.parse("2026-11-06T19:30:00Z");
const PREV_CLOSE = Date.parse("2026-11-05T21:00:00Z");
const WEEKEND_NOW = Date.parse("2026-11-07T17:00:00Z");

const iso = (ms: number) => new Date(ms).toISOString();
const ctx = (nowMs: number, session: SessionContext["session"], calendarVerified = true): SessionContext => ({
  ...resolveSessionContext(nowMs),
  nowMs,
  session,
  calendarVerified,
});

const providerInput = {
  staleAfterMs: SCREENER_STALE_AFTER_MS,
  providerDelayMs: 15 * 60_000,
};

function feed(over: Partial<FeedStateOpsRow> = {}): FeedStateOpsRow {
  return {
    state_key: "current",
    status: "available",
    sync_run_id: "09346799-0000-4000-8000-000000000000",
    synced_at: iso(AH_NOW - 5_000),
    provider_as_of_max: iso(CLOSE_16),
    provider_as_of_min: iso(CLOSE_16),
    updated_at: iso(AH_NOW - 5_000),
    rows_inserted: 85,
    tab_counts: null,
    tab_evaluation_evidence: null,
    nhl_baseline_status: null,
    ...over,
  };
}

function radar(over: Partial<RadarFeedOpsRow> = {}): RadarFeedOpsRow {
  return {
    state_key: "current",
    status: "available",
    session_kind: "after-hours",
    session_date: "2026-11-06",
    updated_at: iso(AH_NOW - 30_000),
    synced_at: iso(AH_NOW - 30_000),
    v2_synced_at: iso(AH_NOW - 10 * 60_000),
    last_receive_at: iso(AH_NOW - 8 * 60_000),
    last_provider_event_at: iso(AH_NOW - 60_000),
    feed_stale: false,
    feed_telemetry_stale: false,
    feed_connection_state: "subscribed",
    feed_last_message_at: iso(AH_NOW - 10 * 60_000),
    feed_latency_ms: 15 * 60_000,
    market_data_provider: "polygon",
    market_data_feed_mode: "delayed",
    candidate_count: 4,
    ...over,
  };
}

function attestation(over: Record<string, unknown>): AttestationRecord {
  return parseAttestation("docs/release/manifests/attestations/example.json", {
    kind: "deployment_attestation",
    manifest_id: "m",
    component_id: "scanner_stream_worker_fly",
    recorded_at: "2026-12-06T17:07:00.000Z",
    observer: "manual_import",
    observed: {},
    ...over,
  })!;
}

describe("OPS-01 scanner provider freshness", () => {
  it("keeps an after-hours 16:00 snapshot unverified when the selected trade is later", () => {
    const snapshotOnly = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(AH_NOW, "after-hours"),
      observedAtIso: iso(CLOSE_16),
      priceSource: "snapshot_updated",
    });
    expect(snapshotOnly.status).toBe("unknown");
    expect(snapshotOnly.explanation).toMatch(/snapshot updated/i);

    const selected = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(AH_NOW, "after-hours"),
      observedAtIso: iso(CLOSE_16),
      selectedPriceAtIso: iso(AH_NOW - 60_000),
      priceSource: "selected_trade",
    });
    expect(selected.status).toBe("healthy");
  });

  it("keeps an actually stale extended-session trade stale", () => {
    const stale = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(AH_NOW, "after-hours"),
      observedAtIso: iso(CLOSE_16),
      selectedPriceAtIso: iso(CLOSE_16),
      priceSource: "selected_trade",
    });
    expect(stale.status).toBe("failing");
  });

  it("does not treat a missing selected-price timestamp as healthy", () => {
    const missing = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(AH_NOW, "after-hours"),
      observedAtIso: iso(AH_NOW - 60_000),
      selectedPriceAtIso: null,
      priceSource: "selected_trade",
    });
    expect(missing.status).toBe("unknown");
    expect(missing.explanation).toMatch(/Publication time was not used/i);
  });

  it("uses the minute-close timestamp when that price was selected", () => {
    const fresh = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(AH_NOW, "after-hours"),
      observedAtIso: iso(CLOSE_16),
      selectedPriceAtIso: iso(AH_NOW - 2 * 60_000),
      priceSource: "minute_close",
    });
    expect(fresh.status).toBe("healthy");
    expect(fresh.explanation).toMatch(/minute-close/i);
  });

  it("classifies a regular-close fallback from its own close timestamp", () => {
    const close = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(AH_NOW, "after-hours"),
      observedAtIso: iso(AH_NOW - 60_000),
      selectedPriceAtIso: iso(CLOSE_16),
      priceSource: "regular_close",
    });
    expect(close.status).toBe("failing");
    expect(close.explanation).toMatch(/Regular-close/i);
  });

  it("keeps a three-hour-old regular-session observation failing", () => {
    const regular = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(RTH_NOW, "market"),
      observedAtIso: iso(RTH_NOW - 3 * 3_600_000),
      priceSource: "snapshot_updated",
    });
    expect(regular.status).toBe("failing");
  });

  it("does not excuse a previous-day observation during after-hours", () => {
    const previous = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(AH_NOW, "after-hours"),
      observedAtIso: iso(PREV_CLOSE),
      priceSource: "snapshot_updated",
    });
    expect(previous.status).toBe("failing");
    expect(previous.explanation).toMatch(/Previous-trading-day/i);
  });

  it("treats an early-close and a delayed session boundary as unverified snapshot metadata", () => {
    const early = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(EARLY_AFTER, "after-hours"),
      observedAtIso: iso(EARLY_CLOSE),
      priceSource: "snapshot_updated",
    });
    expect(early.status).toBe("unknown");

    const transition = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(CLOSE_16 + 10 * 60_000, "after-hours"),
      observedAtIso: iso(CLOSE_16),
      priceSource: "snapshot_updated",
    });
    expect(transition.status).toBe("unknown");
    expect(transition.status).not.toBe("healthy");
  });

  it("keeps closed-session provider freshness not applicable", () => {
    const closed = assessScannerProviderFreshness({
      ...providerInput,
      context: ctx(WEEKEND_NOW, "closed"),
      observedAtIso: iso(CLOSE_16),
      priceSource: "snapshot_updated",
    });
    expect(closed.status).toBe("not_applicable");
  });

  it("keeps a fresh publication independent of a stale or unverified provider observation", () => {
    const unverified = buildPublicationOpsView(feed(), ctx(AH_NOW, "after-hours"));
    expect(unverified.publication.status).toBe("healthy");
    expect(unverified.providerData.status).toBe("unknown");
    expect(unverified.status).toBe("healthy");

    const staleProvider = buildPublicationOpsView(
      feed({ provider_as_of_max: iso(PREV_CLOSE), provider_as_of_min: iso(PREV_CLOSE) }),
      ctx(AH_NOW, "after-hours"),
    );
    expect(staleProvider.publication.status).toBe("healthy");
    expect(staleProvider.providerData.status).toBe("failing");
  });
});

describe("OPS-02 radar publication diagnosis", () => {
  const afterHours = ctx(AH_NOW, "after-hours");

  it("does not change the worker or V2 publication windows", () => {
    expect(V2_PUBLICATION_STALE_AFTER_MS).toBe(120_000);
    expect(WORKER_CHECKPOINT_STALE_MS).toBe(6 * 60_000);
  });

  it("names a quiet extended-hours feed only as a possible contributor", () => {
    const view = buildWorkerOpsView(radar(), afterHours);
    expect(view.v2PublicationStatus).not.toBe("healthy");
    expect(view.publicationDiagnosis).toBe("quiet_feed_possible");
    expect(view.publicationDiagnosisExplanation).toMatch(/possible contributor/i);
    expect(view.publicationDiagnosisExplanation).toMatch(/not confirmed/i);
    expect(view.receiveAgeMs).not.toBe(view.v2AgeMs);
  });

  it("reports publication lag when receive activity is recent", () => {
    const view = buildWorkerOpsView(radar({ last_receive_at: iso(AH_NOW - 10_000) }), afterHours);
    expect(view.publicationDiagnosis).toBe("recent_activity_publication_lag");
    expect(view.publicationDiagnosisExplanation).toMatch(/not confirmed/i);
    expect(view.publicationDiagnosisExplanation).not.toMatch(/quiet feed is the/i);
  });

  it("does not promote publication lag to a confirmed persistence failure", () => {
    const view = buildWorkerOpsView(radar({ last_receive_at: iso(AH_NOW - 5_000) }), afterHours);
    expect(view.status).not.toBe("healthy");
    expect(view.publicationDiagnosis).toBe("recent_activity_publication_lag");
    expect(view.publicationDiagnosisExplanation).toMatch(/persist-error/i);
  });

  it("reports missing last_receive_at as missing telemetry", () => {
    const view = buildWorkerOpsView(radar({ last_receive_at: null }), afterHours);
    expect(view.publicationDiagnosis).toBe("missing_telemetry");
    expect(view.publicationDiagnosisExplanation).toMatch(/unconfirmed/i);
  });

  it("keeps a disconnected feed failing", () => {
    const view = buildWorkerOpsView(radar({ feed_connection_state: "disconnected", v2_synced_at: iso(AH_NOW - 10_000) }), afterHours);
    expect(view.status).toBe("failing");
    expect(view.publicationDiagnosis).toBe("disconnected_or_stale_feed");
  });

  it("keeps a missing V2 publication failing", () => {
    const view = buildWorkerOpsView(radar({ v2_synced_at: null }), afterHours);
    expect(view.v2PublicationStatus).toBe("failing");
    expect(view.publicationDiagnosis).toBe("missing_v2_publication");
  });

  it("reports a session mismatch without calling the feed quiet", () => {
    const view = buildWorkerOpsView(
      radar({ session_kind: "pre-market", v2_synced_at: iso(AH_NOW - 10_000) }),
      afterHours,
    );
    expect(view.v2PublicationStatus).toBe("degraded");
    expect(view.publicationDiagnosis).toBe("session_mismatch");
  });

  it("keeps a closed session not applicable", () => {
    const view = buildWorkerOpsView(radar({ v2_synced_at: iso(WEEKEND_NOW - 3_600_000) }), ctx(WEEKEND_NOW, "closed"));
    expect(view.status).toBe("not_applicable");
    expect(view.publicationDiagnosis).toBe("closed");
  });

  it("reports an intentional pause only when the worker flag says the feed is stale", () => {
    const view = buildWorkerOpsView(radar({ feed_stale: true }), afterHours);
    expect(view.status).not.toBe("healthy");
    expect(view.publicationDiagnosis).toBe("intentional_pause");
    expect(view.publicationDiagnosisExplanation).toMatch(/intentional pause/i);
    expect(view.publicationDiagnosisExplanation).toMatch(/not confirmed as the cause/i);
  });
});

describe("OPS-03 attested runtime identity", () => {
  const v51 = attestation({
    recorded_at: "2026-12-06T17:07:00.000Z",
    observed: {
      release_version: "51",
      image_digest: "sha256:5ee8f961e27de43f205e038eebb425fbc9cec2dda19329121b5142e241f09f17",
      image_ref: "deployment-01M9652AQDPDSKT69HHYQWN4A7",
    },
  });
  const v52 = attestation({
    recorded_at: "2026-12-08T21:52:00.000Z",
    approval_reference: "docs/release/batch-3.2b-fly-radar-worker-rollout-report.md",
    observed: {
      release_version: "52",
      deploy_source_git_sha: "f4d3c4e1ab4b33b657f16d096237c8a0f05db6be",
      image_digest: "sha256:dd098e89da1d3a1246102cea1b5939ea20aba582e94a226c67971a1cd668ba9c",
      image_ref: "deployment-01M9BT6RYNTHGG83QNRR859TT5",
    },
  });

  it("stays unverified when no attestation exists", () => {
    const missing = classifyAttestedRuntime("Fly", []);
    expect(missing.status).toBe("unknown");
    expect(missing.identity).toBe("unverified");
  });

  it("does not treat a superseded historical digest as the current runtime", () => {
    const superseded = classifyAttestedRuntime("Fly", [v51, v52]);
    expect(superseded.status).toBe("unknown");
    expect(superseded.identity).toBe("last_attested");
    expect(superseded.releaseVersion).toBe("52");
    expect(superseded.explanation).toMatch(/Supersedes/i);
    expect(superseded.explanation).toMatch(/unverified/i);
  });

  it("reports a mismatch only against a supplied current observation", () => {
    const mismatch = classifyAttestedRuntime("Fly", [v52], {
      imageDigest: "sha256:5ee8f961e27de43f205e038eebb425fbc9cec2dda19329121b5142e241f09f17",
    });
    expect(mismatch.identity).toBe("runtime_mismatch");
    expect(mismatch.status).toBe("degraded");
  });

  it("matches only when the supplied current digest equals the last attestation", () => {
    const current = classifyAttestedRuntime("Fly", [v52], {
      imageDigest: "dd098e89da1d3a1246102cea1b5939ea20aba582e94a226c67971a1cd668ba9c",
      observedAt: "2026-12-08T22:00:00.000Z",
    });
    expect(current.identity).toBe("runtime_match");
    expect(current.status).toBe("healthy");
    expect(current.sourceSha).toBe("f4d3c4e1ab4b33b657f16d096237c8a0f05db6be");
    expect(current.evidenceSource).toBe("docs/release/batch-3.2b-fly-radar-worker-rollout-report.md");
    expect(current.attestedAt).toBe("2026-12-08T21:52:00.000Z");
  });
});
