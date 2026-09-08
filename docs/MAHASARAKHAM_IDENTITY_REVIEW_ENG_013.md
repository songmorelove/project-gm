# ENG-013 Mahasarakham focused identity review

Finalization status: partial publication of the other 102 reviewed mappings is complete and approved. This identity remains UNRESOLVED; historical investigation statements below do not describe current overall publication status. Future resolution requires new official evidence and an additive, separately approved reconciliation; no CC-to-SBT assertion is authorized by this ticket.

Reviewed 2026-09-08. Decision: UNRESOLVED. No canonical mapping, alias insertion, Match change or provider action.

POLICY UPDATE: The subsequent Founder partial-publication decision supersedes this investigation's publication-blocked conclusion below, but NOT its identity conclusion. ENG-013 may propose 102 verified mappings while this one observation remains unresolved locally. No further identity search is authorized within this ticket. See ENG013_PROVIDER_ACTION_GATE.md for current publication policy.

## Official evidence inspected

- [FA current League II, 2026/27](https://fathailand.org/match-results/33/226?language=en): MAHASARAKHAM CC FC. Current fetched/live output uses MSK. The Founder's MSSBT observation is supporting evidence, but was not reproduced in this current response.
- [FA prior League II, 2025/26](https://fathailand.org/match-results/32/208?language=en): MAHASARAKHAM SBT FC. The indexed/cached rendering contains MSSBT; the live DOM inspection returns MSK in a `mobile_only` score-label container.
- [FA prior Cup, 2025/26](https://fathailand.org/match-results/32/213?language=en): the SBT name with MSK. This is a Cup record, not the prior League II edition; it was used as a resource-identity control.
- [FA licensing page](https://fathailand.org/club-licensing?language=en), [16 July FIB decision](https://fathailand.org/news-detail/pRmEM), and [13 July council article](https://www.fathailand.org/news-detail/Ga6lv) did not supply a Mahasarakham-specific registration/rename bridge in the inspected content. Bounded official-domain searches did not locate an explicit SBT-to-CC rename announcement. This is not proof no such record exists.

## Identifier analysis

The season selectors identify 33 as 2026/27 and 32 as 2025/26. Competition selectors identify 226 as current League II, 208 as prior League II and 213 as prior Cup. These identify editions, NOT Clubs.

Inspected club-name blocks and enclosing match containers did not expose a Club profile link or Club object ID. Crest URLs use `media/tournament_team/logo/` and have different filenames/UUIDs across all three records; exact URLs are retained in `supabase/seeds/eng013-mahasarakham-identity.review.json`. An uploaded asset UUID is not promoted to a Club identifier. No crest-image similarity inference was made.

MSSBT is best classified as a legacy display abbreviation with no demonstrated stable-ID semantics. The cached/live abbreviation difference reinforces that it is not safe as a canonical identity key. This conclusion is an inference from its presentation and changing output, not provider documentation of the underlying database field.

## Decision and boundary

Continuity remains plausible but not deterministically established at the required threshold. Keep current observation clubId NULL; preserve CLB_ENG008_014 and all frozen SBT/Match data. Do not create a duplicate Club. No CC alias is attached to the existing identity yet.

Official participation observations: 103. Canonically reconciled candidate mappings: 102. Unresolved: 1. Provider publication: BLOCKED. Required next evidence: official same-Club identifier/profile/registration bridge or explicit rename confirmation linking the two names. Do not substitute approval to guess for evidence.

Only public pages and read-only rendered DOM were inspected. No private endpoint, Auth operation, provider mutation, credential access or asset download occurred. This review does not claim to have inspected the private competition-system database.
