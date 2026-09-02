# Project GM — Engineering Audit 001

Audit date: 2 September 2026  
Audit scope: technical state, product state, data state, ownership, risks, and migration planning  
Production baseline: ChatGPT Sites version 14

No production code, data, access setting, or deployment was changed during the audit.

## Current technical state

- The product is hosted on ChatGPT Sites with custom owner-only access.
- The approved production version is 14, sourced from commit `f1af0a1df9b1a3311e9a565d88c8e5d1420a65ca`.
- The recovered application uses Vinext `0.0.50`, Vite `8.0.13`, Next `16.2.6`, React `19.2.6`, and TypeScript `5.9.3`.
- The UI is a single working surface with hash-based module and player navigation.
- Application source is primarily divided between `app/page.tsx`, `app/tactics.tsx`, `app/squad-data.ts`, and `app/fixture-data.ts`.
- Styling lives in `app/globals.css` with reusable UI primitives under `components/ui`.
- The production Sites configuration declares no D1 or R2 binding.
- No application API calls or backend service integrations were found in the product module.
- No production environment variables were configured at audit time.
- Sites provides the access gateway. No application-level user, role, or permission model is implemented.
- Master tactic data can be saved to browser `localStorage` under `project-gm-master-tactic-v1`; there is no server persistence.
- The repository includes empty database scaffolding and an example D1 route, but these are not used by the current product.

## Current product state

Classification uses the locked architecture and the required states: Implemented, Partially Implemented, UI Only / Mock, and Not Implemented.

| Locked module | State | Current evidence |
|---|---|---|
| 01. Home / Today | Not Implemented | No Home/Today navigation or workflow exists. |
| 02. Squad | Partially Implemented | Squad List and a partial Player Profile are functional. Season usage, basic contract information, status labels, and data lineage exist. Squad Depth, injury history, registration, discipline, full squad-status workflows, contracts workspace, and registration workspace are absent. |
| 03. Tactics | Partially Implemented | Formation & XI, Starting XI, Bench, Remaining Squad, and the five master tactical phases are interactive. Six formations are available. Set Pieces and the shared Tactical Board are not implemented. Persistence is browser-local only. |
| 04. Calendar | UI Only / Mock | Team Calendar displays the embedded fixture schedule. Training Planner, Recovery, Travel, and Club Events are not implemented. |
| 05. Fixtures | UI Only / Mock | Match information, fixture filtering, selection, and an overview panel exist. Match squad, tactical plan, opponent report, team sheet, events, statistics, notes, and tactical review are unavailable or explicit placeholders. |
| 06. Opponents | Not Implemented | No persistent opponent knowledge base or opponent reports module exists. |
| 07. Competitions | UI Only / Mock | League Table, Fixtures & Results, Player Leaders, and Team of the Week surfaces exist. Pre-season standings and leaders are generated from embedded zero-stat data; Team of the Week is locked pending data. |
| 08. Scouting | Not Implemented | No player database, search, watchlist, shortlist, scout reports, comparison, or recruitment pipeline exists. |
| 09. Club Overview | Not Implemented | No Club Overview module exists. |

### System layer

- Users and Roles: Not Implemented at application level.
- Permissions: Not Implemented at application level.
- Data Governance: Partially Implemented through source name, source URL, status, and last-updated fields in the embedded squad data.
- Documents and Attachments: Not Implemented.
- Notifications and Alerts: Not Implemented.
- Data Quality: Partially represented through Public, Verified, and Unknown labels; there is no audit log or automated validation system.

## Data state

- Thirty Police Tero player records are embedded in `app/squad-data.ts`.
- Seventeen first-leg fixtures are embedded in `app/fixture-data.ts`.
- Player records include stable `PLY_` identifiers, names, aliases, shirt numbers, positions, nationality, birth dates, height, preferred foot, squad status, contract fields, update timestamps, and source lineage.
- Fixture records include matchday, date, kick-off, opponent, home/away status, venue, competition, and one shared fixture-source reference.
- Formation names, pitch slots, and coordinates are hardcoded in `app/tactics.tsx`.
- Derived values include age, initials, formatted dates, table sorting, calendar cells, competition participants, standings rows, and stat fallbacks.
- Ages are calculated against a fixed 27 August 2026 reference date.
- Appearances, goals, and assists fall back to zero because the season object records zero competitive matches; those zeroes are not ingested match records.
- League standings are generated as pre-season zero values.
- Salary, verified player portraits, average rating, and recent-form data are absent.
- Browser-local tactic records are disposable prototype data and are excluded from migration.
- No persistent production database exists.

## Site and code ownership

Accessible during the audit:

- Production HTML and compiled static assets.
- Sites project metadata and owner access configuration.
- Fourteen Sites versions with source commit provenance.
- Production deployment archive metadata and hashes.
- Production environment-variable and D1-overview state.

Recovered during ENG-001:

- Original editable Git repository at the exact production v14 source commit.
- Original source history, project structure, application code, assets, dependencies, lockfile, configuration, and tests.

The source is suitable for a clean local Git engineering workflow. Reconstruction from minified assets is unnecessary and should not be attempted.

## Engineering risks

- Product navigation and most module composition are coupled inside `app/page.tsx`.
- Domain records are compiled into frontend source rather than loaded through a data boundary.
- Tactics persistence is browser- and device-local and uses shallow stored-record validation.
- Hash navigation is less durable than server routes for deep links and future authorization.
- Empty database and D1 example scaffolding may be mistaken for implemented persistence.
- The locked build/install helper scripts target Linux and are not directly portable to native Windows.
- Fixed cutoff and age-reference dates will become stale.
- Public-source facts and repeated source URLs require normalization before future backend work.
- Automated ingestion would require source approval, provenance rules, validation, idempotency, scheduling, and rollback; none is approved yet.
- A premature rewrite could discard the approved UI and existing interaction behavior unnecessarily.

## Recommended migration sequence

1. Recover and pin the exact production v14 source state.
2. Establish a local Git baseline with locked architecture, audit findings, provenance, and engineering rules.
3. Reproduce the build and verify product parity without redesign or refactoring.
4. Obtain Product Owner approval for the baseline before selecting backend runtime or PostgreSQL provider.
5. In a separately authorized ticket, define a persistent domain model and compatibility boundary while preserving the approved UI.

No backend, database, automated scraping, or external ingestion implementation is authorized by this audit.
