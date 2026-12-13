# R12 ISS-076 — managed deployment and Recovery Group 2, November 2 to 6, 2026 (managed evidence)

- Authorization: "R12 — ISS-076 MANAGED DEPLOYMENT & RECOVERY GROUP 2". Editor `c07b59b2fffdad29ee8030e8a89e7fe561205102`; canonical main `bdfcf6f3403276762ddf2649b2dbdd8003ec997e` (PR #335) is an ancestor.
- Baseline (21:16:20 UTC, Dec 13, 2026) matched the approved values: ledger 97, R08 unapplied, recovery 7/39, 3,070 SEC Catalyst rows (md5 `1fdc600d…`), issuer evidence 2,165, insertion ledger 1,924, cumulative 2,616, next 2026-11-02, revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no lease, seven outcomes unchanged.
- Migration `20261213180000_r12_issuer_security_attribution_conflict_v1.sql`: 10,656 bytes, blob `949ee9932ca673bc34277e2352a5648829963d61`, SHA-256 `5decedf98ad208cc5e555ef2348a773caa85c214c7409129ec075283245d280b`. Applied once, unedited; ledger 97 -> 98; recorded hash equals the file SHA-256; the drizzle copy `0096_…` is byte-identical.
- Preservation (before 21:16:39, after 21:17:28 UTC): 2,165 rows before and after; 2,165 distinct identities; every identity now `sec:{accession}:{cik}:issuer`; 0 legacy identities; identity CHECK valid. The fingerprint of all non-identity columns is `40bcdbe1dbcc0df12f47a3486a0ddb95` before and after, and still after the five writes. Reasons (1,870 / 295), provenance, creation timestamps and partition dates (491 / 987 / 687) unchanged. Details: `summary.json`.
- Privileges: `sec_edgar_issuer_filing_evidence` RLS on, 0 policies, no table or column privilege for PUBLIC, anon, authenticated or service_role. `sec_edgar_gap_recovery_insertions`: service_role SELECT and INSERT only. `sec_edgar_issuer_identity_key(text,text)`: not SECURITY DEFINER, EXECUTE denied to PUBLIC, anon, authenticated and service_role. The other 19 SEC routines: PUBLIC, anon, authenticated denied; service_role allowed. The migration contains no default-privilege statement. The platform sandbox role keeps its platform-granted access.
- Deployments completed by 21:18:04 UTC. Repository closures match the approved values (`d3d085c4…bc5c7`, `422d06d7…ac75`), equal at main and editor. Submitted source SHA-256: `a495e7a3…6fc0` and `b66dc61f…0e9d`. Runtime revisions UNKNOWN. OPTIONS 200 both; recovery POST without authorization 401. The sync function was not invoked.
- Ten requests to `recover-sec-edgar-gap`, sequential, each sent once through `net.http_post`, no retry, all HTTP 200, every SEC request 200. Full bodies: `invocations.json` (reconstructed from the stored responses; the November 2 pair is also in `nov02_dry_run_response.json` and `nov02_write.json`).

| Date | Parsed | Relevant | Catalyst rows | Issuer evidence | Out of scope | Unresolved |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-02 | 5,353 | 1,918 | 544 | 870 | 504 | 0 |
| 2026-11-03 | 6,643 | 2,847 | 761 | 1,206 | 880 | 0 |
| 2026-11-04 | 5,487 | 2,094 | 1,055 | 558 | 481 | 0 |
| 2026-11-05 | 5,593 | 2,245 | 1,419 | 494 | 332 | 0 |
| 2026-11-06 | 5,483 | 1,709 | 715 | 618 | 376 | 0 |

- November 2 blocker: accession `0001213900-26-114920`, CIK `0001696558`, is "Jerash Holdings (US), Inc.", Form 8-K. It is stored as a Catalyst row under JRSH (Nasdaq), reason `SINGLE_CIK_TICKER`. The generic parenthetical "(US)" is no longer read as a ticker. It produced no issuer-evidence row.
- No `NO_ELIGIBLE_TICKER` record was produced on any of the five dates (0 in the table). The conflicting-security path of ISS-076 is therefore not exercised in production.
- Each write matched its dry run exactly. On every date: Catalyst rows = insertion-ledger rows with the same key fingerprint; issuer-evidence rows = distinct identities = rows whose identity equals `sec:{accession}:{cik}:issuer`; every candidate security has `verified_filing_target: false`; all `published_at` null.
- Joint filers in issuer evidence: three accessions carry two issuer CIKs each and are stored as two distinct identities (November 4: NSTAR Electric / Connecticut Light & Power 8-K; November 6: the same pair 10-Q, and Ameren Illinois / Union Electric 10-Q). Under the previous accession-only key each pair would have been one row.
- After (21:25:06 UTC): recovery 12/39, next 2026-11-07, cumulative 7,110 (equals the outcome sum), 7,564 SEC Catalyst rows, insertion ledger 6,418, issuer evidence 5,911 / 5,911 identities, revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no lease, ledger 98, R08 unapplied.
- Earlier rows: before each write the prior Catalyst key set and the prior issuer-evidence rows hashed to the values read after the previous step. The seven earlier outcomes are byte-identical.
- No interruption occurred (ISS-072 interrupted-write behaviour unexercised). No resume call (ISS-073). No coverage extension or reconciliation.
- Protected state: 36 jobs with the same fingerprint before and after (`f2db48c5…`, the formula used in the Group 2 blocked run), job 52 unchanged, 2,468 intel events. Secrets and the Fly, newsletter and other switches were not re-checked.
- Stopped before November 7.
