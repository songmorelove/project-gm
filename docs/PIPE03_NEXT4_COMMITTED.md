# PIPE-03 — Four reports committed in validation

> Reading note (2 October): this is chronological evidence, not the current work queue. The four-report commit/readback passed; authenticated Squad and opponent follow-ups near the end resolved the earlier session/layout blockers. Their statements describe those moments only. Current priorities: [Roadmap](PROJECT_PM_ROADMAP.md). No new checks were run by adding this note.

30 September 2026. Supersedes the rollback-only status of this batch, not the historical rehearsal evidence. No production deployment.

## Durable outcome

Fixed validation project: `fkfzuvuiqlvioamcnyqe`.

Reviewed manifest SHA-256: `0d4aae1a5c8ed3e89bdca65a23cc1baf88ecebcf8e4f92767e3d29063c4d350a`.

| Report | Provider event | Canonical event | Performances |
|---|---|---|---:|
| 6 | 37655 | EVT_PIPE03_20260930_0001 | 12 |
| 10 | 37669 | EVT_PIPE03_20260930_0002 | 35 |
| 20 | 37677 | EVT_PIPE03_20260930_0003 | 12 |
| 29 | 37686 | EVT_PIPE03_20260930_0004 | 11 |

One outer transaction committed exactly four events, four event revisions, four report revisions, 70 player performances and four event/report links. All revision numbers are 1. No new players, private-fixture changes, coaching changes, audiences, permissions or scheduler activation. The other 67 tables matched their before-write fingerprints inside the publication transaction.

The batch contains 37 existing canonical players. The other 106 selections remain unresolved observations, not new people and not proven absent performances. Missing minutes/assists remain null; no ratings were invented.

The candidate uses explicit permanent IDs separate from provider keys. Existing rehearsal files keep their original rollback-only status. Retained mapping/PDF/player evidence remains bound by hashes; the candidate changes only event IDs and publication review references, not football facts, player bindings or reader club.

## Checks actually run

1. Read-only live preflight: all reviewed canonical references and 75-player inventory matched; zero ID/provider/report collisions.
2. Exact-candidate hosted rehearsal: 20 injected failures, replay, reader isolation and exact deltas passed; all 72 tables restored after rollback. Current baseline fingerprint was `7aa7f6af0112d52ffc01e278e112fc697ab3da0c74470e74e4e34c3e1b5b3a2d`, after the prior session's intentional coaching QC records.
3. Controlled runner default dry-run: four writes grouped in one outer transaction; independent connection confirmed none persisted after rollback.
4. Explicit exact-manifest commit: `COMMITTED_AND_RECONCILED`; a newly opened connection verified every report/event/performance/link receipt.
5. Separate post-commit readback: all four receipts matched; replay returned `NO_CHANGE` for each; existing authorized reader saw 70 performances, unrelated user saw 0. This run made no new writes.

## Reproduce safely

```powershell
node scripts/prepare-next-publication-candidate.mjs
node --env-file=.env.pipe03.local validation/pipe03-next-publication-readback.mjs
```

Do not rerun the initial empty-state rehearsal/preflight as if these events were still absent. They intentionally fail once committed. The controlled publication runner is not a recurring importer; repeating it encounters existing publications and aborts instead of silently mixing a partial batch. Use the readback command above for completed batches.

The commit runner requires the exact reviewed manifest token, performs no external network/source fetch inside its transaction, and reports receipts if COMMIT acknowledgement is uncertain. Never retry an uncertain commit blindly; reconcile on a fresh connection first. Supabase/Postgres skills informed session-pooler usage and bounded transaction/lock handling.

## Profile integration

Extracted `PlayerMatchHistory` from Opponent Profile into a shared component. Squad Profile now uses the same authenticated paginated API by canonical player ID. Existing loading/error/retry/pagination/stale-response guards and opponent identity registry remain unchanged.

Real signed-in browser showed Anipong Kijkam's four rows, newest first: Khon Kaen United (19 Sep), Songkhla (15 Sep), Pattaya (11 Sep), Muang Loei (6 Sep). All four show Started with unknown minutes/assists. Historical season totals remain explicitly dated 26 August; they are not recalculated from this incomplete reviewed subset.

At 1180×820 the new table scrolled, but QC exposed 56px of blank document overflow from a legacy app-shell minimum height. A profile-scoped CSS override removes that minimum without changing the approved composition. Session expired before authenticated re-verification of this final CSS fix; do not claim that final layout gate passed yet.

## Final local verification

- Full regression: 413/413 passed, zero failed/skipped, concurrency 2, 383.58 seconds. Includes the shared-history Squad-ID regression and the three candidate tests.
- Focused publication/identity suite: 43/43 passed; shared history follow-up: 10/10 passed. These overlap the full suite, not additional totals.
- Final application build and whole-project typecheck passed. Focused ESLint passed without warnings; diff whitespace check passed with existing line-ending notices.
- Post-extraction component fixture at 1180×820: Taku history rendered one goal; switching to an unresolved player produced the empty state without stale rows; no document overflow. This used the fixture API, not authenticated application data.
- Temporary component server stopped, temporary fixture tab closed, viewport override reset. Login handoff tab retained; no user Supabase tab changed.

## Historical follow-up chronology

### Follow-up: isolated Squad Profile layout QC

The initial min-height fix tied the later product-theme selector in specificity and did not win. The selector now includes `.gm-content`; profile-only vertical workspace padding is 8px, and match-history height adapts to the viewport. No global overflow hiding or data truncation was introduced.

Added `validation/pipe03/squad-qc.html` / `squad-qc.tsx`, served by the existing local profile QC server on port 3011. This renders the real ClubWorkspaceShell and ProjectGmClient with static public squad props and the four archived report fixtures. Only the fixture aliases Next Image to a native image; other API requests remain rejected. This is not an authenticated application test or a database publication.

Verified DOM bounds at 1440×900, 1024×768, 1180×820 and 820×1180: document height equals viewport height, page scroll Y stays zero. At 1024×768, PageDown moved match rows to 172.67px while page Y remained zero. Desktop Fit and portrait rendering were visually inspected. Short-height/mobile variants are not covered by these results.

Follow-up whole-project typecheck passed; shared history tests passed 10/10. The signed-in final gate remains open: the real application tab still displays an empty Login form. Do not conflate fixture evidence with authenticated acceptance.

Continuation verification: the final CSS application build passed all five vinext stages using `node_modules/.bin/vinext.cmd build` on Windows. `npm run build` itself could not start because Bash is unavailable in this shell; this is a wrapper portability limitation, not a successful npm-script run. The main calendar tab independently showed the sign-in-required welcome screen, so the authenticated gate remains genuinely blocked. Updated PILOT_RELEASE_PLAN to remove its stale current-state rollback-only claim. No import, deployment or permission change in this continuation.

### Authenticated follow-up after session renewal

The user renewed the session. Tested the real application on port 3000 through Squad → Anipong Kijkam, not the fixture server. The four committed rows rendered newest first with the expected opponents/results, Started and unknown statistics preserved as dashes.

- Anipong at 1440×900 and 1180×820: Fit clicked, document width/height equal viewport dimensions, page Y zero; screenshots inspected.
- At 1180×820 PageDown moved match-table scrollTop to 190.67px while page Y remained zero.
- Back to Squad → Chawin: loading state followed by neutral empty history, with no Anipong rows. Full reload retained Chawin's empty state. At 1024×768 document height was 768 and page Y zero.
- Returning through Squad → Anipong restored all four rows. At 820×1180 document dimensions matched the viewport and portrait rendering was visually inspected.

This closes the expired-session blocker and sampled Squad Profile layout gate. It does not establish every player, short-height/mobile, physical iPad touch, or a new opponent-profile regression run. No records were changed during these read-only browser checks.

### Authenticated opponent regression after extraction

Completed on port 3000 through Phrae United → Squad with the renewed session:

- TAKU ITO: one reviewed match, 20 September, Pattaya United 0–3 Phrae United, Started, goals 1. Unknown minutes/assists/rating remain dashes; season totals remain unavailable.
- Document dimensions matched 1440×900 and 1180×820 with page Y zero. Landscape opponent profile visually inspected.
- Back to Squad preserved Phrae United. Opening ฟาติน แสะหลี rendered neutral empty history without Taku's row.
- Opening KENTO NAGASAKI rendered the same match with goals 0, not Taku's 1.
- Team Overview → latest result opened the report with Taku at 49 minutes and Niphitpon at 26 and 51, consistent with profile history.

These sampled post-extraction opponent checks passed. The table contained only one row, so this session does not establish populated multi-page opponent scrolling; that remains covered by earlier component/pagination checks. No records, permissions or deployment changed. Browser viewport override restored after checks.

Next: consolidate pilot acceptance and operational limitations for owner review. Broader leagues, complete season totals, universal device coverage and automated post-match updates remain separate work.
