# Thai League data foundation — V1 design proposal
Status: implementation and partial verified provider publication APPROVED. Both migrations applied once; final provider validation approved. The design exploration below is historical; the implemented inventory and results are in ENG013_PROVIDER_ACTION_GATE.md and ENG013_PROVIDER_VALIDATION_RESULT.md. No provider mutation is part of finalization.

## Implemented partial-publication amendment

Official observations and canonical mappings are distinct. CompetitionEdition carries an explicit unresolvedCount alongside its official expectedParticipants. competitionCoverage returns official/resolved/unresolved/status and validates their accounting, not a false exact canonical count. SQL stores unresolved_count and derives canonical_resolved_count from participant_evidence; two deferred triggers enforce balanced accounting at transaction completion. T2 is truthfully 18/17/1 Partial, T1 16/16/0 and T3 69/69/0 Complete.

The unchanged ENG-008 base Participant list contains 18 historical entries. ENG-013 uses its evidence overlay for 17 newly reviewed T2 mappings, excluding Mahasarakham CC. No duplicate Participant model or special Mahasarakham provider table is introduced. The unresolved source observation is preserved in the local manifest. Future resolution appends evidence and reconciles the existing key atomically; no historical Club or Match ID needs replacement. Existing UI/parity references are not relabelled as the new current canonical completeness surface.

Deterministic seed/rollback rendering lives in scripts/eng013-publication.mjs, with no network or ingestion operation. The partial seed inserts 680 rows, updates none, and preserves old row images. Exact rollback guards check row images and every incoming FK before deletion; a populated-schema rollback alone is refused. See the current Gate B report for all files, counts, authorization scope and test results.

## Existing schema audit
Reviewed locked architecture, application contracts and ENG-006–012 model/security/migration documents alongside the actual SQL and adapters. Historical docs retain pre-cleanup statuses; current user-approved clean baseline supersedes those history notes.

| Existing object | Keep | Gap |
| --- | --- | --- |
| project_gm_clubs | Opaque identity; CLB_POLICE_TERO and17 existing opponent IDs | name is globally unique, source optional; no country, aliases, external IDs or effective names. A unique display name is not a safe global identity rule. |
| project_gm_seasons | Existing club-season workspace/roster scope and SEA_2026_27 | Club-owned, requires statistical cutoff/source/count; cannot honestly create a league calendar by inventing club statistics. |
| project_gm_competitions | CMP_ENG008_001 and source reference | No country/tier; sponsor/name changes must not create another competition. |
| project_gm_competition_seasons | CPS_ENG008_001 and Match references | season_id points to a club-owned season; not yet a shared league edition. |
| project_gm_competition_participants | Composite competition-season + club uniqueness, source/status | No stage/group membership; ordinal is display order, not ranking. |
| project_gm_matches | All17 rows/IDs/scope/source/hash | Existing view derives club season via competition season; do not repoint Match FKs or rename opponents as part of this ticket. |
| project_gm_source_records | Shared name/URL/category/retrieval record | No per-entity provider ID, verification time or conflict evidence; unique URL/category is not immutable retrieval history. |
| project_gm_my_workspaces_v1 | Membership-first security-invoker view | Must never enumerate public participants as workspaces. |

Existing flat participation can represent promotions across editions conceptually, but cannot represent current T3 groups and later stages. Existing metadata read policies require authorized Match context; merely adding facts will not make all leagues readable. Public classification does not mean anonymous grants.

## Proposed additive model
Keep existing Club, Competition, CompetitionSeason and Participant identities. Do not create parallel league/club tables.

- Introduce a shared football season/calendar identity independent of a club's operational season. Proposed contract: SeasonIdentity(id,label,startYear,endYear,sourceReferences); do not invent exact boundary dates.
- Extend existing CompetitionSeason to reference that shared identity; keep legacy club-season link for CPS_ENG008_001 and its compatibility views. New global editions must not require fabricated club-season statistics. Exact nullable FK/link-table implementation to be settled and locally tested after Gate A.
- Map an existing ClubSeason to a shared season without changing its ID. Do not change the ENG-012 supported-season selection behavior or automatically provision workspace seasons for public clubs.
- Extend Competition with country reference and nullable tier; retain stable generic name. Put season-specific sponsored labels/format on the edition or evidenced names, not the key.
- CompetitionStructure: season-bound stages with explicit parent relationships and sequence. CompetitionGroup belongs to one stage/edition. Names/counts are source data, not hardcoded SQL enums for historical regions.
- SeasonParticipant remains one Club per CompetitionSeason. Separate group-membership relation permits the same participant to progress into later stages without duplicating Club or participation.
- ClubAlias and external identity crosswalk reference existing Club. No current-league field on Club.
- Extend existing lineage with entity evidence references (source record, source entity ID nullable, exact document location, retrieved/verified time, status, classification and conflict). Prefer typed FKs/explicit link tables over dangling polymorphic identifiers. Reuse category vocabulary; no second source registry.

T3 conceptual flow: regional stage/groups -> championship stage/groups -> semifinals -> final/third-place. This is a model proposal from source research, not seeded qualifiers. Format changes belong to new season data, not schema migrations.

## Provider-neutral boundary
Proposed read port: CompetitionFoundationRepository returning CompetitionIdentity, SeasonIdentity, CompetitionEdition, CompetitionStage, CompetitionGroup, SeasonParticipant, ClubIdentity, ClubAlias and existing-style SourceReference extensions. No provider JSON names or SDK types in UI/domain.

Retain current Competition UI contract and scoped adapter projection so the Police Tero experience does not change. New richer data does not imply new navigation or public endpoints. No command, ingestion job or player universe in this phase.

## Integrity plan for local implementation after approval
- Stable IDs never derived from mutable names or tier. One edition per competition/shared season; one participant per edition/club.
- FK and same-edition composite constraints for stage/group/participant; prevent parent cycles, self-parenting and orphan source/alias references. Index referencing columns.
- At most one regional group per participant per stage unless a verified format explicitly permits otherwise; later-stage membership allowed.
- Nullable tier when unverified; bounded positive integer when present, target T1/T2/T3 checked against approved source evidence.
- Exact approved counts checked in candidate manifest; no assertion that historical region counts are universal.
- Reject unresolved external-ID collisions; normalized name only produces a review candidate.
- Preserve Police Tero identity,17 matches, frozen snapshots and all30 player facts. Never rerun historical seeds.
- RLS on any new public-schema tables; security-invoker views; no automatic PUBLIC/anon access. Any new authenticated reference-data policy is separately enumerated at Gate B; never change internal-data permissions.
- Test approved member/no-member/anonymous, public opponent exclusion, empty second workspace and old-tab guards.

## Reversal and release boundaries
Plan an append-only migration plus a narrow separately approved rollback. Rollback must abort if later work depends on new objects; no broad CASCADE through canonical facts. Preserve old IDs/rows and view compatibility. Restoration of deleted facts is not a code rollback.

At Gate A no migration filename is invented, no migration generated/applied, no provider queried or changed, no new role/permission, and no runtime behavior changed. Full implementation and local tests follow source approval and precede Gate B. Production recovery and Node-major gates remain unchanged.

The Supabase/PostgreSQL skill review informed explicit RLS retention and FK/index requirements; it did not authorize provider operations.
