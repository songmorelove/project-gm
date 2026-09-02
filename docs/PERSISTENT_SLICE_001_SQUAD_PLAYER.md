# Project GM — Persistent Slice 001: Squad / Player

Status: Proposed design; migration not authorized

Date: 3 September 2026

## OBJECTIVE

Prove the smallest durable read path while preserving the approved Squad and Player Profile experience:

```text
Canonical PostgreSQL
        ↓
Server PostgreSQL adapter
        ↓
Existing application query layer
        ↓
Existing Squad / Player contracts
        ↓
Approved UI
```

This slice moves no data and implements no database, API, Auth, or UI change. It defines the acceptance boundary for a future authorized ticket.

## RECORDS IN SCOPE

Move exactly the existing static Squad snapshot first:

- all 30 records currently exported by `app/squad-data.ts`
- the `squadSeason` record for season `2026/27`
- every existing opaque player ID (`PLY_...`)
- every current null/unknown value
- source names, source URLs, verification statuses, and last-updated values
- current squad context such as shirt number, position, loan, registration, join, contract, and public stat fields

Fixtures, competitions, tactics records, formation definitions, derived standings, attachments, injuries, discipline, scouting, and ingestion are outside this slice.

No browser-local Tactics record is migrated.

## CONCEPTUAL ENTITIES

These are logical responsibilities, not an approved physical schema:

| Entity | Minimum responsibility |
|---|---|
| Club | Stable Police Tero club identity and future authorization scope. |
| Season | Stable season identity, label, cutoff/as-of date, and competitive-match state. |
| Player | Stable person identity: opaque ID, names, aliases, nationality, DOB, portrait reference. |
| Squad membership | Player-in-club-season context: status, shirt number, position, loan, registration, join, and contract summary. |
| Player public statistics snapshot | Optional appearances, substitute appearances, goals, assists, rating, and recent form with as-of/source context. |
| Source reference | Source name, URL/reference, verification/retrieval time, and classification. |
| Field/value provenance | Links sensitive or independently sourced values to category/status/source without fabricating missing data. |
| Change/audit record | Actor/import identity, time, reason/run, and safe before/after metadata for canonical changes. |

The future physical model should normalize person identity from club/season membership. It must not copy the current `SquadPlayer` read model into one database table merely because the UI consumes a flattened object.

## CONTRACT MAPPING

The PostgreSQL adapter must return the existing ENG-003 contracts unchanged for this slice:

- `PlayerQueries.getPlayer(playerId)`
- `SquadQueries.getSquad()`
- `SquadQueries.getSquadSeason()`

Mapping rules:

- Opaque `PLY_...` IDs remain byte-for-byte stable.
- Missing facts remain `null`/Unknown or omitted according to the existing contract.
- Date-only values remain `YYYY-MM-DD`; existing display strings are mapped deliberately rather than parsed by the UI.
- Source lineage and verification status remain domain data.
- Squad list ordering must match the static adapter unless an explicit stable sort is already applied by the UI.
- Existing zero-stat behavior for a season with zero competitive matches remains compatible.
- Database enums, row names, joins, timestamps, and provider response objects never escape the adapter.

## READ OPERATIONS

### `getSquad()`

Input owned by the server:

- authorized club ID
- season ID
- authorization context

Output:

- the same 30 `SquadPlayer` contract objects for the initial snapshot
- explicit success, forbidden, unavailable, or data-integrity failure at the server boundary

### `getPlayer(playerId)`

Input:

- server-scoped club ID and season ID
- opaque player ID from the route/request
- authorization context

Output:

- one `SquadPlayer` contract when that player is in the authorized squad context
- `null`/not-found without leaking whether a player exists in another club scope

### `getSquadSeason()`

Output:

- current season label, cutoff, competitive match count, and statistics source reference in the existing `SquadSeason` shape

The application service, not the client, chooses club and season scope.

## MINIMAL WRITES

There are no end-user writes in Persistent Slice 001.

The only future write is a controlled, repeatable engineering import used to seed a non-production database from the approved static snapshot. It must:

- run under a dedicated migration/import identity
- be idempotent by stable ID and snapshot version
- never infer or fabricate missing football facts
- record source lineage and an import manifest/hash
- write an audit/import result with inserted, matched, rejected, and unchanged counts

User editing of player identity, squad membership, contract, registration, status, or statistics requires a separate approved workflow ticket.

## MIGRATION APPROACH

### Phase 1 — freeze and manifest

1. Export the current 30 records and `squadSeason` through the static adapter into a deterministic, versioned migration fixture.
2. Record source commit `5f39a59f415eaa43b5d96ef895b8d4dbd61da21b`, record count, sorted stable IDs, and a content hash.
3. Review the fixture for secrets or internal data. Current source is prototype/public snapshot data, but classification must still be explicit.
4. Keep `app/squad-data.ts` unchanged as the accepted parity fixture.

### Phase 2 — load non-production canonical records

1. Apply separately approved schema migrations to a non-production database.
2. Import clubs/seasons, players, memberships, source references, and optional snapshot facts transactionally.
3. Reject duplicates, malformed IDs/dates, unsupported classifications, or missing mandatory provenance.
4. Produce a machine-readable reconciliation report; do not silently correct values.

### Phase 3 — adapter comparison

1. Implement a server-only PostgreSQL adapter for the three read operations.
2. Run the same application contract suite against the static and PostgreSQL adapters.
3. Serialize both results deterministically and compare all fields, nulls, IDs, counts, and source references.
4. Investigate any difference; do not update expected values merely to make tests pass.

### Phase 4 — authorized DEV switch

1. Select the adapter only through server composition/configuration in DEV.
2. Keep the static adapter available as a non-production parity oracle and rollback path.
3. Exercise authenticated and unauthorized reads.
4. Run browser parity against the approved UI.
5. Do not switch production until the Product Owner accepts the reconciliation and visual/interaction evidence.

## COMPATIBILITY STRATEGY

- UI components keep importing only application contracts/query results.
- No Supabase SDK, PostgreSQL client, SQL type, or database row appears in client code.
- The current static adapter and PostgreSQL adapter implement the same observable read behavior.
- A server composition setting chooses the adapter; client bundles do not contain a database feature flag or credentials.
- Initial server responses may bootstrap the same client working surface; hash navigation remains unchanged during this slice.
- Loading/error states may be required by the future server ticket, but they must not intentionally redesign the approved screens.
- Derived presentation formatting remains in the UI; canonical football rules and authorization remain server-owned.

## AUTHORIZATION ACCEPTANCE

Even though the initial dataset is public/prototype data, the path must prove the future security boundary:

- authenticated club member can read the authorized Squad/Player slice
- unauthenticated protected request fails closed
- user without active Police Tero membership cannot access the club-scoped server response
- client-supplied `club_id` cannot change authorization scope
- request for a player outside the authorized squad does not reveal cross-club existence
- repository query and cache are scoped by club and season
- database owner/service-role credentials never enter the browser

No exact role permissions are invented by this slice; the Product Owner must approve the role/action matrix later.

## ROLLBACK STRATEGY

Before production cutover:

- switch DEV server composition back to `StaticDataAdapter`
- leave the approved UI source and static snapshot intact
- preserve the failed database and reconciliation output for diagnosis
- do not delete or mutate source records to hide a mismatch

For a future production cutover:

- deploy database changes before switching reads
- capture a pre-cutover logical database backup and verify restore procedure
- preserve the last known-good web build and static adapter
- switch the server-side adapter selector back to static only if the dataset is still safe/public and Product Owner authorizes degraded static operation
- otherwise fail closed rather than serving stale or unauthorized internal data
- rollback the web release independently from database restoration; never assume a code rollback reverses data changes

## PARITY CHECKS

### Contract/data parity

- exactly 30 Squad records
- exactly the same 30 stable player IDs, with no duplicate or missing ID
- `squadSeason.label` remains `2026/27`
- representative players including `PLY_000001` and `PLY_000002` match every field
- every null, Unknown/Public/Verified status, source name, source URL, and last-updated value matches
- deterministic full-contract hash matches the approved fixture after normalizing ordering only
- static and PostgreSQL query services return equal not-found behavior

### UI/interaction parity

- Squad opens and shows 30 players
- sorting and horizontal table navigation work
- Player Profile opens from a Squad row and through the existing player hash
- profile tabs/details and source lineage remain visible
- Tactics still receives the same Squad players and formation/placement behavior is unchanged
- desktop navigation/layout matches the approved baseline
- mobile navigation/layout matches the approved baseline
- no unexpected page-level overflow
- no browser console errors

### Security/reliability parity

- protected responses are not cached across users/clubs
- unauthorized/expired sessions fail closed
- database unavailability returns a controlled unavailable result
- import can be run twice without duplication or value drift
- logical backup can restore the non-production slice
- adapter rollback restores the static read path without a UI code change

## GO / NO-GO CRITERIA

Go to a future production migration only when:

- GitHub durable private repository exists with full history and baseline tag
- provider architecture and budget are approved
- schema and migration are separately reviewed
- 100% field-level reconciliation passes
- authorization tests pass
- database backup and isolated restore pass
- desktop/mobile browser parity passes
- rollback is rehearsed

Any fabricated value, missing source lineage, ID drift, authorization bypass, unreconciled difference, or failed restore is a no-go.

## EXPLICITLY DEFERRED

- physical PostgreSQL schema and SQL migrations
- PostgreSQL/provider provisioning
- Auth implementation or UI
- player/squad editing commands
- Tactics persistence
- fixture migration
- attachments
- automated ingestion or scraping
- production deployment or production Sites changes
