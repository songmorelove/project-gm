# Project GM — working rules for any AI agent

Project GM (https://projectgmdata.com) is a free Thai football-data website: Thai League 1/2/3 teams, players,
tables, results, match reports with official highlight clips per goal, opposition reports, a tactics board, a
dream-team builder, coaches, transfers, Asia and บอล 7 สี (Channel 7HD school 7-a-side). It is built and owned by the
owner, who signs everything as **WingZab** — never write his real name anywhere (site, posts, commits, docs). It launched
publicly on 29 Nov 2026; sign-in (Google) is optional.

Read first: this file, then [docs/DEMO_PLAN.md](docs/DEMO_PLAN.md) (newest-first log of every change; search it before
asking), [docs/STACK_HANDOFF.md](docs/STACK_HANDOFF.md) (stack and data sources) and, for highlight reading,
[docs/AI_HIGHLIGHT_JOB.md](docs/AI_HIGHLIGHT_JOB.md).

## Working with the owner

- Reply in **Thai** and call him **"พี่หมีพูห์"**. He prefers you to work a task through on your own and report
  briefly at the end; don't ask him for facts you can work out yourself.
- He approves with clear words: **"ได้"** for posting or sending anything on his behalf, **"ขึ้น live"** for putting
  site changes on the live site. Without them, don't.
- He does not read Back office › Usage himself; he asks the agent to check it (see below).
- From 8 Dec 2026 he works with OpenBot instead of Claude. Earlier Claude-only notes (Project docs, memory) are not
  in this repo; what an agent needs is here and in `docs/`.

## Hard rules

1. **Secrets** — never open, print, copy or commit `.env*` files, keys, tokens or passwords. Never type a password or
   a verification code for the owner and never solve a CAPTCHA: he types those himself.
2. **Hosting** — Vercel. Live = branch `claude-workspace-20261014` → https://projectgmdata.com. Dev = branch `dev` →
   https://project-gm-git-dev-songmorelove.vercel.app. Search engines may list the live site (`SITE_INDEXING=on`,
   28 Nov 2026); AI crawlers stay blocked (`application/site-indexing.ts`). The old demo password is off
   (`DEMO_GATE=on` would bring it back — only if he asks). The back office `/admin` has its own `ADMIN_PASSWORD`
   (sign-in `/admin-access`, with "remember this device for 90 days").
3. **Data updates** — official data is refreshed by GitHub Actions (`.github/workflows/update-*.yml`: Thai League
   10:07 and 23:37 Bangkok, Asia, Thailand national teams, บอล 7 สี). They only download official data and commit
   files. **Agents never write to a database.** Usage records live in Upstash (written by the site itself).
4. **No invented football facts.** Every fact comes from an official source. Unknown stays unknown ("—" / empty),
   never 0, never a guess. A player's name is used only when it matches the official line-up.
5. **Don't destroy history.** Nothing in `docs/` or `data/` is deleted; old material moves to `docs/archive/`.
6. **Images** — no club crests or player photos in promotional images or videos; no broadcast footage in our own
   clips; no school children's names in posts. Transfermarkt blocks automated reading: don't work around it.

## How to change the site

- Site changes go to **`dev` first**. Then send him the dev link. Only after **"ขึ้น live"**:
  ```
  git fetch origin
  git checkout -B release origin/claude-workspace-20261014
  git merge --no-ff origin/dev
  git push origin release:claude-workspace-20261014
  git push origin release:dev
  ```
- Data-only changes (goal-video readings, formations) may go straight to live — but never merge `dev` into live for
  them (dev can hold unapproved site changes). See `docs/AI_HIGHLIGHT_JOB.md`.
- Never force-push. Small, reversible commits.
- Checks before finishing: `npx tsc --noEmit --incremental false -p tsconfig.json`, `node scripts/copy-public-data.mjs`
  then `npm run build`, and tests: `node scripts/run-tests.mjs` (fails only on failures not in
  `tests/known-failures.json`) or `node --test tests/*.test.mjs` before/after with the same failing set (about 20
  historical-pipeline files fail already on Linux).
- Deploy status: `gh api repos/songmorelove/project-gm/commits/<sha>/status --jq .state` → `success`.
- Add a newest-first entry to `docs/DEMO_PLAN.md` for every change (what, why, owner's words, files, checks).
- UI: Thai and English through the translation files (`app/i18n-th.ts`); football information first; must work on
  laptop (1280–1440) and phone (375–390). Code must not hard-code a league or season.

## Regular jobs

- **Highlight reading** — Monday and Thursday 19:40 Bangkok: read the official YouTube highlights of newly finished
  T1/T2/T3 matches into `data/goal-videos/` (scorer from the official report; assist, situation, flank and clip times
  from the commentary) and publish straight to live, then merge live into dev. Full instructions and helpers:
  `docs/AI_HIGHLIGHT_JOB.md`, `scripts/highlight-reading/`. Needs a real browser on the owner's computer (YouTube).
  When OpenBot takes this over, the owner's old Claude scheduled task must be switched off.
- **Usage check** — when he asks "มีคนเข้าไหม": open https://projectgmdata.com/admin/usage (he signs in once himself).
  Since 6 Dec 2026 automated browsers are not recorded and probable bots (outside Thailand, one page, no button,
  ≤15 s) are left out and counted separately; days older than 30 days still include bots. Mark the owner's own
  browsers "ไม่ต้องนับเบราว์เซอร์นี้" on that page.

## Marketing (state on 8 Dec 2026)

- Facebook Page "Project GM" (projectgm.data) and TikTok @project.gm. Goal: 1,000 page followers. Posting to Facebook
  groups is blocked for the page until 1 Mar 2027.
- Content series "Project GM ทำอะไรได้บ้าง": EP1 top scorer's goals (desktop video made, not posted yet), EP2 young
  first-choice strikers (player search: FW, U23, sort by minutes), EP5 corner plan (tactics board), EP4 our team plus a
  signing (dream team), EP3 a coach with a good record for a T3 club (status free + improved team + points per game; the
  data has no coach ages). Each episode goes to the owner for "ได้" before posting.
- Reel "conceded timing" (T1 2026/27, 76–90+ is the peak) made, not posted. Mascot "เจม" (sporty girl character) made
  for a guided-tour clip; the owner's partner may record the voice.
- Real visitors (bots excluded): about 10–14 a day on days with a post, 1–5 without; most come from Facebook on iPhone.
