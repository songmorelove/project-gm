# Public Squad observations and reconciliation

Updated 2026-10-09. Same approved Squad UI; no layout redesign or database writes. Dated collection/QC evidence below remains historical.

## Tero exact-row history links — 9 October 2026

The public Tero snapshot now resolves **15 of 33 rows** to existing canonical histories; **18 remain unlinked**. Together with the unchanged Pattaya/Phrae 45 records, the browser artifact contains **60 reviewed roster bindings**. These are not new players, new match-selection links, season totals or verified current registrations. The own-Tero 30-player baseline and all source observations remain unchanged.

Two separate proofs support this change:

1. [New exact-row review](../data-staging/thai-league-2/2026-27/tero-roster-row-review.json), reference `TERO_ROSTER_EXACT_ROWS_20261009`, pins the 15 rows, snapshot/observation hashes, canonical ID/DOB, baseline references and prior match decisions. It explicitly retains Saphon 58→2, Thanakrit 40→14, Sirawat 69→19 and Suriya's Thai spelling variant. It does not correct any name, shirt or alias.
2. [Independent existing-publication readback](../data-staging/thai-league-2/2026-27/tero-existing-publication-readback.json), observed **9 October 2026 01:55 Bangkok** (`2026-10-08T18:55:50.887Z`), checked validation project `fkfzuvuiqlvioamcnyqe`: all four original events/reports at revision 1, 70 performance payloads, event-report links and 15 public canonical name/DOB references match. Event roots and revisions remain published/current at that observation. This is a SELECT-only observation, **not a new commit receipt** or a claim of future availability.

The [auditor](../validation/pipe03-tero-publication-audit.mjs) uses six bounded, parameterized SELECTs inside one repeatable-read read-only transaction with local timeouts and rollback. It performs no replay, import, repair, membership lookup, RLS/schema change or database write. It independently checks payload hashes and publication visibility; a superseded, withdrawn or later draft revision fails the current-publication gate.

The [binding builder](../scripts/prepare-tero-roster-bindings.mjs) hard-pins both proofs and the proposal packet. The new registry status is `REVIEWED_SNAPSHOT_EXISTING_PUBLICATION`, not `COMMITTED_VALIDATION`; it has no fabricated `publicationReceiptDigest`. [Artifact version 2](../application/published-roster-artifact.json) adds Tero while retaining the original 45 records verbatim. Exact snapshot/row matching remains mandatory. Runtime history still goes through the existing authenticated API and visibility/revision guards; this static identity binding does not grant access.

| Evidence | Fingerprint |
|---|---|
| Proposal packet | `59c8af3a74ad2fec08a819843bd8cc03341927957c5222800df9db8b9be46989` |
| New row review | `29f5eae220b0f19e942d18d50a11839d8197af57c961c0efc6797fe7b72d0e02` |
| SELECT-only readback | `92aab4cb27594b961a55bcd1854add925156f4bdb06ad3b25cdca59eed5419c9` |
| Combined browser registry | `4316fd021a7a25c5118269a7bcbfd934b99b8ae21cf1345489b31ba93cf5863d` |

The original `--tero-review` command remains a proposal generator with 0 approvals; it is deliberately not rewritten to impersonate the new review. `prepare-tero-roster-bindings.mjs` provides the reviewed 15/18 result. Rattanai #1 never inherits Chawin's identity/history. Coverage of T1/T3/cups, the prior season, the other 18 rows and up-to-date results remains open. Verification and browser acceptance for this slice are recorded in the [Roadmap](PROJECT_PM_ROADMAP.md).

## T2 roster reconciliation — 7 October 2026

The public roster reader now includes the existing **33 Police Tero observations** from 30 September as well as the 633 observations for the other 17 clubs. This fixes **another main club → Opposition Report → Explore Police Tero → Players → Profile** previously showing no roster. These are **666 displayed observations / 18 clubs**, not 666 unique people or verified registrations. The account-backed own-Tero Squad/Profile still uses the existing 30-player baseline; it is not silently replaced or merged.

Tero profile references explicitly use `roster-2026-09-30-v1`; the other 17 snapshots retain `roster-2026-09-25-v1`. Tero country code `TL` displays as Timor-Leste. No DOB, detailed role, history link or season total is inferred from these observations.

The existing [player-link preview](../scripts/preview-match-player-links.mjs) now audits the entire checked-in edition in one read-only run:

```sh
node scripts/preview-match-player-links.mjs --league --summary
```

Omit `--summary` for each selection's source snapshot/hash, report fingerprint, date, candidates and review reason. The command reads local files only and has no database, network or file-write path. The original single-report command remains available without flags. It rejects mixed editions/seasons, wrong club IDs, duplicate report references and invalid artifacts; ambiguous snapshots never pick the first one.

| Local comparison | Result | Meaning |
|---|---:|---|
| Clubs / archived reports | 18 / 35 | Existing T2 2026/27 slice, not the latest league coverage |
| Roster observations / matchday selections | 666 / 1,525 | Includes bench selections and repeats across matches, not unique people or appearances |
| Exact name-and-shirt candidates | 326 | NFC/trim exact comparison; not identity approval |
| Name-or-shirt candidates requiring evidence | 1,195 | Includes Thai/English spelling differences and case differences, not a count of incorrect records |
| Selections with no candidate | 4 | Neither exact name nor shirt matched the dated roster |
| Previously reviewed roster bindings | 45 | Existing Pattaya/Phrae artifact only, not new match-selection bindings |
| Canonical selection links created | 0 | This preview does not replace existing published identities or assess all DB identity coverage |

**Actionable gaps:** Muangthong #39 `KRITTAPAK SEANGSAWAT` appears in reports 1/14/21; Chiangmai #70 `YURI MARTINS ROQUE` in report 3. These four selections have no candidate in the 25 September roster snapshots. A subsequent fresh official check on 7 October found 30 Muangthong / 35 Chiangmai Players rows, still without the respective name or number; no pagination controls were observed. See [the scoped recheck](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#muangthongchiangmai-roster-gap-recheck--7-october-2026). This does not establish why the views differ, complete registrations, a transfer, or which source should override the other; no new player was created and reports were preserved. For Tero, 86/90 selections are exact candidates; the remaining four are #21 `EAKAPHAT JAENOODUANG` versus observed `Eakaphat Jaenooduang` (case only), not four missing people.

**Baseline discrepancy retained for review:** canonical Tero #1 Chawin versus observed #1 Rattanai, and canonical Thanakrit #40 versus observed #14. The baseline cutoff is 26 August, roster observation 30 September, and latest archived Tero match 19 September. Neither name nor shirt alone authorizes merging, replacing a player, or moving biography/history. Rows without an exact selection are **not** labelled never-played: the report archive is incomplete and spellings differ.

Fresh official Tero check on 7 October reconfirmed 33 displayed rows; the prior-season page exposed only six, not a complete registration denominator. See [source evidence and limitations](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#police-tero-roster-spot-check--7-october-2026). Unknown registration totals remain null; current/past season and T1/T3/cups completeness remain unproved. Runtime tests and authenticated QC status are recorded in the [Roadmap](PROJECT_PM_ROADMAP.md#roster-reconciliation--7-ตุลาคม-2026).

### Tero roster binding review packet

The existing [reviewed-registry preview](../scripts/preview-reviewed-roster-registry.mjs) now also produces an **offline proposal**, not a runtime registry or import:

```sh
node scripts/preview-reviewed-roster-registry.mjs --tero-review
```

It pins the 30 September roster, canonical baseline, existing match identity decisions, English/Thai document observations and four archived reports. Each row includes its snapshot reference/hash, bilingual names, PDF paths/pages/hashes, and any existing canonical candidate. Name normalization only locates evidence to review; it never authorizes a binding.

| Review result | Count / meaning |
|---|---|
| Observed Tero roster rows | 33 |
| Proposed canonical candidates | 15, supported by 48 previously reviewed match selections |
| Other document-backed observations | 14, without reviewed canonical links |
| Roster-only observations in this four-report slice | 4: shirts 1, 15, 31 and 55; not proof they have never played |
| Matched selections across the four reports | 90, including repeats and bench selections |
| Approved roster bindings | **0**; all 33 remain unresolved |

Match-selection approvals did not pin these roster rows. Therefore every result remains `REVIEW_REQUIRED`, `canonicalPlayerId:null`; the packet has `canPublish:false`, `canImport:false`, `canonicalBindings:[]`, no database writes and no fresh hosted readback. The historical publication manifest is checked for agreement, but this is **not** a verified roster publication receipt. The original 7 October packet fingerprint was `0fdd56726f1b9a5ab216a2488bf1f8f9b259f7ed990b439964503928a8b7829b`; the evidence-display extension below changes the packet fingerprint, not its pinned source corpus or approval status.

The six previously blocked aliases remain unlinked. Hemmaras still lacks canonical DOB evidence; the damaged Thai glyph for Wongsakorn is preserved for review. Rattanai is not linked to Chawin. Three candidates retain different dated shirts without rewriting the baseline: Saphon 58→2, Thanakrit 40→14 and Sirawat 69→19. Identity evidence is not approval of shirt effective dates or current registration.

Verification: **23/23 focused tests passed** across the proposal, existing registry/reader/artifact and local evidence/publication-candidate tests; scoped ESLint passed. The default preview remains 84 observations / 45 linked / 39 unresolved for Pattaya/Phrae. No browser consumer, canonical player, receipt or public artifact was changed by this packet. Next gate is explicit review of the 15 exact snapshot-row mappings, followed by publication evidence assessment; do not replay the four already committed reports to create roster bindings.

**8 October follow-up:** reviewed all 15 proposals against the pinned canonical baseline and prior match decisions. Their English identity/DOB chains agree with those existing decisions; this is a read-only assessment, not 15 new roster approvals. Added `candidate.baselineFullName`, `baselineAliases` and `localNameComparison` to the same offline packet so document-to-roster agreement cannot be mistaken for canonical Thai-name agreement. Comparison uses NFKC/trim/uppercase only: five observations match an existing canonical name/alias, nine have no stored Thai name, and one differs from a stored Thai name. Missing aliases are not contradictions and no aliases are added automatically.

- Suriya #99: roster/Thai PDFs use `สุริยา มหาสาร`; the baseline alias is `สุริยา มหาศาล`. The English name/DOB support the existing candidate `PLY_000003`, but both Thai spellings remain visible and unchanged. A future exact-row decision must acknowledge the variant separately.
- Three dated shirt discrepancies remain Saphon 58→2, Thanakrit 40→14 and Sirawat 69→19. Unknown baseline shirts remain unknown; neither shirt nor position is copied into the own-club baseline.
- The other 18 observations are **not 18 new people**. In particular Kittisak #15 matches a baseline name and Anapat #55 matches an existing Thai alias, but both lack a DOB/selection bridge in this four-report corpus. Rattanai #1 remains separate from Chawin.
- Existing match-publication proof and the new roster-row review are separate requirements. The runtime registry still requires verified committed publication evidence. Do not fabricate a roster receipt or feed the proposals to that registry. `pipe03-next-publication-readback.mjs` performs a replay and is not a SELECT-only audit; do not run it merely to assess existing evidence.

Extended packet fingerprint: `59c8af3a74ad2fec08a819843bd8cc03341927957c5222800df9db8b9be46989`. **24/24 focused proposal/registry/reader/artifact/evidence tests and scoped ESLint passed** in this follow-up. Counts remain 15 proposals / 18 without reviewed canonical links / **0 approved roster bindings**; existing Pattaya/Phrae 45 bindings and own-Tero baseline 30 remain unchanged. No import, runtime binding, historical decision or publication record changed.

## Collection baseline — 25 September 2026

At collection time the own-club roster was separate and had not been connected to the public opponent reader:

| Club | Display records | Observed pages | Status |
| --- | ---: | --- | --- |
| Khon Kaen United | 50 | 40 + 10 | Local read-only UI |
| Kasetsart FC | 51 | 40 + 11 | Local read-only UI |
| Chainat Hornbill | 55 | 40 + 15 | Local read-only UI |
| Phrae United | 30 | 30 (no pagination controls displayed) | Local read-only UI |
| Nongbua Pitchaya FC | 47 | 40 + 7 | Local read-only UI |
| Chiangmai United | 35 | 35 | Local read-only UI |
| Nakhonpathom United | 32 | 32 | Local read-only UI |
| CHANTHABURI FC | 28 | 28 | Local read-only UI |
| PATTAYA UNITED | 54 | 40 + 14 | Local read-only UI |
| SONGKHLA FC | 29 | 29 | Local read-only UI |
| PT SATUN FC | 29 | 29 | Local read-only UI |
| KANCHANABURI POWER FC | 55 | 40 + 15 | Local read-only UI |
| Muangthong United | 30 | 30 | Local read-only UI |
| Nakhonratchasima Mazda FC | 26 | 26 | Local read-only UI |
| MAHASARAKHAM CC FC | 26 | 26 | Local read-only UI |
| MUANG LOEI UNITED | 27 | 27 | Local read-only UI |
| UTTARADIT FC | 29 | 29 | Local read-only UI |
| Police Tero FC | Existing own-club Squad | Separate existing feature | Not overwritten |

These are Players-table observations, not independently verified first-team registrations. Club overview/logos remain available for all 18 teams. Own-club Squad is a separate existing feature.

## Kasetsart provenance

- [Thai League club page](https://thaileague.co.th/club-details/224?club=126&tournamentTeam=7131&tournament=226), season 2026/2027, BYD SEAL 5 LEAGUE II 2026/27.
- Observed both pages; final Next disabled. Stored number, displayed name, broad position and country code only.
- Dataset: `data-staging/thai-league-2/2026-27/kasetsart-players.json`.
- Selected-field transcription checksum: 1266432944; 51 rows, GK 6 / DF 17 / MF 13 / FW 15.
- Preserve source spelling including number 66. No invented transliterations, detailed roles, statistics, player IDs or registration assertions.

## QC for this expansion

- Automated tests: transcription checksum, position counts, country labels, Thai search, no cross-club row-key collisions and no Khon Kaen search result leaking into Kasetsart.
- Browser: search ศิวัช finds number 99; GK filter gives 6/51; switch to Khon Kaen shows 50 then back to Kasetsart resets to 51.
- Desktop 1440×900: document dimensions equal viewport; table has internal overflow.
- iPad landscape 1180×820: document dimensions equal viewport; End inside table reaches number 99 with window scrollY 0. Names and controls visually checked.
- Portrait mobile readability is not newly certified by these landscape checks.

## Parallel batch — 2026-09-25

Added 13 clubs / 447 displayed records in one integration, bringing opponent coverage to 17/17 clubs and 633 records. These are not claimed to be 633 unique people across time or verified registrations. Own-club records are unchanged.

Each JSON retains official URL, season, club/tournamentTeam identifiers and observed page counts. Selected-field checksums are pinned in `tests/team-players.test.mjs`; all match the browser transcriptions. Single-page teams showed no pagination controls; multipage teams were collected through the disabled final Next.

QC completed:

- 19 focused automated tests pass: every roster registered, row counts, unique per-club shirts, cross-club row keys, known country labels, all new checksums, existing league models and crests.
- Conventional Next webpack build and its TypeScript check pass.
- Browser opened Squad for all 17 opponents and checked displayed row count/last row.
- All 13 new teams: GK filter, empty search, Reset filters and switching teams tested.
- Desktop 1440×900 and iPad landscape 1180×820: Kanchanaburi (55 rows, long player names) fits document to viewport. iPad table reaches number99 while window scrollY stays0; header remains visible. Screenshots inspected inline; no local PNG artifact claimed.
- Existing portrait-mobile readability limitation remains; not certified by landscape checks.
- No layout redesign, database write, deployment or editable opponent player feature.

Next proposed milestone: design opponent-player profile using only available fields, then reconcile stable player identities before database import. Do not infer birthdays, contracts, ratings or detailed positions from this roster list.

## Earlier expansion history

### Phrae expansion — 2026-09-25

- Thai League: https://thaileague.co.th/club-details/224?club=42&tournamentTeam=7137&tournament=226
- 30 displayed rows, no pagination controls observed. Selected-field checksum 148727209.
- Positions DF 12 / MF 9 / FW 5 / GK 4; preserve broad position labels and source spelling.
- Ten focused automated tests passed: transcription, counts, country labels, cross-club keys and existing models.
- Browser: CAPINAN returns number 95 / Brazil; GK gives 4/30; switching to Khon Kaen shows 50 and back to Phrae shows 30. Screenshot checked with existing layout.
- No database writes or first-team registration assertion. Existing desktop/iPad checks remain from prior expansion; no new all-device claim.

### Chainat expansion — 2026-09-25

- Thai League: https://thaileague.co.th/club-details/224?club=111&tournamentTeam=7140&tournament=226
- Both pages observed; final Next disabled. Selected-field checksum -564819430.
- 55 display records; no registration assertions or database import. Same four displayed fields as Kasetsart.
- Nine automated tests passed, including transcription, separate club row keys, country labels and last-row search.
- Browser: selected Chainat, opened Squad, searched BADJI and found number 99 / France; cleared search and verified Players 55.
- No layout changes in this expansion. Desktop/iPad layout coverage above remains from the previous expansion; no new all-device certification.

Keep technical lineage in datasets/docs, not visible badges. Do not enable opponent-player editing or import into canonical tables without a separate identity/reconciliation step.
