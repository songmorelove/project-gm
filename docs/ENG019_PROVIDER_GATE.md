# ENG-019 Provider Action Gate — pending approval

Update: the database action was externally executed and hosted PT409 validation/cleanup completed; see ENG019_HOSTED_PT409_VALIDATION.md. Do NOT reapply it. Hosted ledger is now21. The actions below are the historical proposal; only staging/publication/access gates remain pending.

## TARGET
Existing project-gm-validation, fkfzuvuiqlvioamcnyqe, Singapore / Free / non-production.
Existing Render validation web service recorded in ENG005: project-gm-validation-web, srv-dacofn7avr4c73fvrit0, https://project-gm-validation-web.onrender.com.
Render identifiers are historical repository evidence. Current authenticated dashboard returns Access denied; live settings/auto-deploy are unverified. See ENG019_CANDIDATE_PROVIDER_REVIEW.md for the candidate-specific plan. Do not push or deploy until resolved.

## ACTION
A. Apply ONLY supabase/migrations/20260912075038_eng019_business_conflict_pt409.sql after confirming live definitions and ledger. It is pending, not executed.
B. After approval and auto-deploy verification, publish the immutable commit containing ENG019_CANDIDATE_PROVIDER_REVIEW.md and deploy only the existing free validation web service. Its full SHA is returned in the handoff. No production replacement or new resource.
C. Verify/set candidate Node 24.20.0 and existing database-mode validation configuration over encrypted provider settings. Check names/presence without exposing values.
D. Read-only staging smoke using an approved existing Founder identity. No Auth reset/new identity/role assignment included in this gate. Founder must identify the appropriate existing access path privately.
Synthetic write acceptance requires a later exact footprint approval; this gate creates zero data.

## WHY
Complete staging HTTPS/Auth/runtime/navigation acceptance and normalize three legacy optimistic conflict SQLSTATEs to PT409, without changing the already correct HTTP409 business semantics.

## DATABASE EFFECT
No tables, indexes, constraints, roles, permissions, policies, grants or data changes.
CREATE OR REPLACE only:
- project_gm_save_master_tactic(text,text,jsonb): Tactic revision conflict, 23505 → PT409.
- project_gm_save_fixture_plan(text,text,text,jsonb): Tactic revision conflict, 23505 → PT409.
- same fixture-plan function: Source revision conflict, 23505 → PT409.
Guard requires exactly one master and two fixture substitutions; unexpected definitions abort. Ordinary unique violations are not replaced. Function ownership/security/predicates and revisions remain unchanged. One new ledger entry; 20 → 21. Historical migrations untouched. No repair/relabel.

## ENVIRONMENT EFFECT
Use SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY server-side for ordinary user-JWT adapters; database adapter mode; validation environment; production-mode HTTPS Secure cookie; NODE_VERSION 24.20.0. Verify existing service build/start settings for conventional Next.js and pin candidate commit. No administrator key introduced into ordinary application flow. Do not enable data-operation flags, cron, worker or ingestion.
Existing legacy validation-health secret configuration is not automatically removed or expanded; any change requires explicit scope confirmation.

## SECURITY / DATA EFFECT
No Auth, membership or assignment mutation. No synthetic records or canonical data changes. Preserve all 61 protected-table fingerprints, RLS/grants and 30/30/2/17, 103/102/1 baselines. Public entity != authorized workspace. Never broaden grants to bypass denied catalogue reads.

## ROLLBACK
Separate guarded supabase/rollback/20260912075038_eng019_business_conflict_pt409.rollback.sql restores only the exact three PT409 messages to23505. No deletion. Not authorized to execute by this proposal.
Application rollback: redeploy previous verified artifact/commit on the same validation service; do not delete resources or restore over database. Approval required for rollback execution.

## COST
Proposed existing Free services only, expected incremental $0 within free limits. No plan upgrades or paid services authorized. If provider indicates charges, stop. No production spending.

## PRODUCTION IMPACT
None. Production infrastructure, Sites and real private club data are outside scope. Production recovery gate remains open.

## TESTS
See ENG019_LOCAL_RESULTS.md. Local PostgreSQL covers all three PT409 paths plus rollback/reapply, canonical invariants and existing authorization. Bounded client returns409 once. No hosted validation is implied.

## BLOCKERS
Provider action approval; final candidate SHA/config verification; existing Founder identity/access selection; hosted smoke evidence. Any non-green local result must be resolved before execution. New write-validation rows/roles require exact separate scope approval.

## READY FOR FOUNDER PROVIDER APPROVAL
Proposal only. No action executed. Request explicit approval for A and, after candidate SHA/service preflight, B/C/D. V1.0 Candidate is NOT ready until staged acceptance completes.
