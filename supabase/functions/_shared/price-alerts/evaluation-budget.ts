export const DEFAULT_MAX_SYMBOL_QUOTES = 200;
export const SYMBOL_QUOTE_BATCH_SIZE = 25;

export function parseMaxSymbolQuotes(raw: string | undefined): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_MAX_SYMBOL_QUOTES;
  return Math.floor(n);
}

/** Oldest-evaluated symbols first so quote budget rotates fairly across invocations. */
export function orderSymbolsForQuoteFetch(
  symbols: readonly string[],
  oldestEvaluatedAtMsBySymbol: ReadonlyMap<string, number>,
): string[] {
  return [...symbols].sort((a, b) => {
    const aMs = oldestEvaluatedAtMsBySymbol.get(a) ?? 0;
    const bMs = oldestEvaluatedAtMsBySymbol.get(b) ?? 0;
    if (aMs !== bMs) return aMs - bMs;
    return a.localeCompare(b);
  });
}

export function partitionSymbolQuoteBudget(
  orderedSymbols: readonly string[],
  maxQuotes: number,
): { symbolsToFetch: string[]; deferredSymbols: Set<string> } {
  const cap = parseMaxSymbolQuotes(String(maxQuotes));
  const symbolsToFetch = orderedSymbols.slice(0, cap);
  const deferredSymbols = new Set(orderedSymbols.slice(cap));
  return { symbolsToFetch, deferredSymbols };
}