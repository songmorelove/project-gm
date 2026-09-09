# ENG-014 revised schema-only provider validation

Final closeout supersedes the historical blockers below: metadata reconciliation was completed externally and independently verified against all 15 local versions. Fresh final-state equivalence passes. See ENG014_FINAL_CLOSEOUT.md; earlier execution details remain historical evidence.

Date: 9 September 2026. Target: project-gm-validation / fkfzuvuiqlvioamcnyqe / Singapore Free / non-production.

## Execution

Founder explicitly approved the revised schema-only migration. Preflight migration history contained no ENG-014 entry, and all seven proposed tables were absent. Players30, positions30 (2 unknown), Matches17 and recorded Player/position/Match fingerprints matched the approved baseline. No repair was necessary.

Applied `supabase/migrations/20260908184148_eng014_player_foundation.sql` exactly once through the migration tool. Exact local SHA-256: `8267e41cfe8626bf6338c8bcfa23942765321050737106cf61685f5c8c797646`. Hosted migration history records `20260909023458 / eng014_player_foundation`; local file version remains `20260908184148` (the service assigns its execution timestamp). Do not rerun. Historical draft comments in the SQL do not supersede the explicit Founder approval and this execution record.

No rollback, seeds, Player writes, Auth changes, role/membership changes, provider activation, runtime switch, production deployment, merge or ENG-015 work performed.

## Schema verification

Seven tables exist with RLS, total 25 indexes including constraint indexes (15 supporting indexes):

| Table | Indexes | Read policies | Authenticated SELECT | Ordinary writes |
|---|---:|---:|---|---|
| project_gm_source_identity_policies | 2 | 0 | Denied | Denied |
| project_gm_player_observations | 5 | 0 | Denied | Denied |
| project_gm_player_source_identities | 3 | 1 | Foundation predicate | Denied |
| project_gm_player_alias_evidence | 3 | 1 | Foundation predicate | Denied |
| project_gm_player_fact_evidence | 3 | 1 | Foundation predicate | Denied |
| project_gm_player_membership_evidence | 5 | 1 | Foundation predicate | Denied |
| project_gm_player_position_evidence | 4 | 1 | Foundation predicate | Denied |

All seven tables contain zero rows. `project_gm_player_sources` does not exist. The shared policy ID is an FK to `project_gm_source_records(id)`. The generic source registry was not modified.

`project_gm_player_fact_conflicts_v1` has `security_invoker=true`. `project_gm_validate_player_foundation()` is security invoker with fixed empty search_path. Four constraint triggers exist: gm14_edition_scope, gm14_observation_identity, gm14_fact_type, gm14_membership_scope. The five SELECT policies use the existing project_gm_can_read_foundation() predicate, without ordinary write grants. All anonymous table SELECT grants are absent.

Player `name` remains NOT NULL, with `CHECK(length(btrim(name)) > 0)`; no existing name is invalid. Only full_name, nationality and preferred_foot became nullable. No canonical row was created or changed. Unresolved source identity remains separate from canonical identity.

## Preservation evidence

Pre/post fingerprints use md5(jsonb_agg(full row ordered by stable key)::text), with role assignments ordered by their JSON representation:

| Dataset | Identical pre/post fingerprint |
|---|---|
| Players (30) | f8bd398f1e23fcbd4cd3a7850eb94554 |
| Player positions (30, 2 unknown) | 4c6f97a51632a449df9917b47d5a4d0d |
| Matches (17, IDs included) | da48b533593ad6b6d615a3bda19c2d06 |
| Generic sources | edaadcf919db7a503c94b6162f5b675d |
| Club memberships | 8393067a7ffd96f46aab84e6b1b5d03e |
| Role assignments | 66362bf6a6e748b8e445d06d72175cdc |

ENG-008 frozen hash remains `9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607`.
ENG-013 coverage remains T1 16/16; T2 17 resolved +1 unresolved; T3 69/69, total 103 observations/102 resolved/1 unresolved. CLB_ENG008_014 has zero new aliases, and Mahasarakham CC remains unresolved. Migration contains no DML against ENG-013 data; local complete regression also passes.

## Authorization verification and limits

Hosted checks used read-only SQL transactions with authenticated role and the existing synthetic subject IDs; no passwords/JWTs were needed or reset. This validates database policies, not a fresh browser/Auth login. Authorized existing Police Tero subject: foundation predicate true, zero new evidence rows, exactly one authorized workspace. Existing no-membership subject: predicate false, zero evidence rows, zero workspaces. Anonymous conflict-view SELECT returns expected SQLSTATE 42501. Ordinary INSERT/UPDATE/DELETE grants are absent on all seven tables; actual denied-write and nonempty-data isolation cases passed in local PostgreSQL, not by seeding hosted data.

Public reference capability does not grant staff/workspace membership. No internal UI or runtime adapter was switched. Empty hosted tables cannot alone prove filtering of populated rows; local synthetic tests provide that additional coverage.

## Tests and security

Post-application: Vinext production build PASS; conventional Next.js webpack build PASS; TypeScript PASS; full lint PASS; Node72/72 PASS (includes ENG006–ENG014 and saved-snapshot/export parity); PostgreSQL6/6 PASS; Python3/3 PASS. Focused ENG0146/6 is included in Node total. Packaged forward/rollback equality passes. Rollback exercised only in isolated local PostgreSQL, never hosted.

Credential-pattern scans of changed source/docs/migration files and both generated client bundles returned zero matches. No credential values were fetched, printed or stored during provider validation.

Security advisor: expected INFO notices for the two intentionally private ENG014 tables with RLS and no policies. Grants were not broadened to silence them. [Advisor explanation](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).
Pre-existing warnings remain for callable security-definer functions and disabled leaked-password protection; out of scope and unchanged. [Function advisor](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Final status

Closeout qualification: functional validation does not establish migration-runner or full-chain state equivalence. The read-only ledger/current-state audit is recorded in MIGRATION_CURRENT_STATE_EQUIVALENCE_ENG014.md; repair and final closeout remain blocked. No migration replay or repair has been performed.

Schema-only validation complete and ready for Founder final review. Zero new Player/source/evidence/alias/membership seeds. All withheld datasets remain withheld. No paid spending or production impact. Implementation remains on eng-014-league-wide-squad-player-data-v1; no merge or final ticket commit performed in this action.
