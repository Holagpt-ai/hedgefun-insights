# ISS-065 — Google Search Console sitemap submission

Production sitemap (deduplicated, ETF rules unchanged):

- **URL:** https://stocksist.com/sitemap.xml

## Steps

1. Sign in to [Google Search Console](https://search.google.com/search-console) for property `https://stocksist.com`.
2. Open **Sitemaps** in the left nav.
3. Under **Add a new sitemap**, enter: `sitemap.xml` (full URL `https://stocksist.com/sitemap.xml`).
4. Submit and wait for “Success” or actionable fetch errors.
5. After major SEO deploys, use **URL inspection** on a sample ticker (`/stocks/AAPL`), ETF (`/etf/SPY`), and a confirmed-unknown symbol (`/stocks/ZZZZQ`, ≤12 chars) to confirm **indexability** matches middleware classification. URL inspection does **not** substitute for counting exact `<loc>` rows in `sitemap.xml?type=etfs` (e.g. single `SPY` entry); use GSC sitemap status or a complete sitemap download from an environment that can fetch the full ETF feed.

No sitemap redesign is required for Assignment 3.