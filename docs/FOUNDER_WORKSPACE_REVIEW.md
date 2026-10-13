# Founder local workspace refinement

Local, uncommitted continuation of the Founder-approved Squad direction. No push, deployment, database mutation, Auth change, or new product domain.

## Completed in this pass

- Profile: separate recorded playing-position section, primary position identified from the existing Squad contract, factual depth positions reused without deriving them from tactical assignments. Personal details and contract information remain separate. Unknowns retained.
- Planner: click a position or its Add player button to open a searchable player chooser. Existing drag and selection/destination paths retained. Assigned players can be removed directly from the selection toolbar. Reader controls remain disabled/absent.
- Shared presentation: consistent fields/focus states across Scouting, Training and Opponent workspaces; compact discovery filters, comparison sections and training blocks. This is a limited consistency pass, not a claim that all module workflows have been redesigned or fully reviewed.
- Planner remains in-memory, explicitly unsaved. No persistence feature is implied.

## Validation

- Next.js production build PASS.
- Vinext production build PASS.
- Conventional TypeScript and focused lint PASS.
- New position-first browser regression PASS at 1440 and 390: choose/add/remove, factual profile unaffected by off-position planning, no body overflow, reader denial, zero API writes and zero page errors.
- Real authenticated localhost application inspected: profile positions and Planner chooser render and open successfully. No business record saved.
- Credential scan: 96 files, zero matching files.
- Sites build wrapper still hits the existing Windows npm-path issue. Direct installed Next/Vinext build commands pass; no tooling workaround or dependency change introduced.

Existing UX003B browser regression PASS (1440, 1200, 390; depth assignment/accounting, pool statistics, profile navigation and light/dark presentation). No full release certification is claimed for this local review pass.
