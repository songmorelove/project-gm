# Project GM — ENG-003 Runtime Compatibility

Date: 2 September 2026

Branch: `eng-003-runtime-data-contract`

Approved target: conventional production web runtime, managed PostgreSQL, and separate Python workers/jobs

## Result

The recovered application can run in a conventional Node/Next.js production model without rebuilding the product.

The existing Next.js `16.2.6` dependency compiled the React application successfully, completed TypeScript validation, prerendered `/`, and served the production build with `next start`. A direct request returned HTTP 200 with the expected Project GM title and Squad surface.

No React component, CSS rule, asset, navigation model, or visible product behavior needed a runtime-specific rewrite.

## Spike configuration

Two isolated compatibility files were required:

- `next.config.mjs` tells the conventional Next.js builder to use a dedicated TypeScript configuration.
- `tsconfig.conventional.json` excludes unused Sites/Cloudflare scaffolding from the conventional build: `build/`, `db/`, `examples/`, `worker/`, `drizzle.config.ts`, and `vite.config.ts`.

The exclusion is necessary because `db/index.ts` and `worker/index.ts` reference Cloudflare runtime types such as `cloudflare:workers`, `Fetcher`, and `D1Database`. Those files are not imported by the Project GM product application and no D1 binding is configured.

The spike does not suppress TypeScript errors. Product and application code remain type-checked by the conventional build.

## Evidence

Conventional production build:

```powershell
.\node_modules\.bin\next.cmd build
```

Result:

- Next.js `16.2.6`
- application compilation passed
- TypeScript passed using `tsconfig.conventional.json`
- `/` prerendered successfully

Conventional production server:

```powershell
.\node_modules\.bin\next.cmd start -p 5180
```

Result:

- server ready successfully
- `GET /` returned HTTP 200
- expected page title and Squad landmark were present

The existing Vinext production build remains a separate required validation so the current Sites-compatible path is not broken by the spike.

## What remains unchanged

- `app/page.tsx` product composition and hash navigation
- `app/tactics.tsx` interaction model and browser persistence
- `app/globals.css`
- UI components under `components/ui`
- public assets and Police Tero crest
- Squad, Player Profile, Calendar, Fixtures, Competitions, and Tactics behavior
- embedded football data and source lineage
- Sites project metadata and production version 14

## Sites and Cloudflare assumptions

The product UI itself has few platform assumptions. The platform-specific surface is concentrated in:

- `.openai/hosting.json` for the Sites project association and optional bindings
- `vite.config.ts` for Vinext, the Sites Vite plugin, and Cloudflare local runtime
- `worker/index.ts` for the Cloudflare Worker entry point
- `db/index.ts` and Drizzle configuration for unused D1 scaffolding
- `scripts/` for the Linux/Sites install and build environment
- `app/chatgpt-auth.ts` for optional Sites-owned identity helpers, currently unused by the product UI

These files can coexist with the compatibility spike while provider selection remains open. A future target-runtime branch should explicitly decide whether to retain them as a legacy build path or remove them after production cutover approval.

## Server-rendering risks

- `app/page.tsx` is a client component. Its `window`, history, hash, `document.title`, and `ResizeObserver` access occurs inside event handlers or effects, so the conventional prerender succeeds.
- Hash navigation does not provide server-addressable module or player routes. It preserves v14 behavior but will limit route-level authorization, server metadata, and conventional deep-link handling until a separately approved routing change.
- Tactics reads `localStorage` only after hydration. This remains safe for server rendering, but stored tactic data is device-local and cannot be server-authorized.
- The current static query singleton is safe because its data is public, embedded, and synchronous. Private or user-specific data must never be added to that client bundle.
- Future server-loaded data must produce the same serializable application contracts and be passed to client components without leaking credentials, database rows, or provider SDK types.

## Future API and database risks

- The current proof query interface is a synchronous, already-loaded application snapshot. Network and database I/O must occur behind a server composition boundary before constructing the client-facing snapshot.
- Authorization must be enforced before internal data is mapped into application contracts. UI filtering is not an authorization control.
- Public Fact, Verified Fact, Internal Data, Analysis, and Unknown classifications require explicit mapping and tests at the backend boundary.
- Cache keys must include club, season, authorization scope, and data version where relevant; otherwise public and internal records could be mixed.
- Stable player and fixture IDs must survive data migration because hash navigation, selections, and tactics placements depend on them.
- Raw and staging ingestion structures must not implement or leak into these application contracts.

## Smallest production migration path

1. Retain the approved UI source and the new application contracts.
2. Choose a Node-compatible provider that can run the standard production build and server.
3. Add a server composition boundary that loads application snapshots through approved backend ports.
4. Replace the static adapter one workflow at a time, beginning with Squad/Player and Fixtures.
5. Keep Sites production version 14 unchanged until target-runtime parity, security, backup, and rollback checks pass.

No deployment, provider account, backend, database, authentication, or ingestion implementation was created by this spike.
