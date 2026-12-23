# ENG-014 pre-provider architecture review

Status: revised locally; no provider execution. Supersedes the original gate's nullable-name and Player-only source-registry proposals.

## Canonical Player name

Decision: preserve `project_gm_players.name NOT NULL`. Add `gm14_player_display_name` to reject empty/space-only display names. Application validation also requires a nonblank name. Existing canonical `PLY_` identity remains stable; `full_name`, `nationality` and `preferred_foot` may be null. No invented display name or fallback identity is introduced. The 30 baseline rows remain byte-for-byte unchanged.

An unresolved source person stays in `project_gm_player_observations` with nullable `player_id` and nullable observed name. Canonical creation is a separately reviewed publication action, not a consequence of receiving a roster or finding a matching name. This ticket provides no automatic Player allocator/importer. The database's usable-name constraint is necessary but is not proof of real-world identity: observation-to-Player mapping additionally requires a supported review basis and nonempty evidence reference. Name alone is never a reconciliation key.

## Exact existing source/evidence objects

| Object | Origin / responsibility | Reuse decision |
|---|---|---|
| `project_gm_source_records` | ENG-006 generic source registry reused by ENG-013: ID, source name/URL, category and retrieval date; unique source-name/URL/category tuple | Continue as the shared source identity anchor; do not duplicate its metadata per domain |
| `project_gm_foundation_evidence` | ENG-013 reference evidence: source-record FK, provider entity reference, retrieval/verification dates, PublicFact/VerifiedFact and verification status | Structurally reusable reference evidence, but its current verification/public-read scope is not the Player reconciliation workflow; no changes or forced migration of existing rows |
| `project_gm_participant_evidence` | ENG-013 resolved edition/Club participation linked to foundation evidence | Domain-specific; retain as the guard against unresolved Club membership |
| Other ENG-013 metadata tables' `evidence_id` columns | Countries, seasons, competition/club details, aliases, stages, groups and regional memberships reference foundation evidence | Preserve existing lineage and permissions |

The original `project_gm_player_sources` overlapped the generic registry and would have permitted a disconnected per-domain source identity. It has been removed from the unapplied proposal.

Replacement: `project_gm_source_identity_policies`, a domain-neutral one-to-one extension whose primary key is also an FK to `project_gm_source_records.id`. It adds the missing unique identity namespace, reviewed usage basis (`OfficialApproved`, `Licensed`, `SyntheticLocal`) and approval reference. It cannot exist without a generic source record. It does not copy source name, URL, classification or retrieval timestamp. The `reference` column is the rights/usage approval reference, not a second source URL. Namespace registration identifies the stable source anchor; document/claim URLs remain on evidence/observations. A permission label is not a substitute for actual rights approval.

Player observations and provider mappings now reference that shared source-policy ID. Existing generic source records and ENG-013 evidence remain unmodified; no backfill or new source row is seeded. Shared policy metadata stays private, with no additional ordinary-user grants. The application snapshot explicitly lists generic source-record IDs and rejects an orphan policy.

## Long-term lineage architecture

Use shared source records plus shared namespace/usage policy, then domain observations/evidence, then reviewed canonical facts. Keep the source, provider entity ID, real-world person and season membership distinct. A future licensed performance source can reuse the shared source anchor and Player mapping without another performance-specific source registry. Contract/territory/expiry changes may later require versioned usage policies; do not fabricate those details now. Do not collapse ENG-013 reference evidence and Player review observations simply because both contain a URL: their verification semantics and access policies differ. Any future shared evidence-envelope consolidation should preserve historical IDs and be separately migrated, not rewrite approved evidence during this ticket.

## Revised migration and rollback

The existing unapplied `20260908184148_eng014_player_foundation.sql` and rollback companion were revised in place. No new version generated because the migration has never been applied. Drafts and packaged files remain equal.

Seven tables remain, with `project_gm_source_identity_policies` replacing `project_gm_player_sources`; the other six are unchanged. Only three existing Player columns become nullable. The name constraint is additive. Rollback drops that new constraint and restores the three prior NOT NULL constraints, refusing incompatible data; it never drops/recreates the shared source registry. Zero Player/source/evidence/membership seeds. No role/Auth/workspace change. Existing grants and RLS strategy remain unchanged.

## Validation

New tests reject null/blank canonical names and source-policy rows without a generic source. Existing tests preserve unresolved observations, no name merge, source mapping uniqueness, evidence references, conflict reporting, denied writes and workspace isolation. Packaged forward/rollback equality PASS, PostgreSQL 6/6 PASS, focused tests 6/6 PASS, TypeScript PASS, focused lint PASS. Tests run in isolated PGlite only. The 30 Player/position rows, 17 Matches and ENG-008 frozen hash are unchanged against the pre-migration snapshot.
