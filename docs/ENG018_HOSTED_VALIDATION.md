# ENG-018 hosted validation and closeout

2026-09-12; project-gm-validation, fkfzuvuiqlvioamcnyqe, Singapore/Free DEV.
The Founder applied 20260912062717 externally exactly once. Codex verified
20 aligned ledger versions and did not apply, relabel, repair or roll back SQL.
Read-only preflight found empty ingestion state and no SRC_ENG018_DEV.
All 61 retained protected table fingerprints matched.

## System validation

Executed via SystemIngestionAdapter in isolated Node with existing injected
server configuration and explicit approval flag. No password reset, Auth
session, user, Club role, assignment, external data request or canonical DML.
Canonical names were read before constructing bounded synthetic observations.
No secret value was printed, persisted or passed as a command argument.

| Run | UUID | Result |
|---|---|---|
| R1 | 4ca43ec6-0962-40cc-9f00-05b30093bfb1 | PARTIAL: 3 MATCHED, 1 UNRESOLVED, 1 CONFLICT, 1 REJECTED |
| R2 | 450a3496-6969-41c5-bb51-624bd27a584e | Replay R1: 3 NO_CHANGE; same three quarantines |
| R3 | 92fa8367-15fc-446b-bec2-d6f0174b1483 | FAILED / EXECUTION; zero items |
| R4 | ffa5e4e1-231e-4cae-9ba3-fdbf8dde23de | Replay R3: 3 NO_CHANGE; same three quarantines |
| R5 | 823b1309-3a9d-4a70-83f1-b86abbc280cd | FAILED / LEASE_EXPIRED; zero items |
| R6 | e0a6e670-9a11-4742-b8c6-91d488975078 | SUCCEEDED / 3 NO_CHANGE |
| R7 | 3123e68b-00e4-4483-a667-0b3f53a78683 | SUCCEEDED / 2 NO_CHANGE |

Two simultaneous REST starts returned the same R1 ID with exactly one new
run and one reused response. Terminal finish was idempotent. No eighth run.
Seven runs, six distinct observations and 23 items were the complete footprint.
APPLIED=0 throughout. Health exposed counts, failure, quarantine, successful
run and replay state. Malformed input retained only the fixed rejection.

R5 naturally became eligible after its five-minute lease. Immediately before
expiry, the read-only eligibility query returned R5=1, unrelated=0.
System adapter expiry returned 1; no timestamps were edited.

## Security proof

Hosted anon and authenticated role calls to health failed SQLSTATE 42501.
Privilege inspection showed no table/view SELECT or DML and no RPC execution
for either role. Ordinary membership cannot override those missing grants.
service_role has SELECT and four RPCs, not direct DML; private hash helper
not directly executable. Three tables have RLS, view is security-invoker,
and all five functions retain empty search_path/security-definer boundaries.
This is database-role validation, not a claim of new end-user Auth login.

## Guarded cleanup

Recorded observation UUIDs:
- 07135d1e-f827-4912-8658-379e286571ba
- 3a259318-3a39-4912-b8f4-78e445382a6a
- 52f3e8ec-516a-43d9-8202-6c61dfdc48e0
- 6d8e260f-b258-45fb-bef8-71760f6d9017
- 8e619716-6209-4fec-9602-48f29a8bf07e
- c2ac0682-df43-47e3-9235-741054bc15c4

One transaction locked scoped tables, checked exact IDs/counts/source policy,
checked other source references, removed items then observations, replay
children then parents, then temporary policy/source. No CASCADE. No rollback.
Post-cleanup runs/observations/items/source/policy = 0/0/0/0/0.
Permanent schema remains. Sanitized evidence is retained here; disposable
hosted rows are deleted and are not intended to be restored.

## Canonical and security comparison

All 61 pre-existing protected table count+sorted-JSON fingerprints equal the
retained ENG-017 baseline after cleanup. Auth users, identities, RLS flags
and table grants match the fresh pre-validation fingerprints exactly.
Memberships/assignments are included in the protected table comparison.
Players30; positions30; Unknown2; Matches17; Squad30; formation slots66.
ENG-013 103 observations / 102 resolved / 1 unresolved remains unchanged.
ENG-014 foundation empty; ENG-015/016/017 internal baselines empty;
Squad Depth, Master Tactics and Fixture Plans unchanged.
ENG-008 SHA256:
9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607.

## Final engineering gates

Vinext PASS; Next.js PASS; TypeScript PASS; lint PASS; Node99/99;
PostgreSQL11/11 including full20-migration LF replay; Python3/3;
browser6/6 desktop/mobile including prior published interactions.
Migration discovery/parity and canonical saved-export regressions included.
The Python executable was not on PATH; the bundled Python interpreter passed.
No implementation defect or provider privilege workaround was required.
Final credential-pattern scan: 79 changed/client files, zero matches.
Hosted schema inspection: nine indexes, zero application triggers,
security-invoker view confirmed. All 20 local/hosted versions match exactly.
Commit identity is reported at handoff.

The retained hosted script is approval-gated and asserts empty prior run
history before starting. Do not rerun it under this consumed approval.
No scheduler, production deployment, paid source or canonical apply is enabled.
Expected incremental DEV cost zero. No new infrastructure.
