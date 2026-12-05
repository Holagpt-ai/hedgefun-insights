/**
 * Public SEO boundaries for the Stocksist Vite SPA (stocksist.com).
 *
 * Ownership split:
 * - Vite app: product UI, static/trust pages, ticker/ETF pages inside the SPA,
 *   robots.txt, Search Console HTML meta verification, dynamic sitemap via edge fn.
 * - Separate Next.js SEO stack (not in this repo): long-form programmatic SEO,
 *   marketing landing experiments, and primary content sitemap IF adopted later.
 *   Do not duplicate programmatic SEO pages in Vite.
 */

import { BRAND } from "@/config/brand";
import {
  CANONICAL_SITE_ORIGIN,
  NOINDEX_PATH_PREFIXES as SHARED_NOINDEX_PREFIXES,
  isNoindexPath as sharedIsNoindexPath,
} from "../../seo-boundaries.ts";

export const CANONICAL_ORIGIN = BRAND.url;

/** Path prefixes that must not be indexed (robots + layout noindex). */
export const NOINDEX_PATH_PREFIXES = SHARED_NOINDEX_PREFIXES;

/** Public routes mirrored in Edge `?type=main` sitemap (production index at /sitemap.xml). */
export const STATIC_SITEMAP_PATHS = [
  "/",
  "/about",
  "/contact",
  "/terms",
  "/privacy",
  "/disclaimer",
  "/faq",
  "/affiliates",
  "/pro",
  "/news",
  "/trending",
  "/screener",
  "/earnings",
  "/calendar",
  "/stocks",
  "/chart",
  "/tools",
  "/newsletter",
  "/markets/gainers",
  "/markets/losers",
  "/markets/active",
  "/markets/premarket",
  "/markets/after-hours",
  "/markets/heatmap",
  "/ipos/recent",
  "/ipos/calendar",
  "/ipos/statistics",
  "/ipos/news",
  "/etfs/screener",
  "/stocks/analysts",
  "/stocks/compare",
  "/stocks/lists",
  "/sitemap",
  "/methodology",
  "/articles",
  "/support",
] as const;

export function isNoindexPath(pathname: string): boolean {
  return sharedIsNoindexPath(pathname);
}

/** Keeps app canonical origin aligned with middleware / sitemap apex. */
export function assertCanonicalOriginAligned(): void {
  if (CANONICAL_ORIGIN !== CANONICAL_SITE_ORIGIN) {
    throw new Error(`CANONICAL_ORIGIN must be ${CANONICAL_SITE_ORIGIN}`);
  }
}

export function canonicalUrl(pathname: string): string {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (path === "/") return `${CANONICAL_ORIGIN}/`;
  return `${CANONICAL_ORIGIN}${path.replace(/\/+$/, "") || ""}`;
}

/**
 * Absolute production canonical for indexable public routes.
 * Returns null for noindex paths (dashboard, auth, legacy journal redirect, etc.).
 */
export function resolvePublicCanonical(
  pathname: string,
  explicitCanonical?: string,
): string | null {
  const path = pathname.split("?")[0] ?? pathname;
  if (isNoindexPath(path)) return null;
  if (explicitCanonical?.trim()) {
    return explicitCanonical.startsWith("http")
      ? explicitCanonical
      : canonicalUrl(explicitCanonical);
  }
  return canonicalUrl(path);
}

export function pathAllowedInStaticSitemap(path: string): boolean {
  if (isNoindexPath(path)) return false;
  if (path.startsWith("/dashboard")) return false;
  if (path.startsWith("/watchlist")) return false;
  return STATIC_SITEMAP_PATHS.includes(path as (typeof STATIC_SITEMAP_PATHS)[number]);
}
