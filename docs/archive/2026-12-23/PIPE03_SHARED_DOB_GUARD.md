# PIPE03: shared-date identity approval guard

> Historical guard implementation checkpoint. The reviewed batch was subsequently committed in validation; see [publication closeout](PIPE03_PUBLICATION_CLOSEOUT_2026-09-29.md). Preserve the frozen proposal and its distinct-person review.

Continuation checkpoint, 2026-09-29.

The frozen 37-person delta now requires the exact explicit distinct-person
review for its shared birth-date group. Removing the approval, changing its
decision/date/selections, duplicating a selection, or introducing ambiguous
names blocks validation. Selection order is immaterial. An approval whose
collision has disappeared is rejected as stale. Malformed review collections
fail closed rather than throwing.

This is a validation-only code change. No database publication, Profile bridge
expansion, schema/RLS modification, or production deployment was performed in
this checkpoint. The proposed IDs remain proposals.

Verification: the related four suites passed 22 tests before the final two
regression cases were added; the complete delta-validator suite then passed
7/7, including both final cases. No full-build claim is made for this checkpoint.

Next: implement atomic, idempotent publication and exact receipt reconciliation
for the frozen delta; dry-run and fault-test it before committing. Expand the
Profile bridge only after successful committed readback. The previous rollback
rehearsal alone is not evidence of a committed import.
