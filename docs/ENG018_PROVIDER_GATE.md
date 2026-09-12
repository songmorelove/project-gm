# ENG-018 Provider Action Gate — approved and validated

Closeout: see ENG018_HOSTED_VALIDATION.md. The text below preserves the
original proposed scope; execution and guarded cleanup are now complete.

## TARGET

project-gm-validation / fkfzuvuiqlvioamcnyqe / Singapore / Free / DEV only.
No ENG-018 hosted action has been performed. No commit or merge yet.

## DATABASE

Forward: supabase/migrations/20260912062717_eng018_ingestion_data_quality.sql.
Three new tables: project_gm_ingestion_runs, project_gm_ingestion_observations,
project_gm_ingestion_items. One security-invoker view: project_gm_ingestion_health_v1.
Five functions: project_gm_ingestion_state_hash (private helper),
project_gm_start_ingestion, project_gm_finish_ingestion,
project_gm_expire_ingestion, project_gm_ingestion_health.
Four callable system RPCs; no application routes. Five explicit indexes plus
constraint-backed indexes. Source/run/observation foreign keys, bounded input,
terminal-state checks, per-run ordinal uniqueness, source/content uniqueness,
and partial unique active source/input index. No new triggers.
Three tables have RLS enabled; no ordinary-user policies. No catalogue seeds.

## EXISTING IMPORT / SOURCE AUDIT

ENG-006 project_gm_import_runs and ENG-008 project_gm_fixture_import_runs are
frozen snapshot receipts, not general execution journals. Preserve their
applied/matched values and historical migrations.
Reuse project_gm_source_records and ENG-014 project_gm_source_identity_policies.
Registry presence alone is not approval: an eligible rights state is required.
ENG-013 foundation/participant evidence and ENG-014 Player observations,
identity mappings and field evidence remain their domain authorities.
The new observation table is a sanitized transport/quarantine journal, not
a second canonical Player or source registry.

## INGESTION RUN MODEL

Append-only terminal attempts record source/version, policy, input hash,
canonical comparison hash, trigger, replay parent, lease, status, timestamps,
fixed error and outcome counts. APPLIED is always zero under this policy.
FAILED attempts remain visible. Expired leases require explicit expiry/replay;
there is no background scheduler. Data Health reports input/processed counts.

## SOURCE ADAPTER / NORMALIZATION

Only local supplied JSON fixtures are implemented. No fetching, crawling,
paid access, undocumented endpoints or league-wide ingestion.
Maximum 100 observations and 256 KiB JSON text. Strict bounded allowlist,
trimmed strings and validated dates. Invalid input retains a fixed rejection,
not its raw payload. Retrieval timestamps are excluded; source observation
dates remain relevant. Preview fingerprints and database run hashes are
separate deterministic representations; the latter include source version
and policy and are authoritative for run deduplication.

## IDENTITY / DATA QUALITY

CLUB, PLAYER and MATCH observations use exact canonical IDs; Player provider
IDs can resolve only through existing approved ENG-014 mappings. Names alone
never resolve identity. Required fields, relationships, competing provider
IDs, duplicate observations, stale source dates and conflicting facts produce
fixed categorized diagnostics. No fuzzy merge or inferred missing facts.
Outcomes: MATCHED, NO_CHANGE, UNRESOLVED, CONFLICT, REJECTED.
Observation classification remains Unknown, not automatically Verified.

## IDEMPOTENCY / UNRESOLVED / CONFLICT

Source/content uniqueness prevents duplicate observation storage. Repeated
matched content against the same canonical comparison state is NO_CHANGE.
Quarantine retains sanitized evidence and reasons. Reviewed corrections use
a new replay attempt linked to the old one; neither history nor canonical
identity is silently rewritten. A full steward approval UI is outside V1.

## CANONICAL APPLY POLICY

MATCH-ONLY V1. Zero canonical CREATE/UPDATE operations are implemented.
Existing canonical rows are compared, never replaced. Automated promotion
requires a future separately approved policy; licensing, identity and
completeness gaps cannot be bypassed by this foundation.

## REPLAY / CONCURRENCY

Terminal attempts are immutable through RPCs. Replay requires a terminal
same-source parent. A source/input advisory lock and active unique index
deduplicate active starts. Finishing locks the run row and uses a short
bounded canonical read-lock window. Changed comparison state fails safely.
Failure is atomic; no partial item set is committed on an SQL error.
System requests have a 15-second bound and no automatic retry.
Lost responses require inspecting Data Health before a new attempt.

## DATA HEALTH

Internal CLI: node scripts/ingestion.mjs preview FILE.
System-only commands: run FILE SOURCE VERSION; replay FILE SOURCE VERSION
PRIOR_RUN; health; expire. Mutating/system commands require the explicit
PROJECT_GM_ALLOW_DATA_OPS approval flag and existing server environment.
Do not place credentials in arguments/files. Health is bounded to 50 runs
and 100 quarantined items; no primary navigation/UI change.

## AUTHORIZATION

No new roles, Club permissions, memberships or assignments. PUBLIC, anon and
authenticated cannot read/write the journal or call its RPCs. service_role
receives SELECT and four RPC execution grants, not direct table DML from
this migration. Security-definer functions use an empty search_path.
The system secret stays server-side. Workspace membership is not data-ops
authority. A dedicated restricted worker credential is a future hardening
option; no worker infrastructure is provisioned here.

## SYNTHETIC VALIDATION DATA — PROPOSED, NOT EXECUTED

Request approval for one temporary SRC_ENG018_DEV source record and one
SyntheticLocal source-identity-policy row, clearly DEV test metadata.
At most seven runs, six unique sanitized observations and 23 run items:
mixed input, identical replay, intentional failure, recovery, lease expiry,
successful subset, duplicate input. Exact canonical references:
CLB_POLICE_TERO, PLY_000001, MCH_ENG008_001. Read their current names and
home/away IDs rather than inventing facts. Unresolved/conflicting text is
explicit synthetic observation data only, never canonical data.
No new Auth users, resets, role assignments, Player evidence/mapping rows,
real external requests or canonical writes are proposed.
Validate anonymous denial; authenticated denial is locally proven. If fresh
hosted authenticated sessions are needed, request a separate narrow gate.
Request guarded cleanup of only these recorded IDs, child-first (items,
observations, child replay runs then parents, temporary policy and source).
Abort on unexpected references. Preserve sanitized validation evidence.
No broad cascade or rollback is part of provider validation.

## ENG-006–017 EFFECT

No application/UI behavior changes. Preserve 30 Players, 30 positions,
two unknown positions, 17 Matches and ENG-008 frozen hash. Preserve
ENG-013 103/102/1 and unresolved Mahasarakham CC. ENG-014 foundation remains
empty after temporary policy cleanup. No canonical/public facts seeded.
Historical migrations and receipt values remain unchanged.

## ROLLBACK

supabase/rollback/20260912062717_eng018_ingestion_data_quality.rollback.sql.
Separate approval required. Guard refuses retained journal rows; drops only
ENG-018 functions/view/tables, no cascade or canonical/source deletion.
Forward discovery is 19 baseline plus one pending migration; rollback excluded.

## COST / PRODUCTION IMPACT

Expected incremental provider cost: zero within existing DEV Free limits.
No paid source, schedule, worker, deployment or production infrastructure.
No production effect. Provider execution and cleanup remain approval-gated.

## COMPLETE LOCAL TEST RESULT

See ENG018_LOCAL_VALIDATION.md for final executed results.

## BLOCKERS / READY

Hosted behavior is not yet validated. Canonical application deliberately
disabled. Ready only for the bounded DEV provider action described above
after all local gates pass and explicit Product Owner approval.
