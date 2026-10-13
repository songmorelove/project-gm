# PIPE-03 — Provider event references for the next four reports

30 September 2026 · observed official public API · no database writes

## Finding

The official results page exposes **provider event IDs distinct from printed report numbers**. The earlier header-only gate can now advance: the IDs below were read from the exact API request made by the browser after selecting season 2026/2027, BYD SEAL 5 LEAGUE II 2026/27 and Police Tero FC.

Source: [official filtered match feed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=226&tournament_team=7141&stage=&match_day=&match_status=results&only_valid_match=true&page=1&show_have_photo_field=true), discovered through the asset/resource inventory of [Results](https://thaileague.co.th/results/224).

| Report `match_no` | Provider event `id` | Home → away tournament-team IDs | Printed/report pair |
|---|---|---|---|
| 6 | 37655 | 7141 → 7128 | Police Tero → Muang Loei |
| 10 | 37669 | 7135 → 7141 | Pattaya → Police Tero |
| 20 | 37677 | 7141 → 7134 | Police Tero → Songkhla |
| 29 | 37686 | 7139 → 7141 | Khon Kaen → Police Tero |

The feed returned count 4, next/previous null. Every row has tournament_id 226, the selected tournament title, match_status 2, is_cancel false and is_ca_approve true. Those raw flags are observations from this results feed, not a universal interpretation of every provider status code.

All four `match_no`, date, kickoff, venue, ordered team labels and scores match the independently archived header review. Browser UI also showed all four fixtures with the same facts. The `id` → `match_no` pairing is explicit in the source response, not inferred from card order or date.

## Evidence retained

- `data-staging/thai-league-2/2026-27/next-provider-event-observations.json`: selected public match fields, exact source URL, selected UI context and discovery method. Unrelated commercial totals are deliberately excluded. This is a selected-field capture, not an archive of the raw HTTP body.
- Observation fingerprint: `0df49309f038d5300d530521153f1131ed5878f2900a0af0d100dd3597db480c`.
- `scripts/check-next-provider-events.mjs`: checks source/selected scope, full page, duplicate IDs, participants, status and agreement with all archived report facts; returns provider references but always `canImport=false` and no canonical event IDs.
- `docs/PIPE03_NEXT_BATCH_IDENTITY_REVIEW.md`: all 176 player-selection rows, with 74 exact-name/club candidates for manual review and 102 without exact reference candidates. Neither group is automatically linked or classified as new players.

## Important distinction

The browser URL remained `/results/224` while the selected results request correctly used `tournament=226`. The report export button for Khon Kaen–Police Tero issued `match_id=37686` but also carried `tournament=224`. Therefore do not derive edition identity from the page route or blindly copy the export query's tournament parameter. Use the observed match feed's explicit tournament context and separately reviewed canonical edition binding.

`home_team`/`away_team` are **tournament-team resource IDs**, not proven global club IDs and not canonical database club IDs. For example, 7135 must not replace the existing roster resource reference 77 merely because both are associated with Pattaya. A reviewed crosswalk is still required.

## Report 29 direct document follow-up

Clicking Match Report EN now exposed a temporary PDF URL in the browser resource inventory:

[Fresh generated report PDF](https://competition.tl.prod.c0d1um.io/media/tmp/c61f22ab-9b89-49ce-9d8f-4437179a8ecc.pdf)

Read-only fetch returned application/pdf, 422295 bytes, SHA-256 `7b2799845759a3eedc8068e9794d05974f0d5251238a9fb47bf8ce5f18bb9d3b`.

This differs from archived report-29 bytes (`440ecc727c64619010afc0a193ce433e075d555f218b84752582934719b89ded`), but comparison is now complete: **the only byte difference is one CreationDate timestamp**, from `D:20260926001618+07'00` to `D:20260930030429+07'00`. Replacing that single old timestamp makes the entire 422295-byte file identical. Both versions have 2 pages; extracted text is equal on both pages, and both Poppler PNG hashes match page by page. Both refreshed pages were visually inspected under the PDF skill workflow. pypdf emitted duplicate dictionary-key warnings in both versions; independent rendering and byte comparison corroborate the result.

The fresh file is retained as `match-29/provider-refresh-2026-09-30.pdf`, with repeatable evidence in `match-29/report-refresh-review.json`. The archive and original missing-direct-URL lineage remain unchanged. The new URL is temporary, not a stable match identity; this is an additional observation, not a silent replacement or import approval.

## Next bounded work

### Follow-up: explicit provider club relations observed

The official tournament-team dropdown for tournament 226 explicitly returns `club_id` alongside each tournament-team `id`. The selected-field capture in `data-staging/thai-league-2/2026-27/tournament-team-crosswalk-observation.json` retains all 18 relations, observed 30 September 2026. This resolves the provider-resource distinction above; it does **not** approve canonical database bindings.

| Tournament-team ID | Provider club ID | Club |
|---|---|---|
| 7141 | 94 | Police Tero |
| 7128 | 102 | Muang Loei |
| 7135 | 77 | Pattaya |
| 7134 | 182 | Songkhla |
| 7139 | 48 | Khon Kaen |

Source: [official tournament-team dropdown](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=226). Names are consistency checks only: the relationship itself is explicit in the response. `scripts/check-provider-team-crosswalk.mjs` rejects duplicate IDs, incomplete captures, wrong editions and mismatched ordered participants; outputs remain non-importable. No database query or write was performed for this follow-up. Next: reconcile these provider club IDs with canonical evidence, then review player identities and rehearse the exact import delta.

1. Review tournament-team → canonical club and tournament → canonical edition mappings against retained identity evidence, without replacing private fixture IDs.
2. Work the player queue using bilingual/individual evidence. Name-only candidates cannot be promoted automatically; no-match rows cannot automatically allocate new players.
3. Produce the exact reviewed event/report/player delta and exercise the combined writer in rollback before proposing a commit.

No new source beyond the previously approved official Thai League was added. No database, audience, scheduler or UI change occurred. Computer-use guidance influenced the fallback: a separate background tab and visible filters were used without touching the user's app or Supabase tabs.

## Verification

`node scripts/check-next-provider-events.mjs`

`node scripts/preview-next-batch-identities.mjs --summary`

`node --test tests/next-batch-identity-review.test.mjs tests/next-event-evidence.test.mjs tests/combined-match-publication.test.mjs tests/combined-match-writer.test.mjs`

Final focused tests: 31/31 passed, including exact PDF timestamp-only parity. Build and focused ESLint passed. This is not a claim of complete Thai League data or an approved import batch.
