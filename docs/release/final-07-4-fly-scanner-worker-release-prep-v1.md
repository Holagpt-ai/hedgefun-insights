# FINAL-07.4 — Fly scanner worker release prep (no deploy)

**Status:** **DEPLOYED** (FINAL-07.5) — see `final-07-5-fly-scanner-worker-deployment-report.md`. `PENNY_CONTINUATION_PUBLISH_ENABLED` remains **off**.

## Preconditions (met in production evidence)

- **`radar-worker-bridge`:** v327 deployed; submitted source SHA-256 `fb66a36ae1cbe1aac0a8c78413b24f6c37fcef40b21b0f33a1627a92c403bd3f`.
- Stale-profile inventory action: **HTTP 200** observed (FINAL-07.2+ execution).
- Canonical git: **`main` `044d9332`** includes FINAL-06 penny evidence producer + Edge contract.

## Deployment source

- **App:** `stocksist-radar-v22-worker`
- **Config:** `fly.radar.toml`
- **Dockerfile:** `services/scanner-stream-worker/Dockerfile`
- **Command (when authorized):**

```bash
fly deploy . -a stocksist-radar-v22-worker --config fly.radar.toml --dockerfile services/scanner-stream-worker/Dockerfile
```

- Deploy from a worktree checked out at the **approved release SHA** (post–PR #312 merge minimum; tag at owner release cut).
- Confirm `services/scanner-stream-worker/Dockerfile` still `COPY` penny evidence from `src/lib/radar/penny-publisher-verified-evidence.ts` (Fly path — distinct from Edge `_shared/radar/` contract).

## Rollback (before rollout)

| Role | Image |
| --- | --- |
| Immediate rollback | `deployment-01M7QXBMQERTR1FCQZVCT4V00M` (production **v50**) |
| Secondary recovery | `deployment-01M7JK8SMFV0RP648PH6VBDN4G` (**v49** class) |

Verify current primary image in Fly dashboard immediately before deploy. Do not deploy from Cursor in FINAL-07.4.

## Preserved

- Delayed-data policy, Radar behavior, existing Fly secrets and env.
- No historical worker restart. No Penny publication enablement in this prep.