const SEC_HOSTS = new Set(["www.sec.gov", "sec.gov"]);

export type SecArchiveRef = {
  href: string;
  cik: string;
  accession: string;
  accessionDigits: string;
};

function accessionFromToken(token: string): { accession: string; accessionDigits: string } | null {
  const dashed = /^(\d{10}-\d{2}-\d{6})(?:\.txt)?$/i.exec(token);
  if (dashed) {
    return { accession: dashed[1], accessionDigits: dashed[1].replace(/-/g, "") };
  }
  if (/^\d{18}$/.test(token)) {
    const accession = `${token.slice(0, 10)}-${token.slice(10, 12)}-${token.slice(12)}`;
    return { accession, accessionDigits: token };
  }
  return null;
}

/** Official EDGAR archive URLs, including complete-submission `.txt` links used by the public feed. */
export function parseSecArchiveUrl(value: unknown): SecArchiveRef | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (!SEC_HOSTS.has(url.hostname.toLowerCase())) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length < 5) return null;
    if (parts[0].toLowerCase() !== "archives" || parts[1].toLowerCase() !== "edgar" || parts[2].toLowerCase() !== "data") {
      return null;
    }
    if (!/^\d+$/.test(parts[3] ?? "")) return null;
    const accession = accessionFromToken(parts[4] ?? "");
    if (!accession) return null;
    if (parts.length === 5 && !/\.txt$/i.test(parts[4] ?? "") && !/^\d{18}$/.test(parts[4] ?? "")) return null;
    return { href: url.href, cik: parts[3], accession: accession.accession, accessionDigits: accession.accessionDigits };
  } catch {
    return null;
  }
}

export function secArchiveMatchesFiling(url: unknown, dedupeKey: string, symbol: string): SecArchiveRef | null {
  const parsed = parseSecArchiveUrl(url);
  const match = /^sec:(\d{10}-\d{2}-\d{6}):(.+)$/.exec(dedupeKey);
  if (!parsed || !match || match[2] !== symbol) return null;
  if (parsed.accession !== match[1]) return null;
  return parsed;
}
