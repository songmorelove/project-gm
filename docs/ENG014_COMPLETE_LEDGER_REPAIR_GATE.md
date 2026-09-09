# ENG014 complete metadata-only migration-ledger repair proposal

Closeout update: this proposal was subsequently approved and executed externally by the Product Owner. Fresh provider evidence confirms the final 15-version ledger. See ENG014_FINAL_CLOSEOUT.md. The proposal and commands below are retained as history, NOT instructions to rerun repair.

PROPOSAL ONLY. Target: project-gm-validation / fkfzuvuiqlvioamcnyqe / Singapore Free DEV. No operation below has run. Full current-state equivalence now passes following the explicitly approved correction; see ENG014_CORRECTION_PROVIDER_RESULT.md. This supersedes the earlier ON HOLD recommendation without changing any historical evidence.

## Category A — body-proven version mismatches

| Purpose | Approved local version | Hosted version to retire from ledger |
|---|---|---|
| ENG009 Squad Depth | 202609050001 | 20260904191258 |
| ENG010 Master Tactics | 202609050002 | 20260905141848 |
| ENG011 Fixture Plans | 20260906044555 | 20260906102659 |
| ENG012 Club Context | 20260906184106 | 20260907025331 |
| ENG013 competition foundation | 20260907150519 | 20260908140408 |
| ENG013 partial verified seed | 20260907174233 | 20260908140421 |
| ENG014 Player foundation | 20260908184148 | 20260909023458 |
| ENG014 integrity correction | 20260909130310 | 20260909131934 |

All eight normalized SQL bodies match independently. Correction raw bodies also match byte-for-byte. Complete hashes, filenames and names are in MIGRATION_LEDGER_AUDIT_ENG014.md and validation/migration-ledger-comparison.json. Preserve the full original hosted records before retiring them; validation/migration-ledger-hosted.json archives all eight stored SQL bodies and hashes.

## Category B — baseline acceptance, not historical proof

Each of these missing-ledger migrations is proposed under this explicit qualification:

> baseline accepted from verified current-state equivalence; historical execution provenance unavailable

| Version | Purpose | Final-state evidence |
|---|---|---|
| 202609030001 | ENG005 validation | Scoped schema/policies and bucket metadata agree with platform prerequisites; operational validation-run contents are not a seed equivalence claim. |
| 202609040001 | ENG006 schema | Full-chain final schema agrees, including corrected pair uniqueness and legitimate later extensions. |
| 202609040002 | ENG006 seed | Canonical rows/lineage agree; exact approved import-status variance normalized only for comparison. |
| 202609040003 | ENG006 compatibility | id key and nullable position_code agree; physical ordering is non-blocking under approved policy. |
| 202609040004 | ENG007 authorization | Final policies, functions, roles/permissions and grants agree; approved operational identities/memberships are preserved separately, not invented as migration seeds. |
| 202609040005 | ENG008 schema | Full-chain final Match/Competition structure and later metadata changes agree. |
| 202609040006 | ENG008 seed | Canonical Matches/lineage/frozen hash agree; exact approved import-status variance normalized only for comparison. |

The corrected full chain has zero logical schema differences and zero normalized data differences. Memberships/assignments/Auth were not modified. Do not label Category B historically applied, or claim the missing hosted SQL bodies were recovered.

## Required preconditions

1. Obtain explicit approval for these exact metadata operations and Category B baseline acceptance. No new schema/data action is included.
2. Freeze concurrent migration execution. Verify all 15 local forward hashes and all eight hosted body hashes against the archive. Abort on drift or unexpected ledger entries.
3. Ensure rollback scripts stay outside forward discovery. Verify a secure supported CLI connection linked to fkfzuvuiqlvioamcnyqe; no secrets in URLs, command arguments, files or reports. Linked CLI setup/authentication may need a separate human-supported step; it is not silently assumed available from MCP access.
4. Preserve original ledger metadata/body archive and local-to-hosted mapping durably before removing execution-timestamp records.

## Exact proposed operations and order

Run only after approval from the Project GM repository using the validated CLI. These are supported migration repair operations, not migration application commands.

First insert approved local ledger versions for Category A:

```powershell
npx --offline supabase migration repair --linked --status applied 202609050001 202609050002 20260906044555 20260906184106 20260907150519 20260907174233 20260908184148 20260909130310
```

Verify these eight local-version records before continuing. Then insert Category B as an accepted current-state baseline, with the qualification above retained in the audit:

```powershell
npx --offline supabase migration repair --linked --status applied 202609030001 202609040001 202609040002 202609040003 202609040004 202609040005 202609040006
```

Verify all 15 local versions are present. Only then retire the eight old execution-timestamp history records:

```powershell
npx --offline supabase migration repair --linked --status reverted 20260904191258 20260905141848 20260906102659 20260907025331 20260908140408 20260908140421 20260909023458 20260909131934
```

Here reverted deletes a ledger row only; it does NOT run a rollback script, remove schema, delete seed data, or undo a migration. Applied inserts history without executing the SQL. [Official CLI semantics](https://supabase.com/docs/reference/cli/supabase-migration-repair).

The three commands are not atomic together. Keep migration execution frozen; after interruption inspect actual records and resume only missing metadata operations. Never run db push/migration up during intermediate duplicate-version state. No direct schema_migrations SQL repair, schema replay, reset, squash, pull, include-all bypass, or history rewriting in Git is proposed.

## Expected final history

LOCAL and REMOTE should each contain exactly these 15 versions, once each, with existing local names:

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
20260909130310
```

No remote-only execution timestamps; no rollback scripts; no old forward SQL pending. After metadata verification and unchanged schema/data/security fingerprints, inspect `supabase migration list --linked` and `supabase db push --linked --dry-run`. Expected: up-to-date/no pending migrations. That dry-run result is a prediction until repair is approved and executed; normal CLI use is not yet certified in the current unreconciled ledger state.

## Approval request

READY FOR MIGRATION-REPAIR APPROVAL: YES, for this metadata-only proposal. Execution, secure CLI connection setup if needed, and post-repair verification remain pending. No merge, production deployment, or ENG015 is included.
