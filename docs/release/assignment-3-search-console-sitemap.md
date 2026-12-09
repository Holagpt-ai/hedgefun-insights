# ISS-065 — Google Search Console sitemap submission

Production sitemap (deduplicated, ETF rules unchanged):

- **URL:** https://stocksist.com/sitemap.xml

## Steps

1. Sign in to [Google Search Console](https://search.google.com/search-console) for property `https://stocksist.com`.
2. Open **Sitemaps** in the left nav.
3. Under **Add a new sitemap**, enter: `sitemap.xml` (full URL `https://stocksist.com/sitemap.xml`).
4. Submit and wait for “Success” or actionable fetch errors.
5. After major SEO deploys, use **URL inspection** on a sample ticker (`/stock/AAPL`), ETF, and a confirmed-unknown symbol to confirm crawlability matches middleware classification.

No sitemap redesign is required for Assignment 3.