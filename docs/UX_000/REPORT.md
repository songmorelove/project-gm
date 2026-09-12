# UX-000 — obvious UX cleanup / consistency pass

## Scope and evidence

Local presentation/interaction changes originally prepared on the V1 main working tree, based on `docs/UX_RECON/UX_RECON_REPORT.md` and its 36 staging screenshots. Baseline: `e17a75c7c8d91886025769a5f1ed0368b53e6cb0`. Subsequently approved for packaging on `ux-000-obvious-cleanup`, not for main merge or deployment. See `PREVIEW_PLAN.md`. Earlier UX_RECON evidence is preserved locally and excluded from Git along with raw UX-000 before/after PNGs; the report and index are versioned.

Before images are copies of the accepted-staging reconnaissance. After images are actual components rendered in an isolated local Vite/Edge fixture at 1440 × 1000 and 390 × 1000. They are NOT evidence of a deployed change or a new authenticated staging test. Static canonical data is only the local parity fixture. API responses are intercepted locally; no hosted credentials or Founder account is used. Image substitution is confined to the existing local test harness.

## Changes

- Shared authenticated shell: existing 252px sidebar dimension, charcoal/burgundy palette, font stack and navigation vocabulary reused. Primary navigation persists on direct modules; legacy navigation renders only when that component is used outside the shared shell. One Club/Season selector and Sign out remain. Existing full-document route navigation and server revalidation remain unchanged. Opponent and Match Centre retain contextual access through Fixtures.
- Page hierarchy: explicit Squad heading; stronger common direct-module headings; Scouting and Training headers precede secondary navigation; selected Scouting tabs have a visible active state. Contextual Match Centre links are separated into a wrapping navigation group. The detailed tactical-vs-planned-squad explanation is retained in disclosure text.
- Reader affordances: fixed the null/Unknown Squad Depth group accidentally matching the inactive editing position. Readers see no reorder arrows. Tactics readers no longer see New, Cancel, Save or active/default edit controls; instructions describe browsing rather than dragging. Phase browsing and saved tactic selection remain available. Existing mutation checks are unchanged.
- Login: bounded white fields, visible focus, filled primary button, disabled/loading state styling and unchanged expiry/error copy. Existing submit handler is untouched.
- Scouting Discovery: compact table with Player/ID, position and factual status, nationality, foot, internal watchlist state and comparison selection. Existing filter predicate, canonical fields and maximum-three selection are unchanged. Comparison adds a local remove control; it does not mutate a stored record.
- Empty sections: Opponent analysis and Recruitment stages use a compact two-column desktop / one-column mobile layout. Section headings and permission checks remain. No empty section is represented as a positive finding.
- Status vocabulary: `Unknown` remains missing canonical information; `No internal records` describes absent internal records; `Not observed` remains an absent assessment; `Insufficient evidence` describes unsupported opponent analysis. Existing verified-data/zero-state explanations remain. No domain enum, stored value or evidence classification changed. Existing date formats were retained rather than introducing a broad date refactor.
- Mobile: wrapping primary/secondary navigation and tactical phases; Profile context links wrap; Fixtures use readable stacked rows with selected-detail scrolling and a Back to fixture list control. Calendar and wide data tables retain deliberate inner horizontal scrolling. No pitch coordinates or tactical geometry changed.
- Full-height page background removes the dark remainder on short pages. Error, not-found and entry access-denied surfaces receive consistent spacing/action styling; existing safe messages and fail-closed behavior remain.

## Validation results

| Gate | Result |
| --- | --- |
| Vinext production build | PASS, final application changes |
| Conventional Next.js production build (`--webpack`) | PASS, final application changes |
| TypeScript (`-p tsconfig.conventional.json`) | PASS |
| ESLint with documented dist/.next/work exclusions | PASS; one pre-existing unused-disable warning in Club workspace |
| Node serial suite | 105/105 PASS |
| Local PostgreSQL persistence/RLS/replay suites | 11/11 PASS |
| Python validation suite | 3/3 PASS |
| Existing browser suites | All seven passed; ENG-011 rerun after updating the obsolete disabled-Save assertion to hidden-Save |
| UX-000 desktop/mobile browser suite | PASS: one primary nav, reader Depth/Tactics, 30 Discovery rows, max-three comparison, removal, route surfaces, zero business writes |
| Credential-pattern scan | Zero matching files in changed files and both client bundles |

Commands follow the ENG019 Windows runbook: `node node_modules/vinext/dist/cli.js build`, `node node_modules/next/dist/bin/next build --webpack`, `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.conventional.json`, ESLint excluding generated directories, `node --test --test-concurrency=1 tests/*.test.mjs`, local PostgreSQL and browser suites in `validation/eng010`, bundled Python unittest discovery, and `node scripts/eng017-credential-scan.mjs`.

The initial raw base-tsconfig invocation failed on the known missing Cloudflare-generated types; it is not the documented conventional-runtime gate. The initial lint invocation included generated work caches; rerun used the documented exclusions. The new fixture initially used an incorrect Competition selector and a nonexistent Match property; both fixture defects were corrected. The only existing browser assertion failure was the intentional reader Save affordance change; editor save/cancel/snapshot tests remain intact and passed.

Existing browser suites additionally exercise Tactics placement/formation/reload, Fixture planned squad, Scouting watchlist/observation/report/case saves, Training blocks/participation/operations, stale-write draft retention and Club switching. These are local synthetic checks, not hosted writes. Expected HTTP409 tests remain expected conflict responses, not unexpected browser errors.

## Baseline preservation

Preview-preparation revalidation (13 September 2026): fresh Vinext and Next.js builds, conventional TypeScript, lint (zero errors / one existing unused-disable warning), Node 105/105, PostgreSQL 11/11, Python 3/3 and the complete serial browser run 8/8 all PASS. The browser total includes seven existing suites plus UX-000 at desktop/mobile widths. Fresh credential-pattern scan: 93 changed/document/client-artifact files, zero matching files. Staged whitespace check passed. No application implementation was changed during preview packaging. Raw 81 PNGs (11,266,311 bytes) remain local and Git-ignored, not committed.

Application contracts, adapters, API/auth handlers, permissions, database definitions, migrations and canonical data files are not changed. Node parity and clean local replay preserve 30 Players, 30 position rows / 2 Unknown positions, 17 Matches, frozen ENG-008 data, ENG-013 103/102/1 coverage and the empty ENG-014 foundation. No provider connection was used, so this report makes no new live-provider fingerprint claim. Founder-created records and access are untouched.

## Remaining limits / follow-up observations

- The earlier staging reconnaissance recorded one startup console/page event without its message. It did not reproduce in the local UX suite (zero console/page errors). Its hosted cause remains unverified; no fresh Auth reset or provider access was attempted.
- Local 390px testing is a browser viewport check, not a physical touch-device test. Calendar, Squad and Discovery intentionally retain inner scrolling for dense tables.
- Navigation width, palette, typography family, pitch design and overall creative direction remain deferred to Founder design review. This is not a new design system.
- No new dashboard, automatic analysis, data enrichment, ingestion, workflow or permission was introduced. No next UX ticket or V1.1 work began.
- Preview preparation packages these changes on a dedicated branch. They are not deployed. Founder review should use the screenshot index/local build until the separate preview is approved and deployed; the accepted staging URL must remain unchanged.

## Files

Presentation: `app/club-workspace.tsx`, `app/layout.tsx`, `app/ux-cleanup.css`, `app/page.tsx`, `app/login/page.tsx`, `app/error.tsx`, `app/not-found.tsx`, `app/project-gm-client.tsx`, `app/squad-depth.tsx`, `app/tactics.tsx`, `app/match-centre.tsx`, `app/opponent-workspace.tsx`, `app/scouting-workspace.tsx`, `app/training-workspace.tsx`.

Validation: `validation/eng010/ux000-ui.tsx`, `validation/eng010/ux000-browser.test.mjs`, narrow reader-affordance assertion in `validation/eng010/eng011-browser.test.mjs`. Evidence: this report, screenshot index, before/after PNGs.
