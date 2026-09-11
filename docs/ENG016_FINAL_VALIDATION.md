# ENG-016 final hosted validation

2026-09-11 — eng-016-scouting-recruitment-v1. Implementation baseline 727e76237ead9f729fff0e75f47bbfdcb8d13f75.

## Result and execution lineage

Founder approved the exact migration, bounded validation, four temporary assignments and exact-ID cleanup. Separate approval covered password-only resets of three existing synthetic DEV identities. The host applied 20260910151204_eng016_scouting_recruitment.sql externally. Codex verified the live ledger at 18 aligned versions, did NOT reapply/repair/relabel history, then completed authenticated DEV validation and cleanup. No production deployment, provider resources, ingestion or merge.

The sandbox CLI dry-run could not authenticate (LegacyPlatformAuthRequiredError); no db push occurred through that path. Hosted migration-list evidence and repository filenames match exactly. No timestamp drift. Historical 17 SQL files unchanged; new migration retains LF; rollback remains outside discovery. Git whitespace checking flags two whitespace-only lines already present in the approved/applied ENG016 SQL; its exact approved bytes are preserved rather than rewriting applied history.

## Database

Four ENG016 tables with RLS, four functions (two permission-checked security-definer RPCs and two inaccessible helpers), four guard triggers, four SELECT policies, 22 indexes including PK/unique indexes. Constraints: 4 PK, 2 unique, 16 FK, 20 checks.
Four roles, four permissions, six mappings remain. No authenticated direct writes. Anonymous execute denied on all four functions. Empty search_path on all functions.
Migration created zero Player/scouting/recruitment seed records.

## Auth and authorization

Approved UUIDs only:
- add02668-0cdd-4509-b56c-ece413cd1799
- 31b0643c-e88d-400b-a30b-bcecdae74194
- b270233f-beb8-4932-90fc-7d1776cc8805

Used official server-side auth.admin.updateUserById with a password-only body. Random passwords existed only in process memory and were discarded after login. Supabase getUser verified each identity; POST /api/auth/session issued HttpOnly SameSite=Strict cookies. Runtime/browser processes excluded privileged environment variables. No new users or changed emails/identities/memberships. No old-password restoration.

Before temporary assignments, existing members without permissions were denied by application and RLS. After assignments, readers read but could not save; editor could save. No-membership, anonymous, foreign owner, tampered cookie and stale rendered Club/Season failed closed. Direct table writes denied.

At final cleanup, Auth clients signed out their local refresh sessions; application cookies deleted; ephemeral contexts/browser/server closed; process exited. No reusable transient credentials remain in this run.

Auth fingerprint comparison uses complete auth.users rows for all other users. For exactly the three approved users it excludes encrypted_password, corresponding updated_at and authorized login last_sign_in_at timestamps; all remaining fields match. Identity, permanent membership and assignment fingerprints independently match. These exclusions are limited to the approved reset/login operation, not broad Auth normalization.

## Functional evidence

Live application route and adapter use publishable key + real user JWT, not a service secret for ordinary reads/writes.
- Discovery returns 30/30 recorded Players with partial-coverage notice, canonical fields and explicit Unknown position. Name search and three-player comparison pass; UI exposes only supported factual filters. No complete-league claim or current-Club inference.
- Watchlist created through Player Profile → Scouting; reason/target role/review date persisted; priority/status changed; CLOSED retained the record and revision. One-per-owner/season/player creation conflict enforced. V1 retains the current closed record, not a separate watchlist event-history archive.
- Observation type/date/confidence/URL/Match linkage persisted as InternalData.
- Report strengths/risks/fit/projection/recommendation/confidence and evidence captured. Rating 3 plus null/Not observed accepted; no overall score. Editing the source observation did not change the existing report snapshot. Stale source revision rejected.
- Recruitment case linked a report snapshot. Later report update did not change the existing case snapshot. Ordered stage transitions passed through AGREED and CLOSED; invalid jumps/reopening denied. Database-authored nine-stage history, actor and timestamps verified.
- AGREED caused no Player, Squad, contract or other canonical mutation, proven by table fingerprints.
- Reader/no-membership/anonymous/cross-club/old-tab denial preserved all records.
- Desktop 1440 and mobile 390: Player Profile → Scouting, observation/report, comparison, pipeline/case, reload, Squad Depth → Scouting/Discovery; reader no Save. No unexpected page/console errors or body overflow.

All retained public Players in the current baseline belong to the same preserved Squad dataset. No foreign-club Player membership was invented to manufacture live coverage. Cross-owner denied reads/RPCs were tested live; support for scouting any canonical Player without opponent membership is verified by the RPC's canonical-ID-only eligibility check, distinct from internal owner-club authorization.

## Conflict results

Direct RPC PT409/HTTP409:
- unique watchlist creation: 397ms
- watchlist stale: 328ms
- observation stale: 337ms
- report stale: 330ms
- evidence stale: 368ms
- recruitment stale: 336ms

Browser stale report save: 644ms, exactly one request, draft retained, no overwrite/retry/timeout. Invalid report/evidence attempts left no partial state.

## Synthetic footprint and cleanup

All four stored records used PLY_000001 and an explicit ENG016 DISPOSABLE SYNTHETIC DEV / not-a-real-assessment marker. Compared PLY_000001, PLY_000002, PLY_000003 without persisting comparison metrics.
- Watchlist ed2ebf16-c436-4260-8344-1790dfd1a611, revision 3
- Observation 6397cbd8-e6c8-4839-a358-7d18869598d4, revision 2
- Report 607b0114-1c73-4fbf-8868-2cfd2945935f, revision 4
- Case d9f640c6-8808-4cfd-8b42-956c44604c20, revision 9

Exactly four assignments created then removed:
- MEM_ENG007_A_POLICE_TERO → ROLE_SCOUTING_READER_V1
- MEM_ENG007_A_POLICE_TERO → ROLE_RECRUITMENT_READER_V1
- MEM_ENG008_A_POLICE_TERO → ROLE_SCOUTING_EDITOR_V1
- MEM_ENG008_A_POLICE_TERO → ROLE_RECRUITMENT_EDITOR_V1

Cleanup transaction locked exact IDs, asserted scope/category/marker/revision and expected table counts, deleted child-reference records first, and removed only exact assignment pairs. No broad cascade or rollback. Final 0 watchlist / 0 observations / 0 reports / 0 cases / 0 temporary assignments. Permanent catalogue retained. Disposable deleted records are not restored; exact test identifiers remain as audit evidence.

## Canonical preservation

All 48 compared table fingerprints equal the post-migration/pre-validation baseline, including contracts and Squad memberships. Only migration-approved catalogue additions distinguish that baseline from ENG015.
Players30 / positions30 / unknown2 / Matches17; ENG008 frozen SHA256 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607 unchanged.
ENG013103/102/1 unchanged; ENG014 seven foundation tables empty; ENG015 knowledge/reports0/0; Master Tactics and Fixture Plans unchanged/empty; formation66. Mahasarakham CC remains unresolved.

## Security-advisor review

No ENG016 missing-RLS finding. Authenticated security-definer RPC notices are expected for the approved scoped API: both RPCs explicitly validate auth.uid(), domain permissions and Club/Season; helpers and anonymous callers cannot execute them. No grant was widened to silence an advisor.
Guidance: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable

Unrelated existing findings retained, not fixed in this ticket:
- rls_auto_enable callable by anon: https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable
- deny-by-default import/source observation tables without policies: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy
- leaked password protection disabled: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

## Final gates and files

Node89/89; PostgreSQL9/9 (all 18 migrations replayed cleanly); Python3/3; browser5/5; Vinext/Next.js/TypeScript/lint PASS. Migration discovery/parity and credential scan PASS. See work/eng016-*-hosted-final.log for local command logs (ignored).
Evidence: validation/eng016-final-provider.json; local/pre-provider evidence retained separately.
New provider harness files contain code and synthetic placeholders only, never runtime credentials. Do not rerun them without fresh explicit mutation authorization.

Changed application contracts/adapters/auth permission lists, /api/scouting, /scouting and workspace UI/CSS, small Player Profile/Squad Depth links, new forward/guarded rollback SQL, focused/browser/PostgreSQL/provider tests, discovery-count expectations, validation script and documentation. No historical migration rewritten.
Expected incremental cost: no paid provider activation or new resources; existing Free DEV only. Production release gates unchanged.
