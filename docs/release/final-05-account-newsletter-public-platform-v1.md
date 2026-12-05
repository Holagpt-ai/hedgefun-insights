# FINAL-05 — Account, Newsletter & Public Platform Completion

**Branch:** `cursor/final-05-account-newsletter-public-platform`  
**Base `main`:** `9be215e1562091e766209b22b32244f3bbe2f9ff` (FINAL-04 merged)

## Delivered (source)

| Workstream | Outcome |
| --- | --- |
| **A — Account** | Self-service deletion (`account-delete` Edge + Account UI), personal data export (`account-export` Edge), preference save error states |
| **B — Newsletter** | Welcome idempotency (`welcome_sent_at`), content assembly module, bounded delivery execution + `newsletter-dispatch` Edge (disabled by default) |
| **C — SEO** | `/support` in sitemap contracts, ticker filtering in sitemap Edge, stock detail noindex for invalid/reserved symbols |
| **D — Analytics** | Conversion helpers with dedupe (`signup_initiated`, `newsletter_subscribe`) |
| **E — Public** | Privacy copy aligned with Account export/delete; newsletter + auth wiring |

## Production activation (owner / Lovable Cloud — not executed from Cursor)

1. SQL: `supabase/migrations/20261205160000_final05_account_newsletter_platform_v1.sql` (ledger TBD after **85**).
2. Edge deploy: `account-delete`, `account-export`, `newsletter-dispatch` (existing `newsletter-welcome` / `newsletter-manage` updates).
3. Secrets (optional): `NEWSLETTER_DELIVERY_OPERATOR_SECRET`, existing `RESEND_API_KEY`.
4. Vercel: deploy SPA for Account / Privacy / SEO client changes.
5. Do **not** set `NEWSLETTER_DELIVERY_ENABLED=1` / `NEWSLETTER_DELIVERY_EXECUTE=1` until operator authorizes live campaigns.

## Verification

```sh
npm run typecheck
npm run build
npm run integrity
npx vitest run src/lib/account src/lib/newsletter src/lib/analytics src/lib/seo src/config/__tests__/seo.test.ts
```