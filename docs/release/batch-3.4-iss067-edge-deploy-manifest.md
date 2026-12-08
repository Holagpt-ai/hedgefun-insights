# Batch 3.4 — ISS-067 affected Edge deployment manifest (not executed)

**Source:** this PR on `cursor/batch34-catalyst-distribution-completion`. **Do not deploy from Cursor.**

Redeploy only after merge, via Lovable Cloud, for functions whose import closure includes the distribution readiness, provenance, post-collector, or pipeline changes:

| Function | Why |
| --- | --- |
| `sync-catalyst-news` | Post-collector dry-run dedupe parity, evidence SEC freeze, readiness projection |
| `sync-catalyst-ir` | Same |
| `sync-catalyst-company-events` | Same |
| `sync-catalyst-sec` | Pipeline readiness now refuses SEC-derived evidence. **Do not** resume SEC ingestion or recovery. No public write client. |

**Not in this manifest:** `sitemap`, account export/delete, `newsletter-manage`, `radar-worker-bridge`, Fly worker, newsletter dispatch, Stripe, `mcp`.

**Gates remain off:** `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED`, `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED`.

**Operator backlog (after deploy, still read-only until gates are set):** `scripts/catalyst/run-intel-distribution-backlog.ts` with an explicit limit. It does not distribute the full stored inventory in one run.
