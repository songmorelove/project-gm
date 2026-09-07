# Club Context V1 — ENG-012 (VALIDATED; CLEANUP REVIEW PENDING)

Final status: approved provider migration/setup applied once and authenticated validation passed. See `ENG012_VALIDATION_REPORT.md` for final evidence and retained state. The local-gate history below is preserved for lineage.

Starting main: 0c6980c46a555c5cce5cae82f81518c844908d58. Local main and cached github/main match; the Product Owner confirms external publication. Working tree was clean. ENG-011 post-merge gates passed immediately before this ticket. No ENG-012 provider writes are authorized.

## Single-club coupling inventory (before behavior changes)

| Location | Classification | Decision |
| --- | --- | --- |
| app/squad-data.ts, fixture-data.ts; frozen seed manifests | A: legitimate reference data | Preserve facts, IDs and lineage unchanged. |
| Historical ENG-006–011 SQL and validation UUIDs | E/D: migration history/test fixtures | Preserve historical migrations; append only if needed. |
| server-application.ts Police Tero/season env defaults | C: runtime authorization coupling | Replace with verified membership-derived active context. |
| app/page.tsx competition/season defaults | C: runtime coupling | Select competition only from active scope snapshot; support no competition. |
| database adapter 30-player/17-match assertions | C: runtime coupling | Keep exact counts in parity tests, not universal runtime rules. Validate scope/identity and support empty data. |
| database adapter default privileged scope | C: hidden scope | Require explicit club/season for administrative helper. Never use it for ordinary access. |
| project-gm-client.tsx crest, name, document title, current-club highlight, home/away labels | B/C: chrome and presentation coupling | Use active workspace metadata; preserve legitimate Police Tero badge asset without inventing others. |
| layout.tsx site-wide Police Tero title | B: product branding | Separate Project GM identity from active club. |
| UI cutoff/season labels, calendar date and pre-season zero rules | B/D: approved demo defaults | Make displayed season/context explicit; preserve source-driven reference behavior and avoid fabricated second-club statistics. |
| Existing tests and browser harness fixtures | D: parity oracle | Keep Police Tero baseline assertions; add independent synthetic multi-club tests. |

## Intended boundary

Public club existence is not workspace access. Available workspaces come only from verified active Project GM memberships. Active Club + Season is an explicit, server-revalidated request context. One workspace can default; multiple workspaces require selection. A stale/tampered preference fails closed. A secure HttpOnly cookie may remember the selection but never grants permissions.

Existing routes remain; club switching performs a full navigation to discard old drafts and selection state. Mutations must carry the rendered club/season context so another tab's switch cannot redirect an old draft into a different club. Provider action and synthetic validation remain approval-gated. No league-wide ingestion, automation, production or ENG-013 work.

## Implemented local contract

`ClubWorkspaceRepository` supplies authorized metadata; `selectClubWorkspace` resolves a server-revalidated preference; `requireRenderedScope` guards old-tab Club + Season requests. Supabase adapter implementation is isolated from these provider-neutral contracts. One supported season per club is selected deterministically by canonical cutoff date and ID. A club without a season is not offered. No manual season administration or new product module is introduced.

Root Squad/Player/Depth/Fixtures/Calendar/Competition queries and `/tactics` and `/matches/[matchId]` routes share context. Empty second-club Squad/Depth/fixtures/competition render without copying Police Tero facts. Context metadata controls club labels/crest; absent crest uses initials, not a fabricated badge. Calendar derives month/year from scoped fixtures; age derives from the source season cutoff instead of a global 2026 date. The product's unauthenticated title is neutral. Static adapter remains an explicitly scoped historical parity reference.

See `MULTI_CLUB_AUTHORIZATION_ENG012.md` for session/RLS details and `ENG012_PROVIDER_ACTION_GATE.md` for exact proposed provider actions.

## Local validation — 7 September 2026

| Gate | Result |
| --- | --- |
| Vinext production build | PASS |
| Next.js 16.2.6 conventional production build (webpack) | PASS |
| Conventional TypeScript | PASS |
| ESLint | PASS, no warnings in final gate |
| Node suite | 60/60 PASS, including 5 focused ENG-012 tests and ENG-006–011 regressions |
| Python ENG-005 validation | 3/3 PASS |
| PGlite persistence/RLS | ENG-010, ENG-011 and ENG-012: 3/3 PASS |
| Browser | ENG-010, ENG-011 and ENG-012 passed; desktop 1440 and mobile 390, no body overflow/console/page errors |
| Saved provider exports | ENG-006 30-player parity; ENG-008 17-match/18-participant parity PASS |
| Credential pattern scan | Zero real-key/JWT/private-key pattern hits in app/application/tests/validation/docs/SQL and client builds |
| Git diff whitespace check | PASS; Windows LF/CRLF normalization warnings only |

The first test runs exposed obsolete source assertions (hardcoded competition query/title), a typed empty header object, the new generated browser-cache lint inclusion and a local browser port collision. Those were corrected without weakening canonical data assertions. Final builds/tests above supersede intermediate failures. Local browser HTTP/session fixtures are synthetic, not proof of live Supabase authentication; live validation is explicitly pending approval.

Canonical seed files and manifests are unchanged. Local PostgreSQL compares full player/position/match JSON before/after ENG-012; 30 players, 30 position rows, 2 Unknown positions and 17 matches remain. ENG-008 snapshot remains `9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607`. No ENG-012 provider mutation occurred, and no live provider state is newly claimed by these local tests.

At the local gate, no commit, merge, deployment, provider migration, Auth reset or synthetic setup had been performed. Subsequent approved execution is recorded in `ENG012_VALIDATION_REPORT.md`; do not rerun the migration or setup.
