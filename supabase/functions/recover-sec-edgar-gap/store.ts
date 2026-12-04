import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  SEC_EDGAR_STREAM_KEY,
  normalizeAnchorAccessions,
  parseLoadedCheckpoint,
} from "../_shared/sec-edgar/checkpoint.ts";
import {
  SEC_GAP_RECOVERY_ID,
  type GapRecoveryState,
} from "../_shared/sec-edgar/gap-recovery.ts";
import {
  defaultGapRecoveryBootstrap,
  gapRecoveryRowFromState,
  gapRecoveryStateFromRow,
  type GapRecoveryStore,
  type PartitionOutcomeRecord,
} from "../_shared/sec-edgar/gap-recovery-store.ts";

export function createGapRecoveryStore(supabase: SupabaseClient): GapRecoveryStore {
  return {
    async load() {
      const { data, error } = await supabase
        .from("sec_edgar_gap_recovery_state")
        .select("*")
        .eq("recovery_id", SEC_GAP_RECOVERY_ID)
        .maybeSingle();
      if (error || !data) return null;
      return gapRecoveryStateFromRow(data as never);
    },
    async upsert(state: GapRecoveryState, partitionOutcomes: Record<string, PartitionOutcomeRecord>) {
      const row = gapRecoveryRowFromState(state, partitionOutcomes);
      const { error } = await supabase
        .from("sec_edgar_gap_recovery_state")
        .upsert(row, { onConflict: "recovery_id" });
      return !error;
    },
    async tryAcquireLease(holderId, ttlSeconds) {
      const nowIso = new Date().toISOString();
      const { data: current, error: readErr } = await supabase
        .from("sec_edgar_gap_recovery_state")
        .select("lease_holder, lease_expires_at")
        .eq("recovery_id", SEC_GAP_RECOVERY_ID)
        .maybeSingle();
      if (readErr) return null;
      if (current) {
        const row = current as { lease_holder?: string | null; lease_expires_at?: string | null };
        if (
          row.lease_holder &&
          row.lease_holder !== holderId &&
          row.lease_expires_at &&
          row.lease_expires_at > nowIso
        ) {
          return false;
        }
      }
      const expires = new Date(Date.now() + ttlSeconds * 1000).toISOString();
      const { data, error } = await supabase
        .from("sec_edgar_gap_recovery_state")
        .update({ lease_holder: holderId, lease_expires_at: expires })
        .eq("recovery_id", SEC_GAP_RECOVERY_ID)
        .select("recovery_id");
      if (error) return null;
      return (data?.length ?? 0) > 0;
    },
    async releaseLease(holderId) {
      await supabase
        .from("sec_edgar_gap_recovery_state")
        .update({ lease_holder: null, lease_expires_at: null })
        .eq("recovery_id", SEC_GAP_RECOVERY_ID)
        .eq("lease_holder", holderId);
    },
    async findExistingDedupeKeys(dedupeKeys) {
      const found = new Map<string, string>();
      if (dedupeKeys.length === 0) return found;
      const chunkSize = 500;
      for (let i = 0; i < dedupeKeys.length; i += chunkSize) {
        const chunk = dedupeKeys.slice(i, i + chunkSize);
        const { data, error } = await supabase
          .from("catalyst_events")
          .select("dedupe_key, verification_state")
          .in("dedupe_key", chunk);
        if (error) return null;
        for (const raw of (data ?? []) as Array<{ dedupe_key?: unknown; verification_state?: unknown }>) {
          if (typeof raw.dedupe_key === "string" && typeof raw.verification_state === "string") {
            found.set(raw.dedupe_key, raw.verification_state);
          }
        }
      }
      return found;
    },
    async insertNewRows(rows) {
      if (rows.length === 0) return 0;
      let inserted = 0;
      const chunkSize = 200;
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const { error, count } = await supabase
          .from("catalyst_events")
          .upsert(chunk as never[], { onConflict: "dedupe_key", ignoreDuplicates: true, count: "exact" });
        if (error) return null;
        inserted += typeof count === "number" ? count : 0;
      }
      return inserted;
    },
    async loadCheckpointAnchors() {
      const { data, error } = await supabase
        .from("sec_edgar_sync_state")
        .select("anchor_accessions, revision")
        .eq("stream_key", SEC_EDGAR_STREAM_KEY)
        .maybeSingle();
      if (error || !data) return null;
      const parsed = parseLoadedCheckpoint(data);
      if (!parsed.ok) return null;
      const cp = parsed.checkpoint;
      if (!cp) return { revision: null, anchors: [] };
      const anchors = normalizeAnchorAccessions(cp.anchor_accessions) ?? [];
      return { revision: cp.revision, anchors };
    },
    async saveCheckpointCas(expectedRevision, nextAnchors, observedAt) {
      const anchors = normalizeAnchorAccessions(nextAnchors);
      if (!anchors) return "error";
      const { data, error } = await supabase
        .from("sec_edgar_sync_state")
        .update({
          anchor_accessions: anchors,
          revision: expectedRevision + 1,
          anchor_observed_at: observedAt,
          last_success_at: observedAt,
          updated_at: observedAt,
        })
        .eq("stream_key", SEC_EDGAR_STREAM_KEY)
        .eq("revision", expectedRevision)
        .select("revision");
      if (error) return "error";
      if (!data || data.length === 0) return "conflict";
      return "ok";
    },
    async accessionKeysPresent(accessions) {
      const present = new Set<string>();
      if (accessions.length === 0) return present;
      const chunkSize = 100;
      for (let i = 0; i < accessions.length; i += chunkSize) {
        const chunk = accessions.slice(i, i + chunkSize);
        const { data, error } = await supabase
          .from("catalyst_events")
          .select("provider_article_id")
          .eq("provider", "sec_edgar")
          .in("provider_article_id", chunk);
        if (error) continue;
        for (const row of (data ?? []) as Array<{ provider_article_id?: unknown }>) {
          if (typeof row.provider_article_id === "string") present.add(row.provider_article_id);
        }
      }
      return present;
    },
  };
}

export async function bootstrapGapRecoveryRowIfMissing(
  supabase: SupabaseClient,
): Promise<void> {
  const store = createGapRecoveryStore(supabase);
  const existing = await store.load();
  if (existing) return;
  const checkpoint = await store.loadCheckpointAnchors();
  const anchors = checkpoint?.anchors ?? [];
  const state = defaultGapRecoveryBootstrap(anchors, checkpoint?.revision ?? null);
  await store.upsert(state, {});
}