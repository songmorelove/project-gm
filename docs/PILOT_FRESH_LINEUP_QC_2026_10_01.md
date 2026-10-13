# Fresh Line Up QC — 1 October 2026

> Reading note (2 October): final recorded outcome is fresh XI 11 + bench 9 → separate board → save/reload/source isolation passed. Later sections also record the explicit Line Up URL-selection fix and bounded pitch-name labels. Earlier “remaining” statements are historical, not today's backlog. Physical-device touch and owner acceptance remain outside these results; current priorities are in [Roadmap](PROJECT_PM_ROADMAP.md).

Signed-in local application, port 3000. This fills the previously untested empty-plan selection case; not a new full regression or physical iPad test.

## Actions and durable result

- Opened Plans → New Line Up, observed XI 0/11, substitutes 0/9, not selected 30.
- Named the new plan `QC · 1 Oct · Fresh XI 11 + Bench 9`, formation 4-3-3.
- Assigned all 20 players individually using their Picked selectors; did not use Save a copy or Load Planner choices.
- Saved as r1. After full reload the app selected the older first library plan by default; explicitly reopened the new plan from Plans. This is persistence via library, not automatic restoration of last active plan.
- Reopened plan retained exact assignments below: XI 11/11, substitutes 9/9, not selected 10.

| Position | Player |
|---|---|
| GK | Anipong Kijkam |
| LB | Thanakorn Singkhokkruad |
| LCB | Jeferson Sousa |
| RCB | Thanakon Sathanpong |
| RB | Saphon Noiwong |
| LCM | Sattawas Leela |
| DM | Patcharapol Inthanee |
| RCM | Jirattikan Vapilai |
| LW | Siam Yapp |
| ST | Pedro Henrique |
| RW | Kei Sano |
| S1 | Chawin Chumthong |
| S2 | Thanachai Nathanakool |
| S3 | Anaphat Nakngam |
| S4 | Eakaphat Jaenooduang |
| S5 | Apichorn Kraiyawong |
| S6 | Theerapat Kaewphung |
| S7 | Apidet Janngam |
| S8 | Valdo |
| S9 | Washington Brandao |

## Layout checks

- Desktop 1440×900: document height 900, page scroll Y zero after reopening.
- iPad landscape emulation 1180×820: document height 820, page Y zero. PageDown moved player table scrollTop to 592.67; table height 678, content 1539.
- Screenshot inspected: controls and pitch remain visible. Long LB name wraps awkwardly across lines; readable full name is available in the player table. Do not label all name presentation polished.

## Scope and remaining checks

One new QC Line Up was intentionally saved. No existing plan overwritten, no board created or modified, no football-data import or permission change. Earlier board save/reopen evidence remains in PILOT_AUTHENTICATED_QC_2026_09_30.md; this run does not claim a new end-to-end board test for this plan.

Remaining: physical iPad touch, owner acceptance, and optional last-active-plan restoration UX. Last-active behavior did not lose the saved plan and is not classified as data loss.

## Follow-up: new board from this fresh Line Up

Created a separate `QC · 1 Oct · Fresh XI early cross` board, saved r1. Explicitly selected the fresh Line Up before Load current XI; provenance showed `QC · 1 Oct · Fresh XI 11 + Bench 9 · r1`. Initial page state had reverted to the older default Line Up, so the first unsaved load was replaced after selecting the correct plan; no old board was overwritten.

- Drew one early-cross pass from Siam Yapp toward the far post, one CB run from Jeferson to the same destination, and two decoy runs from Sattawas/Jirattikan.
- Added `Early cross: CB far post; CM/CAM decoy runs` below the players.
- Two initial click-created pass objects were undone before drawing the final pass with a drag gesture. Final persisted board has 11 player objects, 1 pass, 3 run arrows, 1 annotation: 16 objects.
- Full reload and reopening Tactical Board restored the new r1 board, source label and all 16 objects. Visual inspection confirmed the cross and CB run converge at the far-post area.
- Desktop document height 900 at 1440×900; iPad landscape document bounds exactly 1180×820. Screenshot inspected, annotation readable and below player labels.
- Reopened the source Line Up after board work: r1, XI 11/11, substitutes 9/9, not selected 10; all 20 name/position assignments exactly matched the table above.

One new board record intentionally saved in this follow-up, no source Line Up changes. This completes the sampled fresh-plan → board → save/reload → source-isolation path. Physical iPad touch and owner acceptance remain outstanding. Last-active Line Up selection still resets on page reload; do not confuse this with the board loading the wrong currently selected plan.

## Follow-up fix: retain explicit Line Up selection on reload

The reload behavior above is now fixed for the current tactics URL. Selecting or saving a master Line Up updates a `lineUp` query parameter via replaceState. Hydration resolves that ID only against the authorized workspace library; unavailable IDs fall back to the default/first authorized plan. This is a UI hint, not a permission or club-default update. No lineup content goes into browser storage. Fixture-specific editors retain their previous behavior.

Browser check on the authenticated application: selected the fresh r1 plan, reloaded, and observed the same name/revision and 11/9/10 counts without reopening Plans. New Line Up cleared the query hint and showed 0/0/30; selecting the saved plan restored its URL. No save or data mutation was needed during these checks. Navigating to bare `/tactics` still intentionally uses the club default; this is not a cross-device last-plan preference or recovery of unsaved drafts.

Four selection-helper tests, 11/11 existing ENG-010 master-tactics tests, whole-project typecheck, focused ESLint and `npm run build` passed. This is focused regression, not a new full-suite run. Physical-device touch and owner acceptance remain outstanding.

## Follow-up: bounded pitch-name labels

Replaced unrestricted mid-word wrapping on Line Up pitch labels with a two-line clamp and normal word wrapping. Names exceeding available width use ellipsis; full text remains in the accessible button name/title and player table. No player/plan data or marker coordinates changed.

Authenticated browser QC on the saved 4-3-3: at 1180×820 and 1024×768 all 11 label rectangles had zero pairwise overlap; heights at most 30px. At 1440×900 labels were also at most 30px. Document dimensions stayed within the tested viewports; iPad landscape and compact laptop screenshots inspected. At 1024px some first names and surnames are abbreviated, so this is not a claim of all full names being visible on the pitch. Other formations and physical touch devices were not swept in this check.

CSS-only follow-up: npm build passed (exit 0), whitespace check passed. Existing functional test results above were not rerun or counted again.
