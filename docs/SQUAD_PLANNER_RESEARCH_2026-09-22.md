# Squad Planner refresh

## Reference research
- [Football Manager recruitment revamp](https://www.footballmanager.com/features/recruitment-revamp): visual squad depth and planning across current/future seasons. This article describes the FM23 introduction, despite current site branding.
- [FM26 recruitment](https://www.footballmanager.com/fm26/features/powered-transferroom-fm26s-recruitment-revamp): connects recruitment needs with depth gaps.
- [FM Dossier](https://www.fmdossier.dev/): vendor describes a pitch-based depth chart and highlighting thin positions. Reviewed public product description, not installed/tested software.
- [FM Squad Planner](https://fm-squad-depth-planner.vercel.app/): public description emphasizes positions, formations and squad imports. Page body was not readable through the research tool; do not treat as hands-on validation.

## Applied design
One formation/depth board beside a compact squad list, identical composition on all screens with zoom/Fit. First three ranked names visible; expand for additional cover. A player can be planned at multiple positions without changing factual position or Line Up. Empty positions and positions without backup summarized. No invented ability or role-fit ratings.

## Boundaries
This remains an unsaved local planning surface. No server persistence, transfer integration, future-season simulation or external player ingestion introduced. Squad and Profile remain unchanged. Small screens scale the same 1120px minimum composition; zoom/pan needed for readable details.

## Verification
- Live browser: same player assigned to LCM and RCM simultaneously.
- Four players assigned to ST; top three shown, View all reveals fourth, Show top 3 collapses.
- Remove buttons removed only the test assignments; no persisted club data modified.
- Visual inspection at 1440×900 and 390×844. Mobile retains the full formation plus roster, requiring zoom for reading.
- Conventional TypeScript check passed. Full regression suite and server persistence not tested.
