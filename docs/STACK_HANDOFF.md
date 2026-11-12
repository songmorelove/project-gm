# Project GM — Stack and Operations Handoff

**Prepared:** 14 October 2026 (Asia/Bangkok)  
**Purpose:** Hand the current Project GM repository to another AI/developer safely.  
**Evidence cutoff:** Repository implementation plus roadmap/data evidence last updated 12 October 2026. The live Thai League site, Supabase state, and deployments have not been re-checked for this handoff. Treat all counts/statuses below as dated snapshots, not live guarantees.

> This file deliberately contains no passwords, API key values, database URLs, connection strings, or `.env` contents. It distinguishes implemented code, historical decisions, and unverified/unfinished work.

## 1. Start here: what is current

Read in this order:

1. [`docs/PROJECT_PM_ROADMAP.md`](PROJECT_PM_ROADMAP.md) — current product goal, active queue, latest dated work state.
2. [`docs/README.md`](README.md) — document navigation and how to treat historical records.
3. [`docs/PROJECT_GM_ARCHITECTURE_V1.md`](PROJECT_GM_ARCHITECTURE_V1.md) and [`docs/DEVELOPMENT.md`](DEVELOPMENT.md) — architecture and local development.
4. [`docs/THAI_FOOTBALL_POST_MATCH_PLAN.md`](THAI_FOOTBALL_POST_MATCH_PLAN.md), [`docs/PIPE_01_SOURCE_COVERAGE.md`](PIPE_01_SOURCE_COVERAGE.md), and the named receipts linked there — data-source coverage and what has/has not been published.
5. [`docs/PILOT_RELEASE_PLAN.md`](PILOT_RELEASE_PLAN.md) — presentation acceptance criteria.

The roadmap is the current plan. Old `FINAL`, `COMPLETE`, or `READY` milestone documents are historical evidence for that milestone, not proof of current product readiness. Do not continue an old migration/batch merely because a historical runbook says it is next.

### Product direction

The current presentation is a notebook-first job application/demo for Police Tero. The primary navigation is being reduced to four areas: **Squad** (including player Profile), **Tactics**, **Opposition Report**, and **Matchday** (including competition context). English first; light, professional, readable UI; main-club/season context is switchable across the public football-data views. Opposition Report means “prepare for the next opponent, or explore another opponent,” not a generic dashboard about the selected club.

Tactics/Board is an intentionally temporary sandbox: users may change formation, move players, draw, undo/redo, but the presentation flow hides save/open/library and does not persist that work. Leaving/reloading starts from the documented default/recent-match context. Other legacy modules and their code/data are parked, not necessarily deleted. Do not revive them as top-level navigation without updating the roadmap.

Target data scope is Thai League 1, 2, and 3 (all zones/stages), FA Cup, and League Cup for 2026/27 and 2025/26, with T2 prioritized operationally—not as a reduction of the target scope. Free public/officially available data first. For match reports, the requested starter fields are appearances/starting list and unused bench distinction, substitutions, goals, assists only when officially evidenced, yellow/red cards, and available match facts. Do not infer missing facts, call partial leaderboards complete, or claim full season coverage from a sample.

## 2. Stack and runtime

| Layer | Repository evidence |
|---|---|
| Language | TypeScript/TSX and JavaScript ESM; Python for offline PDF extraction. |
| UI/framework | React `19.2.6`, Next.js `16.2.6`, Vinext `0.0.50`, Vite `8.0.13`; Tailwind CSS `4.2.1`. |
| Type/build/runtime tools | TypeScript `5.9.3`; Node minimum `>=22.13.0`; pinned `.node-version` is `24.20.0`; Wrangler `4.92.0`; `@cloudflare/vite-plugin` `1.37.1`. Use the lockfile for the full dependency graph. |
| Database libraries | Supabase PostgreSQL over its HTTPS Data API/PostgREST for the web read adapters; `pg` `8.23.0` and Drizzle ORM `0.45.2` are installed. `drizzle.config.ts` currently targets SQLite for Drizzle generation; do not mistake this config for the Supabase schema/migration authority. Supabase SQL migrations are in `supabase/migrations/`. |
| Browser tests | Node test runner; Playwright/Chromium for browser checks, with optional `ENG010_BROWSER_PATH` to an installed Edge executable. |
| Worker target in code | `vite.config.ts` composes Vinext, the project `sites()` plugin, and Cloudflare Vite plugin; Worker entry is `worker/index.ts`, with `nodejs_compat`, asset and image bindings. `.openai/hosting.json` has D1/R2 disabled (`null`); local config includes a placeholder D1 binding for the template. |
| Production provider | **Not established by this handoff-safe repository check.** There is no root `wrangler.toml`/`wrangler.jsonc` or package deploy command. Cloudflare/Workers support exists in code/dependencies; this alone does not prove a deployed Cloudflare service. Historical docs mention a validation Render service and recommend Render + Supabase for v1, but those are not evidence of a current production deployment. No production Supabase project was identified in the checked-in current configuration/docs; this does not prove none exists in the owner's provider account. |

### Local Windows development

The known local browser command in `docs/DEVELOPMENT.md` is:

```powershell
.\node_modules\.bin\next.cmd dev --webpack --hostname 127.0.0.1 --port 3000
```

Check whether the app is already running before starting another server. The normal `npm run dev` uses Vite/Cloudflare preview; it has had local preview/asset-routing issues. Do not use it as the known-good Windows browser path unless that issue is separately re-tested. `npm run build` is the local Vinext build; build success is not a deploy or browser-QC result.

Useful non-deploy checks:

```powershell
node scripts/check-docs.mjs
npm run typecheck
node --test --test-concurrency=1 tests/*.test.mjs
```

Use the checks proportionate to the change; the Node test command is not a data freshness check.

## 3. Supabase projects, schema, Auth, and RLS

### Project inventory (what is actually known)

| Environment | Known project | Purpose/status |
|---|---|---|
| Validation / DEV | `project-gm-validation` (ref `fkfzuvuiqlvioamcnyqe`, Singapore) | The only repeatedly identified Supabase project in current evidence. Used for synthetic validation and explicitly approved non-production data/schema work. A dated 12 Oct inventory recorded it healthy on PostgreSQL `17.6.1.166`. Re-check before relying on that state. |
| Production | **Unknown / not evidenced here** | Do not create, infer, or point any command at a presumed production project. A validation URL or old Render validation deployment is not production. |

So: **one known validation project; production project count cannot be confirmed from repository evidence**. Project count in the owner's Supabase organization should be checked in Dashboard by an authorized human, not guessed from code.

### Main schema families

The schema evolves through `supabase/migrations/`; inspect migrations and hosted migration state before any DB action. Important `public` objects include:

- **Squad/player/source lineage:** `project_gm_clubs`, `project_gm_seasons`, `project_gm_players`, `project_gm_player_aliases`, `project_gm_positions`, `project_gm_player_positions`, `project_gm_squad_memberships`, `project_gm_contracts`, `project_gm_source_records`, `project_gm_player_observations`, `project_gm_player_source_identities`, `project_gm_player_alias_evidence`, `project_gm_player_fact_evidence`, and membership/position evidence tables. Read models include `project_gm_squad_player_v1` and `project_gm_squad_season_v1`.
- **Competitions/fixtures:** `project_gm_competitions`, `project_gm_competition_seasons`, `project_gm_competition_participants`, `project_gm_matches`, plus competition foundation tables for football seasons, competition editions/stages/groups, clubs/aliases, participant evidence, and group membership.
- **Reviewed public match reports:** `project_gm_public_match_revisions` and `project_gm_public_match_performances`. A report is revisioned and published explicitly; performance rows link canonical players.
- **Competition-event crosswalk:** `project_gm_edition_audiences`, `project_gm_competition_events`, `project_gm_competition_event_revisions`, `project_gm_event_report_links`, and `project_gm_club_event_links`. Public source event, report, and private club fixture identities are linked explicitly; do not equate them by date/team pair or row index.
- **Identity / authorization:** `project_gm_users`, `project_gm_club_memberships`, `project_gm_roles`, `project_gm_role_assignments`, `project_gm_permissions`, `project_gm_role_permissions`; views include `project_gm_my_authorization_v1` and `project_gm_my_workspaces_v1`.
- **Legacy parked modules:** tactical plans/boards, fixture plans, scouting/recruitment, opponent notes/reports, training, operations and coaching documents have tables/migrations. Their existence does not mean the current four-page demo exposes them or that current client writes are allowed.
- **Ingestion audit foundation:** `project_gm_ingestion_runs`, `project_gm_ingestion_observations`, and `project_gm_ingestion_items` exist. This is not proof that a Thai League live scraper, scheduler, or fully approved production ingestion service is operating.

### Login and authorization flow

1. In local demo, open `http://127.0.0.1:3000/login` and sign in with the user's own authorized Supabase Auth account. Never place credentials in a URL, source file, handoff, prompt, or command line.
2. `POST /api/auth/login` calls Supabase Auth's password grant server-side through `application/login.server.ts`; only the access token is put in an HttpOnly, SameSite=Strict cookie (secure flag in production, max age capped at one hour). No refresh token is persisted. `DELETE /api/auth/session` clears session. Login origin is checked by `application/login-origin.server.ts`.
3. Supabase Auth UUID maps to `project_gm_users.auth_user_id`. Project GM stores club-domain membership/role/permission links, not a second password/account system.
4. On each request, application services validate the user/session and active membership/permission; PostgREST requests use the modern publishable key plus that verified user's JWT. PostgreSQL RLS independently applies club-scoped `SELECT` authorization. Ordinary web requests should remain read-only. Unauthorized/anonymous requests fail closed.
5. The global **Main Club / Season** picker is a public football-data viewing context. It is not an account workspace grant. Account club membership controls authorization; selecting a different public opponent/team must not silently grant or change membership/role.

Current env **names only**: web adapter/login uses `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `PROJECT_GM_ENVIRONMENT`, `PROJECT_GM_PUBLIC_ORIGIN`, and optionally `PROJECT_GM_DATA_ADAPTER`. Protected validation/data tooling references `PROJECT_GM_SUPABASE_URL`, `PROJECT_GM_SUPABASE_SECRET_KEY`, `PROJECT_GM_ALLOW_DATA_OPS`, plus test-specific names such as `ENG010_BROWSER_PATH`, `ENG010_PUBLIC_KEY`, `PIPE03_DATABASE_URL`, and `PIPE03_DATABASE_PASSWORD`. These names are not instructions to set them or permission to use privileged values. Never expose a Supabase secret/service-role key to the browser.

## 4. Official Thai League data pipeline

### Source and acquisition

The accepted source target is the official Thai League website and its public competition endpoints/PDFs under `thaileague.co.th` and its public `competition.tl.prod.c0d1um.io/thaileague/api/...` service. The public result page example is `https://thaileague.co.th/results/224`; **do not hard-code `224` as “T2”**—it is a T1 edition in the 2026/27 inventory. Tournament/season IDs must be resolved from current official edition metadata, participant lists, stages, and selected season.

The workflow used so far is a mixture of saved public JSON observations and manually acquired official PDFs. It is **not a production crawler**:

```text
Official public results/edition pages and public JSON endpoints
  -> manually inspect season, competition, pages/stages, result/status and document links
  -> archive original Starting List + Match Report PDFs and capture source URL/date/hash
  -> PDF text/table extraction to offline candidate JSON
  -> visually review source pages/icons and resolve team/player/event identity
  -> produce bounded proposal/crosswalk with exact source lineage
  -> tests + read-only provider/schema preflight + explicit owner approval
  -> validation-only rehearsal/commit when separately approved
  -> independent readback, coverage checks, then application read models/API render accepted data
```

The official match page can expose starting list, match report and other links. Starting List PDFs carry lineup/bench and sometimes cumulative competition statistics; Match Report PDFs carry match-level participants/events, but colored icons and ambiguous identities need visual review. PDF extraction is a **candidate**, not accepted truth. Assist, captain, event minute, unused substitute/appearance, direct-vs-second-yellow red, own goal and penalties must follow explicit official evidence; missing data stays unknown.

### Repository scripts and responsibilities

| Stage | Representative files | What they do / limits |
|---|---|---|
| Source inventory/readiness | `scripts/validate-thai-league-official.mjs`, `scripts/audit-edition-inventory.mjs`, `scripts/audit-report-availability.mjs`, `scripts/preview-league-readiness.mjs` | Validate saved snapshots, inspect edition/coverage evidence or produce readiness previews. Some are explicitly offline/snapshot-based; they do not certify that the live endpoint is current. |
| PDF extraction | `scripts/extract-round4-reports.py`, `scripts/extract-round3-reports.py`, `scripts/extract-round12-reports.py`, and focused selection/corroboration extractors | Parse known archived PDF layouts into candidate/offline JSON. Scripts contain fixed round/card assumptions and reviewed event-icon mappings; they are **not general scrapers**. The round-12 reader reuses the compatibility reader; use only for its documented batch. Requires Python and `pdfplumber`. |
| Normalize/identity review | `scripts/check-next-local-evidence.mjs`, `scripts/check-next-event-evidence.mjs`, `scripts/preview-match-player-links.mjs`, `scripts/preview-historical-event-crosswalk.mjs`, `scripts/prepare-corroborated-person-selections.mjs`, plus batch-specific `review-*` scripts | Compare downloaded rows with canonical identities and explicit event/fixture links. Unresolved identities/conflicts must remain unresolved. |
| Proposal/rehearsal/publication | `scripts/propose-*`, `scripts/prepare-next-batch-rehearsal.mjs`, `scripts/rehearse-historical-*.mjs`, `scripts/commit-historical-*.mjs`, `scripts/eng013-publication.mjs` | Batch-specific proposal and controlled DB helpers. Their existence or successful old receipts do not authorize another batch. They require matching evidence, exact scope, current preflight, and separate approval; never invoke a commit/publication script just because it is next in an old document. |
| Generic ingestion prototype | `scripts/ingestion.mjs` | Has `preview` and protected `run/replay/health/expire` modes for the generic ingestion foundation. It is not a live Thai League source adapter. Mutating/system modes require `PROJECT_GM_ALLOW_DATA_OPS` and secret configuration; do not run without a current exact approval. |

### Updating results through the latest T2 match

> **12 Nov 2026 — superseded for the live site:** the official data is now fetched and rebuilt automatically (all leagues and cups) by `.github/workflows/update-data.yml`, checked by a publish gate before it is committed. See `docs/DATA_RUNBOOK.md`. The procedure below is the older manual path for the 2025/26 database pipeline.

**There is no verified one-command “sync T2 through latest match” command.** No live fetcher or approved schedule was found. The current dated source coverage is partial; its counts are not a completeness denominator. To update safely, the next operator must:

1. Re-check the official site now; identify the latest finished match using current season/edition/stage and official match ID, not a hard-coded ID/date or unofficial source. Record postponed/cancelled/replayed status separately.
2. Save raw public result/fixture response and both official PDFs where available to a new, dated `data-staging/thai-league-2/<season>/...` batch. Preserve original bytes; record retrieval time, URL, hash, parser version and report/source revision. Do not overwrite an older snapshot.
3. Use only an extractor whose declared round/card/document schema matches the new PDFs. Existing extractors are narrow; for an unseen PDF layout, stop and build/test a new reader rather than editing old reviewed icon mappings in place. Manually inspect every page and event icon/name against the source PDFs; record unresolved fields.
4. Resolve match identity and player IDs via the reviewed event/selection crosswalk. Ensure the XI, used/unused substitutes, goals and cards reconcile with official reports and score; include assists only when official source states them. Never infer DOB, appearance, event minute or player identity from fuzzy names alone.
5. Run the matching batch's deterministic offline tests and read-only proposal/preflight. Review exact insert/update counts, hashes, foreign keys, protected-table fingerprints and rollback plan. Historical success is not current approval.
6. Ask the owner for explicit approval for the exact **validation-only** rehearsal/commit batch. Rehearse rollback if required, inspect the fresh preflight/readback, then separately seek approval before any durable write/publication. Keep production out of scope unless the owner explicitly authorizes it and identifies the target.
7. Verify independent readback, duplicate/replay behavior, report coverage state and Squad/Profile, Opposition Report and Matchday rendering. Record source freshness and remaining gaps. Do not call it current/latest until the official source check and readback are timestamped.

There is no safe universal shell command sequence for steps 1–7 because extraction and commit inputs are batch-specific and the latest event has not been revalidated for this handoff. `node scripts/validate-thai-league-official.mjs` validates a checked-in snapshot (and can export normalized files only with its explicit `--export` flag); it does **not** fetch the official site. Check each tool's source, arguments and matching evidence before executing. Do not use generic `scripts/ingestion.mjs run` as a substitute.

## 5. External tools and automation

- **Outside this repository but used in development:** a Codex-bundled Python runtime was used for local PDF work; the Python library `pdfplumber` is referenced by extractors. Browser/PDF visual review uses a human browser and/or Playwright/Chromium. Availability/paths on another workstation must be checked there; do not assume the bundled runtime transfers to the next AI.
- **Hosted services evidenced:** the Supabase validation project above; the official Thai League public website/API. Old records describe a non-production Render validation web service, but current status was not verified here.
- **Hosting (approved by the owner 16 Oct 2026):** Vercel, connected by the owner to `songmorelove/project-gm`, production branch `claude-workspace-20261014`. `vercel.json` builds with `next build` (the local `npm run build` uses vinext). Environment variables set by the owner in Vercel: `PROJECT_GM_PUBLIC_DEMO=1` and `DEMO_PASSWORD` (value never in git). `proxy.ts` sends visitors without the gate cookie to `/demo-access` (plain form, Thai + English, works in in-app browsers such as LINE); a correct password sets an HttpOnly cookie holding a SHA-256 token of it (`application/demo-gate.ts`), API calls without it get 401, and every response carries `X-Robots-Tag: noindex`; changing `DEMO_PASSWORD` signs everyone out; on Vercel a missing `DEMO_PASSWORD` returns 503 instead of publishing the site. `public/robots.txt` disallows all crawlers. Data files are bundled with the deployment (`/api/public-data` reads `data/public`).
- **Scheduler (approved by the owner 16 Oct 2026):** `.github/workflows/update-data.yml` runs daily at 23:37 and 10:07 Bangkok (and on demand) — `sync.mjs`, `build-public.mjs`, `crests.mjs` — then commits `data/thaileague`, `data/public` and `public/assets/clubs/tl` to the demo branch; Vercel redeploys on that push. Read-only downloads, no credentials, no database. Scheduled workflows only run from the repository's default branch, so the default branch is set to `claude-workspace-20261014`. If GitHub's runners cannot reach the official API, `update-data.bat` on the owner's PC remains the fallback (same steps). Since then (12 Nov 2026) there are also `verify.yml` (tests on every push to dev and live), `data-freshness.yml` (alarm when the data is more than 36 hours old) and, outside GitHub, the owner's scheduled AI highlight reading (Mon/Thu 19:40, instructions in `docs/AI_HIGHLIGHT_JOB.md`). All are listed in `docs/DATA_RUNBOOK.md`; do not add others implicitly.
- **Python requirements:** use a compatible Python and install/reuse `pdfplumber` only in a controlled environment; preserve extractor version and raw PDFs. `Poppler` is not proven as a requirement for these `pdfplumber` readers; do not claim it is required without checking the specific script.

## 6. Dated data state and open work

As recorded in the 12 October 2026 roadmap/source ledger (not freshly queried on 14 October):

- Four-page presentation is active. Squad/Profile, temporary Tactics/Board, Opposition Report, Matchday are the focus; UI acceptance and full data coverage remain distinct.
- Data scope is broad: 10 competition-season editions (T1/T2/T3 + FA Cup/League Cup across 2026/27 and 2025/26); source discovery is **partial**, not complete. Coverage gaps remain for registrations, PDFs/reports, assists, all stages, and cross-competition player/leader totals.
- T2 2026/27 has a partial public-match/report vertical slice and current-season team/player snapshots. Do not infer full T2 or country-wide completeness.
- T2 2025/26 has 18 participants and some foundation/event/report work committed to validation. The roadmap reports canonical player inventory of 192 on 12 Oct, with offline mappings for 121/132 source selections and 46/51 event actors linked; five source pairs still lacked evidence and one name-spelling case was held. Historical event-selection database bindings were still zero at that checkpoint. Verify latest receipts before continuing because the roadmap has multiple dated entries and counts can be superseded.
- Player and match facts can be in source/archive, canonical DB, reviewed report revision, and UI independently. “Downloaded”, “parsed”, “committed to validation”, “published/readable”, and “complete” are different statuses.
- No production deployment, all-league publication, automatic post-match update, or scheduled ingestion is established by this handoff evidence.

## 7. Absolute safety rules for the next operator

1. **Never print/copy secrets.** Do not open or paste `.env*`, local secret files, browser storage, auth tokens or secret key values into prompts, logs, commits, or this document. Use env variable names only in documentation.
2. **Never use a Supabase secret/service-role key in browser code.** Do not widen grants/RLS, disable policies/triggers, use `SECURITY DEFINER` as a permission workaround, or change auth/memberships without a reviewed, exact scope.
3. **No DB mutation, schema migration, bulk import, publication, infrastructure creation, paid upgrade, deploy, or scheduled job** without fresh target verification and separate explicit owner approval for that exact operation. Approval for an older batch is not reusable for a different batch or production.
4. Do not run unknown `commit-*`, `rehearse-*`, migration, or `ingestion.mjs run/replay/expire` commands until inspecting the script, exact artifact, target project, rollback behavior, required flags and approval gate.
5. Preserve user workspace state, historical artifacts and local ignored configuration. No destructive git cleanup/reset, bulk overwrite of snapshots, or “fix” by deleting old evidence.
6. Do not claim “latest”, “complete”, or “officially verified” without current dated source evidence and independent readback. Do not synthesize missing values or turn `unknown` into zero.
7. Keep public main-club browsing separate from account authorization. Changing the team picker must not change a user's role or silently broaden access.
8. Tactics sandbox edits are intentionally unsaved for this presentation. Do not expose save/library or introduce a persistence/write path without revising product scope and permissions with the owner.

## 8. Environment variable index (names only)

Names found in tracked code, not a complete setup guide and not permission to populate them:

```text
SUPABASE_URL
SUPABASE_PUBLISHABLE_KEY
PROJECT_GM_ENVIRONMENT
PROJECT_GM_PUBLIC_DEMO
DEMO_PASSWORD
PROJECT_GM_PUBLIC_ORIGIN
PROJECT_GM_DATA_ADAPTER
PROJECT_GM_SUPABASE_URL
PROJECT_GM_SUPABASE_SECRET_KEY
PROJECT_GM_ALLOW_DATA_OPS
PIPE03_DATABASE_URL
PIPE03_DATABASE_PASSWORD
ENG010_BROWSER_PATH
ENG010_PUBLIC_KEY
ENG012_RESUME_BROWSER_ONLY
ENG015_PROVIDER_CONFLICT_FIX_CONFIRMED
ENG007_AUTHORIZED_USER_ID
ENG007_UNAUTHORIZED_USER_ID
ENG009_EDITOR_AUTH_USER_ID
SITES_BUILD_TIMEOUT
NODE_ENV
```

Some names are only used by retired/historical validation scripts. Inspect the current command's source before configuring anything; never copy a real value into another AI conversation.
