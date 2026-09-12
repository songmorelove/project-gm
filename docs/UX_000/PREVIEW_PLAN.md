# UX-000 dedicated preview — provider action proposal

Status: preparation only. Creating/deploying the service requires separate Founder approval. No Render, Supabase, Auth, membership or role action is included in this commit.

## Immutable reference baselines

- Published V1 main: `e17a75c7c8d91886025769a5f1ed0368b53e6cb0`.
- Accepted V1 staging application: `91f37b6d18633f0d0c91a83ce1600901ac6f0184`.
- Accepted reference URL: https://project-gm-validation-eng019-34fe008.onrender.com
- Do not redeploy, modify, suspend or replace that accepted service. Do not merge or push main.
- UX branch: `ux-000-obvious-cleanup`, branched from the above V1 main with approved working-tree changes preserved. Deploy only the reviewed branch commit, identified by the commit containing this document and the final handoff SHA.

## Proposed new Render service

| Setting | Proposed exact value |
| --- | --- |
| Name | `project-gm-ux-preview` (subject to availability) |
| Repository | `https://github.com/songmorelove/project-gm` |
| Git transport in local repository | `git@github.com:songmorelove/project-gm.git` — retain SSH |
| Branch | `ux-000-obvious-cleanup` |
| Type / runtime | Web Service / native Node |
| Region | Singapore |
| Instance | Free only |
| Root directory | Repository root; leave blank |
| Build | `npm ci --include=dev && npx next build --webpack` |
| Start | `npx next start --hostname 0.0.0.0 --port $PORT` |
| Health check | `/login` — do not use the privileged ENG005 diagnostics route |
| Auto-deploy | OFF |
| Pre-deploy command | None — no migrations |
| Disks / workers / cron / database resources | None |

Build/start and health path match the ENG019 validated runtime documented in ENG019_CANDIDATE_PROVIDER_REVIEW.md and ENG019_FINAL_STAGING_ACCEPTANCE.md. This document is not an infrastructure configuration file and does not create any resource.

## Environment plan

| Name | Value / handling |
| --- | --- |
| PROJECT_GM_ENVIRONMENT | `validation` |
| PROJECT_GM_DATA_ADAPTER | `database` |
| NODE_VERSION | `24.20.0` |
| NODE_ENV | `production` (runtime mode, not permission to deploy production) |
| PROJECT_GM_PUBLIC_ORIGIN | Exact assigned HTTPS preview origin, no path/trailing slash. Use `https://project-gm-ux-preview.onrender.com` ONLY if Render actually assigns that hostname. Otherwise use the actual hostname before login validation. |
| SUPABASE_URL | `https://fkfzuvuiqlvioamcnyqe.supabase.co` |
| SUPABASE_PUBLISHABLE_KEY | Existing validation-project publishable key, supplied securely through Render environment settings; not copied into Git or this document. No privileged key. |
| PORT | Leave unset manually; Render supplies it. Start command consumes `$PORT`. |

Keep `PROJECT_GM_ALLOW_DATA_OPS` absent. Do not transfer any service-role/admin/server-secret key, password, user JWT, refresh token or database connection string. Do not attach an environment group that brings privileged credentials. No new Supabase settings, redirect configuration, schema, migrations, grants or roles are proposed. Ordinary application requests continue using the verified user JWT and existing publishable-key adapter, not a privileged server identity.

## Access and data separation

Reuse the existing verified personal Founder DEV identity and existing approved Police Tero / SEA_2026_27 editor bundle. Founder enters their own credentials. No reset, new identity or role changes. Separate hostname means a separate browser cookie/session; preserve HTTPS, Secure, HttpOnly, SameSite Strict and server-revalidated Club/Season.

The application versions are separately accessible, but **the database is shared**. Founder playtest writes in either application may be visible in the other. This is not a cloned database or frozen data snapshot. Internal playtest records remain InternalData; do not automatically delete them. UI rollback/reference means using the untouched V1 URL, not restoring or rolling back provider data.

## Later execution gate and stop conditions

1. Confirm explicit approval for this new Free service, the exact published UX SHA and environment plan. Confirm GitHub branch resolves to that SHA.
2. Read-only check Render service/name availability and remaining shared Free hours, bandwidth, build minutes and spending limits. Current account entitlement/quota was not verified during local preparation. Do not make paid changes or consume capacity that would jeopardize accepted staging.
3. If separate Free service creation is unavailable, incurs charges, or threatens baseline availability, stop. Propose continued local Founder preview while retaining the V1 URL; do not reuse or overwrite accepted staging. Any separate provider/account alternative needs fresh approval.
4. Create only the approved new service, auto-deploy Off, no pre-deploy command. Set the exact assigned public origin and only the listed variables. Check deployed SHA before acceptance. No accepted-V1 service action.
5. Founder signs in personally. Review desktop 1440 / mobile 390: shell/navigation, Login, Squad/Profile/Depth, Tactics, Calendar, Fixtures, Competitions, Match Centre, Opponent, Training, Scouting/Comparison/Recruitment; no body overflow or unexpected browser errors. Confirm existing authorized write/auth behavior without changing roles or automatically cleaning Founder data. If a product defect appears, stop and scope the fix.

## Cost / production

Expected added compute charge: $0 on Free, subject to available included capacity. This is not a guarantee that all account usage is free. Render pools 750 Free running hours per workspace each month; exhaustion suspends Free services. Bandwidth/build overages can be billed, and idle services cold-start. Check quota/spend controls before execution; no paid spending is approved. [Render Free limits](https://render.com/docs/free).

Publishable keys do not confer administrative privileges; RLS and verified user identity remain necessary. [Supabase key guidance](https://supabase.com/docs/guides/getting-started/api-keys). Render web-service/environment skills informed the plan only; no provider configuration was changed.

Production impact: none. No V1.1 or UX-001 work; no merge, production deployment, ingestion or provisioning beyond a future separately approved preview service.

## Local evidence retention

Raw files remain locally at:

- `C:/Users/wanakornchu/Documents/Codex/2026-09-02/project-gm-engineering-audit-001-you/outputs/project-gm/docs/UX_RECON/`
- `C:/Users/wanakornchu/Documents/Codex/2026-09-02/project-gm-engineering-audit-001-you/outputs/project-gm/docs/UX_000/before/`
- `C:/Users/wanakornchu/Documents/Codex/2026-09-02/project-gm-engineering-audit-001-you/outputs/project-gm/docs/UX_000/after/`

These paths are narrowly Git-ignored; no evidence was deleted. The report/index remain committed. A fresh clone will not contain the PNGs; the checked-in local UX harness can regenerate after captures. The before captures remain local reference evidence.
