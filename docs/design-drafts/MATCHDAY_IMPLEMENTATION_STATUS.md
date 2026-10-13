# Matchday & Competitions — implementation tracker

Date: 2026-09-25
Status: SNAPSHOT UI QC PASSED — authenticated desktop/iPad checks completed; full match-data integration remains pending.

## Authenticated QC follow-up

Tested the actual local application after user sign-in on 2026-09-25:

- Desktop 1440×900; iPad-size landscape 1180×820 and portrait 820×1180. Same layout retained with Fit zoom.
- Fixed page wheel scrolling and calendar day overflow using styles scoped only to Matchday.
- Desktop October calendar: all dates visible, zero overflowing day cells; no canvas horizontal overflow at Fit.
- Filter Police Tero results: 4 rows. Selected opening match: 1–0 versus MUANG LOEI UNITED, correct date and venue.
- All clubs + Upcoming: 270 rows. Wheel scroll moved fixture list to 3293px while window scrollY stayed 0.
- Lineups / Events / Statistics tabs correctly disclose unavailable data; no invented metrics.
- Competition goals sort puts PT SATUN FC first (11 goals); selecting club updates selected-club context.
- Round selector: previous disabled at 1, next disabled at 34.
- Selecting Khon Kaen United vs Police Tero opens report with 2–0 and 19 September 2026.
- Existing club plans/training dialog opens, exposes canonical fixtures and training, and closes. No writes made.
- Report-library redirect verified at `/?matchday=reports#fixtures`: Results selected, 4 Police Tero reports, most recent match selected.
- Empty August calendar verified using previous-month buttons; Reset returns October. Native month-input automation changed input text without committing React state; direct month typing is not claimed as independently verified.
- Zoom-in then Fit exercised. Temporary browser viewport override reset after tests.
- Data tests rerun: 3/3 PASS; conventional TypeScript check PASS. Prior production build PASS; follow-up changes are scoped CSS only.

This acceptance is for source-snapshot browsing, not full canonical match preparation or complete player-level match reports.

User explicitly requested implementation of Matchday and Competitions, superseding the earlier draft-only pause for these pages. Squad, player profile and tactics design remain unchanged.

## Implemented in this pass

- Shared Matchday workspace: Calendar, Fixtures & reports, Competitions.
- Official Thai League 2 2026/27 snapshot: 18 standings rows, 36 results, 270 future fixtures.
- Club/status filters, month navigation, fixture selection, report summary, source links.
- Competition sorting, selectable club, 34 matchweeks and selectable result summaries.
- Fit / zoom wrapper; same canvas layout across viewport sizes; internal scroll regions.
- Match report library URL redirects through the existing authenticated root to a results filter.
- Explicit unknown states for lineups/events/statistics; no invented football data.
- No database ingestion, migrations, production deployment, or canonical ID guesses.
- Existing canonical fixture plans and training remain reachable in the `Club plans & training` modal. Kept separate from public snapshot identities; modal interaction still needs authenticated browser QC.

## Tests

- `node --test tests/matchday-snapshot.test.mjs`: 3/3 PASS.
- `npx next build --webpack`: PASS, including conventional TypeScript configuration.
- Default root `tsc` includes existing Cloudflare worker files with missing environment typings; use configured conventional build for this local Next target.
- Actual authenticated browser initially rendered Calendar and selectable fixtures successfully.
- First visual inspection found duplicate navigation and viewport overflow. Code was corrected with scoped navigation suppression and measured Fit canvas.
- Session expired before the corrected Fit layout could be visually verified. Do not mark desktop/iPad QC as passed yet.

## Remaining before acceptance

1. User signs back into current local browser. Verify corrected Calendar / Fixtures / Competitions at desktop and iPad landscape sizes, including wheel containment and names.
2. Exercise filters, empty calendar, month changes, result selection, all report tabs, round 1/34 limits, sorting, source links and report-library redirect.
3. Verify no regression in canonical match preparation and training-calendar access. The new snapshot must not silently substitute for stored match identities.
4. Canonical team/fixture reconciliation and actual player/event data remain pending. Current reports are source-backed score summaries, not full player reports; the tactics shortcut opens the master workspace, not fixture-specific persistence.
5. Final visual polish based on browser evidence, then update this file with explicit passed/failed checks.

Do not present this pass as the entire end-to-end coaching workflow completed. No auth bypass should be introduced for QC.
