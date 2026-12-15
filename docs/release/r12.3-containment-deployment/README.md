# R12.3 — SEC containment and nine-function deployment (resumed)

**Date:** 2026-12-15, 00:33–00:36 UTC · **Executed by:** Lovable Cloud · **Verdict: CONTAINED; 9 of 9 deployed; 0 failures; protected state unchanged.**

- Source: integration head `8107fdf48e44d978644e87a721314784a8b048f7` (contains main `b7c04a40` and evidence `2ad76778`, `fa744e09`), clean tree.
- Containment: only `catalyst_intel_sources` row `sec-latest-filings` set `enabled = false` at 00:33:45 UTC, before its backoff expired (00:35:03). Jobs 50 and 52, the `sec` bot config and all other sources untouched. The scheduled 00:35:00 run of job 50 reported `sources_attempted 0`.
- Deployment and non-provider health checks: see `summary.json`. Live bundle bytes were not read back; consistency rests on the platform's submitted-source hashes from the clean tree.
- Protected state (00:34:14 before, 00:36:11 after, identical): recovery 42/49, ledger 98, revision 15, paused, job 52 fingerprint `cd310b0a…` unchanged.

Supersedes the stop recorded in `docs/release/r12.3-predeploy-stopped/`.
