# PIPE-03 — Validation publication and next gate

Current UI/API continuation: [Authenticated 84-profile QC and pagination](PIPE03_HISTORY_PAGINATION_QC.md). Database publication counts below are unchanged; earlier pending-login notes are historical.

Updated 29 September 2026. This supersedes the earlier same-day **38 players / 8 performances / rollback-only** checkpoint. Those documents remain historical evidence.

## Outcome

The frozen bilingual batch `PIPE03_MATCH35_BILINGUAL_20260929` was committed to **project-gm-validation**, project `fkfzuvuiqlvioamcnyqe`. No production deployment, new permissions, scheduler or all-league import occurred.

| Item | Before | After |
|---|---:|---:|
| Canonical players | 38 | 75 |
| Linked selections for Pattaya–Phrae, match 35 | 8 | 45 |
| Published report revisions | 1 | 1 |
| Existing canonical fixtures | 17 | 17 |

Inserted: 37 players, 74 bilingual observations, 74 fact-evidence rows, one source record, one source-policy record and 37 performances. Existing report revision and football facts were preserved. The 45 selections contain **22 starters, 10 used substitutes, 13 unused substitutes and 3 goals**. No minutes, assists, ratings or season totals were invented.

Independent readback returned `COMMITTED`. Replaying the publication returned `NO_CHANGE`, with no extra rows. The durable record is `data-staging/thai-league-2/2026-27/round4-card-1/identity-publication-record.json`; the original proposal remains frozen rather than being rewritten to pretend it was always published.

- Manifest SHA-256: `dbda2a728bce1e32656f91bcfbd63d8ba6f86e905695440ada61afc3da587aa4`
- Receipt digest: `3842072834669876e7c888e1e2fa25c3560ccf2cf210ad8806d7aef42d03340b`

## Engineering and verification

The trusted writer rebuilds its plan from reviewed evidence, checks current inventory and aliases under locks, uses parameterized bulk inserts, verifies all six receipt collections inside the transaction, and defaults to rollback. An uncertain COMMIT acknowledgement produces a reconciliation receipt, not an automatic retry or a false rollback claim.

Before publication, live validation tests injected failure after each of six insert boundaries and verified rollback. A savepoint-contained success/replay test left the independent reader unchanged. The lost-acknowledgement test is **simulated**, not a real network-cut test. After publication the integration runner deliberately changes to read/no-change verification; it does not delete the committed batch to recreate the old baseline.

The read-only post-publication audit checks all 45 performance payloads against the reviewed report projection. RLS remains enabled; anonymous reads and authenticated writes on the two public-match tables remain denied. An authenticated role without user claims reads zero rows. These checks do not replace a browser test using a real authorized user session.

Final serial regression passed **304/304**, zero failures/skips, in 604 seconds. This includes the fixture-database review and strengthened API/response checks. The final `vinext build` passed. Focused ESLint passed for publication, API/Profile changes and fixture tooling. `git diff --check` reported no whitespace errors (existing CRLF warnings remain).

TypeScript exposed an overly broad inferred identity ID in the new bridge consumer; it was narrowed with a runtime string guard. After that, `tsc --noEmit` reports only the three pre-existing Cloudflare ambient-type errors: `cloudflare:workers`, `Fetcher`, and `D1Database`. **Whole-project type-check is not green**; those unrelated runtime definitions were not silently stubbed or suppressed.

## Profile delivery

- The reviewed roster bridge now covers all 45 selections, scoped by club, roster snapshot and exact observed name/shirt combination. It does not infer transliterations or match people by name alone.
- Fixed previous-player history flashing during selection changes. Cancelled/late responses cannot overwrite the current player; loading, unavailable and no-history states remain distinct.
- API tests cover unauthenticated/unauthorized requests, malformed IDs, user-token reads, no-store and foreign payload rejection. Returned reader audience, publication flag, team membership, dates and statistics are validated independently of query filters. The component also rejects malformed/foreign history rows instead of crashing.
- Component browser checks used the **real Profile component and CSS with a local fixture API**, not an authenticated production/validation API. Checked Thai name, long Latin name, starter, unused substitute and no-history selection.
- A browser sweep selected all **84** roster profiles: **45** showed the reviewed match (22 starters / 10 used substitutes / 13 unused substitutes), **39** showed no history, zero unavailable/unclassified states. The scorer example TAKU ITO displayed one goal. Fixture console had no warnings/errors at the end. This remains component/fixture verification, not real-account end-to-end sign-off.
- Tested 1440×900, 1180×820, 820×1180 and 390×844. The desktop/iPad composition remains intact. Portrait iPad and narrow-screen DOM checks showed no document overflow. Mobile fit is tiny: **readability/zoom interaction is not signed off**.
- Real-app end-to-end QC remains pending: the opened login has empty credentials. No password was guessed, recovered from chat or reset. Once signed in, check actual Competitions → Pattaya/Phrae → Player → history, back navigation and outer-shell zoom on desktop/iPad.

Reproducible component fixture: `node validation/pipe03/profile-qc-server.mjs`, then `http://127.0.0.1:3011/profile-qc.html`. It is explicitly labelled as a fixture and has no database client or write path. Stop it when finished; do not treat it as the application server.

Cleanup completed: temporary fixture tab/server closed, viewport override reset, eight derived PDF-review PNGs removed. Original PDFs and evidence remain intact; derived images can be regenerated. The main localhost application server and login handoff remain available.

## Evidence housekeeping

The already-applied remote migration `20260927074922_pipe03_reviewed_public_match_read_slice` was copied into local migration history. Local file and remote stored statement have the same MD5 `38f25591e2a106af185d65515ff5a7c3`. No remote DDL was applied in this step.

Four legacy archived PDFs (match 29 and match 36) were rendered and all eight pages visually checked using the PDF review workflow. Added checksums with an explicit 29 September archival-integrity baseline; no football facts changed and no new player identities were approved. Coverage audit now checks **71 document hashes with zero integrity issues**. Three original direct PDF URLs remain unrecorded and explicitly null; checksum completeness is not provenance completeness. No claim of provider refetch was added.

## Next gate: fixtures, not more UI redesign

Fresh read-only database comparison covers all 306 local fixtures against the 17 existing canonical matches:

| Review result | Count |
|---|---:|
| Single candidate home/away pair in the same candidate edition | 16 |
| No pair candidate | 290 |
| Ambiguous database pairs | 0 |
| Date differences among candidate pairs, Asia/Bangkok calendar date | 0 |
| Fixtures involving club-identity review | 96 |

The counts overlap: the 96 identity-review fixtures are not an additional set beyond 306. `MCH_ENG008_014` remains unmatched because CC/SBT continuity is unresolved. **None of these comparisons approves a canonical Match ID or an INSERT**. All 306 still require stable provider-fixture linkage; even the 16 pair candidates are only review hints.

Next work order:

1. Finish real-account Profile QC after login; preserve the approved desktop composition.
2. Review explicit edition/club/provider-fixture links, starting with the 16 existing pair candidates. Keep spelling reviews and Mahasarakham unresolved until evidence is sufficient. No further CC/SBT search or merge is authorized by the historical ENG-013 ticket.
3. Produce an insert/update/conflict plan with kickoff timezone, reschedule handling and rollback boundaries. Opponent competition facts must not be forced into a private Police Tero fixture scope.
4. Only after the storage/read-policy boundary and exact write batch are approved, expand publication and then enable post-match orchestration/retries.

Thai League 1, Thai League 3 and domestic cups remain discovery scope, not complete datasets. League 2 currently has 18 fixture clubs, 17 opponent rosters/633 observations and 35 of 36 listed-result reports. This pilot publication does not change those coverage claims.

See [next fixture/data-flow gate draft](PIPE03_NEXT_FIXTURE_GATE_DRAFT.md) for the ordered implementation gates, multi-match history limitations and post-match job design. It is a draft, not authorization to deploy or widen access.

## Safe commands

Run from the project root. The environment file stays local; never print its contents or put credentials in browser URLs.

```powershell
node --env-file=.env.pipe03.local validation/pipe03-identity-publication-audit.mjs
node --env-file=.env.pipe03.local validation/pipe03-identity-publication-integration.mjs
node --env-file=.env.pipe03.local validation/pipe03-fixture-database-review.mjs
node --test --test-concurrency=1 tests/*.test.mjs
```

The first and third commands are read-only. The integration command detects the committed receipt and tests the no-change path. Do not rerun historical one-time imports or assume the earlier 38/8 baseline still exists.
