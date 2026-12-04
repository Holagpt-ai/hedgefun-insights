/** Durable symbol free-float observations (service_role). */

import type { MassiveFloatRecord } from "./float.ts";

export type SymbolFreeFloatRow = {
  symbol: string;
  security_id: string | null;
  float_shares: number;
  measurement_date: string | null;
  source: string;
  observed_at: string;
  provider_status: string;
};

type FloatSelectBuilder = {
  in: (col: string, values: string[]) => Promise<{
    data: SymbolFreeFloatRow[] | null;
    error: { message: string } | null;
  }>;
};

export type FloatStoreDb = {
  from: (table: string) => {
    select: (cols: string) => FloatSelectBuilder;
    upsert: (
      rows: Record<string, unknown>[],
      opts?: { onConflict?: string },
    ) => Promise<{ error: { message: string } | null }>;
  };
};

const CHUNK = 40;

export async function loadSymbolFreeFloatBySymbols(
  db: FloatStoreDb,
  symbols: readonly string[],
): Promise<Map<string, SymbolFreeFloatRow>> {
  const normalized = [...new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean))];
  const out = new Map<string, SymbolFreeFloatRow>();
  if (normalized.length === 0) return out;

  for (let i = 0; i < normalized.length; i += CHUNK) {
    const chunk = normalized.slice(i, i + CHUNK);
    const { data, error } = await db.from("symbol_free_float_observations")
      .select("symbol, security_id, float_shares, measurement_date, source, observed_at, provider_status")
      .in("symbol", chunk);
    if (error || !data) continue;
    for (const row of data) {
      const sym = row.symbol.trim().toUpperCase();
      if (row.float_shares > 0) out.set(sym, row);
    }
  }
  return out;
}

export function upsertRowFromMassiveRecord(
  record: MassiveFloatRecord,
  observedAtIso: string,
): Record<string, unknown> | null {
  if (record.float == null || record.float <= 0) return null;
  const symbol = record.ticker.trim().toUpperCase();
  if (!symbol) return null;
  return {
    symbol,
    float_shares: record.float,
    measurement_date: record.as_of?.slice(0, 10) ?? null,
    source: record.source,
    observed_at: observedAtIso,
    provider_status: record.status === "ok" ? "ok" : "unavailable",
    updated_at: observedAtIso,
  };
}

export async function persistMassiveFloatRecord(
  db: FloatStoreDb,
  record: MassiveFloatRecord,
  observedAtIso: string,
): Promise<void> {
  const row = upsertRowFromMassiveRecord(record, observedAtIso);
  if (!row) return;
  await db.from("symbol_free_float_observations").upsert([row], { onConflict: "symbol" });
}

export function computeFloatTurnover(
  sessionVolume: number | null | undefined,
  floatShares: number | null | undefined,
): number | null {
  const vol = typeof sessionVolume === "number" && Number.isFinite(sessionVolume) && sessionVolume > 0
    ? sessionVolume
    : null;
  const fl = typeof floatShares === "number" && Number.isFinite(floatShares) && floatShares > 0
    ? floatShares
    : null;
  if (vol == null || fl == null) return null;
  const ratio = vol / fl;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}