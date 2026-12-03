# Batch H.1 — Production activation report (complete)

**Date:** 2026-12-03 (US ET)  
**Merge:** PR **#301** → `main` **`dd5ee7616cbe0070da68060555d1f92a3bd5f9c7`**  
**Consolidated acceptance:** **Deferred** until **H.1 + H.2 + H.3** deployed (owner policy).

## Activation summary

| Step | Status | Identity |
| --- | --- | --- |
| GitHub `main` (H.1) | **Done** | `dd5ee7616cbe0070da68060555d1f92a3bd5f9c7` |
| Workspace (`Hedgefun-batch218`) | **Synced** | `HEAD` = `dd5ee761` |
| Overlay alignment | **Done** | `12b047ab623e4a4e217f5500924896b288b274b2` — `drizzle.config.ts` + `previewAuthStorage.ts` restored to `main` on integration |
| Guarded forward-sync | **SYNCED** | Integration tip **`e9ed800dc52d7f52e90bb390533aa6a569814b6f`** (local apply; `dd5ee761` ancestor) |
| Vercel production | **Attested** | GitHub deployment **`8267416828`** @ `dd5ee761` (2026-12-03 ~19:59 UTC) |
| Live bundle | **Observed** | `https://stocksist.com/asset-manifest.json` → **`/assets/index-DfItirpV.js`**, `index-DsX97Bj3.css` |
| Lovable Edge | **Owner pending** | Deploy prompt below — **not executed from Cursor** |
| **ISS-051** | **OPEN** | npm audit **16** (**8** high); security **not** closed |

## Preserved

SQL ledger **76–78**; **Option B**; delayed-data; **1,147** behavior profiles; campaign **halted**; run **#20** **unauthorized**. **No** SQL, Fly, cron, secrets, or historical ingestion in this activation.

## Lovable Cloud — deploy prompt (owner)

**Project:** Supabase `zcjptaolpumhtlwhlemq` (Lovable Cloud).

1. **Pull Git** to integration commit **`e9ed800dc52d7f52e90bb390533aa6b569814b6f`** on `cursor/lovable-sync-from-main-20261024` (verify editor parity — **ISS-040**).
2. **Deploy Edge function ONLY:** `analyze-watchlist-tickers-v2` from that source.
3. **Do not** deploy: `sync-screener-data`, other Edge functions, migrations, Fly, cron, or secrets.
4. **Record** submitted-source / version fingerprint after deploy (replace prior `d090607e…2a97` reference).

**Spot-check after deploy:** watchlist batch honors `PROVIDER_*` / market cooldown; `data_unavailable` still-valid skip (see H.1 report).

## Notes

- Merge push Actions run **`47190990642`** failed **check** pre-alignment; guarded apply completed locally after alignment **`12b047ab`**.
- Source sync **does not** deploy Edge or SQL.

## Next

**Batch H.2** — AI & Catalyst Intelligence (`PROJECT_MEMORY.md`).