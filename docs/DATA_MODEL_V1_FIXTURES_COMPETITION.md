# Project GM Data Model V1 — Fixtures and Competition

Status: ENG-008 applied and validated in the non-production Supabase project

Date: 4 September 2026

## Scope

This vertical slice persists only the approved 17-match Police Tero 2026/27 fixture snapshot and the Competition context already visible in Fixtures, Calendar, and Competitions. It reuses the ENG-006 `project_gm_clubs`, `project_gm_seasons`, and `project_gm_source_records` entities. It does not add ingestion, Match Events, player match statistics, standings, live state, or performance data.

## Canonical relationships

- `project_gm_competitions` identifies a competition independently from its display name (`CMP_ENG008_001`).
- `project_gm_competition_seasons` relates that competition to the existing canonical season (`CPS_ENG008_001` → `SEA_2026_27`).
- `project_gm_competition_participants` records the 18 approved participating clubs in deterministic display order. Police Tero reuses `CLB_POLICE_TERO`; 17 opponents receive stable internal `CLB_ENG008_*` identities.
- `project_gm_matches` is the single Fixture/Result entity. Its stable ID is `MCH_ENG008_NNN`; `legacy_fixture_id` preserves the approved `md01`–`md17` UI identity.
- `project_gm_fixture_import_runs` records the deterministic snapshot ID, original source commit/blob, content hash, count, and rerun outcome.

No separate venue table is introduced because the approved snapshot contains only a nullable venue label. `venue_name` therefore preserves known `NT Stadium` values and null away venues without inventing venue identities.

## Match state model

One Match begins as `SCHEDULED` and may later transition to `FINISHED`, `POSTPONED`, or `CANCELLED`. A finished Match requires both scores; every other state requires null scores. Fixture and Result are not separate records. Home and away clubs must differ, and the protected `club_scope_id` must be one of them.

All 17 ENG-008 records are `SCHEDULED` with null scores. No result, table position, leader, or performance statistic is inferred.

## Identity and idempotency

Canonical IDs are opaque, stable, and independent of display names. The database additionally rejects duplicate legacy fixture IDs and duplicate competition-season/home/away/kickoff tuples. The generated seed uses deterministic IDs and upserts. Before mutation it rejects reuse of `ENG008_FIXTURES_COMPETITION_V1` with a different SHA-256 hash.

## Lineage

`SRC_ENG008_001` records the exact existing Thai League fixture announcement label and URL as `VerifiedFact`. Each Match stores the source relationship, the existing `Verified` source status, and the approved source verification date `2026-08-27`. The engineering import time `2026-09-04T00:00:00Z` is recorded separately and is not presented as football-event verification time.

The seed manifest points to source commit `5f39a59f415eaa43b5d96ef895b8d4dbd61da21b` and original fixture-data blob `57314b22668df740ec012e500ea1d21084c6e229`.

## Authorization

ENG-008 adds `fixtures:read` to the existing `ROLE_SQUAD_READER_V1` role. Authenticated reads are constrained by the ENG-007 club-membership function and PostgreSQL RLS. An authorized Police Tero member may receive the Police Tero Match rows plus the minimum related competition, participant, club, season, and source context. Users without that club permission and anonymous users fail closed. Ordinary reads use the publishable key plus verified user JWT; service-role credentials remain outside the client and ordinary user path.

## Application boundary

Provider rows are mapped on the server into provider-neutral `Match`, `Fixture`, `FixtureSource`, and `Competition` contracts. Fixtures and Calendar consume the same `Match` snapshot. The client does not import database records, table names, Supabase types, or credentials.

## Rollback and deferred domains

The Git-tracked rollback removes only ENG-008 views, policies, permission mapping, five new tables, 17 ENG-008 opponent clubs, and `SRC_ENG008_001`. It preserves ENG-005 validation, ENG-006 Squad/Player data, ENG-007 identity/membership objects, Auth, and Storage. Executing rollback is destructive to this non-production slice and requires separate authorization.

Deferred: automated ingestion, scraping, live Match updates, Match Events, results ingestion, standings, leaders, player match statistics, venue normalization, and every Architecture V1 module outside this ticket.

## Non-production validation record

On 4 September 2026, the Product Owner authorized the schema and seed migrations for Supabase project `project-gm-validation` (`fkfzuvuiqlvioamcnyqe`, Singapore, Free). Both migrations completed successfully. A second seed execution recorded `matched` and preserved exactly 17 Matches, 18 competition participants, and the canonical snapshot hash. The existing 30-player ENG-006 dataset was unchanged.

Live checks proved that an authenticated Police Tero member with `ROLE_SQUAD_READER_V1` could read 17 fixtures, one competition context, and 30 squad players. An authenticated user without membership, a cross-club request, and an anonymous request received no domain data. The database-backed conventional Node application reproduced the approved Fixtures, Calendar, Competitions, Squad, Player Profile, and Tactics behavior on desktop and mobile without body overflow or browser console errors.
