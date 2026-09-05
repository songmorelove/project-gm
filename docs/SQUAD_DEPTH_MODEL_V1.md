# Project GM Squad Depth Model V1

Status: ENG-009 implemented and validated against the approved non-production provider

Date: 5 September 2026

## Scope

Squad Depth V1 is the locked Squad sub-surface for factual position availability and optional staff-authored depth ordering. It is not a separate module and does not change canonical player identity, Squad membership, position facts, Tactics, fixtures, or competition data.

## Data separation

Factual availability is derived from active `project_gm_squad_memberships` joined to `project_gm_player_positions`. Only controlled positions with `Public` or `Verified` status are eligible. A player may appear in more than one factual position group when more than one source-supported relationship exists. An unresolved position remains in the explicit “Unassigned / Unknown Position” group and is never inferred.

Staff depth order is a separate `InternalData` overlay. `project_gm_squad_depth_charts` provides the club-season aggregate and audit ownership; `project_gm_squad_depth_entries` stores exact position-specific ranks. There is at most one active chart per club and season, one occurrence of a player per position, and one player at each rank. A saved position order must contain every and only currently eligible player in that position.

No depth ordering is seeded. Until authorized staff save a complete order, each group is labelled `UNRANKED FACTUAL GROUP` and follows canonical Squad source order solely for deterministic presentation. The presentation order is not a selection, recommendation, rating, or inferred depth rank.

## Write lifecycle

The browser keeps reordering in an in-memory draft. Cancel discards that draft without a server request. Save sends only a position code and ordered canonical player IDs to a same-origin server endpoint. The application validates exact eligibility, then the authenticated PostgreSQL RPC atomically replaces entries for that one position and stamps `created_by`, `updated_by`, `created_at`, and `updated_at`. Clear deletes only the selected position's staff entries; factual availability remains unchanged.

The `project_gm_squad_depth_v1` security-invoker view returns factual position rows plus an optional authorized staff rank. Server adapters map this provider shape into the provider-neutral `SquadDepth` application contract. Static mode derives the same factual groups from the frozen 30-player parity reference and never fabricates staff ordering.

## Non-production validation record

The Product Owner authorized and the engineering session applied `202609050001_eng009_squad_depth.sql` once to `project-gm-validation` (`fkfzuvuiqlvioamcnyqe`). The provider migration history records it as `eng009_squad_depth`. The initial state contained 30 factual Squad rows, two explicit unknown-position rows, and zero charts or ranks.

The existing authorized Police Tero synthetic DEV membership had `ROLE_SQUAD_EDITOR_V1` assigned exactly once. A reader-only synthetic identity retained `squad_depth:read` and not `squad_depth:write`. An editor saved a complete six-player centre-back order, reloaded it, changed the order, and reloaded the changed order. A same-sized order containing an ineligible goalkeeper was rejected by the provider function. The final changed order remains one clearly disposable DEV validation chart with six `InternalData` entries; it is not a seed or football fact and was not deleted because cleanup was not authorized.

The no-membership identity received zero view, chart, and entry rows. The authorized Police Tero editor received no cross-club permission or rows, and the anonymous role had neither view SELECT nor RPC EXECUTE permission. Player, membership, position, Match, fixture, and competition rows were not written by this validation.

## Integrity and rollback

Stable `PLY_` player IDs remain the only player reference. Foreign keys, uniqueness constraints, guard triggers, RLS, application validation, and the write RPC defend the same eligibility rules. The migration does not update ENG-006 player, position, or membership facts and does not change ENG-008 match data.

`supabase/rollback/202609050001_eng009_squad_depth.rollback.sql` removes the ENG-009 view, RPC, policies, tables, role, permissions, and mappings. It is destructive to saved DEV Squad Depth ordering and requires separate authorization.

## Intentionally deferred

Starting-XI recommendations, AI or ability ranking, tactical or injury suitability, match selection, recruitment recommendations, external research, ingestion, Tactics persistence, Training, Opponent Analysis, Match Events, player match statistics, and production deployment remain outside ENG-009.
