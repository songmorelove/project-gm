# PIPE-03 — Read-only database preflight

> Historical preflight, superseded by [29 September publication closeout](PIPE03_PUBLICATION_CLOSEOUT_2026-09-29.md): bounded public-report storage was subsequently applied and the pilot now has 45 linked performances / 75 total players. The private fixture scope issue remains; the old statement that no performance table exists is no longer current.

## Current persistence gate — 27 September 2026

Fresh read-only queries against validation confirm:

- Canonical players: 38.
- Pattaya candidate club: `CLB_ENG008_002`; Phrae candidate club: `CLB_ENG008_016`. Names alone do not complete provider crosswalk review.
- No Pattaya-home/Phrae-away match exists in `project_gm_matches`.
- The match table has 17 rows, all scoped to `CLB_POLICE_TERO`.
- SELECT policy requires `project_gm_has_club_permission(club_scope_id, 'fixtures:read')`.
- Existing migration requires club_scope_id to be one of the participating clubs. A Pattaya–Phrae match cannot honestly be scoped to Police Tero.
- No dedicated match-performance/appearance table was found; opponent/scouting report tables are not substitutes for factual performance storage.

Consequence: this is not an eight-row performance insert into a ready schema. It requires a factual competition-match/performance storage boundary and an authorized read policy for opponent facts. Do not impersonate another club, grant broad membership, bypass RLS using a browser secret, or repurpose coaching reports.

Recommended bounded next authorization: validation-only schema and access-policy extension for reviewed public competition facts, followed by one-match import and negative authorization tests. Retain current private club data permissions and all 17 old fixtures; no production deployment or all-league import. Existing eight-player identity-import approval did not cover this policy expansion.

Observed: 27 September 2026. Target discovered and matched against existing closeout records: `project-gm-validation` / `fkfzuvuiqlvioamcnyqe`, non-production.

## Live evidence

Executed SELECT statements inside `BEGIN READ ONLY ... COMMIT`; no mutation, migration, deployment or credential access.

| Entity | Live rows |
|---|---:|
| project_gm_players | 30 |
| project_gm_player_observations | 0 |
| project_gm_player_source_identities | 0 |
| project_gm_player_membership_evidence | 0 |

Read id/name of the 30 players; these are the existing Police Tero baseline PLY_000001–PLY_000030. The selected Pattaya–Phrae report has no pre-existing provider-identity crosswalk to these players. No name-based matching or allocation performed.

Important correction to earlier shorthand: the player foundation is NOT merely an unapplied draft. `ENG014_PROVIDER_VALIDATION_RESULT.md` and `ENG014_FINAL_CLOSEOUT.md`, corroborated by the live table reads, show deployed schema with empty identity evidence. Do not rerun foundation migrations. The unimplemented part is the populated reviewed player universe and post-match publication workflow.

## Why the selected pilot cannot yet update canonical Profile

The 45 local candidates in `preview-match-player-links.mjs` are roster observations, not 45 known canonical identities. Creating new players requires reviewed evidence and duplicate checks across the canonical dataset. A shirt/name candidate—even an exact one—is not sufficient evidence for persistent automatic identity allocation.

## Next write gate (NOT executed)

Request permission to prepare and, after passing dry-run review, import the reviewed pilot player/observation mappings into this validation project only. Maximum selected-player scope is the 45 selections from report 35, but insert count is not yet determined: unresolved people must remain observations, and existing identities must not be duplicated.

Before execution: verify bilingual/stable identity evidence, produce exact proposed player/source/membership rows and insert/update/conflict counts, establish rollback scope, confirm source-policy entries, and rerun read-only inventory for races. Do not treat approval as permission to fabricate mappings, change auth/RLS, deploy, or bulk import all leagues.

An alternative smaller pilot is the already-collected Khon Kaen–Police Tero match, allowing the own-club side to use existing identities once evidence is reviewed. That changes the selected demonstration match; do not claim Pattaya–Phrae is complete by silently substituting it.

## Status

Historical preflight above preceded approval. Owner subsequently approved the bounded validation import; 8 reviewed identities were committed and independently read back, bringing canonical players to 38. See [execution record](../../PIPE03_IDENTITY_IMPORT.md). No canonical performance/Profile integration is claimed. The 30-player count above is retained as pre-import evidence, not current state.
