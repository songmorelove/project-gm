# ENG-013 Gate B — PARTIAL VERIFIED PUBLICATION
## Execution status — 2026-09-08

Founder Gate B approval received. Both exact migrations were applied once in the approved order to project-gm-validation (`fkfzuvuiqlvioamcnyqe`). Hosted history versions are `20260908140408` (schema) and `20260908140421` (seed); local filenames remain unchanged. Provider verification and all post-provider gates PASS. See `ENG013_PROVIDER_VALIDATION_RESULT.md` for evidence and limitations. The proposal below is retained as the approval record; its pre-execution statements are historical, not current status. No rollback, cleanup, Auth changes, merge or production deployment was performed.

Updated 2026-09-08 under the Founder partial verified publication policy. The unresolved identity remains unresolved and is NOT a publication blocker. Gate A sources/method are approved; Gate B provider execution is NOT approved. No provider action has occurred.

## TARGET

Proposed non-production project-gm-validation; ref fkfzuvuiqlvioamcnyqe; Singapore / Free. No production impact or infrastructure provisioning.

## DATABASE

Local schema file: `supabase/migrations/20260907150519_eng013_competition_foundation.sql`. Generated with the existing CLI's local migration-new command; not applied to Supabase. Partial seed: `supabase/migrations/20260907174233_eng013_partial_verified_seed.sql`. Generated through the existing CLI's local migration-new command and populated deterministically by `scripts/eng013-publication.mjs`. Apply schema first, partial seed second ONLY after explicit Gate B approval. Both scripts have been exercised only in isolated local PostgreSQL.

Eleven new tables (all `project_gm_` prefixed):

- foundation_evidence: existing source-register FK, source entity ID nullable, reference, retrieval/verification time, classification/status.
- countries: identity/name/evidence.
- football_seasons: shared calendar season, distinct from a club workspace season.
- competition_details: one-to-one existing Competition extension, country/tier/evidence.
- competition_edition_details: one-to-one existing Competition Season extension, shared season, sponsor name nullable, official count, explicit unresolved count and evidence.
- club_details: one-to-one existing Club extension, original official name/country/evidence; no existing display-name rewrite.
- club_aliases: locale/name/evidence and optional provider namespace/entity pair.
- competition_stages: edition-specific stage progression.
- competition_groups: edition/stage scope, ordinal, optional official name.
- participant_evidence: evidence overlay on the EXISTING canonical Participant key.
- group_memberships: stage/group placement of an existing Participant.

Existing Competition Season workspace-season FK becomes nullable for global editions. Existing ENG-008 linkage is preserved. Add composite unique key (id,competition_id). No canonical row update.

View: `project_gm_competition_foundation_v1`, security invoker.
Functions: `project_gm_can_read_foundation()`, stable security invoker; `project_gm_guard_foundation_structure()`, invoker trigger rejecting cyclic/backward stage progression. Additional function: `project_gm_guard_foundation_coverage()`, security invoker. One stage and two deferred accounting constraint triggers (three total). Accounting requires official count = reviewed mapping count + unresolved count at transaction completion; parent-row locking protects the coverage check. No import/save RPC.

Constraints: canonical/entity/evidence FKs; unique competition/shared-season; edition-scoped composite FKs; unique stage/group ordinal; unique stage/Club placement; unique Club/locale/alias and provider namespace/entity; paired nullable provider fields; positive tiers/ordinals; nonnegative counts; ordered season years; VerifiedFact requires verification/time; paired official/unresolved count nullability and explicit partial accounting. No new delete cascades. Catalogue writes are reviewed migration transactions, not a concurrent application editor.

Nineteen explicit indexes: source FK; ten evidence FKs; competition country; edition season; Club country; stage edition; stage parent; group-placement FK; participant-placement FK; participant Club. PK/unique constraints have additional backing indexes.

## CANONICAL DATASET

Reviewed input files: `supabase/seeds/eng013-participants.review.json`, `eng013-structure.review.json`, and `eng013-mahasarakham-identity.review.json`. The source files remain review manifests; the deterministic partial SQL is separately listed above.

| Tier | Competition / Edition | Official entries | Resolved candidate identities |
| --- | --- | ---: | ---: |
| 1 | CMP_ENG013_001 / CPS_ENG013_001 | 16 | 16 |
| 2 | CMP_ENG008_001 / CPS_ENG008_001 (reuse) | 18 | 17 |
| 3 | CMP_ENG013_003 / CPS_ENG013_003 | 69 | 69 |

Shared season proposed: FSE_ENG013_2026_27, 2026/27. Existing SEA_2026_27 stays the Police Tero workspace season. One country reference (Thailand) proposed. Seven stages/eight groups enumerated locally.

103 official observations = 102 reviewed canonical mappings + one explicitly unresolved observation. Unique Clubs in this publication: 102 (17 existing reused, 85 new). T1/T2/T3 resolved counts are 16/17/69. Mahasarakham's NULL mapping is retained locally, not inserted into participant_evidence. The old ENG-008 Mahasarakham participant remains untouched as historical reference.

IMPORTANT: After the proposed seed, the raw historical-plus-new Clubs/Participants tables each contain 103 entries. The ENG-013 reviewed layer contains 102, not 103. Raw ENG-008 membership is NOT evidence of new reconciliation completeness. The security-invoker foundation view and provider-neutral competitionCoverage contract expose official_participant_count=18, canonical_resolved_count=17, unresolved_count=1 and status Partial for T2.

Exact proposed inserts (680 rows across 16 tables): source_records3; foundation_evidence105; countries1; football_seasons1; competitions2; competition_details3; competition_seasons2; competition_edition_details3; clubs85; club_details102; club_aliases102; competition_participants85; participant_evidence102; competition_stages7; competition_groups8; group_memberships69.

Thus Competition/Edition totals are three each (one reused plus two new). The 102 Thai aliases preserve reviewed source spellings; no new English/short/sponsor alias is invented. Evidence105 = three structure/source records plus one for each resolved observation. The unresolved observation and its extra official review references remain in local manifests, as explicitly allowed. Actual provider inserts performed: ZERO.

## UNRESOLVED IDENTITY STATUS

2026/27 T2 Mahasarakham CC remains unresolved. Current official evidence: https://fathailand.org/match-results/33/226?language=en and the exact Thai League T2 announcement URL retained in eng013-participants.review.json. Prior SBT evidence: https://fathailand.org/match-results/32/208?language=en. The identifier investigation is retained in MAHASARAKHAM_IDENTITY_REVIEW_ENG_013.md. No CC alias, second Club, or mapping to CLB_ENG008_014 is created.

Future evidence-backed resolution is additive: append evidence/alias, reconcile the existing Participant key in participant_evidence, and decrement unresolved_count in one transaction. The old Participant already exists for ENG-008, so no duplicate base Participant is needed. Deferred coverage constraints reject an unbalanced operation. A hypothetical non-Mahasarakham local fixture proves this path without changing real-club identity facts. No further identity search is in ENG-013 scope.

## T3 STRUCTURE

North12 / Central12 / Northeast12 / East11 / West12 / South10 = 69. Top two per region lead to twelve future qualifiers in two six-club championship groups, then semifinal/final/third-place progression. Seven stages include two T1/T2 league stages and five T3 stages. Eight groups include six regions and two championship groups. Championship names remain NULL with ordinal identifiers. No future qualifier memberships are fabricated. Region belongs to season/stage placement, not permanent Club identity.

## CLUB IDENTITY RECONCILIATION

CLB_POLICE_TERO remains unchanged. Existing ENG-008 names/IDs remain unchanged. Source spellings are candidate aliases, not automatic fuzzy/name merges.

CLB_ENG008_014 remains the existing SBT identity. Current CC observation remains NULL. See `MAHASARAKHAM_IDENTITY_REVIEW_ENG_013.md`: public FA pages establish the names but do not expose a stable cross-season Club ID, profile or registration bridge. MSSBT is a legacy display abbreviation; current/live output uses MSK. Crest resource filenames differ across seasons/competitions and are not Club IDs. No sufficient explicit rename evidence found. No duplicate Club or silent mapping.

## SOURCE LINEAGE

Approved current Thai League T1 and T2 announcements and FA T3 council decision; exact URLs and 2026-09-07T15:05:19Z review timestamps are retained in the participant file. Observation VerifiedFact means source-name verification, not approval of an unresolved canonical mapping. Missing provider IDs remain NULL. Additional FA identity-page review is dated 2026-09-08, separately retained. API-Football is not input; no scraping/paid service/private endpoints/republication assumptions.

## ENG-008 COMPATIBILITY

No Match IDs, kickoff values, historical seeds or Club IDs rewritten. Matchday-2 source discrepancy remains documentation only.
Frozen SHA256: `9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607`.
Local PostgreSQL compares complete Player/position/Match rows before/after schema and guarded rollback; saved-export parity checks preserve the original oracles. No new live provider verification claimed.

## AUTHORIZATION / RLS

Eleven new-table SELECT policies; qualified active membership plus existing fixtures:read required. Five additive SELECT policies on canonical public reference tables (Clubs, Competitions, Competition Seasons, Participants, Sources), restricted to new catalogue-linked rows. No internal Squad/Tactics/Match-plan/depth/workspace policy is changed.

Authenticated SELECT granted on eleven tables/one view and EXECUTE on the read helper. Anonymous/PUBLIC access denied; no ordinary-user write grants or new service-role grant. No new roles, permission catalogue rows, Auth users, memberships or assignments. Public Club visibility never creates an authorized Workspace; existing membership-scoped view is untouched.

## DATA QUALITY RESULT

Official counts 16/18/69 and T3 regional sum PASS. Model/SQL duplicate, orphan, scope and lineage checks PASS. PARTIAL VERIFIED accounting PASS under the Founder amendment: globally 102 + 1 = 103; T2 17 + 1 = 18. No T2 completeness claim. The compiler rejects duplicate IDs, forced Mahasarakham resolution, orphan source/group references and incorrect observation/coverage totals. Model tests preserve alias ambiguity rejection. This is an explicitly represented reconciliation state, not a data-quality failure.

## ROLLBACK

Prepared files, neither authorized on Supabase:

1. `supabase/migrations/20260907174233_eng013_partial_verified_seed.rollback.sql`: child-first exact row-image checks against all 680 seed rows. Incoming-FK checks abort on ANY additional dependency, including cascade references. No historical source/Club/Participant is deleted. Local test proves refusal with an unexpected membership, transaction recovery, and exact baseline restoration after its removal in the isolated test only.
2. `supabase/migrations/20260907150519_eng013_competition_foundation.rollback.sql`: only after seeded rows are safely removed; refuses remaining catalogue/global-edition data, then removes ENG-013 objects/policies and restores the prior constraint state. No broad CASCADE.

Future edits or dependencies deliberately block automated rollback and require fresh scoped approval. Both directions preserve all old rows in the local PostgreSQL test.

## COST

No incremental provider spend incurred. Local tests only; no paid API/infrastructure. A future Free-plan application is not a production cost guarantee.

## PRODUCTION IMPACT

None. No provider writes, league-wide seed, Auth changes, migration execution, merge, deployment or ENG-014 work.

## COMPLETE LOCAL TEST RESULT

Final partial-publication gate, 2026-09-08:

- Vinext production build PASS.
- Conventional Next.js production build PASS.
- Standalone TypeScript PASS.
- Lint PASS.
- Node 66/66 PASS, including six ENG-013 tests.
- Python 3/3 PASS.
- Local PostgreSQL 5/5 PASS, including exact partial seed/accounting/RLS, rejection of a rerun, future additive resolution fixture, dependency-blocked rollback, and seed+schema baseline restoration.
- Desktop/mobile browser suites 3/3 PASS; existing Tactics, Match Centre and Club Context regressions retained.
- ENG-006/008 saved-export parity PASS: 30 players, 17 Matches and original 18-participant ENG-008 reference list.
- Frozen ENG-008 source/manifest unchanged. Historical rows are compared before/after the new seed and rollback.
- No production/provider validation is claimed: all SQL ran in isolated local PGlite only. No credentials required or new packages installed. Supabase changelog markdown fetch was unsupported; current official RLS documentation and local security tests were used.
- No commit or merge created; existing ENG convention preserves local work until the approved provider-validation phase completes.
- Final changed-file and client-bundle credential-pattern scans: zero matches. New-file trailing-whitespace scan: zero matches. GitHub remote remains SSH; branch remains eng-013-thai-league-data-foundation-v1 at the unchanged main baseline HEAD.

## BLOCKERS

Mahasarakham identity remains unresolved but is NOT a blocker under the Founder partial policy. Provider execution remains approval-gated. No Auth reset/user/role operation is included. Post-approval verification should check coverage and protected hashes read-only, and exercise existing authorized/no-membership/anonymous identities without creating roles or resetting credentials; any newly required credential operation needs its own authorization.

## READY FOR PROVIDER APPROVAL

YES — for the reviewed PARTIAL VERIFIED proposal, not a completeness claim. Request explicit Founder approval to apply 20260907150519_eng013_competition_foundation.sql first, then 20260907174233_eng013_partial_verified_seed.sql, only to project-gm-validation/fkfzuvuiqlvioamcnyqe. No rollback, Auth changes, role assignments, infrastructure, ingestion, deployment or merge. Explicit Founder Gate B approval is required before execution.
