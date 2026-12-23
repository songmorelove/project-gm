# ENG-011 DEV validation result — 6 September 2026

## Approved execution

Target: project-gm-validation / fkfzuvuiqlvioamcnyqe, Singapore, existing Free project. Applied the exact local 20260906044555_eng011_fixture_plans.sql once using the hosted migration interface. Hosted history records 20260906102659 / eng011_fixture_plans (provider application timestamp, not a renamed local file). Preflight confirmed no ENG-011 table/history entry and empty Master Tactics. No rollback, cleanup, production deployment, new resources or paid service was used.

Three guarded, conflict-safe assignments were applied after exact membership/identity checks:

- MEM_ENG007_A_POLICE_TERO → ROLE_MATCH_PREP_READER_V1 and ROLE_TACTICS_EDITOR_V1.
- MEM_ENG008_A_POLICE_TERO → ROLE_MATCH_PREP_EDITOR_V1.

Match Prep Editor has zero tactics:write mappings. The independent Master editor role belongs only to the first synthetic identity.

## Real authenticated proof

validation/eng010/eng011-authenticated.mjs uses official server-side auth.admin.updateUserById for password-only resets of the three approved existing synthetic users. Random passwords existed only in process memory. No new users, email changes or raw auth-schema SQL. Real signInWithPassword succeeded, followed by verified POST /api/auth/session and HttpOnly SameSite=Strict cookies. Ordinary application/adapter requests used the modern publishable key and user JWT, not the admin secret.

The first preflight stopped before any reset because the admin REST role lacked formation-catalogue SELECT. The harness was narrowed to read that catalogue as the authorized reader; no grants were changed. The successful run reset each approved identity once. It is intentionally not a general repeatable seeder: do not rerun it against the retained nonempty state without a new approved validation plan.

Passed through the live application and database:

- Canonical Match → protected Match Centre; blank create/save/reload.
- Independent Master snapshot; immutable source ID/revision; planned selection starts empty.
- Fixture edits leave Master unchanged; later Master edits leave saved Fixture Plan unchanged.
- Planned XI/Bench and all five formations/boards/markers persist exactly.
- Maximum 11, duplicates, XI/Bench overlap, nonexistent/ineligible member and invalid phase assignment rejected at both application and RPC boundaries.
- Stale writes rejected; each failed write left the full saved payload unchanged, including a late-phase failure after replacement work began.
- Reader reads and cannot write; Editor reads/writes Fixture Plans but cannot write Masters.
- No-membership application denial and zero RLS rows; cross-club zero rows and RPC denial; anonymous denied.
- Real browser at 1440px and 390px: save/reload, planned selection, phases, Fixtures and Calendar navigation, reader-disabled save; no body overflow or console/page errors.

The local SQL suite additionally covers wrong Match scope, direct-write denial, Master-only shared-board isolation, concurrent-write serialization constraints and local rollback. No new other-club players were fabricated for validation.

## Retained disposable DEV state — cleanup approval required

Exactly one Master and two Fixture Plans remain, all explicitly synthetic and InternalData:

| Record | ID | Final revision |
| --- | --- | --- |
| Master source | TAC_93e844b6-2b1b-4480-9274-5da30d377b5f | 2 |
| Blank-path plan | FPL_6d23d406-84d9-44e8-bbcd-71cff1a807e3 | 4 |
| Snapshot-path plan | FPL_9c2c2033-3313-4dc2-a0ad-8dd516690281 | 2 |

Snapshot provenance remains source revision 1. Associated roster/phase/board state and the three temporary assignments remain intact. Do not delete these or run rollback without separate approval. Zero real club preparation judgement was seeded. Browser contexts were closed, server stopped, token/password references released with process exit; no claim of cryptographic memory zeroization or token revocation is made. Synthetic users remain; old passwords were not restored.

## Canonical integrity and provider capability

Hosted deterministic hashes match the prior baseline:

- Players: 30; MD5 f8bd398f1e23fcbd4cd3a7850eb94554.
- Player positions: 30, including two null positions; MD5 4c6f97a51632a449df9917b47d5a4d0d.
- Squad memberships: MD5 b0a389e70e4f89dd8091a16aa026a222.
- Matches: 17; MD5 da48b533593ad6b6d615a3bda19c2d06.
- ENG-008 SHA-256: 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607.
- Squad Depth charts/entries: 0/0. Formation catalogue: 66 unchanged.

The authenticated run compared complete canonical rows before/after. Three new RLS-enabled tables, security-invoker view and save RPC are present. ENG-006–010 facts and capability are preserved; only approved migration/catalogue/temporary validation state and synthetic passwords changed.

## Security advisors and limits

The advisor flags authenticated SECURITY DEFINER entry points, including the new save RPC. This is the deliberate bounded transaction boundary: empty search_path, explicit auth.uid and club permissions, validated scope, no anonymous EXECUTE, no direct authenticated writes. Denial paths passed live; this is not a claim that all advisor warnings vanished. See [authenticated-function advisory](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).

Unrelated provider notices remain: public rls_auto_enable execution, leaked-password protection disabled, and the two import-ledger tables with RLS/no policies. No unrelated provider security configuration was changed. Review [public-function advisory](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection), and [RLS ledger notice](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) before production.

No incremental paid resource was provisioned; bounded validation used the existing Free project. ENG-005 recovery/restore and production Node pinning gates remain unchanged. Production readiness is not asserted.

## Final gates

All final commands passed: Vinext production build; conventional Next.js 16.2.6 --webpack build; TypeScript noEmit; full lint (zero errors/warnings); Node 55/55; Python 3/3; local PostgreSQL 2/2; local browser 2/2 at desktop/mobile sizes. Node includes all ENG-006–010 regressions and eight ENG-011 tests. Saved ENG-006/008 export parity passed independently (not mislabeled live evidence). The separate authenticated hosted run passed as described above.

No product-source fix was required during hosted validation. The new isolated authenticated runner and execution documentation were added; the approved migration remains unchanged. Credential-pattern scanning passed for all 25 staged files and 39 generated client scripts, with zero findings. The admin secret was excluded from build/test/application/browser child environments. This is bounded pattern evidence, not a guarantee about every conceivable secret format. No production deployment or merge performed.
