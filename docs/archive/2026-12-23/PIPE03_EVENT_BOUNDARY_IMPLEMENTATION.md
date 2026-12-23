# PIPE-03 — Shared competition event foundation

30 September follow-up: [combined publication implementation and rollback rehearsal](../../PIPE03_COMBINED_PUBLICATION.md) now covers the event/report/performance/link transaction. The 29 September checkpoint below remains historical; no shared event or audience has yet been committed.

29 September 2026 · implementation checkpoint · validation only

## Product outcome

The next ingestion batch can use a shared, stable competition event without pretending that Police Tero participated in every match. Private fixture IDs and saved coaching plans remain separate. This is infrastructure for the existing Match Report → Player/Team → Review workflow, not a new screen.

The user approved continuing the proposed boundary on 29 September. The implementation retains the Police Tero validation audience. It does not authorize a new data batch, another source, production, a scheduler, or additional workspace access.

## Delivered code

| Object | Responsibility |
|---|---|
| `project_gm_edition_audiences` | Explicit edition + reader club entitlement, inactive by default; existing active membership and `fixtures:read` still required |
| `project_gm_competition_events` | Reviewed provider/edition/event identity, canonical participants, immutable identity fields |
| `project_gm_competition_event_revisions` | Versioned date/time/venue/result; one published revision; unknown remains NULL |
| `project_gm_event_report_links` | Reviewed link to existing report/performance storage, not a copied report |
| `project_gm_club_event_links` | Private existing fixture → shared event, with composite foreign keys enforcing workspace, edition and both teams |

No old table is renamed or dropped. The only addition to an existing table is a unique key on `project_gm_matches` to support a composite foreign key. Existing report RLS is unchanged: an edition grant alone does **not** broaden access to pilot reports or player histories.

`application/competition-event-publication.mjs` validates reviewed input, expected revision/hash, unknown fields and Bangkok calendar consistency. It does not allocate canonical IDs. Repeated publication is no-change; stale corrections conflict; an event with a linked report cannot be changed through this isolated writer until the combined report workflow is ready.

`application/competition-event-writer.server.mjs` defaults to dry-run, requires a literal boolean commit mode, takes two deterministically ordered transaction locks, reads fresh database state and writes event/revision atomically. There is no HTTP write endpoint or scheduled invocation. Lost COMMIT acknowledgement returns a receipt for reconciliation, never an automatic retry or an assumed rollback.

The existing `public-match-writer.server.mjs` now also requires a boolean commit mode and rejects isolated corrections when its report has an event link. Protection is bidirectional: neither standalone writer can silently disagree with the other. An identical report replay remains no-change. Malformed kickoff strings and malformed stored revision containers return BLOCKED instead of throwing during validation.

Facts can return to an earlier value as a **new revision**. Therefore content hashes are not unique across historical revisions; primary keys and expected-current tokens enforce correctness instead.

## Verified on the validation database

`node --env-file=.env.pipe03.local validation/pipe03-event-boundary-rehearsal.mjs`

This is deliberately an **empty-foundation rehearsal**, not an unrestricted maintenance command. It refuses if any of the five foundation tables has live rows. After an approved data batch, use a newly scoped rollback rehearsal that preserves that batch; do not empty the tables to make this command pass.

- 15 scenario groups passed in an unconditional rollback transaction; synthetic fixtures never remained in the database.
- Migration executes; empty rollback/recreation works; rollback refuses non-empty tables.
- Duplicate provider identity, wrong participant, wrong private workspace/team, immutable identity/facts, inconsistent score/date and two published revisions are rejected.
- Anonymous reads and ordinary client writes are denied on all five tables.
- Non-member, inactive user, removed membership, revoked edition and unrelated edition cannot read the shared facts.
- Authorized workspace A sees an existing fixture and saved coaching documents; workspace B can see the same shared events after a temporary test entitlement but cannot see A's fixture, saved coaching documents or private links, including through a join.
- `project_gm_fixture_tactical_plans` currently has zero rows. Its deny check alone is not evidence of populated-plan isolation; the existing six coaching documents provide the non-vacuous saved-plan check.
- Real writer dry-run, failure after either INSERT, repeat/no-change, stale correction, successive revisions and historical receipt reconciliation passed.
- A second database connection cannot acquire the active publication lock; it can acquire it after rollback.
- Original data in all **67 tables** is byte-content-equivalent before and after rehearsal.

Original data fingerprint: `70ab409a16e1af8fd01c2a0952d1c7e49a13b91de5183df394135d1182dbf89e`.

Counts remain: 75 players, 17 private fixtures, 1 pilot report, 45 performances, 6 coaching documents. No new football event or audience has been committed by the rehearsal.

The independent offline inventory also remains partial and unchanged: 18 fixture clubs, 306 fixtures, 36 listed results, 35 locally published reports, 633 roster observations across 17 opponent clubs. All 71 archived document integrity checks pass. Muang Loei–Phrae on 17 September still lacks a locally published report; T1/T3/Thai cups remain discovery-only. These local observations are not 633 canonical or fully registered players, and local report publication is not the same as database publication.

## Deployment / remaining checks

The empty schema was installed in **project-gm-validation**, project `fkfzuvuiqlvioamcnyqe`, at 16:07 UTC. Remote migration: `20260929160721_pipe03_competition_event_boundary`. No UI adapter has been switched.

- All five tables exist with **0 rows**, RLS enabled, anonymous SELECT denied and client writes denied.
- Independent post-install read-only audit reproduced the exact original 67-table fingerprint above.
- Final post-install rehearsal passed **15 scenario groups** against the installed schema, then rolled back; all **72 tables** were unchanged. This includes both standalone writers rejecting linked corrections using the real pilot inside an outer rollback transaction. (The earlier pre-install 15-group run instead included fresh creation and empty rollback/recreation.)
- CLI initially generated version `20260929154810`; after MCP applied the schema, local filenames were aligned to the actual remote version. No applied SQL semantics were edited.
- Stored SQL MD5: `10f331528904658fc5ec58c928a2e74f`. Canonical LF/one-final-newline MD5, matching the local file: `4f03c2b56437fbd1e53d8beb883ec9a2`. The raw difference is the shell-added trailing CRLF; normalization is limited to CR removal and terminal newlines, not SQL content.
- Security advisor before/after has the same pre-existing notices, none for the five new tables or two invoker guards. This is not a claim that the entire project has no security backlog.
- Final `node --test --test-concurrency=1 tests/*.test.mjs`: **345/345 passed**, zero skipped/failed (632.75 seconds). This includes the evidence checks and both standalone-writer guards. `npx vinext build`, focused ESLint, migration discovery and `git diff --check` passed. Git emitted existing LF/CRLF notices, not whitespace errors.
- Browser smoke: welcome/login render styled, no captured warn/error. The real user session had expired, so post-install authenticated UI QC is pending user sign-in; earlier 84-profile QC remains a separate earlier checkpoint.
- Whole-project `npx tsc --noEmit` is **not green**: the same three Cloudflare ambient-type issues remain (`cloudflare:workers` in `db/index.ts`, `Fetcher` and `D1Database` in `worker/index.ts`). No claim of a clean project-wide typecheck is made; the production build succeeds.

## Security review

The Supabase and Postgres skills influenced the implementation: separate explicit grants from row policies, use existing membership authorization rather than user metadata, add only invoker trigger functions, and prove both allow and deny paths. Read policies traverse visible parents; no security-definer view or new bypass helper is introduced. Relevant guidance: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

The pre-install Supabase advisor returned existing notices, not a clean-project certificate:

- Seven system/review tables intentionally have RLS without client policies (deny by default).
- Existing authenticated security-definer RPCs need continued permission tests; this migration does not rewrite or expand their grants.
- `rls_auto_enable()` has an advisor warning for anonymous execution. Read-only catalog inspection confirms return type `event_trigger`, owner `postgres`, attached to enabled `ensure_rls` on `ddl_command_end`. It was not modified or treated as an ordinary football RPC; the advisor notice remains unresolved pending a separate platform review. [Advisor explanation](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable).
- Leaked-password protection is disabled; not changed as a side effect of a football schema migration. [Auth guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Next bounded work

1. Review actual provider event identities and canonical clubs for the next batch. The existing 16 pair candidates are still candidates; neither row index nor date becomes an identity.
2. Propose an exact event/report/private-link delta using reviewed evidence, preserving the 17 private fixture IDs and current pilot.
3. Implement and verify combined event/report publication before correcting any event with a linked report. Do not create disagreeing event results and report results.
4. Move the roster/profile identity bridge to a reviewed registry only after all 45 current links have parity.
5. Introduce post-match scheduling only after cadence, host, source rate limits and auto-publish scope are approved.

This foundation is not a claim of complete Thai League 1/2/3/cup data or complete player careers.

## Next batch evidence and combined publication contract

[Four report headers and immutable evidence checks](PIPE03_NEXT_EVENT_EVIDENCE_REVIEW.md) are prepared for reports 6, 10, 20 and 29. This is evidence review, not event identity allocation or an import. The offline checker verifies archived PDF hashes and header facts without database access.

The next combined writer must use **one owning transaction**, not call two existing transaction-owning writers in sequence:

| Situation | Required behavior |
|---|---|
| Result known, report absent | Publish reviewed event facts only; do not invent selections or performances |
| Report arrives for an existing event | Validate edition, canonical home/away and reviewed source mapping; publish report + performances + link atomically |
| Event/report correction | Require expected revision/hash for both, rebuild performances, retire both current revisions as needed, add reviewed link in the same transaction |
| Identical replay | No inserts, no new revision, no new audience |
| One-sided stale token or identity conflict | No writes; return a reviewable conflict |
| Unknown COMMIT outcome | Reconcile event, report, performance set and link together using the exact receipt; one observed row is insufficient |

Preserve deterministic event/provider lock order and coordinate with the existing report-table publication lock until that pilot lock is deliberately replaced. Any future report-link writer must participate in the same lock protocol. It must not widen report audiences implicitly or allocate player identities from shirt numbers, names, or lineup position. The current linked-correction guards stay enabled until this combined path passes real rollback, failure-injection, concurrent writer and cross-workspace tests.

First combined-path rehearsal should link the existing report-35 pilot in a rollback-only transaction and prove all **45 performances remain identical** before proposing a new four-report data batch. This separates shared-event integration risk from new-player identity review.

Operational rollback: the SQL rollback applies only while the five new tables are empty and refuses otherwise. Pause trusted publication jobs and restore compatible writer code when removing that schema; the new standalone report guard intentionally fails closed if its required link table is missing. Do not disable the guard merely to make an old writer proceed.

## Player bridge handoff — no second per-match hardcode

Current UI lookup still imports `getCommittedRosterIdentity` from `application/committed-match35-identities.mjs`. It resolves the explicitly reviewed 45 selections; it is not a league-wide identity registry. `application/team-players.ts` already separates the snapshot-scoped `teamPlayerReference` from canonical player IDs. Preserve that distinction during the next change.

The existing 37-person bilingual publication deliberately wrote `source_player_id=null` because the PDFs did not establish provider player IDs. Do **not** populate `project_gm_player_source_identities` with report numbers, shirt numbers or row offsets to make the next feature work.

Requirements for the replacement reviewed bridge:

- Scope a binding to roster snapshot version + edition + provider club resource + exact observation reference, with canonical player ID and retained review/evidence references.
- A changed snapshot, different season, duplicate observation or conflicting binding must not inherit identity from a matching name/shirt.
- Reuse existing verified observation/fact evidence; propose any genuinely missing bridge storage explicitly instead of creating duplicate canonical players.
- Compare every current roster Profile: the same 45 resolve and the same 39 remain unresolved across the two pilot clubs; every match-history payload stays identical.
- Only switch the Profile consumer after parity and authenticated browser checks. Keep current pagination, abort/race protection and unknown-stat behavior unchanged.

This is a handoff contract, not an implemented registry, new migration or player-data approval.
