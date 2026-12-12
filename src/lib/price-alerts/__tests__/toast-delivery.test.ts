import { beforeEach, describe, expect, it } from "vitest";
import {
  priceAlertObservationMs,
  dedupePriceAlertTriggersById,
  filterPriceAlertToastBacklog,
  filterPriceAlertToastCandidates,
  markPriceAlertToastSeenDurable,
  markPriceAlertToastSeenInSession,
  mergePriceAlertToastSeenIds,
  readSeenPriceAlertToastIds,
  isPriceAlertToastPending,
  priceAlertToastSinceIso,
} from "../toast-delivery";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function row(
  n: number,
  overrides: Partial<{
    delivery_status: string;
    seen_at: string | null;
    triggered_at: string;
    quote_observed_at: string | null;
  }> = {},
) {
  return {
    id: id(n),
    delivery_status: "delivered",
    seen_at: null as string | null,
    symbol: "AAPL",
    triggered_at: "2026-10-06T20:00:00.000Z",
    ...overrides,
  };
}

describe("price alert toast delivery", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("CASE A — first delivery: undelivered trigger is a toast candidate", () => {
    const candidates = filterPriceAlertToastCandidates([row(1)], new Set());
    expect(candidates).toHaveLength(1);
    expect(isPriceAlertToastPending(row(1))).toBe(true);
  });

  it("CASE B — reload after delivery: seen_at set excludes popup", () => {
    const seen = row(1, { seen_at: new Date().toISOString() });
    expect(filterPriceAlertToastCandidates([seen], new Set())).toHaveLength(0);
    expect(isPriceAlertToastPending(seen)).toBe(false);
  });

  it("CASE C — old 24h alert already seen: no candidate", () => {
    const old = row(2, {
      seen_at: "2026-10-05T12:00:00.000Z",
    });
    expect(filterPriceAlertToastCandidates([old], new Set())).toHaveLength(0);
  });

  it("CASE D — multiple historical delivered+seen: no popup storm", () => {
    const rows = [1, 2, 3].map((n) =>
      row(n, { seen_at: "2026-10-06T10:00:00.000Z" }),
    );
    expect(filterPriceAlertToastCandidates(rows, new Set())).toHaveLength(0);
  });

  it("CASE E — mixed old seen + one new: exactly one candidate", () => {
    const rows = [
      row(1, { seen_at: "2026-10-06T08:00:00.000Z" }),
      row(2, { seen_at: "2026-10-06T09:00:00.000Z" }),
      row(3, { seen_at: "2026-10-06T10:00:00.000Z" }),
      row(4),
    ];
    expect(filterPriceAlertToastCandidates(rows, new Set()).map((r) => r.id)).toEqual([id(4)]);
  });

  it("CASE F — duplicate fetch same id: single candidate", () => {
    const r = row(1);
    const deduped = dedupePriceAlertTriggersById([r, r, r]);
    expect(deduped).toHaveLength(1);
    expect(filterPriceAlertToastCandidates([r, r], new Set())).toHaveLength(1);
  });

  it("CASE G — legitimate retrigger: distinct event ids both notify when unseen", () => {
    const first = row(1, { seen_at: "2026-10-06T08:00:00.000Z" });
    const second = row(2);
    const candidates = filterPriceAlertToastCandidates([first, second], new Set());
    expect(candidates.map((c) => c.id)).toEqual([id(2)]);
  });

  it("CASE H — session dedupe without durable seen_at: still eligible on empty session set", () => {
    const pending = row(1);
    expect(filterPriceAlertToastCandidates([pending], new Set())).toHaveLength(1);
  });

  it("shown alerts stay suppressed across refresh while seen_at is still null", () => {
    markPriceAlertToastSeenInSession("user-a", id(1));
    const reloaded = readSeenPriceAlertToastIds("user-a");
    expect(filterPriceAlertToastCandidates([row(1)], reloaded)).toHaveLength(0);
    expect(filterPriceAlertToastCandidates([row(2)], reloaded).map((r) => r.id)).toEqual([id(2)]);
  });

  it("durable account history suppresses replay after a new browser session", () => {
    markPriceAlertToastSeenDurable("user-1", id(1), Date.now());
    sessionStorage.clear();
    const merged = mergePriceAlertToastSeenIds("user-1");
    expect(filterPriceAlertToastCandidates([row(1)], merged)).toHaveLength(0);
    expect(filterPriceAlertToastCandidates([row(2)], merged).map((r) => r.id)).toEqual([id(2)]);
  });

  it("does not leak session seen ids across accounts", () => {
    markPriceAlertToastSeenInSession("user-a", id(1));
    expect(readSeenPriceAlertToastIds("user-b").has(id(1))).toBe(false);
    expect(mergePriceAlertToastSeenIds("user-b").has(id(1))).toBe(false);
  });

  it("simulates another tab via refreshed durable merge for the same id", () => {
    markPriceAlertToastSeenDurable("user-1", id(1), Date.now());
    const tabB = mergePriceAlertToastSeenIds("user-1");
    expect(filterPriceAlertToastCandidates([row(1)], tabB)).toHaveLength(0);
  });

  it("baseline suppresses pre-session backlog but allows live observations", () => {
    const baselineMs = Date.parse("2026-10-06T20:00:00.000Z");
    const nowMs = Date.parse("2026-10-06T21:00:00.000Z");
    const backlogRow = row(1, { triggered_at: "2026-10-06T18:00:00.000Z" });
    const liveRow = row(2, { triggered_at: "2026-10-06T20:05:00.000Z" });
    expect(
      filterPriceAlertToastBacklog([backlogRow, liveRow], new Set(), baselineMs, nowMs).map((r) => r.id),
    ).toEqual([id(1)]);
    expect(
      filterPriceAlertToastCandidates([backlogRow, liveRow], new Set(), { baselineMs, nowMs }).map((r) => r.id),
    ).toEqual([id(2)]);
  });

  it("allows a fresh event for the same symbol when id differs", () => {
    const baselineMs = Date.parse("2026-10-06T20:00:00.000Z");
    const nowMs = Date.parse("2026-10-06T21:00:00.000Z");
    const seen = new Set([id(1)]);
    const next = row(2, { triggered_at: "2026-10-06T20:10:00.000Z" });
    expect(
      filterPriceAlertToastCandidates([row(1), next], seen, { baselineMs, nowMs }).map((r) => r.id),
    ).toEqual([id(2)]);
  });

  it("CASE H — session marks in-flight; durable seen_at remains source of truth on reload", () => {
    const pending = row(1);
    const sessionSeen = new Set([id(1)]);
    expect(filterPriceAlertToastCandidates([pending], sessionSeen)).toHaveLength(0);
    expect(filterPriceAlertToastCandidates([pending], new Set())).toHaveLength(1);
  });

  it("does not toast failed or pending delivery_status", () => {
    expect(isPriceAlertToastPending(row(1, { delivery_status: "pending" }))).toBe(false);
    expect(isPriceAlertToastPending(row(1, { delivery_status: "failed" }))).toBe(false);
  });

  it("priceAlertToastSinceIso uses 24h lookback", () => {
    const now = Date.parse("2026-10-06T20:00:00.000Z");
    expect(priceAlertToastSinceIso(now)).toBe("2026-10-05T20:00:00.000Z");
  });

  it("prefers quote_observed_at over triggered_at for observation freshness", () => {
    const observed = priceAlertObservationMs({
      triggered_at: "2026-10-06T22:00:00.000Z",
      quote_observed_at: "2026-10-06T20:00:00.000Z",
    });
    expect(observed).toBe(Date.parse("2026-10-06T20:00:00.000Z"));
  });

  it("rejects future-dated trigger observations from live popup eligibility", () => {
    const nowMs = Date.parse("2026-10-06T20:00:00.000Z");
    const baselineMs = nowMs;
    const future = row(1, {
      triggered_at: new Date(nowMs + 3600_000).toISOString(),
    });
    expect(
      filterPriceAlertToastCandidates([future], new Set(), { baselineMs, nowMs }),
    ).toHaveLength(0);
  });
});
