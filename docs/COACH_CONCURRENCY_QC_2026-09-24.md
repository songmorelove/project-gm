# Two-tab coaching save QC

Result: PASS for the following authenticated browser checks, validation environment only. No application code or database permissions changed.

## Tactical Board

1. Saved an independent QC3 copy of the existing early-cross board at r1.
2. Opened that same saved board in a second tab at r1.
3. Tab A renamed it `QC3 · Winner A` and saved r2.
4. Tab B renamed its old version `QC3 · Draft B preserved` and tried Save. UI rejected the stale write: “This plan changed elsewhere. Your draft is kept. Open the latest saved version or save a copy.” Draft name remained intact.
5. Switched Line Up → Tactical Board; draft survived.
6. Save a copy stored the B draft independently at r1.
7. Modified the copy again; Reopen saved version displayed the in-page discard confirmation. Keep editing preserved the draft.
8. Refresh library exposed `QC3 · Winner A · r2`; explicit open + Continue restored A's r2, proving B had not overwritten it.

## Line Up

1. Saved a separate `QC3 · Line Up concurrency` copy at r1 and opened it in both tabs.
2. Tab A saved `QC3 · Line Up A` at r2.
3. Tab B tried saving `QC3 · Line Up B draft` from r1. UI rejected with “Tactic changed. Reload before saving.” Draft stayed intact.
4. Switching to Tactical Board and back retained the B draft.
5. Save a copy succeeded as a separate r1 record.

## Cleanup and limits

- Closed the temporary second tab after saving its test drafts. Left the original tab on `QC2 · Early cross far post` r1.
- QC3 test records retained intentionally; no saved plans deleted.
- This tests stale-write protection, draft retention, copy recovery, in-page discard confirmation and same-page view switching. It does not claim offline recovery, browser-crash recovery, native before-unload dialog behavior or physical multi-device coverage.
