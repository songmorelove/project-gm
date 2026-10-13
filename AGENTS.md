# Project GM — working rules

Project GM is Film's portfolio demo for a football-data role at Police Tero FC: a
football-department web app (Squad/Profile, Tactics, Opposition Report, Matchday)
built on official Thai League data. Current plan and status: [docs/DEMO_PLAN.md](docs/DEMO_PLAN.md).
Stack and data-source reference: [docs/STACK_HANDOFF.md](docs/STACK_HANDOFF.md).

## Hard rules

1. **Secrets** — never open, print, copy or commit `.env*` files, keys, tokens or passwords.
2. **No deploy** to any public host and **no production database** work without the owner asking for that exact action.
3. **Database writes** go only to the Supabase validation project and only through a script the owner
   runs himself (`update-data.bat`); every run is logged and reversible. Agents never write to a database directly.
4. **No invented football facts.** Every published fact comes from an official source with its URL, retrieval
   time and hash. Unknown stays unknown (shown as "—"), never 0.
5. **Don't destroy history.** Old docs and data artifacts move to `docs/archive/` or stay in place; nothing is deleted.

## How to work

- Small, reversible changes on the `claude-workspace-*` branch; commit when tests pass; never force-push.
- Before finishing a change: `npm run typecheck`, `npm run build`, and the relevant `node --test tests/<file>.test.mjs`.
  Known pre-existing failures (Windows CRLF hash drift in historical 2025/26 pipeline tests) are listed in DEMO_PLAN.md.
- UI: English and Thai via the translation files; light, professional, football information first; no source/audit
  banners on coach screens; must work on laptop (1440), tablet (1180) and phone (390).
- Code must not hard-code a single league or season: competitions and seasons are data.
- Docs: update [docs/DEMO_PLAN.md](docs/DEMO_PLAN.md) for status; don't create new handoff files.
