# Closeout Assignment 3 — consolidated authenticated acceptance checklist (owner)

Use **one** signed-in test session (non-production owner account). Do **not** delete the owner's primary account. Account deletion tests require a **disposable** account created only for that test with explicit authorization.

## Session preflight

- [ ] Production URL `https://stocksist.com` on Vercel deploy @ `d976c7ca` (bundle `index-uhCp0-U8.js` or newer owner-confirmed).
- [ ] Verify **15-minute delayed** copy on public quotes and scanner surfaces (ISS-038).
- [ ] Note session date / market session context (ET) for Inbox and Penny handoffs.

## Surfaces (single pass)

| Surface | Verify |
| --- | --- |
| Dashboard Home | Loads; genuine empty states where applicable; nav intact |
| AM Inbox | Continuation data loads; symbol handoffs navigate with `securityId`; honest empty state |
| PM Inbox | Session gates; no false opportunities |
| Screeners | Tab evidence; six tabs; row counts plausible; delayed disclosure |
| Day Trade Radar | Publication healthy; delayed feed; no fabricated quotes |
| Catalyst Intelligence | Counts honest; INTU Aug 25 calendar; no July 30 incorrect earnings |
| Watchlist | V2 freshness; workflow links include `securityId` (ISS-047) |
| Journal | Workflow navigation preserves symbol context (ISS-048) |
| Action Center | Continue workflow handoffs (ISS-048) |
| Homepage My Assets | Signed-in watchlist quotes; device-scoped behavior |
| Historical Intelligence | Halt messaging; no campaign restart affordance |

## Account lifecycle (ISS-063)

- [ ] Account settings and preferences persist.
- [ ] Newsletter preferences UI (delivery still **off**).
- [ ] Export: paginated download completes with errors surfaced.
- [ ] Session sign-out / refresh behavior expected.
- [ ] **Deletion:** disposable test account only; confirm cascade completion per deployed Edge path.

## Penny Continuation (natural evidence only)

- [ ] `penny_continuation_capture` logs if reviewing Lovable bridge logs.
- [ ] Late-session qualification → **next trading day** carry when it occurs naturally (do not manufacture).
- [ ] Revocation / expiry behavior on natural events.
- [ ] AM Inbox badges match `penny_continuation_handoff_list_active_v1` window.

## Scanner / Radar (carry Dec 10 evidence + outstanding)

**Already recorded (owner Dec 10 authenticated session — do not repeat Operations audit):**

- [ ] 106 scanner rows, six evaluated tabs, ten recent generations, 7/7 chunks, healthy Radar, 15-minute delay.

**Still open:**

- [ ] ISS-024 Layer C/D UI multi-tab evidence in authenticated use.
- [ ] ISS-034 opening-bell / sustained publication window.
- [ ] ISS-044 natural 20:00 ET closed-session park.
- [ ] ISS-049 post–v52 failure/backoff observation.
- [ ] ISS-039 Fly/scanner live revision vs attestation (if authorized access).
- [ ] ISS-040 integration editor parity spot-check when Lovable access available.

**Preserve limitation:** Dec 8 generation did not retain `lastTrade.t` / `min.t` — no further retrospective provider timestamp investigation.

## SEO / analytics (owner tools)

- [ ] GSC: submit `sitemap.xml`; confirm fetch/coverage (ETF `SPY` loc count — **not** proven by URL inspection alone).
- [ ] URL inspection: `/stocks/AAPL`, `/etf/SPY`, `/stocks/ZZZZQ`.
- [ ] GTM `GTM-MZP5DFWF`: one consented `signup_initiated` / `signup_complete` / `newsletter_subscribe` in DebugView.

## Newsletter (ISS-064 — configuration, not blast)

- [ ] Valid `RESEND_API_KEY` and `NEWSLETTER_DELIVERY_OPERATOR_SECRET` in Lovable.
- [ ] Resend domain + sender verified.
- [ ] Zero qualifying delivery consent for legacy seven — no blast.
- [ ] Dry-run edition assembly; optional single consented test recipient.

## Security disposition (owner review, not re-audit)

- [ ] ISS-056 / ISS-066: containment acknowledged; unauthorized access **unverified**.
- [ ] ISS-059 / legacy twelve-RPC (ledger 91): qualified review per `docs/security/final-07-rpc-incident-response-v1.md`.

## Superseded PR closure (owner authorization only)

Close **without merge** when approved: **#266**, **#243**, **#205**, **#25**, **#24**, **#6** (all currently **OPEN** — superseded by `main`).