# ENG-013 provider validation — 2026-09-08

## Authorized execution

Project: project-gm-validation, fkfzuvuiqlvioamcnyqe, Singapore, approved Free plan. No infrastructure provisioned or paid service requested.

Migration history contained neither ENG-013 migration before execution. All eleven new tables and the view were absent. Canonical counts/fingerprints matched the approved baseline. Applied exactly once, schema first and seed second:

| Local file | Hosted history version | Local file SHA256 |
| --- | --- | --- |
| 20260907150519_eng013_competition_foundation.sql | 20260908140408 | 84321dafb25fb10ab95043c5956daaa19e96b7514aca30c22a6009e489e7795b |
| 20260907174233_eng013_partial_verified_seed.sql | 20260908140421 | 749a1400ce97c3b5ae5a904366e9825b98d960bf25df0e108173a72439a078b2 |

Both provider operations returned success. No retry, rollback or cleanup occurred. The integrated migration tool assigns hosted timestamps; local filenames were not renamed.

## Publication and season integrity

All 680 inserted row images were compared against the deterministic reviewed publication using read-only joins: exact match across all 16 affected tables. No seed UPDATE statements exist.

- Three competition editions, one shared 2026/27 football season, seven stages, eight groups.
- Official observations 103 = reviewed mappings 102 + unresolved 1.
- T1 16/16; T2 17 resolved plus 1 unresolved of 18; T3 69/69.
- 17 existing Clubs reused; 85 new Clubs; 102 reviewed Club details and Thai aliases.
- Three source records, 105 evidence records; verification times/classification/reference retained. Provider IDs remain NULL; no invented English aliases.
- All 102 reviewed participants join deterministically through edition to FSE_ENG013_2026_27. Composite FKs constrain stages/groups/regional placements to the same edition.
- Regional memberships: North12, Central12, Northeast12, East11, West12, South10. Both future championship groups have zero members.
- Mahasarakham CC remains unresolved in the local manifest. CLB_ENG008_014 remains Mahasarakham SBT FC with no new alias or reviewed mapping. No duplicate Mahasarakham Club was created.
- Raw historical-plus-new Clubs/Participants totals are 103; this is NOT reviewed coverage. The hosted view correctly reports T2 Partial, 18/17/1.

## Canonical preservation

Pre/post provider fingerprints match using md5(jsonb_agg(row ORDER BY stable key)::text):

| Entity | Count / fingerprint |
| --- | --- |
| Players | 30 / f8bd398f1e23fcbd4cd3a7850eb94554 |
| Player positions | 30, including 2 NULL / 4c6f97a51632a449df9917b47d5a4d0d |
| Matches | 17 / da48b533593ad6b6d615a3bda19c2d06 |
| Historical T2 participants | 8b2c31ed22057c836f31b25d77452bd3 |
| Club memberships | 8393067a7ffd96f46aab84e6b1b5d03e |
| Role assignments | 66362bf6a6e748b8e445d06d72175cdc |

Police Tero and SBT complete Club rows remain unchanged. Match fingerprint includes IDs and all columns. ENG-008 import snapshot remains `9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607`. Squad Depth 0/0, Master Tactics0, Fixture Plans0 and formation slots66 remain unchanged.

## Hosted security verification

- Eleven new tables with RLS; no unprotected Project GM tables.
- One security-invoker view; three invoker functions with fixed empty search_path; three constraint triggers; nineteen explicit supporting indexes.
- Sixteen approved SELECT policies (eleven new-table and five reference-table additions).
- All eleven tables/view grant authenticated SELECT only, with no ordinary INSERT/UPDATE/DELETE privileges; anonymous SELECT denied.
- Read-only database role-context check for existing authorized identity: 3 editions, 102 reviewed participants, exactly 1 workspace.
- Existing no-membership identity: zero editions, participants and workspaces.
- Actual anonymous SELECT returned expected SQLSTATE42501 permission denial.
- These are hosted database-role/RLS checks, not a fresh Auth login/JWT browser session. No credentials, Auth resets or users were needed. Local browser suites exercise the existing synthetic application harnesses.
- Membership/assignment fingerprints prove public Club publication did not grant internal workspace access.

Security advisor reported no ENG-013 findings. Out-of-scope findings were left unchanged: RLS-without-policy on two import-run tables; callable existing SECURITY DEFINER functions, including rls_auto_enable; leaked-password protection disabled. References: [import-table advisory](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [anonymous function advisory](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [authenticated function advisory](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). No grants were broadened to silence findings.

## Complete post-provider gate

- Vinext production build PASS; conventional Next.js production build PASS.
- Standalone TypeScript PASS; lint PASS.
- Node66/66 PASS, including ENG-006 through ENG-013 regressions.
- Python3/3 PASS.
- Isolated PostgreSQL5/5 PASS, including persistence/RLS and ENG-013 exact seed/accounting/lineage/guarded rollback tests. Rollback testing was LOCAL ONLY.
- Desktop/mobile browser3/3 PASS: Tactics, Match Centre, Club Context; harness overflow/error assertions pass.
- Saved ENG-006 export parity PASS (30 players); ENG-008 export parity PASS (17 Matches, historical18 participants).
- Changed-file and generated client-bundle credential-pattern scans: zero matches. No secret retrieval or Auth operation in this execution.

## Retained state and handoff

Successful partial verified publication remains in DEV. Final provider validation is approved and this report accompanies the ENG-013 ticket commit on eng-013-thai-league-data-foundation-v1. No cleanup, merge, deployment, ingestion or ENG-014 work. SSH remote unchanged; no history rewritten. Finalization is local documentation/security review and commit only, with no provider calls. Mahasarakham unresolved status is an approved data limitation, not a Gate B blocker. Existing advisor findings need separately scoped review, not changes within this publication.
