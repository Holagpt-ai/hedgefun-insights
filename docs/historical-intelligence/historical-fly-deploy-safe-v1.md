# Historical Fly image deploy — preflight-safe procedure (v1)

**App:** `stocksist-historical-backfill-job`  
**Goal:** Ship a new image **without** starting an unguarded catch-up write or entitlement probe.

## Why Batch 1 briefly ran a write-capable machine

`fly deploy` replaces the app release and may **start or leave machines** using the image **default process** before operator secrets are re-verified. The historical worker image runs `run-catch-up.ts` when `HISTORICAL_CATCHUP_PREFLIGHT_ONLY` is absent or not `1`. During v93 deploy, a machine (`8744e11a313028`, reported) exited **1** with a stale-floor guard — not a completed write, but it **did** consume an unplanned machine cycle without the operator’s explicit probe/campaign slot.

## Preconditions (read-only checks)

1. **Campaign halted** or owner explicitly authorizes deploy-only (no run).
2. `fly machines list -a stocksist-historical-backfill-job` → **0** machines (record output).
3. `fly secrets list -a stocksist-historical-backfill-job` includes **`HISTORICAL_CATCHUP_PREFLIGHT_ONLY`** (value not echoed in logs).
4. Note rollback release: **v57** `deployment-01M8CCYWZQZHBNJ9FDMAP6N2CK` (preserved).
5. Note current release **ImageRef** and digest from `fly releases -a stocksist-historical-backfill-job -j`.

## Deploy sequence (owner/Lovable or authorized shell)

1. **Set preflight before deploy** (idempotent if already set):  
   `fly secrets set -a stocksist-historical-backfill-job HISTORICAL_CATCHUP_PREFLIGHT_ONLY=1`
2. **Scale to zero** (if app has scale state):  
   `fly scale count 0 -a stocksist-historical-backfill-job`
3. **Assert zero machines** — abort if any machine id is listed.
4. **Deploy image only** (no local campaign JSON, no `run-fly-catchup-campaign.ps1`):  
   `fly deploy --config <historical-fly.toml> --remote-only` (or approved CI path).
5. **Immediately post-deploy:**
   - `fly machines list -a stocksist-historical-backfill-job` → must be **0**. If any machine exists, `fly machines destroy <id> -a stocksist-historical-backfill-job --force` for **each** unowned machine, then re-list until **0**.
   - Re-verify **`HISTORICAL_CATCHUP_PREFLIGHT_ONLY`** present.
   - Optional **read-only** preflight smoke (separate authorized probe): one `fly machine run` with preflight + resolver scripts only — **not** part of deploy itself.
6. **Do not** unset preflight, **do not** activate recurring scheduler, **do not** run campaign until entitlement gate passes on the integration path.

## Rollback

1. `fly releases -a stocksist-historical-backfill-job -j` — select **v57** (or documented rollback tag).
2. Redeploy that image via platform rollback or `fly deploy --image <registry ref>`.
3. Repeat steps 5–6 above.

## Automated local rehearsal (no production)

From repo root, with `CATCHUP_TEST_DIR` and `mock-fly.ps1`:

```powershell
$env:CATCHUP_TEST_DIR = "<temp>"
powershell -NoProfile -File scripts/historical/__tests__/catchup-entitlement.tests.ps1
powershell -NoProfile -File scripts/historical/__tests__/catchup-orchestration.tests.ps1
```

These validate entitlement cleanup (owned probe only, poll-until-absent) but **do not** invoke production `fly deploy`.

## Preserved invariants

| Invariant | Enforcement |
| --- | --- |
| Preflight-only during deploy window | Secret set before/after deploy |
| Zero resting machines | List + destroy stray machines post-deploy |
| No automatic restarts | No scale-up, no campaign script |
| No recurring scheduler | Out of scope for deploy; remain off |
| Correct image identity | Compare `releases -j` ImageRef + digest to manifest |
| Rollback reference | v57 tag documented in `DEPLOYMENT_STATUS.md` |