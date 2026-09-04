# Project GM Data Model V1 — Squad / Player

Status: ENG-006 implemented and applied to the authorized non-production provider

Date: 4 September 2026

## Scope

This is the smallest canonical PostgreSQL model needed for the locked Squad and Player Profile slice. It preserves the 30-player public prototype snapshot without introducing Tactics persistence, fixtures, match events, Training, Scouting, Opponents, Squad Depth, attachments, ingestion, or end-user editing.

All physical objects use the `project_gm_` prefix in Supabase's exposed `public` schema. This avoids an out-of-band dashboard setting for an additional exposed schema and keeps the ENG-006 objects visibly separate from `public.eng005_validation_runs`.

## Canonical entities

| Table | Responsibility | Stable identity |
|---|---|---|
| `project_gm_clubs` | Club scope for authorization and memberships | `CLB_POLICE_TERO` |
| `project_gm_seasons` | Club season, source cutoff, match count, and statistics lineage | `SEA_2026_27` |
| `project_gm_players` | Person identity and intrinsic player facts | Existing `PLY_000001`–`PLY_000030` IDs |
| `project_gm_player_aliases` | Ordered alternative names; never separate identities | `(player_id, alias)` |
| `project_gm_positions` | Controlled position codes and labels | Existing position code |
| `project_gm_player_positions` | Player-to-position mapping, source label, and status; controlled code may remain null when unresolved | Deterministic `PPO_<player_id>_<code-or-UNMAPPED>` |
| `project_gm_squad_memberships` | Player-in-club-season context and stable source ordering | `SQM_2026_27_<player_id>` |
| `project_gm_contracts` | Contract facts separated from the membership read model | `CTR_2026_27_<player_id>` |
| `project_gm_source_records` | Normalized source name, URL, classification, and retrieval time | Deterministic `SRC_ENG006_...` ID |
| `project_gm_import_runs` | Snapshot source commit, content hash, count, identity, and result | `ENG006_SQUAD_PLAYER_V1` |

The database read views `project_gm_squad_player_v1` and `project_gm_squad_season_v1` flatten these normalized records only at the repository boundary. Database column names and joins do not escape the server adapter.

## Relationships

- A club owns many seasons and squad memberships.
- A player may have many aliases, position mappings, and season memberships.
- A squad membership belongs to exactly one player, club, and season.
- This slice stores at most one contract summary per squad membership.
- Membership, contract, and season-stat facts reference normalized source records.
- The primary position is constrained to one per player for this slice. Its controlled `position_code` is nullable so an existing unresolved source label such as “Midfielder” is preserved without fabrication.

## Identity rules

1. Product GM `PLY_...` IDs are canonical and remain byte-for-byte stable.
2. Names and aliases never create or replace identity.
3. Future external-source identifiers belong in a separately approved identity mapping linked to `player_id`; they must never become the primary key.
4. The seed rejects malformed or duplicate player IDs before producing SQL.
5. Club, season, membership, contract, source, and snapshot IDs are deterministic for repeatability.

## Null and status rules

- Unknown factual values remain SQL `NULL` when their application contract is nullable.
- Explicit `Unknown`, `Public`, and `Verified` values remain domain statuses and are constrained by the schema.
- `PublicFact`, `VerifiedFact`, `InternalData`, `Analysis`, and `Unknown` remain distinct source classifications.
- Optional application properties remain omitted when the static contract omitted them; the adapter does not invent zeroes or empty facts.
- The existing presentation rule that displays zero performance statistics before a competitive match remains in the UI and is not persisted as fabricated player statistics.

## Lineage model

`project_gm_source_records` stores source name, URL, category, and normalized retrieval timestamp. Memberships reference the squad source, contracts reference the contract source, and seasons reference the statistics source. Entity-level `data_status` columns preserve the status shown by the current product. `last_updated_at` is stored as `timestamptz`; the adapter deliberately maps it back to the existing ICT display contract.

The first snapshot is traced to source commit `5f39a59f415eaa43b5d96ef895b8d4dbd61da21b`, source blob `05ddb221a07f87fea8b173e1cf82594aea7e202e`, and the SHA-256 recorded in `supabase/seeds/eng006-squad-player-v1.manifest.json`.

## Authorization boundary

RLS is enabled on every ENG-006 base table. `anon` and `authenticated` receive no direct table/view grant or policy in this slice. The read views use `security_invoker`, so they do not bypass base-table RLS. Only the server-side adapter may use the validation server credential, and no credential or provider row type is imported by the client UI.

The dataset is the existing public prototype snapshot. Full club membership and role policy is intentionally not invented by ENG-006 and remains a separate authorized application-authentication ticket.

## Intentionally unmodeled

Fixture and competition persistence, player statistics history, tactics, injuries, discipline, attachments, audit-event history beyond the import manifest, external identity mappings, end-user commands, full club roles, raw/staging ingestion, and all other locked architecture domains are deferred.
