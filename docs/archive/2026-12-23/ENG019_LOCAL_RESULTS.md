# ENG-019 local results

Date: 2026-09-12. Branch eng-019-release-hardening-staging-v1. Uncommitted local provider-gate candidate; no merge or publication.

| Gate | Result / evidence |
|---|---|
| Node serial | PASS 102/102; work/eng019-node.log |
| PostgreSQL | PASS 11/11; work/eng019-pg.log |
| Corrective rollback/reapply | PASS 1/1; work/eng019-rollback-final.log; exact function body round-trip and canonical invariants |
| Python | PASS 3/3; work/eng019-python.log |
| Focused release/Login/SQL | PASS 5/5; work/eng019-focused-all.log |
| Browser | All 7 suites passed at desktop/mobile widths across split runs; first four in work/eng019-browser.log, final three in work/eng019-browser-remaining.log |
| TypeScript | Conventional Node configuration PASS; work/eng019-ts-conventional-final.log |
| Lint | PASS direct ESLint, excluding generated/scratch paths; work/eng019-lint-final.log |
| Vinext / Next.js | PASS including final artifact recheck; work/eng019-vinext-final.log / work/eng019-next-final.log |
| Clean dependency installation | npm ci succeeded, 672 packages; clean-copy Vinext and Next.js builds PASS; work/eng019-clean-install.log and clean build logs |
| Migration discovery / replay | 21 unique local forwards: existing20 + pendingENG019. Rollbacks excluded; LF tests pass in Node/PG suites |
| Credential pattern scan | 109 files scanned, zero matching files in changed files and client bundles; work/eng019-security-final.log |
| Provider read-only | 61 protected table fingerprints unchanged; Auth/identities/RLS/table-grant fingerprints unchanged; hosted20 versions |
| Hosted staging smoke | NOT RUN; approval required |

## Diagnostic qualifications
The combined browser invocation stalled after four successful suites while the separate clean-copy build was active; it was interrupted, not reported as a complete seven-suite run. The remaining three suites passed in isolation. This does not establish a product timeout defect. Filesystem/HMR activity from the nested scratch copy was observed, but causal attribution is not proven.

The clean copy was moved to the sibling outputs/eng019-clean-candidate to stop application TypeScript discovery of scratch source. Initial lint/TypeScript attempts that scanned it are not counted as passing. The legacy Bash lint wrapper is unavailable in this Windows shell; direct ESLint is the equivalent source gate. Raw base TypeScript also needs Cloudflare platform types; the approved conventional Node configuration passes. Clean-copy source predates the final Link-only lint adjustment; final root builds cover that adjustment.

npm reported deprecated transitive esbuild-kit packages and install-script approval warnings during clean installation; both clean production builds still passed. No package versions were upgraded to hide those warnings. CI configuration is prepared, not remotely executed this turn.

## Security / data
No hosted writes, provider deployment/configuration change, Auth reset, temporary roles or synthetic records. No production spending. Canonical 30 Players / 30 positions / 2 unknown / 17 Matches; ENG013103/102/1; ENG014 seven empty; internal validation rows remain zero. ENG008 frozen hash preserved by local parity and unchanged hosted fingerprints.

Pattern scanning is not a complete secret-history or dependency-vulnerability audit. No credentials were printed, injected into browser code, or committed. No real Auth login was performed. A formal penetration test, live HTTPS session check, load test and production recovery proof remain outside these completed local results.
