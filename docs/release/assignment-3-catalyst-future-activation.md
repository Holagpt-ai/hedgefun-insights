# Assignment 3 — Catalyst distribution continuation (future owner activation)

**Permanent automatic distribution is not authorized.**

## Checkpoint preserved

- Backlog cursor: `2026-10-02T22:25:07.483108+00:00` / event `994f8c1c-67cf-40ce-93cb-bdb9d4761de7`
- Initial trial: **13** confirmed public writes, **15** readiness promotions, **0** failed/uncertain writes
- All four persistent Catalyst write gates remain **absent** until owner re-enables deliberately

## Before the next bounded page

1. Deploy Assignment 3 earnings semantics (`sync-catalyst-news`, `sync-catalyst-ir`, `sync-catalyst-company-events`).
2. Run remediate procedure for `intel:v1:701edd3e-…` if the incorrect public earnings row is still live.
3. Refresh existing public dedupe-key inventory (includes all `intel:v1:*` from trial + calendar/SEC keys).
4. Recompute readiness promotions with corrected eligibility (schedule announcements must not promote to distributable earnings).
5. Confirm SEC recovery still frozen; do not deploy `sync-catalyst-sec`.

## Execution bounds

- Single operator process; set gates only for the trial window.
- Stop on first failed/uncertain write or eligibility regression.
- Pass `existingPublicDedupeKeys` including calendar earnings dates from `earningsCalendarCollisionDates`.
- Account for ordering shifts when promoted events change relative backlog rank.

## Post-run

- Record confirmed write keys, collisions, and cursor advancement in a managed activation report.
- Leave automatic distribution disabled unless separately authorized.