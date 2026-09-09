# ENG014 corrective provider result

Target: project-gm-validation / fkfzuvuiqlvioamcnyqe / Singapore Free / DEV. Date: 2026-09-09. This records the single explicitly approved corrective schema execution; it is not ledger-repair authorization.

## Execution evidence

Approved file: supabase/migrations/20260909130310_eng014_player_position_integrity_reconcile.sql.
Local and hosted stored SQL **raw** SHA256 both equal 3f8f9ba2030c2ff9b81d3ba4faa541717b359be2259cb062d21a37970511ea22.
Normalized SHA256 both equal 1b656b52985115dfbfe65b855023dae0030b280fa142bb5c44e22003e2c052f0.
Applied exactly once via supported apply_migration; success returned. Hosted history assigned 20260909131934 / eng014_player_position_integrity_reconcile. No reapplication or ledger repair.

Preflight: duplicate groups0, affected rows0, no corrective ledger entry and no equivalent/conflicting unique constraint. Players30, positions30, unknown2, Matches17, ENG008 hash and ENG013 103/102/1 all matched. Seven foundation tables empty.

## Integrity verification

One validated UNIQUE(player_id,position_code) constraint and one ready/valid unique backing index now exist with the approved name project_gm_player_positions_player_id_position_code_key. Normal NULLS DISTINCT semantics preserved. The approved ownership comment exists.

An explicitly scoped duplicate INSERT probe was rejected with unique_violation by that exact constraint. The attempt used an existing non-null pair and is_primary=false so the one-primary partial index could not falsely satisfy the test. The failed statement was isolated in a subtransaction and the outer validation transaction was discarded. No synthetic row persisted, and no rollback migration was invoked.

Fresh pre/post schema signatures differ only by the approved constraint and index; no RLS, policy, function, view, trigger or grant change. The constraint comment is the authorized provenance marker. All 48 compared Project GM data table counts/hashes are byte-equivalent before/after.

Membership, assignment and domain-user fingerprints are unchanged. Auth identity metadata fingerprint (IDs and updated_at only) is unchanged; no Auth operation, password/token retrieval or session reset was performed. This is not a claim to have exported or compared Auth credential contents.

Evidence snapshots are validation/eng014-correction-{pre,post}-schema.json, -data.json, and preflight/postflight.json. The full hosted migration bodies are archived in validation/migration-ledger-hosted.json.

## Final-state equivalence

Clean 15-file local replay with captured provider default grants compared against fresh hosted state:

Normalized local and hosted schema SHA256:
59b61f38bb55e59b07d9cf1c3550afe3a3df020449d866fb1af261d6fe9a3129

Logical schema differences:0. Normalized data differences:0. The raw six physical ordinal differences remain recorded, as do the two allowed applied/matched import-result differences. No other difference is hidden. Normalization requires exact approved table/snapshot IDs, allowed statuses and one row per record; other identity/hash/lineage/count fields remain compared.

Canonical Players30, positions30 (unknown2), Matches17; frozen ENG008 SHA256 remains 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607. ENG013 remains 103 observations/102 resolved/1 unresolved; seven ENG014 foundation tables remain empty.

Current-state equivalence is proven under the approved comparison policy. Historical execution for the seven missing-ledger migrations remains unavailable. See ENG014_COMPLETE_LEDGER_REPAIR_GATE.md for the separate metadata-only proposal.

## Scope

## Final local closeout checks

Serial Node suite: 76/76 PASS. Local PostgreSQL suites: 7/7 PASS, including full-chain integrity correction, packaging/discovery and ENG014 persistence/RLS regression. The final changed/untracked-file credential-pattern scan found zero matching files. No application build was repeated for this documentation/ledger closeout; no application code was changed during this continuation. Existing ENG014 work remains preserved and uncommitted.

Only the approved unique constraint/index/comment and its normal execution-history entry were added. Zero committed application/football/Auth/security data changes. No rollback migration, ledger repair, merge, deployment, infrastructure, ingestion, or ENG015 work.
