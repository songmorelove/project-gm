# ENG-014 local foundation / Provider Action Gate

## Provider execution completed

The revised schema was explicitly approved and applied once on 9 September 2026. Hosted history: `20260909023458 / eng014_player_foundation`. See `ENG014_PROVIDER_VALIDATION_RESULT.md` for authoritative post-application counts, fingerprints, authorization checks and test results. Earlier pending-approval/blocker sections below are historical; do not rerun the migration. Zero seeds, no rollback, no production deployment.

## Current architecture amendment

The pre-provider review supersedes the original proposal below: canonical `name` remains NOT NULL with a nonblank check; only `full_name`, `nationality`, `preferred_foot` become nullable. `project_gm_player_sources` is replaced by shared `project_gm_source_identity_policies`, keyed by an FK to the existing generic `project_gm_source_records`. No independent Player-only source registry is created. The unapplied migration and both drafts were updated together; earlier file hashes below are historical, not execution checksums. See `ENG014_PRE_PROVIDER_ARCHITECTURE_REVIEW.md` for the exact source-table audit and revised invariants. Revalidation: packaged SQL equality PASS, PostgreSQL 6/6, focused ENG014 6/6, TypeScript/lint PASS. Zero seeds and no provider writes remain unchanged.

9 September 2026. Branch `eng-014-league-wide-squad-player-data-v1`.
Provider selection does NOT block this architecture. No subscriptions, accounts, collection, hosted SQL, Auth actions, image import, merge or deployment performed.

## Packaging completion — executable gate, awaiting approval

The external directory prerequisite and renewed local filesystem permission resolved CLI configuration access. Supabase CLI 2.116.0 successfully generated `20260908184148_eng014_player_foundation.sql` using `migration new eng014_player_foundation`. No linked/provider operation was run. Telemetry was disabled for generation. The CLI-selected UTC version is preserved verbatim; the local review date is 9 September ICT.

Apply ONLY after explicit Founder approval:

- `supabase/migrations/20260908184148_eng014_player_foundation.sql`

Rollback companion, NOT part of application and NOT authorized:

- `supabase/rollback/20260908184148_eng014_player_foundation.rollback.sql`

Both files preserve the draft SQL exactly (including historical draft comments). Drafts remain as a packaging comparison oracle and must never be applied in addition to the migration. The forward file SHA-256 matches the original draft: `34b48d4174536ff22ced5258b82a8223299859bee80145d4767efe2f5aa69eed`. Tests assert both forward and rollback equality and execute the packaged files rather than drafts. No SQL semantics changed.

After packaging: all local PostgreSQL tests 6/6 PASS; focused ENG-014 domain tests 5/5 PASS; whitespace check PASS. Prior full gate remains Vinext/Next.js/TypeScript/lint PASS, Node 71/71, Python 3/3; those unchanged-code checks were not repeated for file packaging. Canonical row equality and frozen ENG-008 hash were rechecked inside isolated PostgreSQL. No provider baseline was queried or modified.

The historical blocker notes below describe the earlier interrupted state and are superseded by this completion entry. Ready for schema-only provider approval: YES. Actual execution remains prohibited until that approval. Publication counts: 0 new Players, 0 existing Player row values modified, 0 evidence/alias/membership/source seeds. Four existing Player column nullability constraints change; all 30 current row values remain intact.

## A. Schema/capability proposed — NOT yet provider-approved

Target only after explicit approval: `project-gm-validation`, `fkfzuvuiqlvioamcnyqe`, Singapore / Free. No production impact or incremental provider cost expected for empty schema. No paid provider activated.

The Supabase skill requires CLI-generated migration naming. Windows denied creation of `C:\Users\wanakornchu\.supabase` even after the directory-specific permission request was granted. CLI invocation and a native directory-creation attempt both failed. Consequently SQL is retained as **draft**, not an executable versioned migration proposal:

- `supabase/drafts/eng014_player_foundation.sql`
- `supabase/drafts/eng014_player_foundation.rollback.sql`

Do not execute either on Supabase. Resolve local CLI directory access, generate the migration filename, transfer the tested draft into it, update tests and rerun before the final provider approval request. No invented migration timestamp or bypass is used.

Seven proposed tables:

1. `project_gm_player_sources`: namespace, reviewed usage basis and reference, no credentials.
2. `project_gm_player_observations`: source identity/reference/date, observed name, nullable canonical mapping, review basis/reference and explicit state.
3. `project_gm_player_source_identities`: unique namespace-source ID mapping with exact observation/person provenance.
4. `project_gm_player_alias_evidence`: source-backed name/locale claims.
5. `project_gm_player_fact_evidence`: typed core factual claims; unresolved observations may retain claims without canonical identity.
6. `project_gm_player_membership_evidence`: source-backed membership episodes, shared football season, resolved edition participant, validity dates, shirt and explicitly evidenced registration.
7. `project_gm_player_position_evidence`: controlled position FK plus retained source label, primary/supported indication and state.

Existing `project_gm_players` remains the ONLY canonical Player identity table. Four columns (`name`, `full_name`, `nationality`, `preferred_foot`) become nullable for future unknown facts. No existing row changes. Existing aliases, membership, player-position and UI projections are untouched. New evidence is not automatically promoted into those projections.

One security-invoker view: `project_gm_player_fact_conflicts_v1` exposes disagreements, not a preferred value. One security-invoker trigger function: `project_gm_validate_player_foundation`; four constraint triggers guard factual types, observation mapping and both sides of edition-season scope. Function EXECUTE is revoked from PUBLIC/anonymous/authenticated; no callable write RPC. FK indexes cover source/person/evidence/participant/season/position references. No cascade deletes added.

All seven tables enable RLS. Source and observation review tables have no ordinary grants/policies. Five evidence tables grant SELECT only through the existing ENG-013 `project_gm_can_read_foundation()` predicate; the conflict view uses invoker rights. No anonymous reads and no ordinary writes. Existing roles, permissions, user memberships and policies remain unchanged. Public reference access is not workspace selection and does not grant access to internal tactics/contracts/plans.

No source keys, secrets, JWTs, photo URLs or performance payloads are part of the new model. Source approval references must describe actual authorized use; a catalogue label is not itself legal permission. SyntheticLocal is for local test fixtures only, not permission to publish fictional club facts.

## B. Verified Player data proposed for publication

**Zero new rows.** Existing 30 Police Tero canonical Players and all historical source snapshots remain as-is. The schema draft has no seeds, backfill or runtime adapter switch. No reclassification of legacy Public facts as Verified. No new memberships, Auth users or role assignments proposed.

## C. Deliberately withheld

All league-wide roster publication; Sofascore extraction/25-player replacement; all photographs/hotlinks; paid-provider payloads; unreviewed names/person mappings; Mahasarakham CC club mapping; missing/unknown facts; performance and opponent-analysis datasets. Official evidence may be reviewed later but no new official dataset is part of this gate.

## Domain contract / reconciliation

`application/player-foundation.ts` provides validated source-neutral contracts, an injected snapshot repository adapter, explicit coverage accounting, deterministic conflict detection and reviewed-only identity resolution. It is not connected to the application runtime or a provider network. The adapter consumes a coherent trusted snapshot; private review observations must never be assembled using a browser secret or exposed wholesale through the UI.

States: Verified, Unresolved, Conflicting, Unknown. Observation identity verification is separate from each factual claim's verification. Names do not allocate or merge identities. Provider mappings use a unique source key and a matching reviewed observation. New canonical Player creation remains a reviewed publication action; no automatic allocator/importer is provided. Potential duplicates remain unresolved pending evidence review. Conflicts across DOB, nationality, height, foot, primary position and overlapping memberships are reported without choosing a winner. Differing nationality values may represent dual nationality; the conflict is a review signal, not an automatic rejection/deletion. Open date bounds are conservative: overlap may be possible rather than proven.

Core fields support null/Unknown. Canonical keys, references and known membership scope are required structural identifiers, not fabricated facts; an unknown person/club remains a source observation rather than an orphan membership. Membership episodes use ENG-013 shared football seasons and resolved edition participants, not fabricated ENG-012 workspaces. Shirt number belongs to an episode. Multiple supported positions need not conflict; competing primary claims do. Ambiguous source position labels are retained without inventing codes.

Coverage reports distinguish expected Clubs (nullable), observations, distinct resolved people, unresolved observations, unknown claims, unsourced fields and conflicts. No 100% completeness claim is derived from page counts. Future licensed performance data can reference canonical Player IDs through these provider mappings, but no performance schema/feed, ratings or ENG-015 analysis is implemented.

## Rollback and scope

Draft rollback refuses any remaining ENG-014 rows or Player null values incompatible with the prior schema. It drops only the seven tables, view/function/triggers, then restores four NOT NULL constraints. No CASCADE; unexpected dependencies cause transactional failure. Requires separate destructive approval and is never part of schema application. Local synthetic fixtures are transaction-rolled-back only inside isolated PGlite; no provider cleanup performed.

## Validation

Focused domain tests cover unknown/unresolved claims, mapping uniqueness, no name merge, orphan rejection, four biometric conflicts, primary-position conflict, membership conflict, validity and scope. Local PostgreSQL executes prior approved migrations plus this draft; tests schema-only row preservation, real constraints, no-membership/anonymous denial, authorized reference reading, ordinary write denial, private observation denial, unchanged workspace count and rollback.

The database test checks 30 Players, 30 position rows, 17 Matches and exact ENG-008 hash `9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607`. No hosted assertions are claimed: provider was not queried or changed. Prior application modules and frozen seeds are unchanged.

Validation results: Vinext production build PASS; conventional Next.js webpack production build PASS; TypeScript PASS; full lint PASS; Node 71/71 PASS; focused ENG-014 rerun 5/5 PASS; local PostgreSQL 6/6 PASS; Python 3/3 PASS. Final coverage helper additionally checked by focused tests/TypeScript; it is not imported into runtime routes. Credential-pattern scan on all seven added files returned zero matches. No pre-existing tracked file changed. No UI changes or new routes; browser interaction testing is not claimed for this local foundation. No commit/merge/push performed.

Ready for hosted application: NO, pending migration-file generation and final gate review. Local domain and draft SQL are implemented/tested, but this ticket is not represented as complete while versioned migrations remain blocked. The narrow external Windows action needed is creating the CLI configuration directory (`New-Item -ItemType Directory -Force -Path 'C:\Users\wanakornchu\.supabase'`); it performs no provider operation. After that, resume the existing working tree, not a new implementation.
