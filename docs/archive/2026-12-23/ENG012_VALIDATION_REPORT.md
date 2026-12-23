# ENG-012 final validation — 7 September 2026

Branch: `eng-012-club-context-multi-club-v1`, based on approved ENG-011 main `0c6980c46a555c5cce5cae82f81518c844908d58`. No merge or production deployment. GitHub transport remains SSH.

## Provider execution

Exact approved migration `20260906184106_eng012_club_workspaces.sql` applied once to project-gm-validation (`fkfzuvuiqlvioamcnyqe`, Singapore / Free). Hosted migration version: `20260907025331`, name `eng012_club_workspaces`. No other migrations or rollback executed.

Read-only verification confirms security-invoker view, two approved metadata policies, authenticated SELECT and no anonymous SELECT. No extra role/permission catalogue changes or grants were introduced. The server-secret preflight was not given broader access to internal tables: those checks use authenticated user access.

## Real authenticated validation

Used hosted Supabase Auth/PostgreSQL with the local conventional Next.js **production runtime**, not a mock provider or new hosted deployment. Official `auth.admin.updateUserById` performed approved password-only resets for existing synthetic identities. Each token was verified through Auth, then `POST /api/auth/session` established HttpOnly SameSite Strict application cookies. Ordinary requests used the modern publishable key and user JWT; the privileged key remained only in the isolated parent process, excluded from web/browser child environments.

- One-club identity resolves Police Tero automatically, with exactly one workspace.
- Multi-club identity sees exactly Police Tero and Synthetic DEV; no-membership identity sees zero.
- Public opponents remain visible through legitimate football queries but absent from the workspace view.
- Police Tero → Synthetic DEV → Police Tero switching and reload persistence passed at 1440px and 390px.
- Squad, Player Profile, Squad Depth, Fixtures, Calendar, Competitions, Master Tactics, Match Centre and Fixture Plan surfaces exercised. Foreign Match deep link under Synthetic DEV returns unavailable rather than Police Tero data.
- Synthetic workspace has empty football/internal surfaces. No players, matches, competition, depth orders, tactics, plans or boards seeded.
- Forged preference, mismatched rendered context, foreign workspace query/RPC and anonymous database access denied.
- Only `MEM_ENG012_MULTI_DEV` was temporarily inactive, immediately invalidating the selected context. Restored active and revalidated. No other membership was deactivated.
- An editable Club A draft could not save after the active cookie switched to Club B: HTTP 403 and no mutation in either workspace.
- Final authenticated desktop/mobile passes reported **zero console/page errors and no body overflow**.

An initial browser failure exposed a genuine same-document navigation problem: assigning `/#squad` from another root hash did not guarantee a server reload. The switcher now changes the URL with history replacement and explicitly reloads the document. A local root-to-root regression verifies this behavior. Browser tests wait for a navigation response rather than merely a changed fragment. The existing neutral favicon asset is explicitly wired, with no new artwork.

Completed security proofs were retained across interrupted browser runs. When a failed isolated process had cleared its transient sessions, the browser-only continuation established a fresh session for the existing multi-club user only; it did not recreate provider data, roles, or users. All ephemeral browser contexts closed and credential references were cleared on process exit. No credential persistence, screenshots containing credentials, traces, raw errors, passwords or JWTs were written to reports.

## Final gates

| Gate | Result |
| --- | --- |
| Vinext production build | PASS |
| Next.js conventional production build | PASS |
| TypeScript / ESLint | PASS |
| Node tests, including ENG-006–012 | 60/60 PASS |
| Python tests | 3/3 PASS |
| Local PostgreSQL persistence/RLS suites ENG-010/011/012 | 3/3 PASS |
| Local browser suites ENG-010/011/012 | 3/3 PASS, desktop/mobile |
| Real Auth + database + production-runtime browser | PASS, desktop/mobile |
| Saved ENG-006 / ENG-008 exports | PASS |

## Final canonical provider verification

| Invariant | Value |
| --- | --- |
| Players / player-position rows / Unknown positions | 30 / 30 / 2 |
| Matches | 17 |
| Squad Depth charts / entries | 0 / 0 |
| Master Tactics / Fixture Plans | 0 / 0 |
| Formation slots | 66 |
| Player MD5 | f8bd398f1e23fcbd4cd3a7850eb94554 |
| Player-position MD5 | 4c6f97a51632a449df9917b47d5a4d0d |
| Match MD5 | da48b533593ad6b6d615a3bda19c2d06 |
| ENG-008 SHA-256 | 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607 |

Hashes match pre-execution baseline. Harness also compared canonical player/position/squad-membership/match/import/depth rows before/after its operations. Historical seeds/manifests unchanged.

## Retained disposable state — do not clean without approval

Exactly four metadata rows: `SRC_ENG012_DEV` (InternalData), `CLB_ENG012_DEV`, `SEA_ENG012_DEV`, `MEM_ENG012_MULTI_DEV` (active).

Exactly six temporary assignments:

| Membership | Role |
| --- | --- |
| MEM_ENG007_A_POLICE_TERO | ROLE_MATCH_PREP_READER_V1 |
| MEM_ENG008_A_POLICE_TERO | ROLE_MATCH_PREP_READER_V1 |
| MEM_ENG008_A_POLICE_TERO | ROLE_TACTICS_EDITOR_V1 |
| MEM_ENG012_MULTI_DEV | ROLE_SQUAD_READER_V1 |
| MEM_ENG012_MULTI_DEV | ROLE_MATCH_PREP_READER_V1 |
| MEM_ENG012_MULTI_DEV | ROLE_TACTICS_EDITOR_V1 |

The two pre-existing Police Tero Squad Reader assignments remain baseline data, not cleanup targets. All three existing synthetic Auth users remain. No old passwords were restored. No subjective football/internal domain records were persisted.

## Security and release limitations

No ENG-012 advisor finding identified for the new view/policies. Existing advisor notices remain unchanged: import tables intentionally deny ordinary reads; existing permission-checked SECURITY DEFINER RPCs; provider `rls_auto_enable`; leaked-password protection disabled. They were not changed outside this ticket. Reference: [function-execution advisor guidance](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) and [password-security guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

Production recovery proof and Node-major pinning gates remain unchanged. This ticket adds no login/refresh UX, season administration, ingestion, paid resources or deployment. One supported season per club is the deterministic latest cutoff/ID selection, not a user-editable season catalogue. Cleanup and merge await separate Product Owner approval.
