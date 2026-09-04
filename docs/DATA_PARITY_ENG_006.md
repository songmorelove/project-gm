# Project GM Data Parity — ENG-006

Status: PROVIDER MIGRATION AND CONTRACT PARITY VERIFIED; final browser regression pending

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

The remaining acceptance evidence is the database-mode browser regression and final all-gates run; no browser pass is claimed in this document until those checks complete.
