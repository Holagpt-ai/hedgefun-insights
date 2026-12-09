# ISS-067 residual — public-write confirmation deploy scope (not executed)

**Do not deploy from Cursor.** After merge, Lovable Cloud may redeploy only the functions that publish intel rows:

| Function | Why |
| --- | --- |
| `sync-catalyst-news` | Public upsert confirmation and backlog stop on failed or unconfirmed rows |
| `sync-catalyst-ir` | Same |
| `sync-catalyst-company-events` | Same |

`sync-catalyst-sec` and `sync-catalyst-reactions` import the same shared module and do not receive a public write client. Leave them undeployed. Do not resume SEC recovery.

**Not in this scope:** sitemap, account export/delete, newsletter, Fly, Stripe, `mcp`, SQL, secrets, provider ingestion.

**Gates remain off:** `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED`, `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED`.

Batch 3.4 already deployed the three functions from `0bf34fcc` and passed read-only acceptance (`batch-3.4-catalyst-distribution-production-deployment-report.md`, evidence `d62efa78`). This change is not in that deployment.
