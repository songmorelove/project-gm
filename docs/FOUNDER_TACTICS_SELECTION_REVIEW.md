# Local Founder Tactics selection review

Approved concept: a visual team-selection pitch with in-possession and out-of-possession views, plus a factual player table grouped into Starting XI, Substitutes and Not selected. No playing-style or player-instruction UI is added.

The master editor retains its existing authenticated persistence, revision-conflict handling and five-phase stored contract. Only two phases are exposed in this simplified presentation. Existing hidden phase data is preserved. Fixture Plan keeps its existing presentation and persistence boundary.

Nine substitutes is an explicitly Founder-approved provisional UI planning limit, NOT a verified Thai League 2 rule. Existing saved benches above nine are not truncated; further additions are prevented until below the limit. No schema constraint or historical data was changed.

The table shows only the available canonical position, DOB-derived current age, preferred foot and height. Unknown values remain dashes. Additional playable positions are not invented from tactical placements. No synthetic football data is seeded.

Desktop uses pitch plus scrollable selection table. Narrow layouts stack the same pitch and tables; dense tables have keyboard-focusable inner horizontal scrolling. Empty pitch slots open the accessible player picker, table dropdowns provide a no-drag path, and desktop HTML drag/drop is supported.

Validation: Next webpack production build and conventional TypeScript passed; focused ESLint passed; ENG-010/011 Node regression 19/19 passed. Local mocked browser test passes at 1440, 1024 and 390, checking nine substitutes, promotion to XI, cross-phase membership, reader denial, conflict retention, and no body overflow. Mock POST conflicts never reach a provider.

Real local app tab currently shows Access denied. Authenticated Founder visual acceptance remains pending personal login. No password, role, membership, provider data, schema, deployment, merge or push changed.
