# Founder depth-planning review

Local UI only. The Planner supports comparing staff-ordered first choice, backup,
and further cover, rather than choosing a match lineup or inventing player ratings.

- Every viewport renders the same eleven position cards and their complete ordered lists.
- No fixed-height clipping or inner scrolling of depth lists.
- Empty and single-player positions have explicit gaps; coverage counts describe this local plan only.
- Position headers open the picker; selecting a player exposes move, rank and removal controls.
- Narrow phones wrap crowded defensive bands to preserve readable names. Vertical scrolling is intentional when the depth content exceeds the viewport.
- Existing one-slot-per-player semantics and unsaved local state remain unchanged.
- No provider writes, automatic selections, invented facts, or publication.

Validation: browser regression exercises picker, removal, factual profile isolation,
reader controls, all eleven cards, and three visible depth rows at 1440/1024/390.
ESLint passed. Full TypeScript check is blocked by unresolved cloudflare:workers,
Fetcher and D1Database types in db/index.ts and worker/index.ts; these were not edited.
