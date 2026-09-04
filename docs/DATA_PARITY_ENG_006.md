# Project GM Data Parity — ENG-006

Status: COMPLETE — provider, application-contract, and browser parity verified

Date: 4 September 2026

## Oracle

The sole data oracle is `app/squad-data.ts` at source commit `5f39a59f415eaa43b5d96ef895b8d4dbd61da21b`. ENG-006 performs no web research, enrichment, inference, or correction.

| Check | Local result |
|---|---|
| Squad count | PASS — exactly 30 |
| Stable identities | PASS — unique `PLY_000001`–`PLY_000030` |
| Unmapped position | PASS locally — `PLY_000015` retains source label `Midfielder` with null controlled code |
| Season | PASS — `2026/27` |
| Fixture data | Unchanged and outside persistent slice |
| Null/Unknown preservation | PASS in database-row mapper test |
| Alias order/content | PASS in full-object mapper comparison |
| Status semantics | PASS; adapter validates the three current statuses |
| Source names and URLs | PASS in full-object mapper comparison |
| Last-updated value | PASS; canonical UTC instant maps to the existing ICT string |
| Deterministic manifest | PASS — SHA-256 `990f5edf85174acec354f76a6d18aa531e8fcdceee3c3806433054ac74298b7a` |
| Duplicate seed safety | PASS — seed executed twice against the provider without count or fingerprint drift |
| Database unavailability | PASS — missing credentials reject visibly; no static fallback |
| Client secret isolation | PASS — client source contains no provider env or schema reference |
| Provider objects | PASS — 10 canonical tables and 2 security-invoker views |
| Provider player identities | PASS — 30 rows and 30 distinct stable `PLY_` IDs |
| Provider squad membership | PASS — 30 memberships for `SEA_2026_27` |
| Provider aliases | PASS — 17 normalized alias rows |
| Provider null position | PASS — exactly one intentionally unmapped row for `PLY_000015` |
| Provider lineage | PASS — zero current membership/contract source-lineage gaps |
| Provider RLS/grants | PASS — RLS on all 10 tables; no `anon` or `authenticated` SELECT grants |
| ENG-005 isolation | PASS — `eng005_validation_runs` remains present and untouched |

The automated parity test maps database-shaped rows for all 30 players through `mapDatabaseSquadRow` and requires deep equality with the static array. This covers all present fields, omitted optional fields, explicit nulls, aliases, statuses, source references, dates, and ordering.

The live `project_gm_squad_player_v1` and `project_gm_squad_season_v1` query results were exported from the authenticated SQL Editor into ignored local `work/` evidence files. `scripts/verify-eng006-provider-export.mjs` sent all 30 live provider rows through the production mapper and deep-compared both resulting application contracts with the static oracle. The comparison passed exactly. Provider data and the manifest both reported SHA-256 `990f5edf85174acec354f76a6d18aa531e8fcdceee3c3806433054ac74298b7a`.

## Provider execution evidence

The schema and compatibility migrations completed, and the seed completed twice. Read-only verification returned:

- 10 canonical tables and 2 canonical views
- 30 players, 30 distinct stable player IDs, and 30 current-season memberships
- 17 aliases and one preserved null controlled position
- zero lineage gaps for the current slice
- all 10 tables with RLS enabled
- zero `anon` and zero `authenticated` SELECT privileges
- one preserved ENG-005 validation table
- unchanged snapshot fingerprint after the second seed execution

## Database-mode application and browser evidence

The existing non-production Render service `project-gm-validation-web` (`srv-dacofn7avr4c73fvrit0`) deployed commit `b9379d452a42a44731efd11b7c8d21c391b887f9` from `eng-006-canonical-data-foundation`. Its encrypted environment retained the existing Supabase URL and server secret and added only `PROJECT_GM_DATA_ADAPTER=database`. Render built the conventional Next.js application successfully and started it in Singapore without reading or exposing any credential value.

At `https://project-gm-validation-web.onrender.com`, the live server returned the canonical Supabase data through the production database adapter:

| Check | Result |
|---|---|
| Squad | PASS — 30 rendered table rows, season `2026/27`, cutoff `26 Aug 2026` |
| Player Profile | PASS — `PLY_000001`, facts, statuses, and source lineage opened correctly |
| Tactics consumption | PASS — database-fed player selected and placed; formation changed to `4-2-3-1` |
| Calendar | PASS |
| Fixtures | PASS |
| Competitions | PASS |
| Desktop viewport | PASS — 1425 px client/scroll/body width; no unexpected body overflow |
| Mobile viewport | PASS — 375 px client/scroll/body width; Player Profile 390/390 px; no unexpected body overflow |
| Browser console | PASS — no entries on desktop or mobile |

The same UI regression was also run against the local conventional production build with the static selector. It produced the same 30-row Squad, Player Profile, Tactics formation/placement behavior, module navigation, overflow measurements, and empty browser console. This provides both a rollback-path check and a database-path check without changing the approved UI.

No production service was deployed. The existing Free validation web service was reused, no provider plan was changed, and no incremental paid resource was created.

## Final engineering gate

After the provider and browser checks, the deterministic generator and live-export parity verifier passed again. Vinext production build, conventional Next.js production build, standalone TypeScript validation, lint, all 14 Node tests, and all 3 existing Python validation tests passed. The recurring Vite test diagnostic that port `24678` was already in use did not fail or skip any test and is not an ENG-006 product regression.
