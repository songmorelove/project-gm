# PIPE-03 — Four-match rehearsal and roster registry

30 September 2026. Validation rehearsal only; no new football data committed.

## Outcome

Four Police Tero reports (6, 10, 20, 29) now have reviewed provider-event, club and edition mappings for a rollback-only batch. Official English starting-list pages were inspected visually and checked against extracted names and dates of birth. Of 176 selections, 70 link to 37 existing canonical players under explicit reviewed decisions. The other 106 selections remain unresolved; this is not a count of new people.

| Report | Provider event | Reviewed performances | Unresolved selections |
|---|---:|---:|---:|
| 6 | 37655 | 12 | 32 |
| 10 | 37669 | 35 | 11 |
| 20 | 37677 | 12 | 30 |
| 29 | 37686 | 11 | 33 |

Name, shirt number or DOB alone does not authorize a link. Existing canonical DOB, club/season, reviewed names/aliases and exact document hashes must agree. Missing canonical DOB stays unresolved. An unused decision for another club/season cannot be concealed by a used decision for the same player.

## Actual hosted rehearsal

Ran `validation/pipe03-next-batch-rehearsal.mjs` against the fixed validation project. It has no commit option and always rolls back the outer transaction.

- Four default dry runs made no lasting changes.
- Twenty injected write failures rolled back their changes.
- In the outer transaction: 4 events, 4 event revisions, 4 report revisions, 70 performances and 4 event/report links.
- Identical replay inserted nothing; exact receipts and independent observer checks passed.
- Existing authorized reader could read the rehearsed 4 reports / 70 histories; unrelated user could not. No event audience was granted.
- No players allocated, no private fixtures updated, no coaching documents changed. Unknown minutes/assists remain null; ratings are not fabricated.
- After rollback, all 72 table fingerprints were unchanged. Aggregate fingerprint: `7b95480651d8f90910111d872aedc5da4e7944430e26398fa13d75fa9e552c4f`.
- Fresh reconciliation found no persisted rehearsal receipt.

The first rehearsal exposed a test expectation that required an absent rating property to be null. The assertion now accepts absent/null, not invented ratings; the transaction rolled back and the subsequent full rehearsal passed.

## Evidence and reproducibility

Evidence is under `data-staging/thai-league-2/2026-27/`:

- `next-canonical-reference-observation.json`: bounded read-only database snapshot of four fixtures, five clubs, aliases, edition, participants and evidence.
- `next-provider-reference-details.json`: official tournament and tournament-team relationships.
- `next-canonical-decisions.json`: explicit five-club, one-edition and four-fixture decisions, rehearsal-only.
- `next-player-inventory-observation.json`: minimal 75-player ID/name/DOB snapshot, no private coaching fields.
- `next-selection-dob-observations.json`: 176 document observations from eight visually inspected English starting-list pages.
- `next-existing-player-decisions.json`: 37 explicit existing-player decisions; hashes bind the reviewed inputs.

`node scripts/prepare-next-batch-rehearsal.mjs` rechecks bytes, scopes, mappings and decisions. `node --env-file=.env.pipe03.local validation/pipe03-next-batch-rehearsal.mjs` runs the hosted rollback checks. Never print or commit environment credentials.

## Registry preview, not a live consumer switch

`application/reviewed-roster-registry.mjs` introduces an immutable, snapshot-scoped lookup: provider, season, tournament, provider club, roster version/hash, club and exact observation fields must all match.

`node scripts/preview-reviewed-roster-registry.mjs` independently verifies the existing pilot receipt and compares all 84 Pattaya/Phrae observations. Result: exactly 45 linked / 39 unresolved, identical canonical IDs and DOBs. No new identity is inferred. The production UI still uses its existing bridge; the shared roster-row presentation helper preserves its output.

## Verification and next work

- Build passed after the helper extraction.
- Focused selection/registry tests: 19/19 passed, including the additional unused scoped-decision regression.
- Final full regression: 398/398 passed with `--test-concurrency=2` after adding Thai evidence and own-roster checks. Focused lint and diff whitespace checks passed. An earlier unrestricted parallel run passed 395/396 with one existing HTTP-409 latency assertion failing under contention; the assertion was not weakened, and bounded reruns passed it.
- No authenticated browser QC claimed for this registry preview.
- Recovered the stalled ThaiLeague tab by opening a separate temporary tab. Downloaded all four Thai starting lists and visually inspected all eight pages. `next-selection-local-observations.json` preserves URLs, byte hashes, scope caveat and raw text. All 176 selection DOBs match the English documents; 86 opponent selections exactly corroborate roster shirt/name observations. The other 89 own-team rows require own-roster review; one additional row (report 29, away #70) retains a private-use glyph and is explicitly held for text review. These are observations, not new canonical approvals.
- `node scripts/check-next-local-evidence.mjs` checks PDF bytes and paired document/roster evidence; two focused tests cover full coverage and the unresolved glyph.
- Final hosted rollback rerun after the scoped-decision guard passed again with the same 72-table fingerprint. Regenerable review PNGs were removed; all original PDFs and observations were preserved.

### Follow-on evidence completed

Collected the Police Tero official roster in English and Thai: 33 displayed rows in season 2026/2027, tournament 226, club 94 / tournament team 7141. Stored as `next-tero-roster-observation.json`, separate from the approved 30-player Squad and the 17 opponent roster UI snapshots. No existing roster was replaced.

The source page initially sent an empty season filter and showed an empty table. Selecting another listed season and returning to 2026/2027 populated the correct League II roster; only the final target-season rows were retained. All 90 Tero selections match the English roster names/shirts. Paired Thai document/roster checks now corroborate 175/176 selections across all teams; the one private-use glyph remains explicitly unresolved even though the roster gives a readable spelling. This does not increase the 70 approved rehearsal bindings.

Registry validation additionally rejects two different people assigned to the same row key in one immutable snapshot, even when their other fields differ.

Next: review remaining canonical aliases/person identities using these preserved bilingual observations, prepare an explicit bounded delta, then complete publication and consumer-switch gates. Do not widen audience, allocate players from fuzzy matches, or enable the scheduler as part of this rehearsal.
