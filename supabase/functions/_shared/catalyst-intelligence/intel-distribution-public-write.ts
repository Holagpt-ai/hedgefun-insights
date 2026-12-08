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

export async function upsertIntelDistributionPublicRows(
  client: IntelDistributionPublicWriteClient,
  rows: readonly CatalystEventRow[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const stamped = attachIntelligenceV2Facts([...rows]);
  let upserted = 0;
  for (let i = 0; i < stamped.length; i += UPSERT_CHUNK) {
    const chunk = stamped.slice(i, i + UPSERT_CHUNK);
    const { error, count } = await client.from("catalyst_events").upsert(chunk, {
      onConflict: "dedupe_key",
      count: "exact",
    });
    if (error) continue;
    upserted += typeof count === "number" ? count : chunk.length;
  }
  return upserted;
}