import type { CatalystEventRow } from "../catalyst/contract.ts";
import { sanitizeFacts } from "../catalyst/sanitize.ts";
import { intelligenceV2Facts } from "../catalyst/intelligence-v2.ts";

export function createIntelDistributionPublicWriteClient(
  supabase: IntelDistributionPublicWriteClient,
): IntelDistributionPublicWriteClient {
  return supabase;
}

export function intelDistributionPublicWriteClientForBot(
  bot: string,
  client: IntelDistributionPublicWriteClient | null,
): IntelDistributionPublicWriteClient | null {
  if (!client) return null;
  if (bot === "sec" || bot === "reactions") return null;
  if (bot === "news" || bot === "ir" || bot === "events") return client;
  return null;
}

export type IntelDistributionPublicWriteClient = {
  from: (table: string) => {
    select: (cols: string) => {
      in: (col: string, values: readonly string[]) => Promise<{
        data: Array<{ dedupe_key: string }> | null;
        error: { message: string } | null;
      }>;
    };
    upsert: (
      rows: unknown[],
      opts: { onConflict: string; count: string },
    ) => Promise<{ error: { message: string } | null; count: number | null }>;
  };
};

const UPSERT_CHUNK = 50;

export type IntelPublicWriteRowStatus = "confirmed" | "failed" | "uncertain";

export interface IntelPublicWriteRowResult {
  dedupeKey: string;
  status: IntelPublicWriteRowStatus;
  detail: string | null;
}

/** Per-row write confirmation. Row identity comes from a read-back, not from an aggregate count. */
export interface IntelPublicWriteResult {
  rows: IntelPublicWriteRowResult[];
  blocking: boolean;
}

function attachIntelligenceV2Facts(rows: CatalystEventRow[]): CatalystEventRow[] {
  const fetchedAt = new Date().toISOString();
  return rows.map((row) => ({
    ...row,
    facts: sanitizeFacts({
      ...row.facts,
      ...intelligenceV2Facts(row, fetchedAt),
    }),
  }));
}

export async function loadIntelDistributionPublicDedupeKeys(
  client: IntelDistributionPublicWriteClient,
  dedupeKeys: readonly string[],
): Promise<ReadonlySet<string> | null> {
  const out = new Set<string>();
  const unique = [...new Set(dedupeKeys.filter((k) => typeof k === "string" && k.length > 0))];
  if (unique.length === 0) return out;
  const CHUNK = 200;
  for (let i = 0; i < unique.length; i += CHUNK) {
    const slice = unique.slice(i, i + CHUNK);
    const { data, error } = await client.from("catalyst_events")
      .select("dedupe_key")
      .in("dedupe_key", slice);
    if (error || !data) return null;
    for (const row of data) {
      if (typeof row.dedupe_key === "string" && row.dedupe_key) out.add(row.dedupe_key);
    }
  }
  return out;
}

function rowResults(
  chunk: readonly CatalystEventRow[],
  status: IntelPublicWriteRowStatus,
  detail: string | null,
): IntelPublicWriteRowResult[] {
  return chunk.map((row) => ({ dedupeKey: row.dedupe_key, status, detail }));
}

export async function upsertIntelDistributionPublicRows(
  client: IntelDistributionPublicWriteClient,
  rows: readonly CatalystEventRow[],
): Promise<IntelPublicWriteResult> {
  if (rows.length === 0) return { rows: [], blocking: false };
  const stamped = attachIntelligenceV2Facts([...rows]);
  const results: IntelPublicWriteRowResult[] = [];

  for (let i = 0; i < stamped.length; i += UPSERT_CHUNK) {
    const chunk = stamped.slice(i, i + UPSERT_CHUNK);
    const rest = stamped.slice(i + chunk.length);
    let upsertError: { message: string } | null = null;
    try {
      const upserted = await client.from("catalyst_events").upsert(chunk, {
        onConflict: "dedupe_key",
        count: "exact",
      });
      upsertError = upserted.error;
    } catch {
      results.push(...rowResults(chunk, "uncertain", "upsert_threw"));
      results.push(...rowResults(rest, "uncertain", "not_attempted_after_blocking_write"));
      return { rows: results, blocking: true };
    }
    if (upsertError) {
      results.push(...rowResults(chunk, "failed", upsertError.message || "upsert_failed"));
      results.push(...rowResults(rest, "uncertain", "not_attempted_after_blocking_write"));
      return { rows: results, blocking: true };
    }

    let confirmed: ReadonlySet<string> | null = null;
    try {
      const read = await client.from("catalyst_events")
        .select("dedupe_key")
        .in("dedupe_key", chunk.map((row) => row.dedupe_key));
      if (!read.error && read.data) {
        confirmed = new Set(
          read.data
            .map((row) => row.dedupe_key)
            .filter((key): key is string => typeof key === "string" && key.length > 0),
        );
      }
    } catch {
      confirmed = null;
    }
    if (!confirmed) {
      results.push(...rowResults(chunk, "uncertain", "write_confirmation_unavailable"));
      results.push(...rowResults(rest, "uncertain", "not_attempted_after_blocking_write"));
      return { rows: results, blocking: true };
    }

    let unresolved = false;
    for (const row of chunk) {
      if (confirmed.has(row.dedupe_key)) {
        results.push({ dedupeKey: row.dedupe_key, status: "confirmed", detail: null });
      } else {
        unresolved = true;
        results.push({ dedupeKey: row.dedupe_key, status: "uncertain", detail: "write_not_confirmed" });
      }
    }
    if (unresolved) {
      results.push(...rowResults(rest, "uncertain", "not_attempted_after_blocking_write"));
      return { rows: results, blocking: true };
    }
  }

  return { rows: results, blocking: false };
}