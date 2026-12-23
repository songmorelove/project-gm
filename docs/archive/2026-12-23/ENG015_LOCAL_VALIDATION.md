# ENG015 local validation

Target branch: eng-015-opponent-intelligence-v1. Preflight local main/cached github main = published 6ee7c94e19dd02035e7240335235f32caa25aae1, clean before work. Preserved CLI-generated migration filename 20260909152338_eng015_opponent_intelligence.sql. No Supabase schema/data/Auth/ledger action, paid provider, ingestion or production action performed.

## Gates

- Native Windows Vinext production build PASS.
- Next.js16.2.6 --webpack production build PASS, conventional TypeScript configuration.
- TypeScript noEmit PASS; full ESLint PASS. Local ENG015 cache excluded consistently with ENG010-012 browser caches, not hiding product source.
- Node serial suite: 80/80 PASS, including four ENG015 domain/security-boundary cases, all prior ENG006-014 parity/authorization and migration discovery.
- Local PostgreSQL suites: 8/8 PASS. ENG015 test replays all16 forward files into clean disposable PGlite with platform stubs. No hosted SQL is involved. Positive snapshot/create/read/save, knowledge/report independence, stale revision, invalid evidence/Player, wrong owner, reader/no-member/anonymous denial, denied direct write, context RPC and canonical Player/position/Match preservation. Existing public Police Tero membership validates a positive key-player internal classification locally, without inserting new canonical facts. Guarded rollback refusal with retained data and successful rollback after local-only fixture cleanup are covered.
- Browser suites: 4/4 PASS (ENG010/011/012/015). ENG015 rerun PASS at1440px and390px: Match Centre→Opponent Report, blank state, observation/analysis creation, expected workspace header, save/reload, reader-only UI and409 stale-save draft retention. No body overflow; no unexpected console/page errors. Expected409 resource diagnostic is explicitly excluded, not hidden as an unexpected error. Screenshots in ignored work/eng015-1440.png and eng015-390.png inspected for layout; full live provider-connected browser validation remains approval-gated.
- Python validation:3/3 PASS.
- Changed files plus current Vinext/Next client bundles credential-pattern scan: zero matching files (72 scanned at final source scan). No token/password/secret retrieval.

## Test boundaries and corrected local issues

The initial browser Evidence selector timed out because its accessible name was not explicit; the select now has an Evidence aria-label and the scenario passes. The forward migration count is intentionally16 locally (15 approved baseline + pending ENG015); historical ENG014 test expectations were updated without changing old migration SQL or canonical snapshots. Initial lint reported JSX constructed inside a try block; data loading now occurs inside try, JSX outside. Generated browser cache lint noise is excluded using the established cache convention. No architecture workaround or provider grants were used.

Browser network responses are intercepted synthetic local fixtures: they prove UI behavior, not live Supabase Auth/session correctness. Actual SQL isolation/atomicity tests run in PostgreSQL separately. Live Auth/JWT→session→database/browser validation is explicitly pending Founder approval; no claim of hosted ENG015 persistence is made.

## Data and source boundaries

All canonical Player30/position30/unknown2/Match17 and ENG008 hash regressions remain. ENG013 remains103observations/102resolved/1unresolved. ENG014 foundation seeds remain zero. No source roster replacement, photos, new real-club judgement, ratings, percentages or automatic event inference. Canonical opponent projections are bounded and coverage-labeled. Internal evidence does not confer opponent workspace membership.

Knowledge/report content is versioned bounded JSON, not a performance-statistics database. Evidence references support later separately approved integrations; future typed event dimensions/coverage must be added before deriving metrics. Public canonical reference labels do not automatically verify arbitrary staff prose. UI manual observations remain unverified internal assessment.

No commit or merge performed at this provider gate. All local edits are preserved for review; provider execution and synthetic cleanup require explicit approval. See ENG015_PROVIDER_ACTION_GATE.md for exact scope, roles, rows and rollback.
