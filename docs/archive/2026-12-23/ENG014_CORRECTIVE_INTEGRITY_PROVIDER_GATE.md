# ENG014 closeout — additive player-position integrity correction

Status: LOCAL VALIDATION COMPLETE; provider execution and migration-ledger repair NOT performed. Target is project-gm-validation / fkfzuvuiqlvioamcnyqe / Singapore / Free / non-production. Founder approval requested for this corrective forward migration only.

## Duplicate preflight

Read-only hosted query groups all rows by (player_id,position_code), including null-code groups. Result: duplicate groups 0; affected rows 0; affected player IDs []; position codes []. No deduplication is needed or proposed. A fresh check must precede provider execution. The migration also rechecks non-null pair duplicates while holding its table lock, preventing a race with concurrent writes.

## Files and exact scope

- Forward: `supabase/migrations/20260909130310_eng014_player_position_integrity_reconcile.sql`, created by the installed Supabase CLI's migration-new command.
- Separate rollback: `supabase/rollback/20260909130310_eng014_player_position_integrity_reconcile.rollback.sql`.
- Forward SHA256 at packaging: `3f8f9ba2030c2ff9b81d3ba4faa541717b359be2259cb062d21a37970511ea22`.
- Rollback SHA256 at packaging: `9ce3f2041b270bd950f706b77ca83016e884d588c0a5a165dc96de9003667e24`.
- No ENG005–ENG013 forward migration is edited; all 14 preceding forward hashes still match the saved audit inventory, including ENG014 foundation.

Add only `project_gm_player_positions_player_id_position_code_key`, `UNIQUE (player_id, position_code)`, to `public.project_gm_player_positions`. PostgreSQL creates its unique backing index. No Player, position, import metadata, role, grant, RLS, Auth, or other domain row changes. No new table/view/function/RPC/catalogue entry or seed.

The transaction uses a five-second lock timeout and 30-second statement timeout, with an ACCESS EXCLUSIVE table lock. For this 30-row DEV relation the work is small, but concurrent access may briefly wait. Timeout, duplicate data, wrong existing constraint definition, or an equivalent constraint under an unexpected name aborts rather than guessing or altering data.

If the correctly named equivalent constraint already exists, the migration is a no-op and does not claim ownership. If newly created, a precise constraint comment records this corrective migration's ownership for rollback. Repeat SQL execution does not create a second constraint/index. This is SQL safety, NOT permission to rerun it or ignore migration history.

Ordinary PostgreSQL UNIQUE semantics remain: known non-null player/position duplicates are rejected; null position codes retain NULLS DISTINCT behavior. No new NOT NULL rule or fabricated position is introduced. The existing two Unknown rows remain unchanged. [PostgreSQL constraint semantics](https://www.postgresql.org/docs/17/ddl-constraints.html).

## Guarded rollback

Rollback is separately approval-gated and never discoverable as forward SQL. It only drops the exactly named, definition-checked constraint when the correction's ownership comment is present. PostgreSQL removes its backing index; RESTRICT refuses unexpected dependents. A pre-existing original constraint is protected and causes refusal. Missing corrective constraint is a no-op. No CASCADE, table drop, or data deletion occurs. Rollback restores the previous missing-integrity state, so is not a routine next step.

## Import-run status audit

| Table | Exact snapshot_id | Clean initial insert | Hosted |
|---|---|---|---|
| project_gm_import_runs | ENG006_SQUAD_PLAYER_V1 | applied | matched |
| project_gm_fixture_import_runs | ENG008_FIXTURES_COMPETITION_V1 | applied | matched |

These are operational import audit records, not canonical football facts. Both original table CHECK constraints explicitly allow applied/matched. The ENG006 and ENG008 seed SQL inserts applied and sets matched in its ON CONFLICT branch; generators preserve that behavior. Hash guards use snapshot_id and content_sha256, never result. ENG013 checks the ENG008 content hash, not this status. Repository runtime/application adapter searches found no reads or authorization branches on these import results. Ordinary session/RLS behavior is unchanged.

All other row fields match: snapshot identity, source commit, content hash, expected counts, imported_at and import_identity. Thus the only difference is an allowed audit outcome. It carries a bookkeeping distinction but no application, authorization, lineage identity, replay decision or migration-runner safety difference. Historical execution is still NOT proven from that value.

Per Founder policy, classify this as accepted operational-state variance. Do not overwrite hosted matched values. The comparison-only helper `validation/migration-equivalence-policy.mjs` normalizes result only for these two exact known snapshot IDs and only when it is applied or matched. Unknown statuses/IDs/tables fail closed; all other fields remain compared. Raw evidence is retained. Tests prove changes to a content hash still fail equivalence and the input records are not mutated.

## Physical column order

The six player-position ordinal differences are non-blocking for the existing named-column and object-field contracts. Types, names, defaults, nullability and all remaining constraints must still agree, including the corrective uniqueness rule after approved application. No table rebuild is proposed. Only ordinal on this audited relation is excluded by comparison policy; no constraints/types/defaults are normalized away. Contract/regression tests pass.

## Local validation

- Clean full chain: 15/15 forward migrations executed in repository order, no historical rewrite or compatibility reordering.
- Full PostgreSQL suites: 7/7 PASS.
- Full serial Node suite: 76/76 PASS, including ENG006–ENG014 parity/authorization tests, deterministic seed/rollback packaging, discovery and operational-variance tests.
- Focused ENG014 domain cases: 6/6 PASS within Node suite; new corrective PostgreSQL scenario PASS.
- Corrective scenario proves existing-constraint no-op, repeat execution, missing-constraint creation, non-null duplicate denial, duplicate-preflight abort, conflicting-definition abort, rollback provenance refusal, dependent-object refusal, exact guarded rollback and canonical preservation.
- Lint for changed JavaScript/audit files PASS.
- Conventional TypeScript (`tsconfig.conventional.json --noEmit`) PASS. Plain default-tsconfig invocation initially lacked Cloudflare ambient types; the documented conventional configuration excludes unused Sites scaffolding. No configuration or runtime changes were made to silence it.
- Discovery: 15 unique versions; zero rollback scripts. Existing rollback contents preserved.
- All 14 preceding forward SQL file hashes unchanged.

Canonical baseline: Players30, positions30, unknown2, Matches17, ENG013 103/102/1, seven ENG014 foundation tables empty. ENG008 frozen hash remains 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607. Full canonical-data comparisons pass with only the explicitly approved import-result normalization. Hosted still lacks the constraint/index because nothing was applied; this expected pre-execution difference is not labeled fixed.

## Expected hosted effect, cost and next gate

After explicit approval, apply ONLY the corrective migration through a supported narrowly scoped path. Do not run a broad db push while earlier ledger discrepancies remain. Record actual provider migration metadata/body hash and verify the new constraint/index, unchanged data hashes, unchanged roles/grants/RLS and zero duplicates. Do not run migration repair as part of this approval.

Expected effect: one missing unique constraint and its backing index added, with rollback-provenance comment; zero data changes. No resource provisioning, paid activation, ingestion, production work, merge, or ENG015. Expected incremental billed cost: $0 on the existing Free DEV project; tiny index storage and transient locking only, subject to existing provider limits. No production impact.

READY FOR CORRECTIVE PROVIDER APPROVAL: YES. Execution remains blocked only on explicit Founder approval. Full migration-ledger baseline acceptance remains a later, separate gate after actual hosted verification.
