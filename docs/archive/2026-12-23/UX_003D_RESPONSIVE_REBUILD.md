# UX-003D — responsive shell, Squad and Squad Planner

Local-only follow-up to UX-003C (not Founder-approved). No push, deployment, merge, provider mutation or subsequent ticket. Founder acceptance remains pending real local review.

## Root cause and architecture

Successive legacy shell/page styles owned competing widths, grid columns and offsets. Hiding navigation did not reliably remove its reserved workspace. A single final shell contract now owns the grid, main width, padding and named workspace container. Pages do not calculate sidebar offsets.

`app/responsive-layout.css` centralizes expanded/compact sidebar widths, page paddings, workspace gap and maximum content width. Full navigation is 220px at >=1360px, an accessible 64px icon rail at 900–1359px, and a zero-width closed sidebar below 900px. A 64px mobile/tablet app bar shows PROJECT GM and Club/Season with one menu trigger. The overlay drawer retains the existing 13-module IA, DEV labels, account, Settings and logout. Rail expansion and mobile drawer return focus to their respective visible triggers.

Squad density uses the main workspace container: full compact table, reduced priority columns below 1100px, and a 56px-touch-row player list below 800px. Search, filters, identity, factual position, age and the existing Profile all use the same source/filtered data. Hidden desktop columns remain available through Profile; no facts are manufactured.

Planner breakpoints are declared in CSS. A ResizeObserver reads the CSS mode solely to mount one board/pool representation; it does not own numeric thresholds or reset state. Wide desktop has pitch plus 330px pool. Laptop uses full pitch plus temporary right drawer. Tablet/mobile use eleven 44px selectable formation markers and one selected-position depth card. Mobile pool rows show identity, position/age/foot and labelled Apps/G/A rather than seven squeezed columns.

All layouts share formation, assignment and rank state. Tap selection can append to the selected position or use the existing destination/rank controls. Desktop drag/drop, six formations, local clear, off-position planning, Profile, return-to-pool and reader gating remain intact. This remains an unsaved local planner, not canonical position editing.

## Validation and scope

- Vinext production build and conventional Next.js webpack production build: PASS using installed binaries. The existing Sites shell wrapper could not resolve its bundled npm path on this Windows host; no infrastructure files were altered.
- TypeScript and lint: PASS.
- Node: 105/105 PASS.
- PostgreSQL: 10/10 suites plus corrective integrity suite 1/1 PASS.
- Python: 3/3 PASS.
- Browser coverage: all 15 suites PASS across the full run and successful targeted reruns. Initial full run exposed five outdated selectors/composition assumptions; targeted reruns cover those corrections. No workflow/security assertions were removed. Visible-player selectors replace ambiguous hidden table/list matches; desktop sorting remains tested on desktop; rail Settings is reached through expansion.
- UX003D six-viewport interaction test: PASS, including exact player identities and ranks across 1440 → 1024 → 393 → 1440, same formation, 3 assigned + 27 unassigned = 30, no duplication and zero API writes.
- Credential-pattern scan of changed files and built client assets: zero matching files.
- Real authenticated Next.js application inspected read-only at all six viewports: main left edge 0/0/64/64/220/220px, correct planner composition and no body overflow. Existing Founder access reused, no credential inspection/reset, no data saves.
- Local fixture interactions test assignments safely in memory. Screenshot player allocations are deliberate local interaction evidence, not saved football judgments. Existing statistics remain Unknown/— unless explicitly synthetic test values.

No API, domain contract, schema, migration, RLS, Auth, role, provider, canonical data or deployment file changed. No unrelated workflow redesign. Appearance remains Settings-only with identical light/dark geometry. The real application remains available at http://localhost:3000/squad-planner for Founder review; temporary browser viewport override was reset.

## Viewport matrix

| Viewport | Navigation | Squad | Planner | Visual/interaction |
|---|---|---|---|---|
|393×852|64px top bar + overlay|Touch list|Compact map + one depth detail; mobile pool sheet|PASS|
|768×1024|64px top bar + overlay|Touch list|Compact map + one depth detail; pool sheet|PASS|
|1024×768|64px rail|Priority table|Full pitch + right pool drawer|PASS|
|1280×800|64px rail|Table|Full pitch + right pool drawer|PASS|
|1440×900|220px sidebar|Full table|Pitch + pool|PASS|
|1920×1080|220px sidebar|Full table|Pitch + pool|PASS|

Manually reviewed screenshots for mobile list/map/depth/pool/navigation, tablet composition, laptop cards, wide desktop table/pitch and both themes. No hidden-sidebar gutter, body horizontal scrolling, vertical name wrapping, card internal scrolling or card overlap observed. Full-page screenshots can extend beyond viewport height; overlay drawers still occupy the viewport, not the full document.

## Required screenshot index

All files are in `docs/ux003d-evidence/` (additional matrix captures retained).

1. [393 Squad](../../ux003d-evidence/393-squad.png)
2. [393 formation overview](../../ux003d-evidence/393-formation-overview.png)
3. [393 selected depth](../../ux003d-evidence/393-position-depth.png)
4. [393 Available Players](../../ux003d-evidence/393-players.png)
5. [393 navigation](../../ux003d-evidence/393-navigation.png)
6. [768 Squad](../../ux003d-evidence/768-squad.png)
7. [768 Planner](../../ux003d-evidence/768-planner.png)
8. [768 Available Players](../../ux003d-evidence/768-players.png)
9. [1024 Squad](../../ux003d-evidence/1024-squad.png)
10. [1024 Planner](../../ux003d-evidence/1024-planner.png)
11. [1024 Player drawer](../../ux003d-evidence/1024-players.png)
12. [1280 Planner](../../ux003d-evidence/1280-planner.png)
13. [1440 Squad](../../ux003d-evidence/1440-squad.png)
14. [1440 two-column Planner](../../ux003d-evidence/1440-planner.png)
15. [1920 Planner](../../ux003d-evidence/1920-planner.png)
16. [Desktop dark](../../ux003d-evidence/1440-dark.png)
17. [Mobile dark](../../ux003d-evidence/393-dark.png)

## Files

Product: `app/club-workspace.tsx`, `app/responsive-layout.css`, `app/project-gm-client.tsx`, `app/squad-planner.tsx`, `app/squad-planner.css`.

Tests: shared planner browser helper, ENG012/ENG016 and UX000/001/001A/003A/003B/003C browser adaptations, new UX003D matrix test. Documentation and screenshot evidence only otherwise.
