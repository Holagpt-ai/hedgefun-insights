/** Issuer-trusted official source URLs (SEC + corporate IR). Host substring alone is insufficient. */

const COMPANY_NAME: Record<string, string> = {
  MRVL: "Marvell",
  NVDA: "NVIDIA",
  AAPL: "Apple",
  TSLA: "Tesla",
  AMD: "AMD",
};

const ISSUER_APEX_HOST: Record<string, RegExp> = {
  MRVL: /(^|\.)marvell\.com$/i,
  NVDA: /(^|\.)nvidia\.com$/i,
  AAPL: /(^|\.)apple\.com$/i,
  TSLA: /(^|\.)tesla\.com$/i,
  AMD: /(^|\.)amd\.com$/i,
};

export type CatalystAttributionClass = "direct" | "provider_associated" | "unverified";

export function resolveCompanyNameForSymbol(symbol: string): string | null {
  return COMPANY_NAME[symbol.trim().toUpperCase()] ?? null;
}

function textNamesIssuer(symbol: string, title: string | null | undefined, snippet?: string | null): boolean {
  const upper = `${title ?? ""} ${snippet ?? ""}`.toUpperCase();
  const sym = symbol.trim().toUpperCase();
  const company = resolveCompanyNameForSymbol(sym);
  if (sym.length >= 2 && upper.includes(sym)) return true;
  if (company && upper.includes(company.toUpperCase())) return true;
  return false;
}

function corporateIssuerHost(symbol: string, hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  const pattern = ISSUER_APEX_HOST[symbol.trim().toUpperCase()];
  return pattern ? pattern.test(host) : false;
}

export function classifyIssuerOfficialSource(
  symbol: string,
  url: string,
  context?: { title?: string | null; snippet?: string | null },
): { officialSource: boolean; attributionClass: CatalystAttributionClass } {
  const sym = symbol.trim().toUpperCase();
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host === "sec.gov" || host.endsWith(".sec.gov")) {
      const namesIssuer = textNamesIssuer(sym, context?.title, context?.snippet);
      return namesIssuer
        ? { officialSource: true, attributionClass: "direct" }
        : { officialSource: false, attributionClass: "unverified" };
    }
    if (
      (host.startsWith("investor.") || host.startsWith("ir."))
      && textNamesIssuer(sym, context?.title, context?.snippet)
    ) {
      return { officialSource: true, attributionClass: "direct" };
    }
    if (!corporateIssuerHost(sym, host)) {
      return { officialSource: false, attributionClass: "unverified" };
    }
    const onIrSurface =
      host.startsWith("investor.") ||
      host.startsWith("ir.") ||
      /\/(investor|ir|newsroom|press|events)(\/|$)/i.test(parsed.pathname);
    if (!onIrSurface) {
      return { officialSource: false, attributionClass: "provider_associated" };
    }
    return { officialSource: true, attributionClass: "direct" };
  } catch {
    return { officialSource: false, attributionClass: "unverified" };
  }
}

export function classifyCatalystRowAttribution(
  symbol: string,
  row: {
    title?: string | null;
    sourceUrl?: string | null;
    sourceName?: string | null;
    eventDate?: string | null;
    publishedAt?: string | null;
  },
): {
  officialSource: boolean;
  attributionClass: CatalystAttributionClass;
  tickerSpecific: boolean;
} {
  const sourceUrl = row.sourceUrl?.trim() ?? "";
  const title = row.title ?? "";
  let tickerSpecific = textNamesIssuer(symbol, title);
  if (sourceUrl) {
    try {
      tickerSpecific ||= corporateIssuerHost(symbol, new URL(sourceUrl).hostname);
    } catch {
      /* invalid url */
    }
  }
  if (!sourceUrl) {
    return {
      officialSource: false,
      attributionClass: tickerSpecific ? "provider_associated" : "unverified",
      tickerSpecific,
    };
  }
  const trust = classifyIssuerOfficialSource(symbol, sourceUrl, { title });
  if (trust.officialSource) {
    return { officialSource: true, attributionClass: "direct", tickerSpecific: true };
  }
  const associated = tickerSpecific && textNamesIssuer(symbol, title);
  return {
    officialSource: false,
    attributionClass: associated ? "provider_associated" : "unverified",
    tickerSpecific: associated,
  };
}

/** @deprecated Use classifyIssuerOfficialSource — kept for existing call sites. */
export function isOfficialCompanySourceUrl(url: string, symbol?: string, title?: string | null): boolean {
  if (!symbol) return false;
  return classifyIssuerOfficialSource(symbol, url, { title }).officialSource;
}