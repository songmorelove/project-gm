# Project GM — Frontend Data Boundary

## Purpose

This analysis defines a future data seam without implementing a backend, database, API, authentication, or data migration. The approved Sites v14 UI and interaction model remain the compatibility contract.

## Current coupling

| Data or state | Current owner | UI coupling | Persistence / derivation |
|---|---|---|---|
| Player records and squad membership | `app/squad-data.ts` exports `squad` and `SquadPlayer` | `app/page.tsx` imports the array directly for the squad table, player detail, sorting, summary counts, competition leaders, and tactics input | Thirty records are compiled into the frontend bundle. There is no runtime fetch or persistence. |
| Squad season metadata | `app/squad-data.ts` exports `squadSeason` | `app/page.tsx` reads it directly for labels, data cutoff, source lineage, and zero-stat fallback behavior | Static source metadata and `competitiveMatchesPlayed: 0`. |
| Fixtures | `app/fixture-data.ts` exports `fixtures` | `app/page.tsx` imports the array directly for Calendar, Fixtures, selection/filter state, and Competition participants | Seventeen records are compiled into the frontend bundle. |
| Fixture provenance | `app/fixture-data.ts` exports `fixtureSource` | Fixture detail links and verification labels read the object directly | One static source record is shared by all fixtures. |
| Competition data | No independent data source | `CompetitionView` in `app/page.tsx` builds its participants from fixture opponents and reads player ranking inputs from `squad` | Standings rows, zero values, form placeholders, sorted leaders, and Team-of-the-Week placeholders are frontend-derived. |
| Tactics state | `app/tactics.tsx` | `TacticsView` owns tactic name, phase, formation, player placement, XI, bench, and selection state | Saved records use browser `localStorage` key `project-gm-master-tactic-v1`. These prototype records are disposable. |
| Formation definitions | `app/tactics.tsx` | Formation names, slot identifiers, positions, and coordinates are used directly by the tactics renderer and interaction logic | Static configuration compiled into the frontend bundle. |
| Derived player values | Helpers in `app/page.tsx` | Sorting and display call the helpers directly | Age uses a fixed 27 August 2026 reference date. Missing appearances/goals/assists become zero when competitive matches played is zero. Initials, salary/date formatting, recent-form ordering, and table sort values are computed in the browser. |
| Derived fixture values | Helpers and component state in `app/page.tsx` | Calendar and fixture views derive date parts, calendar cells, month groups, home/away teams, filter counts, and selected fixture | Browser-only derived view state. |

The key risk is not the static files themselves; it is that data acquisition, domain fallback rules, view derivation, and rendering are mixed in the same client module. Replacing the arrays with ad hoc fetch calls inside components would preserve that coupling and make authorization and error handling inconsistent.

## Target boundary

```text
UI COMPONENTS
      ↓
APPLICATION SERVICES / VIEW-MODEL QUERIES
      ↓
PROJECT GM DATA PORTS
      ↓
STATIC ADAPTER (transition) or HTTP API ADAPTER
      ↓
BACKEND API
      ↓
CANONICAL POSTGRESQL DATABASE
```

The UI should depend on stable application-facing query and command contracts, not on database rows, provider SDKs, or transport-specific response objects.

### Read contracts

The minimum future read surface should be organized around existing workflows:

- `getSquad()` and `getPlayer(playerId)`
- `getFixtures(filters)` and `getFixture(fixtureId)`
- `getCompetitionOverview(competitionId, seasonId)`
- `getMasterTactic(tacticId)`

Responses should preserve the field shapes the approved UI currently consumes while adding explicit loading, empty, unavailable, and error states at the application boundary. Provenance and the distinction between Public Fact, Verified Fact, Internal Data, and Analysis must travel with each relevant record.

### Command contracts

The first future write boundary needed to preserve current behavior is tactics:

- `saveMasterTactic(tactic)`
- later, only when authorized by its own ticket, commands for other locked workflows

The UI interaction model should remain local and responsive. Saving becomes a command through an adapter; it should not turn every drag or selection into a network write.

## Smallest adapter strategy

1. Define transport-neutral TypeScript contracts matching the current UI inputs. Do not change rendered components.
2. Add a static snapshot adapter that returns the existing `squad`, `squadSeason`, `fixtures`, and `fixtureSource` data unchanged. This creates the seam before any backend exists.
3. Move derived football rules that require consistent meaning—stat availability, standings, eligibility, source status, and age as-of date—behind application services. Leave presentation-only formatting in the UI.
4. Route one read workflow at a time through the application layer, beginning with Squad. Keep stable player and fixture IDs so hash navigation, selections, and tactics placement remain compatible.
5. Introduce an HTTP adapter only after the backend/API contract is approved. The adapter maps API DTOs to the existing application models; UI components do not import an SDK or call endpoints directly.
6. Preserve the current local tactics adapter until persistent tactics storage is approved. When replaced, discard prototype `localStorage` records as directed and keep placement/formation interactions unchanged.
7. Add contract tests that run the same UI behavior against the static adapter and the future HTTP adapter before switching defaults.

## Boundary rules

- No UI component may know PostgreSQL table names or use database service credentials.
- Public and internal data must not share an authorization shortcut merely because they render in the same screen.
- Source lineage, verification status, as-of time, and audit identity are domain data, not decorative UI strings.
- The backend owns canonical validation and authorization. The client may derive presentation state but must not be the authority for permissions or data classification.
- API DTOs and database rows are separate from UI models so either side can evolve without a broad UI rewrite.
- Attachments use object storage with metadata, ownership, classification, and audit references in PostgreSQL; binary files do not belong in frontend source or ordinary database columns by default.
- Raw and staging ingestion records never flow directly to approved UI components. Only canonical records cross the application boundary.

## Deferred decisions

No interfaces, adapters, endpoints, schemas, or provider SDKs are implemented by ENG-002. Exact API shape, caching, pagination, mutation conflict handling, authorization policy, and backend technology remain subject to Product Owner approval and later engineering tickets.
