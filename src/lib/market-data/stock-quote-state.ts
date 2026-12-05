import { MarketDataRequestError } from "@/lib/market-data/market-data-request-error";
import type { MarketDataClientMeta } from "@/lib/market-data/client-session-cache";
import { peekCachedTickerSnapshot } from "@/lib/polygon";
import {
  resolveStockHeaderPriceState,
  type StockHeaderPriceState,
  type StockHeaderSession,
} from "@/lib/price-utils";

export type QuoteFetchStatus =
  | "loading"
  | "success"
  | "rate_limited"
  | "temporarily_unavailable"
  | "invalid_ticker"
  | "idle";

export type QuoteAvailability =
  | "valid"
  | "stale"
  | "unavailable"
  | "loading";

export type SecurityListingState = "listed" | "confirmed_pre_ipo" | "unknown";

export interface StockQuoteViewModel {
  fetchStatus: QuoteFetchStatus;
  availability: QuoteAvailability;
  listingState: SecurityListingState;
  isConfirmedPreIpo: boolean;
  snapshot: unknown | null;
  header: StockHeaderPriceState | null;
  userMessage: string | null;
  staleDisclosure: string | null;
  hasReliablePrice: boolean;
  fromClientCache: boolean;
}

function positivePrice(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(n) || !(n > 0)) return null;
  return n;
}

function parseListDateMs(listDate: string | null | undefined): number | null {
  if (!listDate || typeof listDate !== "string") return null;
  const ms = Date.parse(`${listDate}T12:00:00Z`);
  return Number.isFinite(ms) ? ms : null;
}

/** Affirmative pre-IPO: future list date with no valid trade prints in the snapshot. */
export function resolveSecurityListingState(input: {
  snapshot: unknown | null | undefined;
  details: unknown | null | undefined;
  quoteFetchFailed?: boolean;
}): SecurityListingState {
  if (input.quoteFetchFailed) return "unknown";

  const details = input.details as Record<string, unknown> | null | undefined;
  const listMs = parseListDateMs(details?.list_date as string | undefined);
  const todayMs = Date.parse(new Date().toISOString().slice(0, 10) + "T12:00:00Z");

  if (listMs != null && listMs <= todayMs) return "listed";

  const tick = input.snapshot as Record<string, unknown> | null | undefined;
  const hasTrade =
    positivePrice((tick?.lastTrade as Record<string, unknown> | undefined)?.p) != null
    || positivePrice((tick?.day as Record<string, unknown> | undefined)?.c) != null
    || positivePrice((tick?.min as Record<string, unknown> | undefined)?.c) != null;

  if (hasTrade) return "listed";

  if (listMs != null && listMs > todayMs) return "confirmed_pre_ipo";
  if (details?.active === false && listMs == null) return "confirmed_pre_ipo";

  return "unknown";
}

export function classifyQuoteFetchError(error: unknown): QuoteFetchStatus {
  if (error instanceof MarketDataRequestError) {
    if (error.isRateLimited() || error.status === 429) return "rate_limited";
    if (error.status === 404) return "invalid_ticker";
    if (error.status >= 500) return "temporarily_unavailable";
    if (error.status === 502 || error.status === 503) return "temporarily_unavailable";
  }
  return "temporarily_unavailable";
}

export function snapshotHasReliableQuote(snapshot: unknown | null | undefined): boolean {
  if (!snapshot || typeof snapshot !== "object") return false;
  const tick = snapshot as Record<string, unknown>;
  return (
    positivePrice((tick.lastTrade as Record<string, unknown> | undefined)?.p) != null
    || positivePrice((tick.day as Record<string, unknown> | undefined)?.c) != null
    || positivePrice((tick.min as Record<string, unknown> | undefined)?.c) != null
    || positivePrice((tick.prevDay as Record<string, unknown> | undefined)?.c) != null
  );
}

function formatStaleAsOf(ms: number): string {
  return new Date(ms).toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function buildStockQuoteViewModel(input: {
  ticker: string;
  session: StockHeaderSession;
  snapshot: unknown | null | undefined;
  details: unknown | null | undefined;
  snapshotLoading: boolean;
  snapshotError: unknown | null | undefined;
  snapshotMeta?: MarketDataClientMeta | null;
  fromClientCache?: boolean;
}): StockQuoteViewModel {
  const cachedBody =
    input.snapshot == null && input.snapshotError
      ? peekCachedTickerSnapshot(input.ticker)
      : null;
  const effectiveSnapshot = input.snapshot ?? cachedBody;
  const fromClientCache = Boolean(input.fromClientCache || (cachedBody && !input.snapshot));

  if (input.snapshotLoading && effectiveSnapshot == null) {
    return {
      fetchStatus: "loading",
      availability: "loading",
      listingState: "unknown",
      isConfirmedPreIpo: false,
      snapshot: null,
      header: null,
      userMessage: null,
      staleDisclosure: null,
      hasReliablePrice: false,
      fromClientCache: false,
    };
  }

  const fetchStatus: QuoteFetchStatus = input.snapshotError
    ? classifyQuoteFetchError(input.snapshotError)
    : effectiveSnapshot != null
      ? "success"
      : "temporarily_unavailable";

  const listingState = resolveSecurityListingState({
    snapshot: effectiveSnapshot,
    details: input.details,
    quoteFetchFailed: Boolean(input.snapshotError && !effectiveSnapshot),
  });

  const isConfirmedPreIpo = listingState === "confirmed_pre_ipo";
  const hasReliablePrice = snapshotHasReliableQuote(effectiveSnapshot);

  let availability: QuoteAvailability = "unavailable";
  if (hasReliablePrice) {
    availability = fromClientCache || input.snapshotMeta?.freshness === "aging"
      ? "stale"
      : "valid";
  }

  const header = effectiveSnapshot != null
    ? resolveStockHeaderPriceState(effectiveSnapshot, input.session)
    : null;

  const headerPriceValid = header?.displayedPrice != null && header.displayedPrice > 0;

  let userMessage: string | null = null;
  if (fetchStatus === "rate_limited") {
    userMessage = "Market data is temporarily rate limited. Showing the last available quote when we have one.";
  } else if (fetchStatus === "temporarily_unavailable" && !hasReliablePrice) {
    userMessage = "Quote temporarily unavailable.";
  } else if (fetchStatus === "invalid_ticker") {
    userMessage = "This ticker could not be found.";
  } else if (!headerPriceValid && !isConfirmedPreIpo && !input.snapshotLoading) {
    userMessage = "Price unavailable.";
  }

  let staleDisclosure: string | null = null;
  const staleMs = input.snapshotMeta?.sourceAsOfMs ?? null;
  if (availability === "stale" && staleMs != null && Number.isFinite(staleMs)) {
    staleDisclosure = `Last known quote as of ${formatStaleAsOf(staleMs)} (may be stale).`;
  } else if (fromClientCache && hasReliablePrice) {
    staleDisclosure = "Showing last known quote from this browser session (may be stale).";
  }

  return {
    fetchStatus,
    availability,
    listingState,
    isConfirmedPreIpo,
    snapshot: effectiveSnapshot,
    header,
    userMessage,
    staleDisclosure,
    hasReliablePrice: headerPriceValid,
    fromClientCache,
  };
}