# ENG-015 final validation — 2026-09-10

Branch: eng-015-opponent-intelligence-v1. Base: 6ee7c94e19dd02035e7240335235f32caa25aae1.
This report supersedes the pending/live-blocked status in the earlier gate, local-validation and interruption reports; those reports are retained as historical evidence.

## Hosted database and ledger

Target project-gm-validation / fkfzuvuiqlvioamcnyqe / Singapore / Free / DEV.
The Founder externally applied 20260910011421_eng015_opponent_conflict_pt409.sql. Final live ledger agrees with all 17 local forward versions. No migration, repair, rollback or production action was executed during this final validation. Rollbacks remain outside forward discovery.

The save RPC contains three PT409 paths; hosted function body MD5 is 6e9f63095a30f5be26e37d5f3ec7bca8. SECURITY DEFINER and empty search_path remain. Both opponent tables retain RLS. No grants were broadened.

## Real authenticated validation

Official server-side updateUserById password-only resets and Auth logins succeeded for exactly the three approved existing synthetic users. Identity/email/membership were not edited. Random passwords and JWTs remained in the isolated process; verified JWTs established HttpOnly application sessions. The browser and application child process did not receive privileged credentials. Ephemeral contexts, sessions and the validation process were closed after cleanup.

Reader read/write-denial, editor read/write, no-membership, anonymous, cross-club and direct-write denial passed. Owner workspace remains distinct from the public opponent Club. Stale Club/Season context and tampered context were denied.

One synthetic knowledge document and one report were used, with one evidence record and two InternalData/analysis conclusions. Evidence-backed strengths/weaknesses, exact persistence, database authorship/time, invalid key-player/evidence and duplicate rejection passed. No public football facts were fabricated.

Knowledge/report independence passed in both directions. The report retains its source knowledge ID, revision and immutable snapshot when either document subsequently changes.

## Bounded optimistic conflicts

Actual native-fetch application path performs one POST without an automatic retry loop. The adapter maps conflict to the existing application/UI conflict state and preserves the draft.

| Conflict | Browser response ms | Direct RPC ms |
| --- | ---: | ---: |
| Source snapshot revision | 581 | 121 |
| Knowledge revision | 553 | 103 |
| Report revision | 1031 | 81 |
| Existing report immutable provenance | application rejection verified | 65 |

All direct calls returned HTTP 409 / PT409. Each measured browser save made exactly one request. Stale/invalid attempts left both documents unchanged; atomicity and revision checks remain enforced.

## Browser and regression gates

Live desktop 1440px and mobile 390px: Match Centre to Opponent Report, reload/persistence, reader boundary, no unexpected console/page errors and no body overflow PASS. Expected conflict responses are distinguished from unexpected browser errors.

Final local results:
- Vinext production build PASS.
- Conventional Next.js production build (--webpack) PASS.
- TypeScript noEmit and full ESLint PASS.
- Node 82/82 PASS, including ENG006–014 regression/parity and ENG015 conflict/migration tests.
- Local PostgreSQL/PGlite suites 8/8 PASS.
- Python 3/3 PASS.
- Local browser suites 4/4 PASS, including desktop/mobile ENG010–012 and ENG015.
- Migration discovery: 17 unique forward versions; zero rollback scripts.
- Saved-export/canonical hash regressions PASS.
- Credential-pattern scan: 82 changed/client-bundle files, zero matching files before this final documentation addition; final staged scan repeated before commit.
- git diff --check PASS (normal Windows LF/CRLF checkout notices only).

## Cleanup and invariants

Guarded cleanup removed exactly knowledge e02e1413-286e-46b7-880d-63d86570b586 (revision 3), report 460ea72c-c25f-460d-937f-fb0c877b42fd (revision 2), and the three authorized temporary role assignments. No broad cascade, rollback, Auth user deletion or catalogue deletion occurred.

Final knowledge/report/temporary-assignment counts: 0/0/0. Authenticated reads returned empty and application access was revoked after role removal. Permanent roles, permissions, tables, RPCs and RLS remain.

All 48 protected table fingerprints equal their pre-validation values. Auth identity fingerprints, unaffected-user metadata, membership and assignment fingerprints match. Only approved synthetic password/login metadata changed; old passwords were not restored.

Players 30; positions 30; unknown 2; Matches 17; Squad Depth 0/0; Master Tactics 0; Fixture Plans 0; formation slots 66. ENG013 remains 103/102/1, Mahasarakham CC unresolved. Seven ENG014 foundation tables remain empty.
ENG008 frozen SHA256: 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607.

Machine-readable evidence: ../validation/eng015-final-provider.json. Earlier before/after evidence files describe the prior interrupted attempt, not this final run.

## Delivery boundary

Implementation is ready for branch publication and Product Owner merge review. No main merge, deployment, paid provider activation, scraping, ingestion or ENG016 work is included.
