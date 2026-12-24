import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  SEC_CHECKPOINT_SELECT_COLUMNS,
  SEC_EDGAR_STREAM_KEY,
  interpretCheckpointQuery,
  normalizeAnchorAccessions,
} from "../_shared/sec-edgar/checkpoint.ts";
import { SEC_GAP_RECOVERY_ID, validatePersistedGapRecovery, type GapRecoveryState } from "../_shared/sec-edgar/gap-recovery.ts";
import {
  selectAccessionsInFilingDateRange,
  selectCatalystRowsByInBatches,
} from "../_shared/sec-edgar/gap-recovery-lookup-batching.ts";
import {
  gapRecoveryRowFromState,
  gapRecoveryStateFromRow,
  type GapRecoveryStore,
  type PartitionOutcomeRecord,
} from "../_shared/sec-edgar/gap-recovery-store.ts";

export function createGapRecoveryStore(supabase: SupabaseClient): GapRecoveryStore {
  return {
    async lookup() {
      const { data, error } = await supabase
        .from("sec_edgar_gap_recovery_state")
        .select("*")
        .eq("recovery_id", SEC_GAP_RECOVERY_ID)
        .maybeSingle();
      if (error) return { status: "database_unavailable" as const };
      if (!data) return { status: "absent" as const };
      try {
        const state = gapRecoveryStateFromRow(data as never);
        if (validatePersistedGapRecovery(state)) return { status: "invalid" as const };
        return { status: "found" as const, state };
      } catch {
        return { status: "invalid" as const };
      }
    },
    async load() {
      const result = await this.lookup();
      return result.status === "found" ? result.state : null;
    },
    async insertRecoveryBootstrapRow(state: GapRecoveryState) {
      const row = gapRecoveryRowFromState(state, {});
      const { error } = await supabase.from("sec_edgar_gap_recovery_state").insert(row);
      return !error;
    },
    async countPartitionRows(partitionDate: string) {
      const { count, error } = await supabase
        .from("catalyst_events")
        .select("id", { count: "exact", head: true })
        .eq("provider", "sec_edgar")
        .eq("event_date", partitionDate);
      if (error || count === null) return null;
      return count;
    },
    async commitPartitionOutcome(leaseHolder, partitionDate, input) {
      const { data, error } = await supabase.rpc("commit_sec_edgar_gap_partition_outcome_v1", {
        p_recovery_id: SEC_GAP_RECOVERY_ID,
        p_lease_holder: leaseHolder,
        p_partition_date: partitionDate,
        p_newly_inserted: input.newlyInserted,
        p_already_present: input.alreadyPresent,
        p_expected_eligible: input.expectedEligible,
        p_outcome: input.outcome,
        p_anchors_accounted: input.anchorsAccounted,
      });
      return !error && data === true;
    },
    async recordBridgeEvidence(leaseHolder, evidence) {
      const { data, error } = await supabase.rpc("record_sec_edgar_gap_bridge_v1", {
        p_recovery_id: SEC_GAP_RECOVERY_ID,
        p_lease_holder: leaseHolder,
        p_evidence: evidence,
      });
      return !error && data === true;
    },
    async extendCoverage(leaseHolder, newEnd, expectedRevision) {
      const { data, error } = await supabase.rpc("extend_sec_edgar_gap_recovery_coverage_v1", {
        p_recovery_id: SEC_GAP_RECOVERY_ID,
        p_lease_holder: leaseHolder,
        p_new_coverage_end: newEnd,
        p_expected_revision: expectedRevision,
      });
      return !error && data === true;
    },
    async upsert(state, partitionOutcomes, leaseHolder) {
      const payload = gapRecoveryRowFromState(state, partitionOutcomes);
      if (!leaseHolder) return false;
      const { data, error } = await supabase.rpc("apply_sec_edgar_gap_recovery_state_v1", {
        p_recovery_id: SEC_GAP_RECOVERY_ID,
        p_lease_holder: leaseHolder,
        p_payload: payload,
      });
      if (error) return false;
      return data === true;
    },
    async tryAcquireLease(holderId, ttlSeconds) {
      const { data, error } = await supabase.rpc("try_acquire_sec_edgar_gap_recovery_lease_v1", {
        p_recovery_id: SEC_GAP_RECOVERY_ID,
        p_holder_id: holderId,
        p_ttl_seconds: ttlSeconds,
      });
      if (error) return null;
      return data === true;
    },
    async releaseLease(holderId) {
      await supabase.rpc("release_sec_edgar_gap_recovery_lease_v1", {
        p_recovery_id: SEC_GAP_RECOVERY_ID,
        p_holder_id: holderId,
      });
    },
    async findExistingDedupeKeys(dedupeKeys) {
      const rows = await selectCatalystRowsByInBatches(
        supabase,
        "dedupe_key_lookup",
        "dedupe_key, verification_state",
        "dedupe_key",
        dedupeKeys,
        (query) => query,
      );
      if (rows === null) return null;
      const found = new Map<string, string>();
      for (const raw of rows) {
        if (typeof raw.dedupe_key === "string" && typeof raw.verification_state === "string") {
          found.set(raw.dedupe_key, raw.verification_state);
        }
      }
      return found;
    },
    async insertIssuerEvidence(input) {
      let inserted = 0;
      const chunkSize = 200;
      for (let i = 0; i < input.rows.length; i += chunkSize) {
        const chunk = input.rows.slice(i, i + chunkSize);
        const { data, error } = await supabase.rpc("insert_sec_edgar_issuer_filing_evidence_v1", {
          p_recovery_id: SEC_GAP_RECOVERY_ID,
          p_lease_holder: input.leaseHolder,
          p_expected_revision: input.expectedRevision,
          p_source: input.source,
          p_rows: chunk,
        });
        if (error || typeof data !== "number") return null;
        inserted += data;
      }
      return inserted;
    },
    async issuerEvidencePresent(identities) {
      if (identities.length === 0) return new Set<string>();
      const present = new Set<string>();
      const chunkSize = 500;
      for (let i = 0; i < identities.length; i += chunkSize) {
        const chunk = identities.slice(i, i + chunkSize);
        const { data, error } = await supabase.rpc("sec_edgar_issuer_evidence_present_v1", {
          p_identities: chunk,
        });
        if (error || !Array.isArray(data)) return null;
        for (const identity of data) {
          if (typeof identity === "string") present.add(identity);
        }
      }
      return present;
    },
    async insertRecoveryFilings(input) {
      let inserted = 0;
      const chunkSize = 200;
      for (let i = 0; i < input.rows.length; i += chunkSize) {
        const chunk = input.rows.slice(i, i + chunkSize);
        const { data, error } = await supabase.rpc("insert_sec_edgar_gap_recovery_filings_v1", {
          p_recovery_id: SEC_GAP_RECOVERY_ID,
          p_lease_holder: input.leaseHolder,
          p_expected_revision: input.expectedRevision,
          p_rows: chunk,
        });
        if (error || typeof data !== "number") return null;
        inserted += data;
      }
      return inserted;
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
        .select(SEC_CHECKPOINT_SELECT_COLUMNS)
        .eq("stream_key", SEC_EDGAR_STREAM_KEY)
        .maybeSingle();
      return interpretCheckpointQuery({ error, data });
    },
    async reconcileCheckpointAtomic(input) {
      if (!input.writeAuthorized) return "denied";
      const { data, error } = await supabase.rpc("reconcile_sec_edgar_gap_checkpoint_v2", {
        p_recovery_id: SEC_GAP_RECOVERY_ID,
        p_lease_holder: input.leaseHolder,
        p_expected_revision: input.expectedRevision,
        p_fresh_anchors: input.freshAnchors,
        p_observed_at: input.observedAt,
        p_head_updated_at: input.headUpdatedAt,
        p_write_authorized: input.writeAuthorized,
        p_independent_boundary_reached: input.independentBoundaryReached,
      });
      if (error) return "error";
      if (data === "ok" || data === "conflict" || data === "denied" || data === "error") return data;
      return "error";
    },
    async saveCheckpointCas(expectedRevision, nextAnchors, anchorObservedAt, headUpdatedAt) {
      const anchors = normalizeAnchorAccessions(nextAnchors);
      if (!anchors) return "error";
      const { data, error } = await supabase
        .from("sec_edgar_sync_state")
        .update({
          anchor_accessions: anchors,
          revision: expectedRevision + 1,
          anchor_observed_at: anchorObservedAt,
          head_updated_at: headUpdatedAt,
          updated_at: anchorObservedAt,
        })
        .eq("stream_key", SEC_EDGAR_STREAM_KEY)
        .eq("revision", expectedRevision)
        .select("revision");
      if (error) return "error";
      if (!data || data.length === 0) return "conflict";
      return "ok";
    },
    async accessionKeysPresent(accessions) {
      const rows = await selectCatalystRowsByInBatches(
        supabase,
        "accession_presence_lookup",
        "provider_article_id",
        "provider_article_id",
        accessions,
        (query) => query.eq("provider", "sec_edgar"),
      );
      if (rows === null) return null;
      const present = new Set<string>();
      for (const row of rows) {
        if (typeof row.provider_article_id === "string") present.add(row.provider_article_id);
      }
      return present;
    },
    async accessionKeysInFilingDateRange(start, end) {
      return await selectAccessionsInFilingDateRange(supabase, start, end);
    },
  };
}