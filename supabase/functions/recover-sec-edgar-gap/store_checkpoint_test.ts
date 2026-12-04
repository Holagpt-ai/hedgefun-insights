import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { SEC_EDGAR_STREAM_KEY } from "../_shared/sec-edgar/checkpoint.ts";
import { createGapRecoveryStore } from "./store.ts";

function anchors(count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const n = String(i + 1).padStart(6, "0");
    return `0000320193-24-${n}`;
  });
}

function supabaseReturning(result: { data: unknown; error: unknown }) {
  return {
    from() {
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        maybeSingle: async () => result,
      };
    },
  };
}

Deno.test("store projection + parser accepts revision 15 with 82 anchors", async () => {
  const row = {
    stream_key: SEC_EDGAR_STREAM_KEY,
    anchor_accessions: anchors(82),
    revision: 15,
    anchor_observed_at: "2026-10-26T16:00:00.000Z",
    last_success_at: "2026-10-26T16:00:00.000Z",
    head_updated_at: "2026-10-26T15:59:00.000Z",
    pages_fetched: 1,
  };
  const store = createGapRecoveryStore(supabaseReturning({ data: row, error: null }) as never);
  const loaded = await store.loadCheckpointAnchors();
  assertEquals(loaded.ok, true);
  if (!loaded.ok || loaded.status !== "valid") return;
  assertEquals(loaded.revision, 15);
  assertEquals(loaded.anchors.length, 82);
});

Deno.test("incomplete checkpoint projection is invalid, not an empty checkpoint", async () => {
  const row = {
    anchor_accessions: anchors(82),
    revision: 15,
    last_success_at: "2026-10-26T16:00:00.000Z",
    head_updated_at: "2026-10-26T15:59:00.000Z",
    anchor_observed_at: "2026-10-26T16:00:00.000Z",
  };
  const store = createGapRecoveryStore(supabaseReturning({ data: row, error: null }) as never);
  const loaded = await store.loadCheckpointAnchors();
  assertEquals(loaded, { ok: false, status: "invalid" });
});

Deno.test("database read failure is distinct from a missing checkpoint", async () => {
  const failed = createGapRecoveryStore(supabaseReturning({ data: null, error: { message: "timeout" } }) as never);
  assertEquals(await failed.loadCheckpointAnchors(), { ok: false, status: "database_error" });
  const missing = createGapRecoveryStore(supabaseReturning({ data: null, error: null }) as never);
  assertEquals(await missing.loadCheckpointAnchors(), { ok: true, status: "missing" });
});