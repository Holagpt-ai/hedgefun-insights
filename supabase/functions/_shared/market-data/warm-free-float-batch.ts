import { emptyFloatRecord, resolveFloatProviderResult, type MassiveFloatRecord } from "./float.ts";
import { persistMassiveFloatRecord, type FloatStoreDb } from "./symbol-free-float-store.ts";
import { polygonEquityTicker } from "../markets/polygon-symbol.ts";

export type FloatWarmFetch = (
  ticker: string,
) => Promise<{ ok: boolean; status: number; json: unknown }>;

export type FloatWarmResult = {
  requested: number;
  persisted: number;
  skipped_ineligible: number;
  unavailable: number;
  errors: number;
};

export function normalizeWarmSymbolList(symbols: readonly string[], limit: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of symbols) {
    if (out.length >= limit) break;
    const sym = raw.trim().toUpperCase();
    if (!sym || seen.has(sym)) continue;
    seen.add(sym);
    out.push(sym);
  }
  return out;
}

export async function warmVerifiedFreeFloatBatch(input: {
  symbols: readonly string[];
  limit: number;
  db: FloatStoreDb;
  fetchFloat: FloatWarmFetch;
  observedAtIso: string;
  minIntervalMs?: number;
  sleep?: (ms: number) => Promise<void>;
}): Promise<FloatWarmResult> {
  const sleepFn = input.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const minInterval = input.minIntervalMs ?? 250;
  const symbols = normalizeWarmSymbolList(input.symbols, input.limit);
  const result: FloatWarmResult = {
    requested: symbols.length,
    persisted: 0,
    skipped_ineligible: 0,
    unavailable: 0,
    errors: 0,
  };
  let lastAt = 0;
  for (const ticker of symbols) {
    if (!polygonEquityTicker(ticker)) {
      result.skipped_ineligible += 1;
      continue;
    }
    const wait = Math.max(0, minInterval - (Date.now() - lastAt));
    if (wait > 0) await sleepFn(wait);
    lastAt = Date.now();
    try {
      const res = await input.fetchFloat(ticker);
      const resolved = resolveFloatProviderResult(ticker, { ok: res.ok, status: res.status }, res.json);
      const record: MassiveFloatRecord = resolved.data;
      if (record.float != null && record.float > 0) {
        await persistMassiveFloatRecord(input.db, record, input.observedAtIso);
        result.persisted += 1;
      } else if (record.status === "unavailable") {
        result.unavailable += 1;
      } else {
        result.unavailable += 1;
      }
    } catch {
      result.errors += 1;
    }
  }
  return result;
}

export function symbolsMissingFloatCache(
  candidates: readonly string[],
  cached: ReadonlySet<string>,
  limit: number,
): string[] {
  const out: string[] = [];
  for (const raw of candidates) {
    if (out.length >= limit) break;
    const sym = raw.trim().toUpperCase();
    if (!sym || cached.has(sym)) continue;
    out.push(sym);
  }
  return out;
}