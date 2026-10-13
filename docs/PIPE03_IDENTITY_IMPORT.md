# PIPE03 identity pilot: 45 selected players

## Committed publication — 29 September 2026

The remaining 37 identities are now committed to validation only. Independent
readback verified players 75, performances 45, bilingual observations 74 and
fact evidence 74. Report revisions remain 1 and existing canonical fixtures 17.
Replaying the exact batch returned NO_CHANGE with zero new rows. Anonymous read
and authenticated insert privileges remain denied on public match performances.

Batch `PIPE03_MATCH35_BILINGUAL_20260929`; receipt digest
`3842072834669876e7c888e1e2fa25c3560ccf2cf210ad8806d7aef42d03340b`.
The frozen proposal is retained unchanged for reproducibility; the separate
`identity-publication-record.json` records the successful publication. Historical
38/8 counts and rollback-only statements below describe earlier checkpoints.

The Profile bridge now resolves 45 exact roster selections, including Thai names.
Authenticated browser QC is not yet complete. No production deployment,
automatic scheduler, club membership inference or fixture crosswalk claim.

## Current bilingual checkpoint — 29 September 2026

The earlier Thai/Latin evidence gap is now resolved at document level for **45/45 selections**. Downloaded the official TH Starting List through the Results page after selecting BYD SEAL 5 LEAGUE II 2026/27, then visually inspected both rendered pages. Its match number 35, home/away clubs, date, kickoff, shirt numbers and all DOBs agree with the archived EN list. TH full names and shirts match one and only one row each in the corresponding season roster (NFKC normalization only, including Thai sara-am; no transliteration or fuzzy matching).

- TH evidence: `starting-list-th.pdf`, SHA-256 `041dedf2768f13d4653d483c07be0721c46b19196604d98206cea7c06b57760f`.
- Transcription and exact download URL: `data-staging/thai-league-2/2026-27/round4-card-1/identity-observations-th.json`.
- Reusable evidence review: `application/bilingual-match-review.mjs`. Returns corroborated observations, never canonical IDs.
- Fresh read-only comparison in both languages: 38 canonical players, 8 existing candidates, 37 with no exact name/DOB inventory candidate, zero additional local-name-only candidates.
- Home #1 and away #5 share DOB 1999-06-23 but have different full names in both languages and different team selections. Reviewed as distinct observations, not a DOB-based merge.

### Full-selection rollback rehearsal

`validation/pipe03-bilingual-identity-rehearsal.mjs` has **no COMMIT mode**. It verifies both PDF byte hashes, bilingual/roster agreement, fresh inventory and aliases, proposed ID collisions, and the exact two-row shared-DOB exception. It uses the same publication lock before a player-inventory lock and a dedicated TLS-verified connection to validation only.

Actual Postgres rehearsal passed: 37 proposed players + 74 bilingual observations + 74 English name/DOB evidence facts + 1 TH source/policy + 37 additional performances. Inside the transaction: 75 players and all 45 selections linked to the unchanged report revision. Existing player payloads and original eight performance payloads are preserved. Each performance is compared with the accepted report projection; 22 starters, 45 unique selections and three credited goals are verified. No match minutes, assists, nationality, registration or membership are inferred. Thai spelling remains an observation, not a conflicting second canonical-name fact.

All writes were ROLLED BACK. An independent connection saw the unchanged baseline throughout and after rollback: **38 canonical players and 8 performances remain stored**. Proposed IDs PLY_000039–PLY_000075 are rehearsal candidates only, not allocated IDs. The frontend bridge intentionally still contains only the eight committed identities. This is not publication of the 37-person delta or a completed all-league pipeline.

The reviewed proposal is now frozen in `reviewed-identity-delta.json` beside the documents. It includes 37 proposed IDs, exact bilingual names/DOBs, page and roster-row references, both PDF hashes, expected report revision/hash and the existing eight-binding fingerprint. `validateBilingualIdentityDelta` rejects modified evidence, duplicate/existing IDs, missing selections or altered facts. The rollback harness consumes this file rather than choosing IDs at runtime.

Next: provide an idempotent commit/reconciliation path for this exact frozen delta; rerun baseline guards before any write. After successful verified publication, update the explicit roster-to-canonical bridge and QC the resulting authenticated Profile history. Do not enable scheduling or pretend the canonical club/fixture crosswalk is complete.

## Expanded document review — 29 September 2026

Executed `validation/pipe03-identity-preflight.mjs` against the validation database in a READ ONLY transaction: 38 current canonical players, 45 observations, 8 existing name/DOB candidates, 35 observations without an exact inventory or intra-batch collision, and 2 intra-batch DOB collisions. Home #1 VARUTH WONGSOMSAK and away #5 THANAKORN JAIPET both have 1999-06-23 in the official list; names and sides differ. Shared DOB is not an identity key. No new IDs or rows were written. Screening does not rule out transliteration aliases or incomplete old identities. Six observation/screening tests passed.

Reviewed both rendered official Starting List pages again and transcribed all 45 full names/DOBs to `data-staging/thai-league-2/2026-27/round4-card-1/identity-observations.json`, with page number, side/shirt and the original PDF SHA-256. All 45 names and shirts match the staged report exactly (23 home, 22 away); all birth dates are valid. GK/F/U21/captain annotations are not part of names. Jersey-name spellings are not substituted for full names. Competition-statistic columns are not imported as per-match statistics.

This advances evidence coverage from eight documented identities to DOB evidence for all 45 selections, NOT canonical publication of the remaining 37. No new player IDs, provider identity, registration, nationality or membership claims were allocated. Next required step is fresh canonical-inventory duplicate review, especially names with differing Thai/Latin spellings; then a scoped import delta with collision guards. Tests bind the observation artifact to the PDF hash and enforce exact 45-selection coverage without changing the eight committed bindings.

User approval: validation-only import of confirmed report-35 players. No production, auth/RLS changes or global ingestion.

Review: 27 September 2026. Official Starting List pages 1–2 rendered and inspected: full names, birth dates, club, shirt and selection. Source PDF SHA-256 `fb35e2d5d6c5375cb90cee3da3b315113ad54092cffdf20042b4516f85356e11`. Eight full names and shirts also match the same-club season roster observations exactly. Other 37 selections remain unresolved; no Thai/Latin name guesses.

Identity basis is a reviewed official match document with full name and DOB, corroborated by same-club roster, not a name-only automatic merge. No stable provider player ID is available; source_player_id remains null and no source-identity mappings are fabricated. The two official artifacts are corroborating records, not independent publishers. The DB enum IndependentEvidence denotes manual evidence review, not a claim that publishers are independent.

| Proposed ID | Official name | DOB |
|---|---|---|
| PLY_000031 | EVSON PATRICIO VASCONCELOS DO NASCIMENTO | 1990-12-09 |
| PLY_000032 | MERITAN SHABANI | 1999-03-15 |
| PLY_000033 | TIAGO OLIVEIRA DE SOUZA | 1988-02-05 |
| PLY_000034 | ANDRE LUIS LEITE | 1986-02-19 |
| PLY_000035 | KENTO NAGASAKI | 1990-06-05 |
| PLY_000036 | KAINA NUNES DA SILVA AMARANTE | 1997-05-31 |
| PLY_000037 | TAKU ITO | 1993-10-08 |
| PLY_000038 | VICTOR CLEMENTE DE OLIVEIRA CAPINAN | 1995-10-26 |

Planned delta: 8 players, 8 reviewed observations, 16 factual evidence rows, 1 source record, 1 source identity policy; zero updates/deletes, zero membership/position/source-player mapping rows. Nationality/height/foot remain unknown; no full-season registration or performance claims.

Execution file: `validation/pipe03-eight-players.sql`, transactional guard checks 30-row baseline and rejects candidate ID/name/DOB collisions. All original player rows are compared byte-for-byte via JSON digest within transaction. Source timestamps have date-only precision from local observation records; midnight is a storage convention, not exact download time.

Rollback plan: before commit use transaction ROLLBACK. After commit, first verify these exact batch rows are unchanged and have no new dependents, then delete only this batch's 16 facts, 8 observations and 8 players, followed by its policy/source in one transaction. FK failures must stop rollback, never cascade. No rollback has been executed against committed data.

## Execution and verification

COMMITTED to `project-gm-validation` / `fkfzuvuiqlvioamcnyqe` on 27 September 2026 under explicit owner approval.

- Initial transactional rehearsal rejected missing required `last_updated_at`; transaction did not commit. SQL corrected to use transaction timestamp.
- Second rehearsal returned 8 players, 8 observations, 16 facts, total 38 and unchanged original-player digest, then ROLLBACK.
- Independent read after rollback returned 30 players, zero batch observations and zero batch sources.
- Same guarded SQL then ran with COMMIT once. Independent read verified all 8 names/DOBs/IDs, 38 total players and 16 evidence facts.
- No source-player mappings or membership evidence were invented (both remain zero). No auth/RLS/schema/UI changes. 37 match selections remain unresolved.
- Do not replay this one-time allocation script: it deliberately rejects the now-changed player inventory. Future updates must use reviewed mappings, not reallocate IDs.

This is identity publication only. It is not a completed match-performance import, Profile integration, full roster or full post-match pipeline.
