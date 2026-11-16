# Project GM — working rules

Project GM is Film's portfolio demo for a football-data role at Police Tero FC: a
football-department web app (Squad/Profile, Tactics, Opposition Report, Matchday)
built on official Thai League data. Current plan and status: [docs/DEMO_PLAN.md](docs/DEMO_PLAN.md).
Stack and data-source reference: [docs/STACK_HANDOFF.md](docs/STACK_HANDOFF.md).

## Hard rules

1. **Secrets** — never open, print, copy or commit `.env*` files, keys, tokens or passwords.
2. **Hosting** — the demo is hosted on Vercel (owner approved 16 Oct 2026), **not indexed** (`public/robots.txt`, noindex
   and reserved headers from `proxy.ts`). It had a demo password (`DEMO_PASSWORD`, sign-in page `/demo-access`); on
   16 Nov 2026 the owner had it removed — first on the dev link, then everywhere ("ลบรหัสออกให้หมด … ยกเว้นหน้า admin").
   `DEMO_GATE=on` on the host brings it back (`demoGateOn`); turn it on only when the owner asks. The owner creates and signs in to
   host accounts himself. Any other public host, removing the back-office password, or any **production database** work still
   needs the owner to ask for that exact action. The back office (`/admin`: data checks, database inventory, update
   history, 90-day plan; owner asked 18 Oct 2026) has a second password, `ADMIN_PASSWORD`, set by the owner in Vercel
   (sign-in `/admin-access`); hosted without it the back office stays locked. It only reads committed files.
3. **Data updates** — official data is refreshed by the scheduled GitHub Actions job `update-data.yml` (owner approved
   16 Oct 2026) or by `update-data.bat`; both only download official data (read-only) and commit files, every run is
   logged in `data/thaileague/runs.jsonl` and reversible through git. **Database writes** still go only to the Supabase
   validation project through a script the owner runs himself; agents never write to a database directly.
4. **No invented football facts.** Every published fact comes from an official source with its URL, retrieval
   time and hash. Unknown stays unknown (shown as "—"), never 0.
5. **Don't destroy history.** Old docs and data artifacts move to `docs/archive/` or stay in place; nothing is deleted.

## How to work

- Small, reversible changes on the `claude-workspace-*` branch; commit when tests pass; never force-push.
- Since 27 Oct 2026 (owner): site changes go to the `dev` branch first. Merge the live branch
  (`claude-workspace-20261014`, which the data bot also updates) into `dev`, push `dev`, and send the owner the dev
  link (Vercel preview of `dev`). Only after the owner says it passes, merge `dev` into the live branch and push.
  Data-only updates (results sync, goal-video readings) may go straight to the live branch. Visits on the dev link
  are not counted in Back office › Usage.
- Before finishing a change: `npm run typecheck`, `npm run build`, and the relevant `node --test tests/<file>.test.mjs`.
  Known pre-existing failures (Windows CRLF hash drift in historical 2025/26 pipeline tests) are listed in DEMO_PLAN.md.
- UI: English and Thai via the translation files; light, professional, football information first; no source/audit
  banners on coach screens; must work on laptop (1440), tablet (1180) and phone (390).
- Code must not hard-code a single league or season: competitions and seasons are data.
- Docs: update [docs/DEMO_PLAN.md](docs/DEMO_PLAN.md) for status; don't create new handoff files.
