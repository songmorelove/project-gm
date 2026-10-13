# Founder direct review — Squad first

Scope: restore the existing workspace crest, keep Search, consolidate position groups into a richer filter, restore access to roster columns, and add categorical position colour. Profile content and Planner interactions are deferred for separate Founder review. Local only; no commit/push/deploy/provider writes in this pass.

## Research and decisions

- [Football Manager UI design](https://www.footballmanager.com/fm26/features/fm26s-reimagined-user-interface): prioritizes access to detailed information, readable text and colour contrast. Used as a principle, not copied as a new navigation redesign.
- [Football Manager recruitment](https://www.footballmanager.com/fm26/features/powered-transferroom-fm26s-recruitment-revamp): position/role-based selection supports making positional filtering explicit. Project GM does not invent role suitability, transfer availability, ability scores or market values.
- [Football Director official manual](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/914200/manuals/FootballDirector2019_QuickStartGuide.pdf?t=1564676253): age/position and other criteria are common management-game search dimensions. Here, only existing Project GM data is used: group, exact factual position, nationality, preferred foot, age band and contract expiry. Filters combine with AND, search remains separate, Unknown is explicit, and reset clears filters without clearing search.
- Research did not establish a universal colour standard for GK/DEF/MID/ATT. The chosen green/gold/blue/rose palette is a product decision consistent with the Founder-provided reference, not a claim about FM's official palette. Text codes remain visible; colours mean category, not ability or familiarity.

## Changes

The shell renders the authorized workspace's existing badge URL in the sidebar, compact rail and mobile header. No club is inferred from opponents. Next's local development indicator is disabled so its remembered position cannot cover the restored crest; this has no hosted production effect.

Roster columns include existing identity, nationality, age, height, foot, contract and season appearances/goals/assists/rating. Existing pre-season zero-state semantics are reused; unavailable values remain em dashes. Desktop tables scroll internally. Mobile retains the readable list with an All columns / Player list toggle; no data removed from the source. Table overflow observation also tracks table content and route/surface changes.

## Validation

Installed Vinext and Next.js production builds passed. Conventional TypeScript and focused lint passed. Sites wrapper has a pre-existing Windows bundled npm path issue; installed framework commands were used without changing the wrapper. Credential scan: zero matches. Focused browser regression checks combined filters, search, reset, unknown positions, 30-player preservation and horizontal table access at 1440/1024/393. Real local app opened on Squad with the existing session; no business records saved.

Founder visual acceptance remains pending. Historical screenshot/layout tests for the previous fixed nine-column table and always-visible position buttons require updating before any future full-release certification; no full-release pass is claimed here.
