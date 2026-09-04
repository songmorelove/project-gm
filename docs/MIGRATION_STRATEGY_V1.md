# Project GM Migration Strategy V1

Status: ENG-006 non-production migration applied and verified

Date: 4 September 2026

## Target and isolation

The only authorized target for ENG-006 is the existing non-production Supabase project `project-gm-validation` (`fkfzuvuiqlvioamcnyqe`) in Singapore on the Free plan. Supabase's internal `main / PRODUCTION` branch label does not make this a Project GM production environment. No production project, data, credential, Render service, or spending is in scope.

The pre-existing `public.eng005_validation_runs` table and all ENG-005 Auth/Storage evidence are outside the migration and are not altered.

## Versioned order

1. `202609040001_eng006_squad_player_schema.sql` creates the ten prefixed canonical tables, constraints, RLS posture, and two read views.
2. `202609040002_eng006_squad_player_seed.sql` transactionally upserts the exact 30-player snapshot, aliases, positions, memberships, contracts, sources, season, and import manifest.
3. `202609040003_eng006_nullable_position_compat.sql` safely corrects an already-created ENG-006 position table so the intentionally unmapped `PLY_000015` position remains null; a fresh database already receives this shape from step 1.
4. `scripts/generate-eng006-seed.mjs` reproducibly regenerates step 2 and its manifest from the frozen static parity oracle.
5. Application parity runs against static and database adapters before the DEV selector is set to `database`.

All migrations are transactional. Schema creation is guarded with `if not exists`; read views are replaceable; seed records use deterministic keys and conflict handling. A second seed run matches/upserts the same snapshot rather than creating duplicate players, aliases, memberships, contracts, or import runs.

## Non-production execution record

The Product Owner authorized execution against `project-gm-validation` on 4 September 2026. Schema migration `001` completed. The first `002` attempt failed atomically because the original `project_gm_player_positions.position_code` primary-key shape rejected the deliberately null controlled position for `PLY_000015`; no seed rows were committed. The Git-tracked schema was corrected for fresh installs, and compatibility migration `003` changed only that already-created ENG-006 table by introducing a deterministic row ID before removing the obsolete composite primary key and nullability restriction.

Migration `003` then completed, followed by two successful executions of regenerated migration `002`. The second execution left all canonical counts and the snapshot fingerprint unchanged, proving the intended provider-level repeatability. No ENG-005 table, Auth configuration, Storage configuration, or production resource was changed.

## Application switch

`PROJECT_GM_DATA_ADAPTER` is a server-only selector:

- omitted or `static`: the approved static adapter remains active
- `database`: the server loads the canonical Supabase views and constructs the existing synchronous application query service from that snapshot
- any other value: composition fails visibly

Database mode also requires server-only `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. Optional `PROJECT_GM_CLUB_ID` and `PROJECT_GM_SEASON_ID` default to the frozen Police Tero 2026/27 scope. A failed request, invalid status, malformed ID, season-count mismatch, or player-count mismatch throws a controlled server error. There is no silent fallback to static data.

Fixtures remain on their existing static adapter because fixture persistence is outside ENG-006. The approved client receives only `SquadPlayer`, `SquadSeason`, `Fixture`, and `FixtureSource` application contracts.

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

For the non-production database, `supabase/rollback/202609040001_eng006_squad_player_schema.rollback.sql` drops only the two ENG-006 views and ten `project_gm_` tables in dependency order. It does not touch `eng005_validation_runs`, Auth, Storage, or any production resource. The rollback is intentionally explicit and destructive to the ENG-006 slice, so it requires separate execution authorization.

Production remains blocked until the mandatory isolated backup/restore exercise in `BACKUP_RECOVERY_VALIDATION_V1.md` passes and the Render Node major is pinned. No real private/internal club data may enter production before that gate.

## Provider action gate — satisfied for ENG-006

Before the first provider application, the exact Supabase project, affected objects, isolation, rollback, and zero expected incremental charge were reported. The Product Owner explicitly confirmed execution. That confirmation covered only the three Git-tracked ENG-006 migrations in this non-production project; the rollback remains separately destructive and was not executed.
