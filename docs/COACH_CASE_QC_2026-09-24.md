# Coach-case QC: early cross to far post

Status: **PASS for this focused browser-emulated desktop/iPad coach case. No production deployment.**

## Completed authenticated acceptance

- Created a new `QC2 · Early cross · XI` from an empty Line Up through the UI. Assigned 11 unique starters and nine substitutes, saved r1, fully reloaded and explicitly reopened QC2 from Plans. Counts remained 11/11, 9/9, 10 unselected. Reload initially selects the default saved plan, so reopening a non-default plan uses Plans.
- Created a new empty `QC2 · Early cross far post` board and explicitly loaded QC2 XI. Drew one left-side early cross toward the far post, one CB run, two CM/CAM decoy runs and one text annotation.
- Saved r1 and fully reloaded. All 16 rendered objects (11 players + pass + three runs + text), including their SVG coordinates and labels, compared identical before/after reload.
- Reopened QC2 Line Up after board work: 11+9 unchanged.
- Desktop 1440×900 and iPad landscape 1180×820: 12px roster text; wrapped player names; iPad player selectors and all board tool buttons measured 44px tall. Clicking the long-name player on the board showed the full name in the inspector.
- Wheel inside roster changed table scrollTop (desktop 534.67, iPad 860.67); document scrollTop stayed 0. Wheel over pitch did not change page or table scroll position.
- Found and fixed an 8–12px page-scroll leak on Tactical Board. Retested wheel over board at both sizes: page stayed 0, document overflow hidden.
- Secondary iPad portrait 820×1180 inspection found annotation clipping and narrow plan name. Fixed portrait text anchoring and two-row controls; screenshot confirmed the complete annotation and plan name are visible without changing saved coordinates.
- This verifies viewport layouts and pointer interaction, not physical iPad Safari or real-device touch gestures. The drawing is a coaching illustration, not an assessment of player suitability.

## Acceptance case

Use a separate internal coaching plan: 11 starters plus 9 substitutes, early cross from the left toward the far post, CB attacking the delivery and CM/CAM decoy runs. Save, reload, reopen and use on desktop 1440×900 and iPad landscape 1180×820. Verify readable names, actionable controls, and roster-only scrolling. This is an illustrative coaching exercise, not a claim about player ability or match eligibility.

## Observations this run

- Existing saved Line Up r1 opened with 11 starters and S1–S9 intact.
- Desktop 1440×900: document scrollHeight/clientHeight both 900, page scrollTop 0. Roster clientHeight 756, scrollHeight 953.
- Wheel inside roster moved its scrollTop from 0 to 196.67 while page stayed at 0.
- Wheel on pitch left page at 0 and roster at 196.67.
- iPad landscape screenshot retained the pitch/table composition, but names were too small: computed table font was 10px, player controls 26px high.

## Focused changes awaiting visual recheck

- Roster names/data increased to 12px; names wrap rather than truncate.
- Controls minimum 36px on desktop, 44px on tablet-size or coarse-pointer screens. More rows are reached through the existing roster scroller, not page scrolling.
- Pitch names can wrap instead of being forced into one ellipsized line.
- Quiet table caption reports XI/bench/unselected counts without adding separate cards.
- Tactical Board Load current XI does not wrap across multiple lines; tablet controls receive a 44px minimum and selected-player inspector can show full names.

## Blocking condition

After hot reload the authenticated page returned Access denied. Root reload also returned Access denied with Sign in link. Opened the regular login page and requested user sign-in; no credentials inspected and no auth bypass attempted. Temporary viewport reset.

## Original checklist (completed above)

1. Recheck the new typography and control geometry on desktop and iPad, including overflow and roster-only scrolling.
2. Execute the full separate coach-case plan through Save and reload (earlier saved test data is not a substitute for this run).
3. Verify board labels, exact player count, pass/run annotations, and independent Line Up state after reopening.
4. Check iPad portrait as a secondary layout check; real-device touch remains distinct from viewport emulation.
