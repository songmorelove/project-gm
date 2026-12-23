# PIPE-03 — One-match revision rehearsal

> Latest state: the later 29 September publication committed the additional 37 identities. Validation now has 75 players / 45 linked performances, with independent reconciliation and no-change replay. See [publication closeout](PIPE03_PUBLICATION_CLOSEOUT_2026-09-29.md). The 38/8 checkpoints below are historical; do not rerun their one-time baseline imports.

## Historical checkpoint — 29 September 2026, additive writer verified

`application/public-match-enrichment-writer.server.mjs` now reloads accepted report, existing performances and canonical player inventory under the same transaction lock as publication. It inserts only newly reviewed links; it never rewrites a report or deletes existing history. Default is dry-run/ROLLBACK. No HTTP write endpoint or scheduler is enabled.

Ten focused enrichment tests passed. Live validation rehearsal also passed: actual four-row INSERT branch, default rollback, failure after the second INSERT, replay returning NO_CHANGE, and exact performance-payload reconciliation. A test-only savepoint adapter ran inside an outer transaction: four baseline rows were temporarily removed only within that uncommitted transaction, then restored by the writer. Another connection continuously saw the original eight. The outer transaction was rolled back and the final eight payloads and revision list compared equal to baseline. This is not a real committed enrichment or network-failure test.

An uncertain enrichment COMMIT carries a receipt of expected player IDs and payload hashes. Reconciliation must inspect those rows, not simply the report that already existed. It distinguishes COMMITTED, CONFLICT, PARTIAL_REVIEW_REQUIRED and NOT_OBSERVED. The latter is not proof of rollback. Never retry by issuing raw INSERTs.

Subsequent work in this session corroborated all 45 identities against TH/EN documents and same-club roster observations. The remaining 37-player proposal passed a full identity-to-performance SQL rollback rehearsal; see `PIPE03_IDENTITY_IMPORT.md`. Remaining delivery gates are persistent publication/reconciliation of that frozen proposal, canonical club/fixture crosswalk, then operational orchestration. The database still contains 38 players, one published pilot report and eight linked performances. Historical checkpoints below describe earlier states and are not current blockers.

Additional live check: hold the publication lock on connection A, invoke enrichment on B, verify PostgreSQL lock timeout 55P03, release A, and confirm B remains usable after rollback. This passed without changing the baseline. Build passed with `vinext build`. Final serial regression including the manifest and negative cases passed **271/271**; after non-mutating lint cleanup, the focused suite passed **24/24** and focused ESLint returned no errors/warnings. Independent MCP read confirmed 38 players, 17 canonical matches, one published revision, eight performances and no retained rehearsal source. RLS remains enabled on both public-match tables; anon SELECT and authenticated INSERT/UPDATE remain denied.

## Additive identity enrichment contract

Implemented `preparePublicMatchEnrichment` to address the unchanged-report gap: reviewed identities may produce additional performance rows without fabricating a report correction or duplicating a match. It requires the exact accepted report hash, revision, reader scope and verified player inventory, preserves existing rows, rejects changed football facts/identity, and embeds the enrichment review reference in new rows. Replay yields NO_CHANGE. Five focused tests pass.

The pure contract is now integrated with the trusted transaction adapter described above; no production deployment or new identity import occurred. The 37 unresolved people are not promoted by this implementation. Do not create fake report revisions to force identity updates through the correction writer.

## Canonical fixture gate — implementation checkpoint

Added pure `previewFixtureCrosswalk`: requires independently reviewed edition and exact scoped club mappings, plus a canonical match carrying the same source reference. It never turns name similarity, an existing candidate club ID, or an unlinked home/away pair into approval. Missing match, source-scope conflict, duplicate source reference and changed date are separate review outcomes. No IDs are allocated and no SQL runs. Date differences require explicit reschedule review rather than creating another fixture.

`previewPerformanceImport` additionally requires matching date, season, tournament and an edition ID. Synthetic tests cover wrong seasons, reversed teams, duplicate mappings, missing records and reschedules. This is a safety gate, NOT an approved real Pattaya/Phrae crosswalk: evidence review and persistent canonical fixture linkage remain outstanding. The 37 unresolved player selections are unchanged.

## Live writer rehearsal PASSED — 29 September 2026

The current saved credential successfully connected when passed as explicit pg client fields with the official CA and certificate verification enabled. The integration harness now passes password directly for the local-password workflow, avoiding connection-string parsing. This does not conclusively establish the cause of earlier 28P01 responses; do not attribute them to user entry alone.

Executed the actual JavaScript writer against validation successfully: identical replay, two concurrent correction rollback rehearsals, stale-revision rejection, injected failure after performance INSERTs with rollback, independent baseline preservation, and retained-revision reconciliation. All test writes rolled back. Published baseline remains one revision with eight performances. This is not a test of competing committed revisions or actual network failure during COMMIT, and scheduled publishing remains disabled.

## Historical connection checkpoint — resolved above

Local password is configured in the Git-ignored `.env.pipe03.local` (value never recorded here). Installed pinned dev dependency `pg@8.23.0`. Initial TLS verification failed with SELF_SIGNED_CERT_IN_CHAIN; using the official certificate linked from the validation dashboard resolved that error while retaining `rejectUnauthorized:true`. Certificate: `validation/supabase-prod-ca-2021.crt`, downloaded from https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt.

At that earlier checkpoint, the subsequent connection returned PostgreSQL 28P01 (invalid password); no integration SQL ran. This was subsequently resolved by the successful explicit-field connection described above. Do not ask for another password reset based on this historical entry.

## Historical integration readiness checkpoint — superseded

Added `validation/pipe03-writer-integration.mjs`: dedicated connections, validation-project allowlist and verified TLS; default writer rollback only. Exercises identical replay, two simultaneous correction dry-runs, stale rejection, a failure injected after actual INSERTs, independent unchanged-state checks and reconciliation. It does not test competing committed revisions or actual network loss during COMMIT.

Earlier execution was SKIPPED because the connection and driver were not configured. Both are now available and live tests passed as recorded above. Never put a DB password in chat, URLs in the browser, CLI arguments, client code or source control. Do not turn the public Data API into a privileged write endpoint. Connection reference: https://supabase.com/docs/guides/database/connecting-to-postgres.

Independent read-only MCP check confirms 1 revision, 1 published report and 8 performance rows. This verifies the retained pilot only, NOT execution of the JavaScript writer.

Regression triage: replaced the anonymous page's obsolete copy assertion with the stable access-denied container plus login link, preserving all no-player-data assertions. Updated the old ScheduleView/CompetitionView assertion to the actual approved Matchday snapshot component and explicit no-privileged-access check. Matchday still uses the snapshot pilot; this must not be described as the canonical live read path.

Serial broad rerun completed: 239 tests, 237 passing, two failures (old ENG008 component assertion loaded before its edit, and migration count 21 versus actual 22). The earlier parallel run's fourth failure did not reproduce serially. Migration count now explicitly includes Coaching Library while retaining duplicate-version/rollback exclusion and approved SQL-byte checks. No migration SQL was changed. Targeted reruns, rather than another complete run, validate these edits.

Final targeted rerun: ENG008 + migration discovery + anonymous rendered HTML, 10/10 passing. The separate publication/rendered-HTML run also passed 16/16. A complete post-edit 239-test rerun was not performed; no production build or UI changes were made in this checkpoint.

## Reusable correction writer implementation

### Commit acknowledgement recovery

Writer protocol coverage now includes existing-report replay, revision-2 correction, stale correction and a lost COMMIT acknowledgement. A failed COMMIT response raises `PUBLICATION_COMMIT_UNKNOWN` with source reference, revision and content hash; it does not claim rollback or automatically retry. Dispose of that connection and use `reconcilePublicMatchCommit` on a fresh trusted connection. Reconciliation checks retained history, so a committed revision remains recognized after supersession. Different content at the target revision is a conflict; absent rows mean NOT_OBSERVED, not proof of rollback. Any retry must use the same locked publication workflow.

The focused preview/revision/identity/publication/writer run passes 32 tests. These are protocol/unit tests, not live connection-failure or concurrent Postgres tests. The repository currently has no `pg` driver installed; a dedicated trusted integration connection remains necessary before enabling this writer operationally. No scheduled writes or production changes were enabled.

Broader regression run (`node --test tests/*.test.mjs`) returned 234 tests, 230 passing and 4 failing. Output includes a legacy ScheduleView markup expectation and an Access denied copy expectation; the full failure set still needs triage. Concurrent Vite test servers also reported port 24678 collisions and a Windows dependency-cache rename EPERM. This run is NOT an overall QC pass. The focused 32-test publication suite ran separately and passed; no unrelated UI was changed to satisfy old assertions.

Added `preparePublicMatchPublication` and `publishPublicMatch`. Preparation validates report, audience, current content hash, expected revision and canonical player inventory. Lost identity links require review rather than silently removing history. Commands rebuild performances/team-summary projections from the accepted revision, with no full-season claim.

Writer accepts a dedicated pg-compatible trusted connection; parameterized SQL runs under a short transaction, statement/lock timeouts and a pilot table lock. It reloads current revision and player inventory under that lock, retires the published marker, inserts the new report and all performances, then commits only when explicitly requested. Default is rollback. No browser write endpoint, credentials, auth policy change or scheduled process added.

27 tests pass across preparation, writer protocol, revision, preview and identity suites. Writer tests use a fake connection and verify rollback on mid-batch failure, explicit commit, stale rejection and parameterization; this new adapter has NOT yet run against live Postgres. Earlier live SQL revision rehearsal remains separate evidence, not proof of this adapter's integration. Next: actual database integration harness, including two competing writers, then canonical fixture crosswalk/team read path. Identical report hashes intentionally do not republish changed identity mappings; identity enrichment needs a separate reviewed workflow.

## Database-backed Profile checkpoint — 27 September 2026

Owner approved validation-only public-fact storage/access extension. Applied migration `pipe03_reviewed_public_match_read_slice` to project-gm-validation. SQL definition is preserved in `validation/pipe03-public-match-schema.sql`; remote migration history is authoritative (local migration-history synchronization remains outstanding).

Two additive tables store reviewed report revisions and player performances. They are source-scoped public-fact records, NOT newly allocated canonical fixtures. Canonical fixture/club crosswalk remains unfinished. `reader_club_id` identifies the authorized audience, not either participating team. Existing fixture/private-coaching tables and policies are unchanged. Current pilot audience uses the existing Police Tero fixtures:read permission.

Executed schema rollback rehearsal, then remote migration. Import rehearsal returned 1 report/8 performances and rolled back; independent read confirmed 0/0. Commit and identical replay each returned 1/8, with existing fixture count 17 and player count 38 unchanged. Import script: `validation/pipe03-match35-import.sql`. Thirty-seven unresolved selections remain in report evidence, not invented canonical performance rows.

`/api/player-match-history` now authorizes the existing workspace and fixtures:read action, then queries Supabase using the user's access token and publishable key. Opponent Profile no longer imports the staged match report. The reviewed roster-to-player bridge remains bundled and bounded to eight players; this is not automatic identity resolution. Loading/error/empty states do not silently fall back to snapshot statistics.

Verification:
- Authenticated browser: Kento Profile loads the database-backed 20 September Pattaya 0–3 Phrae performance.
- No-cookie API request returns 401. Authenticated DB role without identity sees zero rows. anon has no SELECT; authenticated has no INSERT/UPDATE grants.
- Synthetic revision 2 in a transaction retains 2 revisions but only 1 published report and 8 active performances. ROLLBACK independently restores original revision 1, Nong Prue Stadium and 8 rows; synthetic facts were never committed.
- 16 domain regression tests pass; vinext build passes. Typecheck retains only the three existing Cloudflare ambient-type errors.
- Security advisor reports no findings on the new tables. Existing findings remain: security-definer functions callable by clients, seven deny-by-default RLS tables, and leaked-password protection disabled. Review separately; no global security settings changed. Remediation: https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable and https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

Remaining before claiming the full milestone: canonical fixture/club crosswalk; reusable validated transactional correction writer (current correction is a rollback rehearsal only); broader automated API/authorization tests; team-summary DB read path; local migration-history synchronization; batch and scheduled ingestion. No production deployment occurred.

## Performance import preflight

Added pure `previewPerformanceImport` contract: verified player inventory AND independently reviewed fixture/club crosswalk are required before producing candidate persistence rows. Missing/mismatched mappings block the entire candidate batch. Eight linked selections and 37 unresolved selections remain separate; unused substitutes are selected but not appeared. Minutes/assists stay null. Output is deterministic and performs zero database writes.

17 focused import-preview/revision/identity tests passed. Fixture IDs in tests are explicitly synthetic and are not approved mappings. Next required work: read-only canonical fixture/club inventory and a persistence schema/transaction review. This preflight does not complete database performance ingestion or authorize schema deployment.

27 September 2026 · PARTIAL: validation identities committed; bundled Profile history QC complete. Persistent match-performance ingestion is not complete.

## Current checkpoint — authenticated Profile QC

Verified the existing authenticated application in browser: Phrae Squad → Kento profile (starter), Kaina profile (long name), Victor profile (unused substitute), and an unresolved Thai-name player (neutral empty history). Back to Squad and browser Back/Forward work. Match 35 score is Pattaya 0–3 Phrae; minutes and assists remain unknown.

Desktop 1440×900: full history visible, document 1440×900 with no page overflow. iPad landscape 1180×820: long-name profile and history visible. iPad portrait 820×1180: long-name/unused-substitute profile visible, document 820×1180 without overflow. Portrait text remains small under the previously approved scale-down layout; this is emulation, not a physical-device readability sign-off. Temporary viewport override was reset.

These checks cover the bundled one-match read slice only. The original offline boundaries below describe the initial implementation; subsequent identity import and UI entries supersede their no-UI/no-identity statements. Match-performance persistence, canonical fixture/club mapping, and scheduled refresh still remain.

## Implemented

`application/post-match-revisions.mjs` reuses the existing ingestion fingerprint utility. It does not change ENG018 ingestion/RPC policy, call its system adapter, create a second database, or allocate player IDs.

Input: reviewed local report 35, Pattaya United–Phrae United, 20 September 2026, from `round4-card-1/report.json`.

Flow: validate scoped report → apply in-memory revision → rebuild team totals and match-local player appearance views. Only active revisions contribute; old report snapshots remain in history. Identical replay is NO_CHANGE; stale expected revision or changed team identity is CONFLICT. Missing selections, unsupported event types or score/event conflict retain the previous accepted state.

Source match number is namespaced by source, season and tournament for this local experiment. Before canonical import its stability/uniqueness must be verified against a provider crosswalk. Date correction preserves this local reference. Do not reuse names as club IDs or local shirt references as Player IDs.

## Deliberate boundaries

- No persistence, database writes, network, scheduler, UI change or deployment.
- No full-season statistics claim: totals are accepted-matches-only and competition scoped.
- No canonical player updates: all canonicalPlayerId values remain null pending reviewed mappings.
- Minutes and assists remain null, not estimated or zero-filled.
- Caller reviewReference is an offline rehearsal input, not an authorization/security gate.
- Validator is limited to current published T2 event vocabulary; not ready for awarded matches, abandonment, shootouts or every disciplinary event.
- No full substitution chronology validation yet; appearances use starting selection or substitution-in evidence, not inferred minutes.
- No persistent concurrency/transaction or rollback workflow yet; in-memory history is not a tested database recovery mechanism.
- Correction, date-change and own-goal mutations in tests are explicitly synthetic and never written to staging or shown as actual football facts.

## Tests

Eight focused tests: real report projection, identical retry, scorer correction/history, stale revision and identity conflict, invalid report retaining previous state, date correction, own-goal attribution, invalid date. Run `node --test tests/post-match-revisions.test.mjs`.

Combined regression run: 76 tests passed across post-match revisions, coverage audit, fixture readiness, club mapping, match-report batch and existing ENG018 ingestion. No live database operations were exercised.

## Remaining to complete the user milestone

1. Confirm canonical fixture, club and player mappings against the existing foundations; preserve unresolved people.
2. Add chronology, source evidence binding and competition-specific validation before publication.
3. Implement a repository adapter with target approval, atomic revisions/read-model publication, correction provenance and rollback tests.
4. Connect application queries to Profile and Match Report without changing approved layout; browser-QC the same match and a correction.

This closes the first executable revision experiment, not PIPE-01 coverage, the entire PIPE-03 milestone or the production post-match pipeline.

## Match-player identity review preview

Added `scripts/preview-match-player-links.mjs`, run with Node from the repository. It reads existing local observations only, binds candidate evidence to roster/report fingerprints, and never allocates IDs or writes facts.

Actual report 35 has **45 selected players**, all with one candidate observation in their same-club, same-season, same-tournament roster. **8** match both displayed name and shirt number exactly. **0 canonical links** are certified. The other 37 require name/number evidence review; Thai/Latin names differ, and no transliteration is inferred.

Both rosters were observed 25 September, after the 20 September match. Every candidate is flagged for later observation; this is not proof of registration at match time. Even the eight exact observations are not stable person IDs. All selections remain UNRESOLVED until evidence is connected through the existing player foundation.

Tests additionally reject wrong season/tournament, ambiguous duplicate roster snapshots and automatic shirt-number linking. The 45 candidate rows are a review queue, not 45 canonical players created or matched.

Next evidence task: inspect bilingual match documents and stable provider/player or official registration evidence; then prepare reviewed observation mappings against the existing foundation. Do not connect these provisional rows to approved Profile statistics yet.

Live read-only preflight now confirms 30 canonical players and zero identity/membership evidence rows in the validation project. Foundation schema is already deployed, not just a draft. See [database preflight and write gate](PIPE_03_DATABASE_PREFLIGHT.md). No player import or schema replay performed.

Subsequent approved import: 8 identities with visually reviewed official DOB evidence are now committed in validation (38 total players); see [import record](../../PIPE03_IDENTITY_IMPORT.md). The earlier zero-links preview remains a candidate-only tool, not a current DB census. 37 selections still need identity review; performance projection has not yet been connected to these canonical IDs.
# Reviewed identity projection — 27 September 2026

## Profile read slice

Added `application/player-match-history.mjs` and opponent Profile Match history section. Eight reviewed roster entries can display match 35 result, selection status and goals; unknown minutes/assists remain dashes. Other profiles have a short empty state. The UI explicitly says one reviewed match, not season totals. This is a bundled read snapshot, not automatic database performance ingestion.

Verification: 15 focused roster/identity/history tests passed; vinext build passed. TypeScript reports only the three existing Cloudflare ambient-type errors in db/index.ts and worker/index.ts. Browser preview restored using vinext start on port 3000, but authenticated visual QC is pending: login form has empty email/password. No credentials were guessed and authentication was not bypassed.

Remaining: authenticated desktop/tablet visual and back-navigation QC; live performance persistence and scheduled ingestion. Do not call this pipeline complete.

The offline `projectPostMatch` read model now accepts explicit reviewed identity bindings. `application/reviewed-match-identities.mjs` records the eight IDs already committed by PIPE03, with match/side/shirt/name/club guards and the starting-list PDF hash. It is a validation snapshot, not a live database query or general name-matching rule.

- Match 35 projects 45 selections: eight canonical links, 37 unresolved.
- Missing evidence, changed names/clubs, duplicate selection bindings, and duplicate canonical IDs within the fixture fail closed.
- Retry and synthetic scorer correction tests rebuild performances without duplicate totals.
- Minutes/assists remain unknown; projections cover accepted matches only, never a complete season.
- No database writes, production deployment, or visible Profile change in this step.
- Next: expose a reviewed match-history read contract to Profile, then verify the rendered experience. Database performance persistence and automatic post-match scheduling remain unfinished.

