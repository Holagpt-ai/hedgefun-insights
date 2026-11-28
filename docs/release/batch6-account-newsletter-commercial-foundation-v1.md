# Batch 6 — Account, Newsletter and Commercial Foundation V1

**Canonical scope** (formerly master backlog **Batch 206** / historical **Batch 6**). **Git only** until owner approves Vercel and Lovable Edge deploys.

## Objectives

1. **Account management** — profile name editing, preferences, honest subscription summary, newsletter preferences for signed-in users, navigation to billing without fabricated checkout.
2. **Subscription presentation** — single client module derives UI copy from `profiles.plan`, `subscription_status`, and `current_period_end`; never invent active card charges when self-service billing is off.
3. **Newsletter** — consent-required public signup; authenticated subscribe / unsubscribe / status via `newsletter-manage` Edge function (Resend welcome path unchanged on `newsletter-welcome`).
4. **Commercial foundation** — provider-neutral `PaymentProvider` surface stays null; `VITE_SELF_SERVICE_BILLING_ENABLED` gate documents deferred payment activation (**ISS-011** / batch **206**). Do not enable Stripe checkout from the SPA in this batch.

## Out of scope

- Live payment collection, Stripe/Paddle activation, broker integration, production entitlements changes, new newsletter provider, duplicate subscriber store.

## Deployables (after merge)

| Surface | Path |
| --- | --- |
| Vercel | Account, billing, newsletter consent UI, `src/lib/commercial/*`, `src/lib/newsletter/*` |
| Lovable Edge | **`newsletter-welcome`** (public signup + welcome only after Resend delivery) and **`newsletter-manage`** (JWT status/subscribe/unsubscribe; no welcome spam) |
| SQL | None required for V1 (service-role writes in Edge; optional future RLS for direct client reads) |

## Authorization

- Account routes: existing Supabase session; profile updates limited to granted columns (`full_name`, `preferred_language`, `preferred_theme`).
- Newsletter manage: bearer JWT; mutations only for `auth.users.email`.
- Public newsletter: `newsletter-welcome` pre-reads subscriber row; **persists consent independently** of Resend; welcome only when delivery succeeds; **no row rollback** on mail failure; conditional resubscribe to avoid duplicate welcomes (`consent: true`).
- Account newsletter: `newsletter-manage` is **persistence-only** (no automatic welcome); JWT owns signed-in email only.

## Verification

```sh
npm run typecheck
npm run build
npm run test -- src/lib/commercial src/lib/account src/lib/newsletter src/pages/account/__tests__
```