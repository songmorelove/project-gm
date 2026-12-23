# PIPE-03 — Profile consumer integration

30 September 2026. Local integration; no deployment or football-data writes.

## Delivered

- The actual `app/opponent-player-profile.tsx` now reads `published-roster-identities.mjs`, not the legacy match-35 bridge.
- The checked-in publication artifact pins the two reviewed roster snapshots and 45 published identity bindings. Its generator independently checks the existing publication receipt and source evidence.
- All 84 observations retain parity: 45 linked, 39 unresolved. Unreviewed observations remain unlinked; no new people or aliases are allocated.
- Club, season, tournament, row and complete snapshot must agree. Changed snapshots cannot silently reuse previous identity decisions.
- Historical match-35 projection code remains unchanged as an independent parity reference. UI layout, season totals and unknown facts are unchanged.

## Verification

| Check | Result |
|---|---|
| Full regression after Profile integration | 406/406 passed, concurrency 2 |
| Profile/registry/roster focused suite | 29/29 passed (overlaps full suite) |
| Worker type-boundary follow-up tests | 3/3 passed after full-suite run |
| TypeScript whole-project check | Passed; previous 3 missing Cloudflare-type errors resolved |
| Build after Worker follow-up | Passed |
| Focused lint | Passed |
| Generated D1 declaration check | Passed against installed Wrangler |

### Browser component fixture (not authenticated application QC)

Used `validation/pipe03/profile-qc-server.mjs`, bound to loopback port 3011. This fixture has no credentials or database writes. It renders the actual updated component, but supplies its own API responses derived from the retained report.

- Desktop 1440×900: selected all 84 profiles through the UI; 45 histories / 39 empty states; all headings matched the selected player; no document overflow.
- iPad landscape 1180×820: repeated all 84 selections; same counts and headings; no vertical/horizontal document overflow or canvas bottom clipping.
- Inspected Thai and long English headings and the existing dossier layout visually.
- Explicit synthetic pagination mode: mouse Next → 6–10 of 12, keyboard Enter → 11–12 of 12, last Next disabled, focus transferred to the history region.
- Mouse-wheel scroll moved the history table from 0 to approximately 373px; document scroll stayed at x=0/y=0.
- Switching to Kento Nagasaki reset pagination to 1–5 of 12.
- Portrait 820×1180 inspected; the 1000px design canvas fitted to 772px with one 0.772 scale, within the 780px content area. No claim of portrait readability parity with landscape.

### Remaining release gates

The sign-in blocker was subsequently cleared. [Authenticated QC](../../PILOT_AUTHENTICATED_QC_2026_09_30.md) verified real Kento/Taku histories, an unresolved-player empty state, the linked report, and saved XI/bench/board readback. The 84-profile exhaustive sweep above remains fixture-only; it must not be represented as an authenticated sweep or a permissions audit.

At the integration checkpoint the four new reports were rollback-only. They were subsequently committed in the fixed validation project; see [four-match publication](../../PIPE03_NEXT4_COMMITTED.md). No audience expansion or scheduler was enabled.

## Type boundary maintenance

`worker/d1.generated.d.ts` contains only the nine official D1 declarations extracted from installed Wrangler runtime types, retaining the copyright/license header. They are module-local; importing all Worker globals would collide with browser `Response` and `Element` types. `worker/bindings.d.ts` declares DB as optional, matching the existing runtime guard and currently absent D1 binding.

The asset fetch contract comes from the installed vinext handler, and the optimizer adapter always returns a Promise. No `any`, TypeScript suppression or relaxed compiler setting was added.

Commands:

```powershell
npm run typecheck
npm run types:check
node --test tests/published-roster-identities.test.mjs tests/opponent-profile-history-state.test.mjs tests/worker-entry.test.mjs
node node_modules/vinext/dist/cli.js build
```

The type-only config uses the installed Vite plugin's compatibility-date default (2026-05-15) and existing nodejs_compat flag; it is not a deployment config and contains no bindings or credentials. Review it when upgrading the plugin/runtime. [Cloudflare recommends runtime-derived declarations](https://developers.cloudflare.com/workers/languages/typescript/).
