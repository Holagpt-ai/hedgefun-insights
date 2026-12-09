# Assignment 3 — narrow Catalyst production remediation (owner / Lovable Cloud only)

**Not authorized in Cursor.** Preserve canonical intel evidence and unrelated public rows.

## Confirmed defect

| Public dedupe key | Symbol | Incorrect public shape | Remediation |
| --- | --- | --- | --- |
| `intel:v1:701edd3e-fb61-45f9-ab15-b00fbf1852eb` | INTU | `earnings` on `2026-07-30` (press-release date) for a schedule announcement of results on `2026-08-25` | See steps below |

Other trial `earnings` rows (`NAMM`, `MKZR`) were not reclassified in source from titles alone; validate disposition metadata in intel before any public mutation.

## Preconditions

1. Deploy corrected Catalyst distribution code (`sync-catalyst-news`, `sync-catalyst-ir`, `sync-catalyst-company-events`) from the Assignment 3 PR head.
2. Confirm `earnings:INTU:2026-08-25` calendar row remains untouched.
3. Export a point-in-time copy of `catalyst_events` row for `intel:v1:701edd3e-fb61-45f9-ab15-b00fbf1852eb` (all columns + `facts`).

## Remediation options (choose one; do not invent financial facts)

### A — Remove incorrect public earnings representation (preferred)

1. `DELETE` or owner-approved soft-archive **only** `dedupe_key = 'intel:v1:701edd3e-fb61-45f9-ab15-b00fbf1852eb'`.
2. Do **not** delete intel canonical event `701edd3e-fb61-45f9-ab15-b00fbf1852eb` or raw IR evidence.
3. Optionally leave existing `company_news` INTU rows on `2026-07-30` if they carry the same announcement narrative.

### B — Corrected republication (only if DELETE is unacceptable)

1. After DELETE per A, re-run bounded distribution for event `701edd3e-fb61-45f9-ab15-b00fbf1852eb` with corrected semantics (should **reject** or project `company_news`, not `earnings`).
2. Expect new public row only if intel dedupe key is free and eligibility passes under corrected rules.

## Dedupe constraint

Existing `intel:v1:701edd3e-fb61-45f9-ab15-b00fbf1852eb` blocks **normal Catalyst distribution** from replacing the row in place (`duplicate_public_dedupe_key` on the intel namespace). That guard does **not** prove that an explicitly authorized, targeted SQL `UPDATE` on `catalyst_events` is technically impossible—only that the automated distribution pipeline will not overwrite it without clearing the dedupe key first.

**Preferred remediation** remains export → **remove the incorrect public representation** (owner-approved `DELETE` or equivalent archive) while preserving canonical intel evidence and the correct `earnings:INTU:2026-08-25` calendar row, then optional controlled republish under corrected semantics.

## Verification

- `earnings:INTU:2026-08-25` still present exactly once.
- No public `earnings` row for INTU on `2026-07-30` after remediation.
- Intel store unchanged except normal observation metadata.