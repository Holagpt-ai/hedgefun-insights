# R12 Final Continuation — stopped at December 7

**Verdict: BLOCKED / PARTIAL. Recovery remains 42/49.**

The owner authorized one fresh December 7 dry run after December 14 at 15:25:08 Eastern (20:25:08 UTC), then December 7–13 only if clean, with at least 60 seconds between SEC-contacting invocations. Stop on any provider refusal or failed gate. No engineering, deployments, reconciliation or ingestion resume.

## Identity and cooldown

The owner answered “Yes, proceed” at 18:40 UTC to the question whether the configured SEC User-Agent contains the company name and contact email. The stored text is inaccessible and was not read or echoed. Source requires a nonempty SEC_USER_AGENT and sends it on every SEC request. No setting was changed. The prior refusal was sent at 18:25:07.305929 UTC; this fresh request was sent at 20:26:34.374838 UTC, after the authorized start and more than two hours after the previous request. Only one invocation was sent in this continuation; there is no within-run spacing pair.

## Baseline and request

Live baseline at 20:26:08 UTC matched the stopped checkpoint: 42/49, 16,089 SEC Catalyst rows, 16,743 private issuer evidence identities, 14,943 insertion-ledger entries, cumulative insertions 15,635, ledger 98, revision 15, paused, no lease. No recovery request queued and no partition-bearing response after 105285.

Request **105693**, December 7 dry run, sent once through the established managed net.http_post path: **HTTP 403**, body exactly `{"error":"PROVIDER_FORBIDDEN"}`. No transport timeout or error reported. No Retry-After header. Request/execution identifiers are retained in invocations.json; cookies and secrets are excluded. No numeric provider-attempt diagnostics were returned. Source maps an SEC 403 to this error and returns immediately without internal retry; the exact SEC reason is **UNKNOWN**, not established as a User-Agent error or traffic limit.

## Stop and independent read-back

No write, no repeat, no December 8–13 invocation. No completed partition was repeated. Final live read at 20:26:53 UTC: all baseline counts and fingerprints unchanged, including full-row SEC fingerprint, issuer-evidence fingerprint and partition outcomes. December 7 has no outcome. Recovery status label remains `running`, which does not imply an active execution.

- Recovery **42/49**, coverage end **2026-12-13**, next **2026-12-07**.
- SEC Catalyst rows **16,089**; issuer evidence **16,743 / 16,743 identities**.
- Insertion ledger **14,943 / 14,943 distinct**, **0 orphans**.
- Cumulative insertions **15,635**, equal to outcome sum.
- Revision **15**, **82** anchors / **0** missing, **unreconciled**, ingestion **paused**, failures **4**, recovery lease null, sync-lease rows **0**.
- Ledger **98**, R08 unapplied, **36** jobs and job 52 unchanged; intel events **2,469**, public intel rows **12**; recovery queue **0**.
- Added in this continuation: **0** rows, evidence, ledger entries or completed partitions.

Detailed before/after values and fingerprints are in summary.json. Earlier evidence remains untouched, including docs/release/r12-final-dec02-dec06-stopped/ (14bcad0c5d6b7169884b589815f902fa59477d98).

No source, retry settings, secret, cron, migration, deployment, reconciliation or resume change. No frontend/deployment acceptance check was required or claimed. Seven dates remain; further recovery needs a new owner disposition of this refusal. No next execution is authorized under the stop condition. Pull request: none. Evidence head SHA is the commit containing this folder (reported in the final response); no production deployment SHA is claimed.
