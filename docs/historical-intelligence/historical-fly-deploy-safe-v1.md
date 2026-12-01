# Historical Fly image deploy — preflight-safe procedure (v1)

**App:** `stocksist-historical-backfill-job`  
**Goal:** Ship a new image **without** starting an unguarded catch-up write or entitlement probe.

## Why Batch 1 briefly ran a write-capable machine

`fly deploy` may create or leave machines running the image **default process** when `HISTORICAL_CATCHUP_PREFLIGHT_ONLY` is absent or not `1`. Batch 1 reported machine `8744e11a313028` (exit **1**). That is **operational deploy** overlap — **not** a campaign execution slot.

## Overlap protection (abort, do not destroy unowned machines)

| Check | Action on failure |
| --- | --- |
| `fly machines list -a <app> --json` | **Abort** if **any** machine id is present. **Do not** `fly machines destroy` unowned or unidentified machines from this runbook. |
| Machine ownership | **Abort** if the list cannot be tied to an authorized operator session (ambiguous overlap). |
| Post owned-probe entitlement cleanup | **May** destroy **only** the probe id created in that entitlement invocation (orchestration code path). |
| Before secrets / scale / writes | Campaign path must **`Assert-ZeroFlyMachines`** on the **whole app** after entitlement and before unsetting preflight or scaling to write. |

## Image-only deploy preference vs blocker

**Preferred:** build and push an image, promote release **without** starting the default workload:

1. Remote builder produces image tag (digest recorded).
2. `fly releases -a <app> -j` shows new `ImageRef` without a running catch-up machine.

**Current blocker (document until platform path approved):** standard `fly deploy` for this app can still materialize machines on the default process group. Until an owner-approved **image-only** promote path is verified (e.g. deploy with **no** process start + immediate machine list abort), treat **full `fly deploy` as blocked** for historical unless a human explicitly accepts overlap risk and post-deploy **abort** rules below.

## Preconditions (read-only)

1. Campaign halted or owner authorizes deploy-only (no write).
2. **0** machines — **abort** otherwise (no destroy).
3. Preflight secret **present** (`HISTORICAL_CATCHUP_PREFLIGHT_ONLY`).
4. Rollback ref: **v57** `deployment-01M8CCYWZQZHBNJ9FDMAP6N2CK`.
5. Record current `releases -j` ImageRef + digest.

## Deploy sequence (when explicitly authorized — not default in Cursor)

1. Confirm preflight secret (do not echo values).
2. `fly scale count 0` — then **abort** if machine list ≠ **0**.
3. Deploy only via owner-approved image-only path when available; else **stop** at blocker above.
4. **Immediately after release change:** machine list must be **0** — **abort** if not.
5. Re-verify preflight secret present.
6. **No** campaign script, **no** unset preflight, **no** scheduler until integrated entitlement gate passes (`-EntitlementGateOnly`).

## Rollback

Select **v57** (or documented tag) via platform rollback; repeat **zero-machine abort** checks after rollback.

## Local rehearsal (no production)

```powershell
powershell -NoProfile -File scripts/historical/__tests__/catchup-entitlement.tests.ps1
powershell -NoProfile -File scripts/historical/__tests__/catchup-orchestration.tests.ps1
```