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
| Lovable Edge | **Deployed through Lovable Cloud** | `analyze-watchlist-tickers-v2` only; 2026-12-03 20:10:56–20:11:12 UTC; submitted source `c3f67f1e280b80ef73f35e5cd140076dc3ee042fee22f386c3af14d4f53ef4b5`; OPTIONS 204 |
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

- H.1 Edge activation completed from editor `656fe6ae7d6b65bb3344a662315081fa304acbee`. Both approved commits are ancestors; entrypoint, modified shared dependencies and all 45 transitive local source files are byte-identical to both approved references. Existing sync was sufficient; no additional synchronization cycle.
- Pre-deployment runtime version 360 observed in natural request logs at 20:10:09 UTC. The exposed Cloud tools do not retrieve live deployment source; exact version-360 rollback bytes are unavailable. Latest previously attested source: main `d2d84dd3` / editor `88086f31`, submitted hash `d090607ea27e96f5b91c6bb06668411c0a673351e23c9436f2fbcbbf36322a97`. This is not asserted as the current version-360 source.
- Entry point SHA-256 `5bef7e40c9e4472795c2d09be30ef81379b240a0e208f0e630d225818deb619e`; sorted transitive dependency manifest SHA-256 `37bd501465e8c8f61ea35405286f13fa0072d2a1bdb97207b3eb9eec9f4d283e`. The platform submitted-source hash also covers settings and is a different fingerprint definition.
- Deployment succeeded; safe preflight OPTIONS returned 204 at 20:11:20 UTC. After log ingestion, this request confirms runtime version **362** at **20:11:20.872 UTC**. Exactly one explicit deployment call; platform-managed version increments are not a count of agent deployment calls. Natural cooldown/data_unavailable behavior remains unobserved. No forced Watchlist analysis. No acceptance inspection.

- Merge push Actions run **`47190990642`** failed **check** pre-alignment; guarded apply completed locally after alignment **`12b047ab`**.
- Source sync **does not** deploy Edge or SQL.

## Next

**Batch H.2** — AI & Catalyst Intelligence (`PROJECT_MEMORY.md`).