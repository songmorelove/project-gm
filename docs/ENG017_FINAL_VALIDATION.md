# ENG-017 hosted validation and closeout

## Scope and migration

Founder approved core and additional reference DEV validation, seven temporary assignments and exact-ID cleanup. Separate password-only reset approval covered three existing synthetic identities. Target fkfzuvuiqlvioamcnyqe only; no production, resources, ingestion, merge or ENG018.

The host applied 20260911090415_eng017_training_football_operations.sql externally. Codex read back exactly 19 aligned migration versions; no reapplication, repair or timestamp change. Stored statements match the approved local SQL after statement delimiter/whitespace normalization. Four tables have RLS, 30 constraints, three functions and security-invoker view. Ordinary authenticated direct DML is denied. Only catalogue rows are migration seeds.

## Auth and security

Official server-side auth.admin.updateUserById changed only passwords for add02668-0cdd-4509-b56c-ece413cd1799, 31b0643c-e88d-400b-a30b-bcecdae74194 and b270233f-beb8-4932-90fc-7d1776cc8805. Random plaintext lived in process memory, was discarded after login, and was never saved/logged. getUser verified identity; existing POST /api/auth/session established HttpOnly SameSite=Strict cookies. App/browser child environments excluded privileged credentials. User JWT + publishable key performed ordinary RPC reads/writes.

All other auth.users fields were compared for these three identities, excluding encrypted_password/updated_at for the approved reset and separately accounting for last_sign_in_at from the approved real login. This is NOT a claim of byte-identical Auth rows after login. Full rows for all other users and the identity fingerprint match. No email/identity change or new user. Final signOut(scope:local), cookie/context closure and parent-process exit cleared transient credential material; no password restoration.

Pre-role application/RLS denied existing members. After assignment, both domain readers could read but not save; editors saved. Anonymous/no-membership/cross-club/direct-table writes, old-tab rendered scope and tampered active preference failed closed. Source roles were removed first during approved cleanup: each reference attachment then returned 42501; Master Tactics/Opponent pages and Fixture Plan API denied protected access. Canonical Match access remains independent.

Advisor review: the two explicitly authorized authenticated definer RPC notices are intentional and covered by auth.uid/live-membership/scope/empty-search_path checks. No new anonymous ENG017 RPC access. Existing rls_auto_enable warning and leaked-password protection setting remain unchanged; no unrelated grants modified. See [anonymous definer guidance](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [authenticated definer guidance](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), and [password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Live functional results

Two sessions, six blocks, four participation records and one Travel event only; CLB_POLICE_TERO / SEA_2026_27. Linked record uses MCH_ENG008_001; second session unlinked. Player IDs PLY_000001 through PLY_000004. All synthetic InternalData, no real activity/medical/public judgement.

Create/update/reload, revision/DB authorship/time, statuses (including completed/cancelled), ordered block update/reorder, objective/type/intensity/location and optional Match passed. Known duration, block maximum, duplicate/ineligible player and atomic invalid-save rejection passed through application and RPC. All six planned/actual participation states exercised; canonical facts unchanged. No medical interpretation.

Monday–Sunday agenda has seven days, one canonical linked Match identity, sessions and Operations, and MD only for explicit dated linkage. Successful UI session/event saves and reload passed. Both 1440px desktop and 390px mobile: Calendar → Training, Match Centre → Training, Session Detail/blocks/participation, Operations, all reference destinations, reader read-only, reload; no unexpected page/console errors or overflow.

Reference fixtures: one empty-XI/bench Master Tactic, one independent empty-XI/bench Fixture Plan and one empty-evidence/empty-conclusions Opponent Report. Existing schemas require five boards/frames and 55 empty marker slots per tactic/plan, hence exactly ten boards/frames and 110 empty markers; no extra objects or new catalogue geometry. No Opponent Knowledge created. Only ID/kind/revision/title/capture-time snapshots are attached. Same owner/season, fixture Match and source permission/revision checks passed. Later updates to each source leave completed-session provenance unchanged; Training edits do not copy/change source content.

## Live PT409 evidence

Session stale parent/children: 332 ms; Operations stale: 317 ms; stale source revision: 325 ms; completed provenance conflict: 368 ms. Each returned PT409/HTTP409, zero mutation. Browser concurrent-save conflict: 715 ms, exactly one POST, retained unsaved draft, no retry loop/timeout/overwrite.

## Test-harness recovery

Initial desktop assertion treated an asynchronously loaded select-option label as visible text. Corrected harness to select the option and assert Tactic name input. No application change. Denial checks now assert each existing page's actual denial heading and Fixture Plan HTTP403 rather than expecting the same wording everywhere. No authorization assertion relaxed. Core tests were not rerun to recreate records; existing sessions/data were reused for browser/extra/denial stages.

## Cleanup and invariant evidence

Exact IDs are retained in validation/eng017-hosted-final.json; no credentials. Three source-role assignments removed first for revocation checks. Guarded transaction removed only the captured two sessions and owned children, event, report, fixture plan and owned board tree, Master and its five captured boards, plus four remaining temporary assignments. No broad CASCADE command or rollback migration. All 61 Project GM table count/sorted-JSON fingerprints exactly match the post-migration pre-validation baseline, including permanent memberships/assignments and catalogue capability. Auth/identity checks are separate as above.

Final: Training/blocks/participation/Operations 0/0/0/0; Master/Fixture Plan/Opponent Report 0/0/0; temporary assignments zero. Players30, positions30, unknown2, Matches17; ENG008 frozen SHA256 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607 unchanged; ENG013 103/102/1; seven ENG014 tables empty; ENG015/016 internal tables empty; geometry66.

## Final regressions

Vinext PASS; conventional Next.js PASS; TypeScript PASS; lint PASS; Node95/95; PostgreSQL10/10 including clean 19-migration LF replay and guarded rollback; Python3/3; local browser6/6 PASS. Credential scan: 101 files across final changes and both client outputs, zero matches. No historical migration edited; rollback excluded, no duplicate versions. Provider-connected desktop/mobile passed separately from local intercepted browser fixtures.

## Harness operation

eng017-authenticated.mjs is explicitly approval-gated, not an automatic test. First stdin line is public publishable key; secret comes only from server environment. Commands: baseline (before roles), core (once only on empty data), browser, extra, reference-denial (after approved source-role cleanup), cleanup-check, close. Never rerun core to resume a browser failure; never restart/reset credentials just to retry a check. Cleanup is exact-ID provider SQL, not automatically embedded in the script. A new future run requires authorization and fresh guards.
