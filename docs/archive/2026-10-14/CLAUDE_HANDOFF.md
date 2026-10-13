# Project GM — Claude Handoff

## What this repository is

Project GM is a notebook-first football department presentation for a Police Tero FC job application. It is a local Next.js/Vinext application backed by a separate **validation** Supabase project. The immediate presentation surface is deliberately narrow:

1. Squad and Player Profile
2. Tactics — interactive but temporary; do not expose saved-plan controls
3. Opposition Report — prepare for a next opponent, not a generic team dashboard
4. Matchday — fixtures, competition context and match report

The product default is Police Tero; switching the main club must change the context consistently. The presentation is English-first, light, professional and legible for a broad football-staff audience.

## Start here

Read these files in this order before changing anything:

1. `AGENTS.md`
2. `docs/README.md`
3. `docs/PROJECT_PM_ROADMAP.md`
4. `docs/PROJECT_GM_ARCHITECTURE_V1.md`
5. `docs/design-drafts/PROJECT_GM_DESIGN_DRAFT.md`
6. `docs/COACH_FACING_UI_RULES.md`

For the data pipeline, continue with `docs/PIPE_01_SOURCE_COVERAGE.md` and the exact batch artifacts referenced below. Historical checkpoints and files named FINAL/COMPLETE are evidence, not instructions to revert the current product.

## Current handoff state — 12 October 2026

- Local Git branch: `ux-003b-approved-squad-planner`; base commit: `512f358`.
- The working tree is intentionally **very dirty**: tracked edits plus many untracked application, data, validation and test files. Treat all current changes as user work. Do not reset, checkout, clean, delete, or overwrite unrelated files.
- The four-page presentation direction is approved; UI/data coverage is still incremental, not a production release.
- Tactics/Board interaction is temporary. It can be explored in-memory but must not claim persistence or expose Save/Open/library flows.
- The web application is local. Typical local address is `http://127.0.0.1:3000`. Do not deploy.

### Recent data checkpoint

The latest completed offline proposal prepares **5 new provisional people** from two reviewed Thai League T2 2025/26 Starting List documents each:

- Leslie Adjei Ablorh → conditional `PLY_000193`
- Vorameth Yodsanit → conditional `PLY_000194`
- Adisak Seebunmee → conditional `PLY_000195`
- Suphot Wonghoi → conditional `PLY_000196`
- Panupong Phuakphralap → conditional `PLY_000197`

The IDs are not reserved and no database change has been made. The exact write proposal is:

`data-staging/thai-league-2/2025-26/edition-208-supplement-person-write-proposal-20261012.json`

It proposes exactly **31 inserts**:

| Row type | Inserts | Reused unchanged |
|---|---:|---:|
| People | 5 | — |
| Name observations | 10 | — |
| `officialName` / DOB facts | 10 | — |
| Source records | 3 | 3 |
| Source identity policies | 3 | 3 |
| Total | **31** | **0 updates / 0 deletes** |

Inputs, code and tests for that proposal:

- `scripts/propose-supplement-historical-people.mjs`
- `scripts/propose-supplement-person-write.mjs`
- `tests/supplement-person-proposal.test.mjs`
- `tests/supplement-person-write.test.mjs`
- `data-staging/thai-league-2/2025-26/edition-208-supplement-person-inventory-20261012.json`
- `data-staging/thai-league-2/2025-26/edition-208-supplement-person-write-inventory-20261012.json`

The previous 121 offline selection mappings and 46 of 51 event actors remain unchanged. Five people still lack a second reviewed source pair and `PATCHARAPOL INTANEE` remains an explicit spelling hold. Do not infer identity from a similar name, shirt number, birth date or club alone.

## Non-negotiable safety boundaries

- Do **not** read, print, copy, upload, or ask for the contents of `.env.local` or `.env.pipe03.local`.
- Do **not** commit database writes, schema changes, RLS/auth changes, deployments or public data publication without a separate explicit instruction from the owner.
- The 31-row data proposal is **not approval** to rehearse or commit it. If asked to continue it, rebuild the proposal from its pinned inputs, run a fresh read-only preflight, and obtain explicit approval for a rollback-only rehearsal. A durable commit needs a further separate approval.
- Do not rerun old 57-person, 60-person or 310-row commits. They are already committed historical batches.
- Do not fabricate player, lineup, goals, assists, minutes, standings, fixture or opponent facts. Preserve source lineage.
- Do not change the visible UI just because an old document says a previous design was accepted; use the current roadmap and design brief.

## How to run and verify

Use Node 22.13 or later. Install dependencies with the lockfile if `node_modules` is absent.

```powershell
npm ci
.\node_modules\.bin\next.cmd dev --webpack --hostname 127.0.0.1 --port 3000
```

Do not start another server if this project already has one running.

Useful checks:

```powershell
node scripts/check-docs.mjs
npm run typecheck
npm run build
node --test --test-concurrency=1 tests/*.test.mjs
```

For the latest data proposal only:

```powershell
node scripts/propose-supplement-historical-people.mjs --summary
node scripts/propose-supplement-person-write.mjs --summary
node --test tests/supplement-person-proposal.test.mjs tests/supplement-person-write.test.mjs
```

Last completed focused regression was 241/241 passing; it does not prove the entire web app is production-ready or that all Thai football data is complete.

## Recommended first assignment for Claude

First review the current implementation and documents, then give the owner a compact plan that separates:

1. Presentation UX work required for the four screens;
2. Data work required to support a credible demo;
3. Safety-gated database work that must wait for explicit approval.

Do not make broad rewrites. Choose one bounded, reversible task from the roadmap after the review, explain why it is the best next task, implement it only if the owner confirms, then run focused tests.

## What to upload or share with Claude

Share the project folder or repository **without** secrets and generated caches. Include `app/`, `application/`, `components/`, `docs/`, `scripts/`, `tests/`, `validation/`, `data-staging/`, `public/`, `supabase/`, `worker/`, `package.json`, `package-lock.json`, `AGENTS.md`, and this file.

Exclude at minimum:

- `.env.local`
- `.env.pipe03.local`
- `node_modules/`
- `.next/`, `dist/`, `.wrangler/`, coverage folders and `tmp/`
- browser profiles, terminal logs and any exported Supabase credentials

If source PDFs in `data-staging/` make the upload too large, tell Claude that the data-pipeline evidence is incomplete rather than silently removing it. For UX review only, it is acceptable to omit PDF binaries while retaining manifests, extraction JSON, review JSON and checksums.

## Copy-paste prompt for Claude

```text
You are taking over a local Project GM football presentation repository. Read CLAUDE_HANDOFF.md, AGENTS.md, docs/README.md and docs/PROJECT_PM_ROADMAP.md before proposing changes. Preserve the dirty working tree and do not inspect or request .env files.

The product is a notebook presentation for a Police Tero FC IT/data job application. Keep the scope to Squad/Profile, temporary interactive Tactics, Opposition Report, and Matchday. The immediate task is to review the implementation and current roadmap, identify the most valuable bounded next task for presentation readiness, and explain the plan before making broad changes.

Do not deploy. Do not perform Supabase writes, schema/auth/RLS changes, database rehearsal, or public data publication without a separate explicit instruction. Do not fabricate football facts. Keep source lineage. The latest 31-row supplementary person proposal is offline-only and is not approval to write data.

After inspection, give a concise Thai update in this format: what you checked → why it matters → current plan order → what you recommend next. Then wait for approval before any irreversible action.
```
