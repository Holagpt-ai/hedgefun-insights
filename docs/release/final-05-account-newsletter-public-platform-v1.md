# FINAL-05 — Account, Newsletter & Public Platform Completion

**Branch:** `cursor/final-05-account-newsletter-public-platform`  
**PR:** #310  
**Base `main`:** `9be215e1562091e766209b22b32244f3bbe2f9ff` (FINAL-04 merged)

## Production activation manifest (owner / Lovable Cloud — not applied from Cursor)

### SQL (ledger after owner-confirmed **85**)

| Artifact | Path |
| --- | --- |
| FINAL-05 platform migration | `supabase/migrations/20261205160000_final05_account_newsletter_platform_v1.sql` |
| Drizzle mirror | `drizzle/migrations/20261205160000_final05_account_newsletter_platform_v1.sql` |

Includes: `account_deletion_requests` (survives auth delete), newsletter consent/welcome columns, edition + delivery ledger, RPCs `newsletter_try_claim_delivery_v1`, `newsletter_list_dispatch_candidates_v1`.

**Preserve prior backlog:** `20261205140000_behavior_profile_list_stale_v1.sql`, FINAL-04 post-market/historical activations, MCP Zod runtime, Lovable Bun remediation, GitHub→Lovable forward sync.

### Edge Functions (deploy / redeploy)

| Function | Action |
| --- | --- |
| `account-delete` | **Deploy** (new) |
| `account-export` | **Deploy** (new) |
| `newsletter-dispatch` | **Deploy** (new) |
| `newsletter-welcome` | **Redeploy** (consent + welcome retry + copy) |
| `newsletter-manage` | **Redeploy** (consent_at/version on subscribe) |
| `newsletter-unsubscribe` | **Redeploy** (privacy-safe errors) — deploy if not already live from Batch 6 |
| `sitemap` | **Redeploy** (ticker filtering) |

### Frontend (Vercel)

Account deletion/export UI, Privacy copy, stock SEO noindex, conversion events, `/support` sitemap contract.

### Secrets / env (operator only)

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Welcome + newsletter dispatch (existing) |
| `NEWSLETTER_DELIVERY_OPERATOR_SECRET` | Header `x-newsletter-delivery-authorization` for `newsletter-dispatch` and operator runner |
| `NEWSLETTER_DELIVERY_ENABLED` / `NEWSLETTER_DELIVERY_EXECUTE` | Default **off**; must both be `1` to send |

### Operator runner (not cron-enabled by default)

`scripts/newsletter/run-newsletter-delivery-prod.ts` — assembles editions from `daily_briefs`, `market_movers`, verified `catalyst_events`; persists `newsletter_editions`; dispatches via shared ledger + Resend. Fails closed without verified content or credentials.

## Verification

```sh
npm run typecheck
npm run build
npm run integrity
npx vitest run src/lib/account src/lib/newsletter src/lib/analytics src/lib/seo
deno test supabase/functions/_shared/account/deletion-process_test.ts --allow-env
```