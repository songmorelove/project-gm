# ENG014 closeout: full-chain current-state equivalence

Latest closeout status (2026-09-09): the approved additive correction has since been applied once. Fresh replay of all 15 forward migrations now matches hosted DEV: zero logical schema differences and zero normalized data differences under the approved policy. See ENG014_CORRECTION_PROVIDER_RESULT.md and ENG014_COMPLETE_LEDGER_REPAIR_GATE.md. The pre-correction report below is retained as historical evidence, not current repair readiness. No ledger repair has run.

Subsequent Founder decision: import-result variance and named-column physical ordering are accepted as non-blocking under the narrow comparison policy documented in ENG014_CORRECTIVE_INTEGRITY_PROVIDER_GATE.md. A new additive corrective migration is prepared locally for the missing unique constraint; hosted state is still unchanged. The original raw evidence and historical provenance limitations below remain preserved. This does not authorize ledger repair.

Date: 2026-09-09. Branch: eng-014-league-wide-squad-player-data-v1. Hosted target: fkfzuvuiqlvioamcnyqe, non-production. This report supersedes the earlier repair-readiness recommendation. No hosted schema/data/Auth/history write occurred.

## Method and reproducibility

Ran `node validation/eng010/audit-full-migration-chain.mjs` against a fresh in-memory PGlite PostgreSQL 17.5 database, then a separate fresh run with `--provider-defaults`. Every run discovers and executes all 14 forward files in lexical repository/version order, ENG005 through ENG014. No reordered compatibility migration, rollback script, skipped forward file or Project GM schema patch is used. Rollbacks remain outside discovery. Auth/Storage scaffolding supplies only platform prerequisites, not Project GM objects. Hosted PostgreSQL is 17.6; its Auth internals and platform ownership are not claimed to be reproduced.

`migration-state-signature.sql` captures relation type, RLS/force-RLS/options; column types/nullability/defaults/identity/generated attributes; constraints and validation/deferrability; indexes; views; function definitions/security/search_path; noninternal triggers; policy definitions; and PUBLIC/anon/authenticated/service_role table/function grants. Trigger-backed FK definitions are captured as constraints, not opaque internal trigger OIDs. Keys are explicitly text and checked for collisions. Object owners/OIDs, provider roles outside the application grantees and platform-owned Auth/Storage implementation are excluded from equivalence claims. ENG005 Storage policies are included.

JSON keys are recursively sorted; only CRLF is normalized in string definitions. Full data hashes use JSONB rows ordered under COLLATE C to avoid local/host locale ordering differences. No field or real discrepancy was removed to force a match.

## Signatures and result

| Baseline | Signature rows | SHA256 |
|---|---:|---|
| Plain local PostgreSQL privileges | 1190 | dbcaf52a60fdbd65e276a97ab60347e916c82cbe96793c89606c7cf0e9e45b94 |
| Local with captured hosted public table defaults | 1454 | 290f5a37701e26378800f81d18c76c09d9d760a6bd273d79905f961200d59ff1 |
| Hosted DEV | 1452 | bbbbacf3fc15066625f7e139e3e2cd8fca04a93920962cf281fa1c895ac4ef5c |

**Full final-state equivalence: FAIL.** Local ordered migration execution itself: PASS.

The plain-PostgreSQL comparison contains 264 grant differences. A read-only pg_default_acl capture proves hosted postgres-created public tables inherit TRUNCATE/REFERENCES/TRIGGER/MAINTAIN for anon/authenticated/service_role. Applying exactly that prerequisite to the isolated local database before the unchanged forward chain accounts for all 264 differences. Table and function grants then agree. This is environment provenance, not a new approval or security endorsement of broad default privileges; none were changed. The captured defaults and direct constraint query are in `validation/migration-state-platform.json`.

After environment alignment, eight signature differences remain:

1. Six column ordinal differences on project_gm_player_positions: local id is first; hosted id is last. Names, types, nullability and defaults match. Named-column access is equivalent; physical SELECT-star/composite ordering is not identical and is recorded, not erased.
2. Hosted lacks constraint `project_gm_player_positions_player_id_position_code_key`, definition `UNIQUE (player_id, position_code)`.
3. Hosted also lacks that constraint's unique backing index. These are two catalog entries for one substantive integrity gap.

Direct hosted pg_constraint/pg_indexes verification confirms the missing pair. Hosted retains PRIMARY KEY(id), both foreign keys, its data-status check and the one-primary-position partial unique index. Those do NOT enforce uniqueness for every non-null player/position pair. Current duplicate non-null pairs = 0, but current clean data does not substitute for future constraint enforcement.

All other compared relations, types, nullability/defaults, constraints, indexes, views, functions, triggers, RLS states, policies and environment-aligned grants match. Do not repair the ledger to conceal the missing integrity rule; no fix is authorized by this audit.

## Data comparison

48 Project GM data tables were compared by full-row count/hash. Forty-six match exactly, including Players, aliases, positions, memberships in the football Squad model, contracts, source lineage, competitions, participants, evidence, permissions and role-permission catalogues. The only two mismatches are operational import-run records:

| Table | Field | Clean replay | Hosted |
|---|---|---|---|
| project_gm_import_runs | result | applied | matched |
| project_gm_fixture_import_runs | result | applied | matched |

Direct field comparison confirms all other import-record fields match, including snapshot IDs, hashes, source commit, timestamps and expected counts. The seed files specify applied on initial insert and matched on conflict. The hosted value is compatible with that bookkeeping behavior, but does not prove the historical execution sequence. These records are preserved; no status normalization was performed.

All specifically required canonical checks PASS: Players30, positions30, unknown2, Matches17; ENG008 frozen SHA256 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607; ENG013 103/102/1; all seven ENG014 tables empty. Player/position/Match full-row fingerprints also match.

Project GM identity users, club authorization memberships and assignments were not invented in the fresh migration-only database; they are approved operational fixtures outside the SQL seed chain. Hosted membership MD5 remains 8393067a7ffd96f46aab84e6b1b5d03e and assignment MD5 remains 66362bf6a6e748b8e445d06d72175cdc. No Auth data/passwords/JWTs were read or changed. ENG005 validation run contents were not compared or modified; its schema/policies/bucket configuration were inspected.

## Older missing-ledger classification

These are current-state classifications ONLY, never historically-proven-applied claims.

| Local version | Purpose | Classification | Evidence / qualification |
|---|---|---|---|
| 202609030001 | ENG005 validation | A CURRENT-STATE EQUIVALENT | Table, constraints, RLS, owner policies, private bucket and scoped Storage policies agree; grants agree with captured platform defaults. |
| 202609040001 | ENG006 schema | C UNVERIFIED / CONFLICT | Hosted is missing the player/position pair unique constraint and index. Later legitimate changes do not remove this requirement. |
| 202609040002 | ENG006 seed | C UNVERIFIED / CONFLICT | Canonical seed facts match; strict final-row equality differs in import result only. Operational variance needs explicit acceptance, not silent rewriting. |
| 202609040003 | ENG006 compatibility | A CURRENT-STATE EQUIVALENT | id primary key and nullable position_code effects agree. Column ordinal difference documented. This does not prove the compatibility file ran. |
| 202609040004 | ENG007 authorization | B SUPERSEDED BUT SAFE | Later permission/policy/view evolution is reproduced by the full chain; final compared capability/catalogue agrees. Existing operational identities/memberships remain unchanged, not re-seeded. |
| 202609040005 | ENG008 schema | B SUPERSEDED BUT SAFE | Later metadata/competition extensions agree with final local chain; Match schema remains equivalent. |
| 202609040006 | ENG008 seed | C UNVERIFIED / CONFLICT | All football facts and snapshot match; strict final-row equality differs only in import result. |

## Repair policy and CLI outcome

Category 1: the seven ENG009–ENG014 version mismatches remain independently body-proven. ENG014 has one hosted record, local 20260908184148 versus hosted 20260909023458, normalized SHA256 f37430f3a589f67f57706ded0b0eaffa88e905604a0e797cfd7ab003bd38a29a.

Category 2: do NOT propose missing entries as accepted while full-chain equivalence fails. If the actual integrity gap is resolved under separate approval, and the explicitly documented operational/physical differences are accepted, re-run the comparison before proposing metadata-only reconciliation. Any accepted gap MUST carry this exact qualification:

> baseline accepted from verified current-state equivalence; historical execution provenance unavailable

The earlier exact CLI repair command proposal remains ON HOLD; no repair operation is recommended for execution now under the user's if-and-only-if gate. Metadata repair cannot create a missing constraint or reconcile a schema conflict.

The conditional target history remains the 14 approved local forward versions, once each, no remote-only execution timestamps. Only after a separately approved successful reconciliation should dry-run find no previously applied migration pending and later runs see genuinely future migrations only. That is not the current verified CLI state.

No live db push/dry-run was executed. There is no local linked-project marker and no configured database password/connection URL in the checked environment (presence-only checks); CLI help also encountered local telemetry-directory permission failure. No connection setup, provider login-role creation, credential recovery, include-all bypass, migration repair or migration SQL was attempted. Existing authenticated MCP SELECT access supplied the audit safely.

## Tests, scope and artifacts

Existing relocation/packaging and focused tests passed; PostgreSQL suites 6/6 passed. The new independent full forward-chain replay passes in both clean profiles and accurately reports the nonzero equivalence result. No migration files were rewritten. No application code changed in this continuation. No commit/merge/deploy or ENG015 work.

Detailed artifacts: `validation/migration-state-summary-provider-defaults.json`, `migration-state-differences-provider-defaults.json`, `migration-state-hosted.json`, `migration-state-local-provider-defaults.json`, `migration-data-differences.json`, and `migration-import-metadata-differences.json`. The previous complete ledger body/hash inventory remains in MIGRATION_LEDGER_AUDIT_ENG014.md.

**READY FOR MIGRATION-REPAIR APPROVAL: NO.** Owner direction is needed on the missing integrity constraint and explicit acceptance/treatment of import-run bookkeeping differences. Neither was modified.
