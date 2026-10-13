# Match reports — batch coverage

Updated 26 September 2026. ThaiLeague, season 2026/2027, BYD SEAL 5 LEAGUE II.

## Current delivery

### Matchweeks 1–2 and reconciliation — 26 September

**35 of 36 completed fixtures now have published local reports.** The only held detailed report is Match 27, Muang Loei–Phrae. All fixture results remain available.

- Added all 18 reports from Matchweeks 1 and 2: 396 starters, 387 bench selections, 278 combined events.
- Reviewed 36 original PDFs / 70 pages (Muangthong–Nongbua and Uttaradit–Muangthong Starting Lists each have one page).
- Resolved Match 24 using explicit 2Y evidence and the previous fixture's disciplinary columns; added 22 starters, 23 bench selections and 18 events.
- Reviewed two additional Thai-language Match Reports / four pages for Matches 24 and 27.
- Total published selections: 770 starters and 755 substitutes; 568 combined events. Counts are match selections, not unique players.
- 56 focused tests pass; vinext build passes. Typecheck still reports only the three existing Cloudflare ambient-type errors described below. No DB import or deployment.

| Match | Fixture | Score | Bench H/A | Events |
|---|---|---|---|---|
| 1 | UTTARADIT FC – Muangthong United | 0–0 | 12/5 | 10 |
| 2 | MAHASARAKHAM CC FC – SONGKHLA FC | 1–1 | 9/9 | 13 |
| 3 | Chiangmai United – PATTAYA UNITED | 0–1 | 12/11 | 13 |
| 4 | CHANTHABURI FC – Khon Kaen United | 0–1 | 12/11 | 18 |
| 5 | Nakhonpathom United – Nakhonratchasima Mazda FC | 2–2 | 12/9 | 20 |
| 6 | Police Tero FC – MUANG LOEI UNITED | 1–0 | 12/10 | 12 |
| 7 | Chainat Hornbill – Phrae United | 3–1 | 12/12 | 17 |
| 8 | Nongbua Pitchaya FC – Kasetsart FC | 2–0 | 12/9 | 15 |
| 9 | PT SATUN FC – KANCHANABURI POWER FC | 2–4 | 12/10 | 23 |
| 10 | PATTAYA UNITED – Police Tero FC | 0–3 | 12/12 | 17 |
| 11 | Nakhonratchasima Mazda FC – Chiangmai United | 1–2 | 12/11 | 17 |
| 12 | Khon Kaen United – MAHASARAKHAM CC FC | 3–0 | 12/9 | 14 |
| 13 | SONGKHLA FC – PT SATUN FC | 1–3 | 12/12 | 19 |
| 14 | Muangthong United – Nongbua Pitchaya FC | 2–1 | 6/11 | 14 |
| 15 | KANCHANABURI POWER FC – CHANTHABURI FC | 0–0 | 11/12 | 14 |
| 16 | MUANG LOEI UNITED – Chainat Hornbill | 3–0 | 12/11 | 16 |
| 17 | Kasetsart FC – UTTARADIT FC | 0–2 | 12/9 | 14 |
| 18 | Phrae United – Nakhonpathom United | 0–0 | 12/8 | 12 |

#### New event handling

- Own goals preserve the player's original team and shirt number, but credit the other team. Overview labels the benefiting club and (OG); Events names the original club and “Goal for …”.
- Penalty goals are explicitly marked (P), not guessed from the scorer or minute.
- Second-yellow dismissals need explicit 2Y corroboration, not merely duplicate yellow icons.
- Match 5: home #24 at 90+4; its first-match Starting List explicitly has Y=2, 2Y=1.
- Match 24: away #7 at 40. EN and TH reports agree on 33/40 timings; Starting List has Y=2/2Y=1, while the preceding Match 15 list has no Y/2Y for #7. Cumulative minutes conflict with this discipline field and are not imported or shown.
- Original held candidate for Match 24 remains archived; publication uses the separately reviewed report.json.
- Match 13 has no home captain marker. No captain borrowed from another game.
- Match 10 away #21 and Match 2 away #24 retain bookings after/on substitution as recorded.
- Source badges A/F/S, U21/U23, GK and (C) are removed from names; captain/position remain separate fields.

#### Browser QC for this delivery

- Opened all 18 new reports in Competitions; verified Overview, all four lineup table counts, and Events counts against the reviewed files.
- Opened resolved Match 24: 11+12 / 11+11 selections, 18 events, second yellow shown at 40.
- Held Match 27 still shows the fixture score and “Events unavailable”, never the conflicting candidate events.
- Desktop 1440×900: reached final second-yellow event by keyboard; document 1440×900, body scroll 0.
- iPad landscape 1180×820: OG overview and long Baggio lineup name visually checked; wheel reached final substitutes inside report (internal scroll about 602), body scroll 0.
- iPad portrait 820×1180: two lineup columns retained; document fits viewport and keyboard reaches final rows (internal scroll about 464). Portrait wheel target could not be validated in the host's visible crop; no claim of physical-iPad/touch testing.
- Changing report tabs resets internal scroll to 0.
- Fixtures & reports → Pattaya 0–3 Police Tero shows the same verified report without a duplicate scoreboard; left open for user review.
- Temporary viewport override reset. No changes to approved Squad/Profile/Tactics.

Evidence: round-1-documents.json, round-2-documents.json, report-corroboration.json, and the original PDFs with hashes in each report. Extraction scripts emit candidates only; registry remains an explicit review gate.

### Earlier Matchweek 3 delivery

Seven reports published locally; two candidates held. All 18 PDFs / 36 pages reviewed, including event icons.
New reports: matches 19, 20, 21, 22, 23, 25 and 26. Adds 154 starters, 145 substitutes and 118 combined events.
At that earlier checkpoint, published coverage was 16 of 36 completed fixtures. No production deployment or database import.

| Match | Fixture | Status | Events |
|---|---|---|---|
| 19 | Chiangmai – Khon Kaen 3–1 | Published local | 17 |
| 20 | Police Tero – Songkhla 0–3 | Published local | 15 |
| 21 | Satun – Muangthong 3–0 | Published local | 16 |
| 22 | Uttaradit – Nongbua 2–2 | Published local | 19 |
| 23 | Chainat – Pattaya 0–0 | Published local | 14 |
| 24 | Nakhonpathom – Kanchanaburi 1–1 | Resolved and published: explicit 2Y corroboration above | 18 |
| 25 | Mahasarakham – Nakhonratchasima 1–1 | Published local | 20 |
| 26 | Chanthaburi – Kasetsart 2–0 | Published local | 17 |
| 27 | Muang Loei – Phrae 2–0 | Held: three goal icons disagree with 2–0 header | 16 candidate |

Browser: all seven published reports opened in Competitions, Overview / Lineups / Events verified with expected lineup and event counts. Both held matches retain fixture-summary fallback, not candidate events. Tero–Songkhla lineup visually checked; existing compact layout preserved.
Validation: 36 focused tests pass; vinext build passes. Held candidates explicitly rejected by actual lookup regression.
Evidence: round-3-documents.json, round3-card-9 through round3-card-17; extraction script emits candidates only. No inferred dismissal or silently deleted goal.

**Matchweek 4: PUBLISHED LOCAL / BROWSER QC PASS — 9 matches, all 18 clubs.**

- 18 original PDFs (Starting List + Match Report per game); all 36 pages visually reviewed.
- 198 starters and 200 substitutes, preserving variable bench sizes.
- 154 combined events: goals, yellow cards and paired substitutions. No inferred assists, ratings, xG or formations.
- Reports available through Competitions and Fixtures & reports.
- 29 focused tests pass (reports, fixture snapshot, team overview and player regressions); vinext build passes.
- Typecheck remains blocked by three pre-existing Cloudflare ambient-type errors: cloudflare:workers, Fetcher and D1Database. No additional report-related type errors were emitted. git diff --check passes.
- No database import or production deployment.

| Match | Fixture | Score | Bench H/A | Events |
|---|---|---|---|---|
| 28 | Kanchanaburi – Mahasarakham | 1–1 | 12/10 | 12 |
| 29 | Khon Kaen – Police Tero | 2–0 | 12/10 | 18 |
| 30 | Muangthong – Chiangmai | 1–0 | 12/11 | 18 |
| 31 | Nakhonratchasima – Chainat | 1–2 | 12/11 | 19 |
| 32 | Nongbua – Satun | 4–3 | 12/9 | 21 |
| 33 | Kasetsart – Nakhonpathom | 0–0 | 12/12 | 12 |
| 34 | Songkhla – Muang Loei | 1–1 | 12/7 | 14 |
| 35 | Pattaya – Phrae | 0–3 | 12/11 | 17 |
| 36 | Uttaradit – Chanthaburi | 4–3 | 12/11 | 23 |

## Browser QC

- Opened all nine reports in Competitions, switched Overview → Lineups → Events, checked all four lineup table counts, two captains and event counts, then closed each report.
- Desktop 1440×900: long Baggio name wraps; both lineup columns retained. Wheel reaches the final bench rows inside report, body scroll stays zero.
- iPad landscape 1180×820 and portrait 820×1180 emulation: report stays inside viewport, document dimensions equal viewport, internal content scroll works. Changing tabs resets report scroll to top.
- Portrait preserves the approved scaled desktop layout; text is smaller. No claim of physical-iPad/touch testing.
- Matchweek 5 upcoming fixture remains preparation with no borrowed report.
- Fixtures & reports → Khon Kaen–Tero shows the same actual data without a duplicate scoreboard.
- Viewport override reset after QC.

## Preserved exceptions

- Match 36: Starting List spells WINAI AIMOAT; Match Report spells WINAI AIMOT. Starting List name retained with lineage note.
- Match 31: 45+2 goal appears after 46-minute substitutions in PDF row order. Display sorts first-half stoppage time before second half, preserving the original minute.
- Match 28: away #42 booked at 87 after substitution at 86. Preserved as published; a card does not require the player to remain on the pitch.
- Match 33: no goals; clear scoreless state, not a missing-data message.
- No fixed bench-count assumption; Muang Loei has seven listed substitutes.

## Evidence and implementation

- Original documents: `data-staging/thai-league-2/2026-27/match-29/`, `match-36/`, `round4-card-1/` through `round4-card-7/`.
- Retrieval manifest: `round-4-documents.json`; structured reports retain URLs and SHA-256 for the seven new pairs.
- `scripts/extract-round4-reports.py` reads archived tables and emits candidates only. Icon classifications are explicitly manually reviewed, never guessed from minute/name text.
- `application/match-report.ts` is the explicit publication registry. Staging alone does not publish a report.
- Lookup requires season, date, home/away identities and scores to agree. Negative tests cover mismatches.
- Match-local shirt numbers never overwrite current squad identities.
- Provenance stays in data/docs, not repeated coach-facing badges.

## Remaining plan

Match 27 remains held after EN/TH corroboration: three goal icons versus 2–0 result. Await explicit corrected evidence; do not silently drop a goal or publish invented detail.

Next gate: user review of the 35-report local delivery, then resolve DATA-01 canonical mapping before any validation database import or DATA-02 live refresh. Production deployment and database writes have not been authorized by this delivery. Safe local planning and dry-run validation may continue without live writes.
