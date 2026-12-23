# ENG014 migration-ledger reconciliation — proposal only

Latest closeout status (2026-09-09): this historical proposal is superseded by ENG014_COMPLETE_LEDGER_REPAIR_GATE.md. The approved correction and fresh 15-migration equivalence audit now pass. The complete replacement proposal covers eight body-proven mappings and seven explicitly qualified baseline gaps. Repair remains unexecuted and approval-gated; earlier ON HOLD findings below describe the pre-correction state.

**Superseded decision, 2026-09-09:** The subsequent full-chain current-state audit found a missing hosted unique constraint/index. All repair operations below remain documentary proposals and are ON HOLD, including Phase A. See MIGRATION_CURRENT_STATE_EQUIVALENCE_ENG014.md. No Category 2 baseline acceptance is recommended while final-state equivalence fails.

2026-09-09. Target: project-gm-validation, fkfzuvuiqlvioamcnyqe, non-production. No repair, provider SQL execution beyond SELECT, or Auth action was performed in this audit. Local PostgreSQL test databases are isolated and disposable; their tests exercise migrations/rollback only locally.

## Local hygiene completed

Moved the two ENG013 and one ENG014 rollback scripts into the existing supabase/rollback directory. Filenames and exact bytes are unchanged. Updated packaging tests and documentation. There are 14 forward migration files, 14 unique versions, and zero rollback scripts in forward discovery. Existing staged ENG014 work was preserved; no commit or merge was made.

## Preconditions before any repair

1. Obtain explicit approval for the exact ledger operations and target below. Do not treat this proposal as authorization.
2. Freeze concurrent migrations. Re-read the hosted ledger and verify all captured SQL hashes are still unchanged; archive the complete original records, not just timestamps. The existing capture is validation/migration-ledger-hosted.json.
3. Verify the CLI is linked to fkfzuvuiqlvioamcnyqe using the supported secure channel. Do not place credentials in commands.
4. Keep rollback files outside forward discovery. Verify all local forward hashes against the audit inventory.
5. Do not use db push, migration up, reset, pull, or apply_migration to repair metadata.

## Phase A: seven independently proven version mappings

The complete normalized SQL bodies match independently for every mapping in the audit. Preserve approved local versions and bodies. First mark these local versions applied using official migration repair; this writes history, not migration SQL:

```powershell
npx --offline supabase migration repair --linked --status applied 202609050001 202609050002 20260906044555 20260906184106 20260907150519 20260907174233 20260908184148
```

Verify the new ledger rows before retiring any old entry. Then mark ONLY the seven mapped execution-timestamp entries reverted:

```powershell
npx --offline supabase migration repair --linked --status reverted 20260904191258 20260905141848 20260906102659 20260907025331 20260908140408 20260908140421 20260909023458
```

Here reverted removes the history record only; it does not execute rollback SQL. The full original records must remain in the audit archive. These two commands are not atomic together: if interrupted, inspect the ledger before resuming, and do not allow normal migration execution in the interim. Exact mapping order is preserved in the audit table.

## Phase B: seven absent historical ledger entries — NOT execution-ready

These versions have no retrievable hosted SQL body: 202609030001, 202609040001, 202609040002, 202609040003, 202609040004, 202609040005, 202609040006. Their surviving schema/data evidence is documented individually in MIGRATION_LEDGER_AUDIT_ENG014.md. They are LOCAL-ONLY in ledger terms, with historical execution equivalence UNVERIFIED. Current intended results must not be confused with exact historical execution proof.

In particular, ENG006 compatibility has the same final effect as the already-revised base schema. Current structure cannot prove whether that compatibility file ran. ENG005 hosted grants have additional privileges not specified by the file; no grants were changed during this audit.

Before marking these versions applied, obtain either independent historical execution evidence or explicit acceptance of an evidence-reviewed adopted baseline, including documented later schema changes. Do not silently certify historical equivalence. Only after that separate acceptance, the minimum additional metadata operation would be:

```powershell
# CONDITIONAL ONLY — blocked pending evidence/baseline acceptance.
npx --offline supabase migration repair --linked --status applied 202609030001 202609040001 202609040002 202609040003 202609040004 202609040005 202609040006
```

No unconditional full-ledger repair is recommended while this evidence gap remains.

## Expected final migration list, conditional on both phases

Each version below must appear once in LOCAL and REMOTE, with its existing local filename/name and no remote-only execution timestamps:

```text
202609030001
202609040001
202609040002
202609040003
202609040004
202609040005
202609040006
202609050001
202609050002
20260906044555
20260906184106
20260907150519
20260907174233
20260908184148
```

Then inspect `supabase migration list --linked` and `supabase db push --linked --dry-run`. Expected result: no pending migrations, no remote-only entries and no rollback scripts. A normal push would then have no migration SQL to execute. Do not infer this result from Phase A alone: the seven earlier files would still be unrecorded. These runner commands were not executed in this audit. This proposal covers reconciliation of existing DEV, not certification of bootstrap against a fresh Supabase project.

## Canonical and security evidence

Read-only checks: Players30, positions30, unknown2, Matches17. Full-row Player/position/Match and membership/assignment fingerprints match the previously approved values. ENG008 frozen SHA256 remains 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607. ENG013 remains 103 observations / 102 resolved / 1 unresolved. All seven ENG014 tables are empty. Captured Project GM tables retain RLS. No Auth operations or credential retrieval occurred; no membership, role, schema, or data mutation occurred. No Auth-row snapshot was needed or collected.

## Tests

Focused Node/packaging/discovery: 14/14 PASS (ENG013 six, ENG014 six, discovery/relocation two). Local PostgreSQL migration/RLS/rollback suites: 6/6 PASS. ENG014 forward/draft and relocated rollback/draft equality pass. Forward discovery has zero rollback scripts. Full application builds were not rerun because no application code was changed by this audit.

## Source for metadata-only semantics

[Supabase CLI migration repair documentation](https://supabase.com/docs/reference/cli/supabase-migration-repair) specifies that applied inserts a ledger record and reverted deletes one; no migration SQL executes. A repair updates metadata, so it remains a provider write requiring approval. No SQL rollback or schema/data repair is proposed.

## Decision

Ready for approval of Phase A's seven proven metadata mappings only. NOT ready for unconditional complete-ledger repair or routine db push until the seven absent entries have an accepted evidence-backed baseline. ENG014 itself has one hosted history application and normalized SHA256 f37430f3a589f67f57706ded0b0eaffa88e905604a0e797cfd7ab003bd38a29a.
