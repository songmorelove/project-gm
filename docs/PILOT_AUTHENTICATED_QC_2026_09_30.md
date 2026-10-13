# Authenticated coach workflow QC — 30 September 2026

Environment: signed-in local application on port 3000. Desktop 1440×900 and iPad landscape viewport 1180×820; browser emulation, not physical-device testing.

## Saved coaching example

Name: `QC · 30 Sep · Early cross far post`.

- Line Up r2: copied the existing approved QC selection, preserving its original record; saved 11 starters and 9 substitutes. This was not a fresh selection of every player from an empty formation.
- Board r4: new independent board loaded from that Line Up r2. Eleven players, one early-cross pass, three runs, one annotation (16 objects total).
- Siam Yapp crosses toward the far post; Jeferson Sousa advances from CB; Sattawas Leela and Jirattikan Vapilai provide decoy runs. These are coaching instructions, not actual match events.
- Saved and reopened after a full page reload. r3 readback retained all objects; r4 moves the annotation below the players to avoid a name overlap. After navigating away and returning, persisted r4 reopened with all 16 objects and no document overflow at 1440×900.
- Rechecked Line Up after board edits: 11/11 starters, 9/9 substitutes, 10 unselected; assignments unchanged.
- No original plan was overwritten or deleted. Two new QC records were intentionally saved; this is not a no-write/database-unchanged audit.

## Interaction and layout

- iPad landscape: board controls and pitch fit without document overflow; pitch bottom 783px within 820px viewport. Annotation no longer overlaps the CAM label.
- Player-selection region: PageDown moved table scrollTop from 0 to about 593px while document scrollY remained 0. Region client height 678px, content height 1539px.
- Long pitch labels remain abbreviated, with full accessible names; do not treat this as proof that every full player name is visible on the pitch.
- This session does not establish physical iPad touch behavior or universal screen-size coverage.

## Actual Profile/history consumer

Through Competitions → Phrae United → Squad, with the real signed-in application:

- KENTO NAGASAKI: one reviewed match, 20 September 2026, PATTAYA UNITED 0–3 Phrae United, Started, goals 0; unknown minutes/assists/rating remain dashes.
- TAKU ITO: same reviewed match, Started, goals 1. Season totals remain unavailable rather than extrapolated from the reviewed match.
- ฟาติน แสะหลี: neutral empty history, no stale Taku history copied across.
- Back to Squad preserves Phrae United context.
- Desktop profile viewport 1440×900 has no document horizontal/vertical overflow; iPad landscape Kento dossier inspected visually.
- Team Overview → latest result opens the actual report: 0–3, Taku goal at 49 minutes, Niphitpon goals at 26 and 51 minutes. Consistent with the reviewed player history.

This closes the sign-in blocker for these sampled cases. It is not an authenticated sweep of all 84 players; the earlier 84-player sweep used a component fixture.

## Still open

At this QC checkpoint four new reports remained rollback-only. A later session completed [their validation publication/readback/replay](PIPE03_NEXT4_COMMITTED.md). Final pilot acceptance remains open. This earlier coaching QC session itself made no football-data import, production deployment, permission change or scheduler activation.
