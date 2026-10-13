# Project GM product information architecture — UX-002

> Historical navigation baseline. Current grouping is in `app/product-navigation.ts`; current presentation direction is `docs/COACH_FACING_UI_RULES.md`. The Match Reports placeholder description below predates the implemented score-report library and is not a requirement to restore a DEV placeholder.

Founder-approved local UX direction. This changes navigation/presentation, not the canonical architecture or backend capabilities. No publication, deployment or main merge is authorized by this ticket.

## One product map

Desktop and mobile use `app/product-navigation.ts`, in this exact order:

| Module | Route / ownership | State |
| --- | --- | --- |
| Home | /home | DEV placeholder |
| Squad | /#squad; player profile deep links | Existing capability |
| Squad Planner | /squad-planner; legacy #squad-planner / #squad-depth | Existing local planning capability |
| Tactics | /tactics; legacy #tactics | Existing capability |
| Staff | /staff | DEV placeholder |
| Training | /training | Existing capability |
| Medical Center | /medical | DEV placeholder |
| Schedule | /#calendar, /#fixtures, /matches/:id, contextual /opponents | Existing capability |
| Competitions | /#competitions | Existing capability |
| Scouting | /scouting, discovery/watchlist/comparison/player views | Existing capability |
| Recruitment | /scouting?view=Pipeline and recruitment case editor | Existing capability |
| Finances | /finances | DEV placeholder |
| Development Center | /development | DEV placeholder |

No Inbox, Dynamics, standalone Transfers or standalone Club Info is added. Existing modules have no LIVE badges. DEV labels are understated roadmap status, not disabled/error states.

## Future product map

- Home is the future Football Department overview/command centre; Club Info may become part of Home.
- Staff is future football-department structure/personnel.
- Medical Center is future availability/medical/rehabilitation; no diagnosis or medical fact is fabricated.
- Finances is future football financial planning/budget context, not accounting or payroll.
- Development Center is future youth/player development and progression.
- Recruitment may later encompass Transfers; this ticket adds no transfer workflow.
- Match Reports is a Schedule-owned DEV placeholder at /schedule/match-reports. Repository audit found fixture preparation and Opponent Reports, not an implemented post-match Match Report capability. These concepts are not relabelled or conflated.

All future pages share FutureModulePlaceholder and the existing server-verified membership/Club/Season boundary. They contain purpose/status copy only: no fake metrics, records, API, role, schema or data.

## Navigation and page ownership

The desktop sidebar is 220px; mobile uses a compact context bar and keyboard-accessible modal drawer containing the same product map. Club/Season selection stays in navigation. Account/Settings remains at the bottom; the existing contract does not expose a personal display name, so the shell truthfully says signed-in workspace user. Settings is explicitly unavailable; logout retains confirmation, bounded request, busy state and failure feedback.

Squad list and Planner are distinct top-level destinations with small contextual cross-links. The existing planner remains local/unsaved with preserved formations, player accounting, rank/drag/fallback interactions and factual-depth access. Profile navigation within Planner keeps its component mounted and draft in memory. Moving to another top-level page is not a persistence mechanism.

Schedule provides Calendar / Fixtures / Match Reports (DEV) secondary navigation. Match Centre and its Opponent Report are contextual children, not competing primary modules. Deep links and legacy hashes remain accepted. Public Club entities do not become authorized workspaces.

## Shared visual system

product-theme.css defines navy/charcoal canvas and sidebar, slate panels, off-white text, muted secondary text, restrained burgundy selection/action accent, 4/8/12/16/24/32 spacing steps and 4px standard radius. Legacy literal presentation colors now consume the shared tokens. Pitch surfaces remain green. Tables, controls, focus, headings, placeholders and safe feedback share the same palette; no external visual assets or FM proprietary styling are used.

Typography uses the existing font stack, compact tables and one meaningful visible H1 per major page. Embedded tactical headings remain subordinate. Unknown/null/empty states and permission affordances preserve their existing meaning.

## Deliberately deferred domain redesigns

Tactics editor, Training workflow, fixture preparation, opponent analysis, scouting assessment and recruitment stage workflows retain existing behavior. Further domain interaction redesign requires its own Founder instruction. No UX-003 work is started.

## Validation evidence policy

Automated screenshots use existing canonical static parity data and empty internal state, with API reads stubbed locally. They are layout/regression evidence, not hosted persistence proof. The actual Next.js application at http://localhost:3000 remains database-backed and was separately inspected read-only with the existing Founder session. No business records are saved by UX-002 validation.
