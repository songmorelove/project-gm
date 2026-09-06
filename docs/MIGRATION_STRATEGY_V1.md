# Project GM Migration Strategy V1

Status: ENG-006 through ENG-009 applied and validated in non-production

## ENG-011 approved DEV provider execution

The approved current main includes ENG-010 and its separately approved cleanup. ENG-011 migration 20260906044555_eng011_fixture_plans.sql was applied once after explicit approval, following ENG-010, and recorded as hosted version 20260906102659. Do not rerun it or earlier migrations. Approved synthetic validation retained one Master Tactic, two Fixture Plans and three temporary role assignments pending separate cleanup approval. See ENG_011_VALIDATION_RESULT.md for exact IDs and evidence, and FIXTURE_TACTICAL_PLAN_AUTHORIZATION_ENG_011.md for rollback scope. This document does not authorize further provider writes, rollback, cleanup or merge.

Date: 4 September 2026

## Target and isolation

The only authorized target for ENG-006 through ENG-008 is the existing non-production Supabase project `project-gm-validation` (`fkfzuvuiqlvioamcnyqe`) in Singapore on the Free plan. Supabase's internal `main / PRODUCTION` branch label does not make this a Project GM production environment. No production project, data, credential, Render service, or spending is in scope.

The pre-existing `public.eng005_validation_runs` table and all ENG-005 Auth/Storage evidence are outside the migration and are not altered.

## Versioned order

1. `202609040001_eng006_squad_player_schema.sql` creates the ten prefixed canonical tables, constraints, RLS posture, and two read views.
2. `202609040002_eng006_squad_player_seed.sql` transactionally upserts the exact 30-player snapshot, aliases, positions, memberships, contracts, sources, season, and import manifest.
3. `202609040003_eng006_nullable_position_compat.sql` safely corrects an already-created ENG-006 position table so the intentionally unmapped `PLY_000015` position remains null; a fresh database already receives this shape from step 1.
4. `scripts/generate-eng006-seed.mjs` reproducibly regenerates step 2 and its manifest from the frozen static parity oracle.
5. Application parity runs against static and database adapters before the DEV selector is set to `database`.
6. `202609040004_eng007_club_authorization.sql` adds the approved Supabase Auth-linked, club-scoped role/permission model and RLS policies.
7. `202609040005_eng008_fixtures_competition_schema.sql` adds five fixture/competition tables, two security-invoker views, and the `fixtures:read` policy surface.
8. `202609040006_eng008_fixtures_competition_seed.sql` deterministically imports the exact 17-match, 18-participant approved snapshot. `scripts/generate-eng008-seed.mjs` is its reproducible source.
9. `202609050001_eng009_squad_depth.sql` adds the isolated Squad Depth chart/entry model, security-invoker view, authenticated write RPC, least-privilege actions, and RLS. It seeds no depth chart, rank, recommendation, or other subjective data.

All migrations are transactional. Schema creation is guarded with `if not exists`; read views are replaceable; seed records use deterministic keys and conflict handling. A second seed run matches/upserts the same snapshot rather than creating duplicate players, aliases, memberships, contracts, or import runs.

## Non-production execution record

The Product Owner authorized execution against `project-gm-validation` on 4 September 2026. Schema migration `001` completed. The first `002` attempt failed atomically because the original `project_gm_player_positions.position_code` primary-key shape rejected the deliberately null controlled position for `PLY_000015`; no seed rows were committed. The Git-tracked schema was corrected for fresh installs, and compatibility migration `003` changed only that already-created ENG-006 table by introducing a deterministic row ID before removing the obsolete composite primary key and nullability restriction.

Migration `003` then completed, followed by two successful executions of regenerated migration `002`. The second execution left all canonical counts and the snapshot fingerprint unchanged, proving the intended provider-level repeatability. No ENG-005 table, Auth configuration, Storage configuration, or production resource was changed.

After separate Product Owner authorization, ENG-008 schema migration `005` and seed migration `006` completed in order. Re-running `006` recorded `matched` while preserving 17 Matches, 18 participants, the frozen snapshot hash, and all 30 ENG-006 players. Live database exports matched the static oracle exactly. RLS checks passed for authorized Police Tero membership, no-membership denial, cross-club denial, and anonymous denial. No ENG-005 validation table, Auth configuration, Storage configuration, production resource, or provider plan was changed.

After the ENG-009 provider gate was separately authorized, migration `202609050001_eng009_squad_depth.sql` was applied once and recorded by the provider as `eng009_squad_depth`. It created only the approved Squad Depth objects and catalogue mappings and seeded no chart or rank. The existing authorized synthetic DEV membership received the editor role exactly once; no Auth user was created. Live reader/editor/no-membership/cross-club/anonymous checks passed. The resulting single six-entry synthetic centre-back order is disposable DEV validation data, not a seed or football fact, and remains because destructive cleanup was not authorized. Canonical counts remained 30 Squad players and 17 Matches, and the canonical player-position fingerprint was unchanged before and after validation.

## Application switch

`PROJECT_GM_DATA_ADAPTER` is a server-only selector. After ENG-008 parity passed, the DEV default became `database`:

- omitted or `database`: the server loads the canonical Supabase views and constructs the existing synchronous application query service from that snapshot
- `static`: the approved static adapter remains available only as the explicit parity/rollback oracle
- any other value: composition fails visibly

Database mode also requires server-only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`; each ordinary request uses the verified authenticated user's bearer token. Optional `PROJECT_GM_CLUB_ID` and `PROJECT_GM_SEASON_ID` default to the frozen Police Tero 2026/27 scope. A failed request, invalid status, malformed ID, season-count mismatch, player-count mismatch, fixture-count mismatch, or competition mismatch throws a controlled server error. There is no silent fallback to static data.

Fixtures, Calendar, and Competition now use the same authorized database snapshot. The approved client receives only provider-neutral `SquadPlayer`, `SquadSeason`, `Match`, `Fixture`, `FixtureSource`, and `Competition` application contracts. Static data remains a temporary parity/rollback oracle, never an automatic fallback.

## Verification sequence

1. Re-run the seed generator and require an unchanged manifest hash.
2. Apply schema and seed to the confirmed non-production provider target only after the Product Owner gate.
3. Query both views with server credentials and require exactly one season plus 30 ordered players.
4. Compare deterministic JSON from the database adapter to the static adapter, including every property, null, alias order, status, URL, and ICT timestamp.
5. Re-run the seed and prove counts and hashes do not drift.
6. Start the conventional Node runtime with `PROJECT_GM_DATA_ADAPTER=database` and verify Squad, Player Profile, Tactics consumption, desktop/mobile layout, overflow, and browser console.
7. Run Vinext and conventional builds, TypeScript, lint, Node tests, and existing Python tests.

## Rollback

Before any production cutover, switching the server-only selector back to `static` restores the approved public snapshot without changing UI code. Database failures remain available for diagnosis; no mismatch is hidden by automatic fallback.

For the non-production database, `supabase/rollback/202609040001_eng006_squad_player_schema.rollback.sql` covers the ENG-006 slice. The separate `supabase/rollback/202609040004_eng007_club_authorization.rollback.sql` and `supabase/rollback/202609040005_eng008_fixtures_competition_schema.rollback.sql` files isolate their later slices. The ENG-008 rollback removes its two views, policies, permission mapping, five tables, 17 new opponent clubs, and one source record while preserving ENG-005, ENG-006, ENG-007 Auth/membership data, and Storage. Every rollback is destructive and requires separate execution authorization.

The separate `supabase/rollback/202609050001_eng009_squad_depth.rollback.sql` removes only ENG-009 objects and catalogue mappings. It preserves the canonical Squad, authorization membership, fixture, and competition baselines, but destroys saved DEV Squad Depth ordering and therefore requires separate authorization.

## Provider action gate — satisfied for ENG-009

Before application, the exact non-production target, chart/entry tables, view and RPC, role/permission changes, RLS posture, zero subjective seed, temporary existing-user editor assignment, rollback scope, zero expected incremental cost, and no production impact were reported. The Product Owner explicitly authorized the migration and role assignment. The migration was applied once; the rollback was not run and remains separately destructive.

## Provider action gate — satisfied for ENG-008

Before application, the exact non-production target, five new tables, two views, RLS and permission changes, 17-Match seed, rollback scope, reversibility, zero expected incremental cost, and no production impact were reported. The Product Owner explicitly confirmed both migrations and the SQL Editor execution. The rollback remains separately destructive and was not executed.

Production remains blocked until the mandatory isolated backup/restore exercise in `BACKUP_RECOVERY_VALIDATION_V1.md` passes and the Render Node major is pinned. No real private/internal club data may enter production before that gate.

## Provider action gate — satisfied for ENG-006

Before the first provider application, the exact Supabase project, affected objects, isolation, rollback, and zero expected incremental charge were reported. The Product Owner explicitly confirmed execution. That confirmation covered only the three Git-tracked ENG-006 migrations in this non-production project; the rollback remains separately destructive and was not executed.
