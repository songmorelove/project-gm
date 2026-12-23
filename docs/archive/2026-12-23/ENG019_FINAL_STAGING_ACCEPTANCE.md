# ENG-019 final staging acceptance

Date: 2026-09-12. Result: PASS for the approved read-only NON-PRODUCTION smoke. This is engineering staging acceptance, not production authorization or a claim that the Founder personally completed playtesting.

## Candidate and deployment

- Founder externally verified `staging/eng019-v1-34fe008e0c68` at `91f37b6d18633f0d0c91a83ce1600901ac6f0184`. This task did not republish it.
- Render checked out and deployed that exact application SHA. Deployment `dep-daiitoh594qs738uvbh0`, service `srv-daiiedmk1f9s738bar70`, `project-gm-validation-eng019-34fe008`.
- URL: https://project-gm-validation-eng019-34fe008.onrender.com
- Build passed; Next.js startup ready; Render reports Live. Node 24.20.0, Singapore, Free, auto-deploy Off, `/login` health check, existing build/start commands preserved. No deploy loop observed.
- Added only non-secret `PROJECT_GM_PUBLIC_ORIGIN=https://project-gm-validation-eng019-34fe008.onrender.com` using Save only, followed by the approved exact-commit manual deployment. Existing six environment entries preserved. No privileged key or data-operations flag added.
- The subsequent documentation commit is NOT the deployed application SHA. No production deployment, merge, main update or V1.1 work occurred.

## Origin and session evidence

Before credentials, empty login payload with the exact public Origin returned HTTP 400, reaching payload validation. Foreign, lookalike, malformed, null and missing Origin returned 403. Spoofed forwarded-host input did not override the configured trust anchor. HTTPS login was reachable.

One official server-side password-only `auth.admin.updateUserById` reset was performed for the approved existing synthetic user `31b0643c-e88d-400b-a30b-bcecdae74194`. No other user was reset or created. Random password and session material stayed in the isolated process; no values were printed, logged, written to files or committed. The real staging login form succeeded, the returned user JWT was verified with Auth, and the application cookie was Secure, HttpOnly and SameSite Strict.

Exactly seven missing reader assignments were added to `MEM_ENG008_A_POLICE_TERO`: Tactics, Match Prep, Opponent, Scouting, Recruitment, Training and Football Operations Reader V1. No editor/admin assignment was added. Baseline Squad Reader remained.

## Hosted functional acceptance

Headless Edge exercised the actual HTTPS deployment at desktop 1440px and mobile-width 390px, height 1000px. This is responsive functional automation, not a physical-device or visual-design certification.

| Surface | Result | Evidence |
|---|---|---|
| Login / Home / Club + Season | PASS | Real login; Police Tero 2026/27; existing Squad entry; reload/deep links retained authorized context |
| Squad / Player Profile / Squad Depth | PASS | 30-player roster; PLY_000002 opened from factual depth; profile deep link at mobile width; two unknown-position facts retained; no ranked seed |
| Master Tactics | PASS | Authorized empty/draft surface and five phases load; no save performed |
| Calendar / Fixtures / Competitions | PASS | Existing season schedule and 17 matches; truthful pre-season/Unknown surfaces; no results invented |
| Match Centre / Fixture Plan | PASS | Canonical match and legacy md01 route resolve; Fixtures and Calendar links open Match Centre; unsaved plan surface; no plan created |
| Opponent Intelligence | PASS | Match Centre supplies scope; report and persistent-knowledge links open; Unknown/Insufficient Data and read-only notice; bare unscoped route safely unavailable |
| Scouting / Comparison / Recruitment | PASS | Discovery, Watchlist, comparison empty state and pipeline render; no fabricated assessment or recruitment records |
| Training / Operations | PASS | Weekly planner and recorded fixture references; Calendar shortcut and reload work; no synthetic sessions/events |
| Logout / denial | PASS | Sign-out returns `/login`, cookie absent, protected `/api/tactics` returns 401 |

All completed route inspections reported zero page/console errors and no horizontal document overflow. No unbounded loading or unauthorized loop observed. Two harness locator attempts needed correction (concatenated text versus accessible name; attempting Close after leaving the modal); these were automation targeting errors, not reproduced product failures. Successful subsequent navigation was recorded. No application code was changed to satisfy smoke.

This smoke intentionally did not exercise writes, expired-token timing, a second hosted workspace, no-membership credentials, or populated internal records. Existing ENG-019 hosted PT409 and earlier authorization evidence remain separate. Data Health remains system/operator-only, not a new UI module. Single-club context persistence is not a fresh multi-club switching claim.

## Cleanup and preservation

Guarded transaction removed exactly the seven assignments created above, checking membership identity/club/status and preserving Squad Reader. Final membership has only baseline `ROLE_SQUAD_READER_V1`. No business record was created or deleted. Browser logout passed; local Auth sign-out was requested, ephemeral browser closed and process exited with transient material cleared. This does not claim immediate provider-wide access-JWT revocation.

Final versus pre-smoke evidence:

- All 61 protected table counts/fingerprints identical, including memberships, assignments, role/permission catalogues and canonical facts.
- RLS fingerprint `bdb09be8c049a20f991f4227031f3bc3` unchanged; grants `7b3a789af484b848fff7ef0ccf483c73` unchanged.
- Other Auth users and approved user's non-password/non-login fields unchanged; identities unchanged. Full Auth fingerprint differs only within the approved reset/login qualification; password hash, updated-at and last-sign-in are excluded from the stable approved-user comparison.
- Players 30; positions 30; unknown 2; Matches 17; formation slots 66.
- ENG-008 frozen SHA256 `9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607` unchanged.
- ENG-013 editions total 103 expected observations, 102 resolved, 1 unresolved. Mahasarakham CC remains unresolved.
- Seven ENG-014 foundation tables empty; ENG-015 knowledge/reports empty; ENG-016 four record tables empty; ENG-017 sessions/blocks/participation/events empty; ENG-018 runs/items/observations zero.
- Master Tactics, Fixture Plans and shared child records empty; Squad Depth 0/0.
- Exactly 21 hosted versions match local forward migration filenames, including `20260912075038`; rollback files excluded. No migration or ledger operation performed.

## Regression evidence and remaining gates

Application source unchanged from the corrected candidate. Its recorded local gate remains: Node 105/105 (focused final route safeguards 3/3), PostgreSQL 11/11, Python 3/3, browser 7/7, Vinext/Next.js builds, conventional TypeScript and lint PASS; see ENG019_LOGIN_ORIGIN_CORRECTION.md for timing qualifications. This documentation-only closeout does not relabel those as fresh reruns. Final credential-pattern scan covered 75 changed-document/client-artifact files: zero matching files. Git diff whitespace check passed. Pattern scanning is not a penetration test.

Non-blocking candidate limitations: Free-service cold starts; deliberate session expiry/re-login; no dedicated Founder identity provisioned; incomplete licensed player/performance coverage; no Today dashboard; no new populated write smoke. Production remains gated on recovery/isolated restore, operational readiness, abuse controls, production identity/secret/runtime policy, provisioning and spending approval. The staging service remains running on Free; auto-deploy Off. Ready for ENG-019 merge review and a non-production V1.0 candidate only.
