const DEFAULT_SUCCESS =
  "https://stocksist.com/account/billing?checkout=return";
const DEFAULT_CANCEL = "https://stocksist.com/pro?canceled=true";
const DEFAULT_PORTAL = "https://stocksist.com/account/billing";

const ALLOWED_ORIGINS = new Set([
  "https://stocksist.com",
  "https://www.stocksist.com",
]);

export function defaultCheckoutSuccessUrl(): string {
  return DEFAULT_SUCCESS;
}

export function defaultCheckoutCancelUrl(): string {
  return DEFAULT_CANCEL;
}

export function defaultPortalReturnUrl(): string {
  return DEFAULT_PORTAL;
}

/** Reject open redirects — only approved Stocksist HTTPS destinations. */
export function sanitizeCommercialReturnUrl(
  raw: string | undefined,
  fallback: string,
): string | null {
  const candidate = (raw ?? "").trim() || fallback;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (!ALLOWED_ORIGINS.has(parsed.origin)) return null;
  return parsed.toString();
}