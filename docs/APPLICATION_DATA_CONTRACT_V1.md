# Project GM — Application Data Contract V1

ENG-012 update: `ClubWorkspace`, `ClubWorkspaceRepository`, `selectClubWorkspace` and `requireRenderedScope` define the provider-neutral active Club + Season boundary. `getCompetitions()` reads only the authorized scope. Runtime adapters accept truthful empty snapshots and validate returned scope; exact Police Tero counts remain historical parity assertions, not universal requirements. See `CLUB_CONTEXT_MODEL_V1.md` for current behavior; the original ENG-003 notes below are historical.

Status: Engineering contract baseline

## ENG-011 extension

FixturePlan and SaveFixturePlan in application/fixture-plans.ts add one independent InternalData preparation aggregate per canonical Match and club. Planned XI/bench remain distinct from tactical assignments and never represent an actual lineup. Source Master ID/revision records snapshot provenance. FixturePlansRepository/FixturePlansService provide authorization-aware read/save boundaries with optimistic revision checks. Read models include the shared ENG-010 TacticalBoard geometry/marker contracts. See MATCH_CENTRE_MODEL_V1.md; historical baseline notes below are not new implementation instructions.

Date: 2 September 2026

## Purpose

These TypeScript contracts form the stable boundary between the approved UI and future backend implementations. They describe the minimum data the current product consumes. They are not PostgreSQL tables, HTTP response schemas, scraper records, or a complete model of every locked future workflow.

The executable definitions live in `application/contracts.ts` and `application/ports.ts`.

## Contract rules

- IDs are opaque stable strings. UI code must not parse database meaning from them.
- Dates are represented as date-only `YYYY-MM-DD` strings where the current UI uses dates. Instants crossing a future API boundary must use ISO 8601 with an offset or UTC `Z`.
- Nullable fields represent data that is unavailable or not verified. They must not be replaced with fabricated values.
- Source lineage is domain data and must survive every adapter mapping.
- `DataStatus` preserves the approved UI labels: `Verified`, `Public`, and `Unknown`.
- `DataCategory` establishes the canonical application vocabulary: `PublicFact`, `VerifiedFact`, `InternalData`, `Analysis`, and `Unknown`.
- Database types, ORM records, provider SDK objects, and raw ingestion payloads must be mapped before crossing this boundary.
- Contracts may be extended compatibly when an approved locked workflow needs more data. Unused future fields are not added speculatively.

## Current entity contracts

### Player

Core person identity currently needed by the Squad and Player Profile UI:

- stable ID
- display and full names
- aliases
- nationality and optional second nationality
- date of birth
- optional portrait URL

### SquadPlayer

Extends `Player` with current-squad context:

- shirt number and position
- source position and verification statuses
- height and preferred foot
- squad, loan, registration, join, and contract status
- public source names and URLs
- last-updated value
- optional salary, appearances, goals, assists, rating, and recent form

This is an application read model, not a signal that contracts, registrations, performance, and players should be stored in one future database table.

### Fixture

The scheduled match information currently required by Calendar and Fixtures:

- stable fixture ID
- matchday, date, and kick-off time
- opponent, home/away marker, and venue
- competition name

`FixtureSource` preserves its source label, URL, and optional verification time.

### Match

Defines the minimum distinction between a scheduled fixture and a played/cancelled match:

- stable match ID
- related Fixture read model
- match status
- home and away club names
- nullable home and away scores

No match events, lineups, or statistics are included because the current UI has no verified records for them.

### Competition

Defines identity, season, and participating club names. Current standings and leaders remain derived UI placeholders; they are not promoted to verified contract fields.

### Tactic

ENG-010 extension: see TACTICS_MODEL_V1.md. The legacy draft fields below remain compatible, while MasterTactic adds club-season identity, revision, audit, active/default state and shared board contracts. MasterTacticsRepository is the executable authorized query/command port. Browser storage is no longer authoritative; the historical implementation notes below describe ENG-003.

Preserves the existing browser record exactly:

- version `1`
- name and base formation
- formation by tactical phase
- player placement by phase and slot
- Starting XI and bench player IDs
- last-edited instant

Set Pieces and Tactical Board contracts are not added because those locked features are not implemented in the current product.

## Query boundary

The executable read responsibilities are:

- `PlayerQueries.getPlayer(playerId)`
- `SquadQueries.getSquad()`
- `SquadQueries.getSquadSeason()`
- `FixtureQueries.getFixture(fixtureId)`
- `FixtureQueries.getFixtures()`
- `FixtureQueries.getFixtureSource()`
- `CompetitionQueries.getCompetition(competitionId, seasonId)`
- `TacticQueries.getTactic(tacticId)`

The current static proof implements Player, Squad, and Fixture queries. Competition and Tactic query interfaces define the next boundary but have no server or database implementation.

Static read methods are synchronous because the data is already loaded in the application bundle. A future HTTP/database implementation should perform asynchronous I/O on the server, validate and authorize the result, and then construct the same client-facing snapshot. UI components should not become transport clients.

## Command boundary

The first defined command responsibility is:

- `TacticCommands.saveTactic(tactic)`

It returns a Promise because durable writes will be asynchronous. No server implementation exists. Current Tactics continues writing its version-1 record directly to the existing browser key for parity.

Future commands must express application intent, validate authorization server-side, and return explicit success or failure results. They must not expose SQL operations or provider SDK calls.

## Static compatibility flow

```text
app/squad-data.ts + app/fixture-data.ts
                    ↓
          StaticDataAdapter
                    ↓
        ProjectGmQueryService
                    ↓
           Existing UI modules
```

Only the adapter imports the hardcoded source modules. `app/page.tsx` now consumes the application query service for Squad/Player and Fixtures.

## Compatibility and evolution

- Adding optional fields is compatible when their meaning and classification are documented.
- Renaming or changing the meaning of existing fields requires a contract version decision and adapter compatibility tests.
- Backend DTOs may differ from these interfaces, but their mapper must be tested.
- The static adapter remains a parity fixture until backend replacement is accepted.
- Contract tests must verify record counts, stable IDs, representative values, null handling, and source lineage.
- UI regression tests remain required because type compatibility alone does not prove visual or interaction parity.

## Explicitly deferred

- PostgreSQL schema and migrations
- HTTP route and DTO design
- authentication and role mapping
- club/tenant model
- attachment metadata and upload commands
- competition results and standings contracts
- match events, lineups, and statistics
- injury, registration, discipline, scouting, and opponent-report contracts
- raw/staging ingestion structures

Those decisions belong to separately approved workflow tickets under the locked architecture.
