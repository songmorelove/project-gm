# Project GM — Server Composition V1

ENG-012 update: runtime Club + Season is now resolved from verified active membership via `ClubWorkspaceRepository` and a revalidated HttpOnly preference, not Police Tero environment defaults. All implemented module entry points share this scope; writes require the rendered workspace header. See `CLUB_CONTEXT_MODEL_V1.md` and `MULTI_CLUB_AUTHORIZATION_ENG012.md`. The proposal below remains historical design context.

Status: Proposed design; no production implementation

Date: 3 September 2026

Related decisions: ADR 001, ADR 002, ADR 003, Application Data Contract V1

## PURPOSE

Define the server-side boundary that allows the approved Project GM UI to consume authenticated, authorized, persistent data without depending on provider SDKs, PostgreSQL rows, or ingestion structures.

This document defines responsibilities and dependency direction. It does not define SQL, provision infrastructure, add Auth, or implement an API.

## SYSTEM CONTEXT

```text
CLIENT / APPROVED UI
        |
        | HTTPS; application DTOs only
        v
NEXT.JS SERVER APPLICATION
        |
        v
APPLICATION QUERIES / COMMANDS
        |
        v
REPOSITORY + IDENTITY + STORAGE + AUDIT PORTS
        |
        v
POSTGRES / AUTH / OBJECT-STORAGE ADAPTERS
        |
        v
CANONICAL POSTGRESQL + PRIVATE OBJECT STORAGE

SCHEDULER
    |
    v
PYTHON INGESTION WORKER
    |
    v
RAW CAPTURE -> STAGING -> VALIDATION -> CANONICAL PROMOTION
                                      |
                                      v
                               AUDIT / RUN HISTORY
```

Dependencies point inward. Provider code may implement Project GM ports; application contracts never import provider code.

## TRUST BOUNDARIES

| Boundary | Trusted input | Required verification | Forbidden shortcut |
|---|---|---|---|
| Browser → Next.js server | Session cookie, request parameters, command payload | Token/session validity, CSRF where relevant, schema validation, club membership, role/action permission | Trusting a hidden control, route, client-provided role, or `club_id` |
| Next.js server → application service | Authenticated `AuthorizationContext` plus validated request | Service checks action, object scope, data category, and conflict/version rules | Calling repositories without authorization context |
| Application service → repository | Authorized query/command and explicit club/season scope | Adapter uses least-privilege identity and preserves scope in every query | Global query followed by client-side filtering |
| Repository → PostgreSQL | Parameterized operations via a limited runtime role | RLS/equivalent policies, transaction scope, row/result validation | General database-owner or service-role connection for user requests |
| Server → object storage | Authorized object metadata and short operation | Bucket/path policy, checksum, content type/size, malware state, short signed URL TTL | Public bucket or permanent URL for internal documents |
| Scheduler → worker | Immutable job name, schedule, source approval, run ID | Single-run/idempotency key, approved source, configuration version, timeout | Running an unapproved scraper or overlapping promotion |
| Worker → canonical data | Validated staging records and provenance | Schema/business validation, deterministic identity resolution, review gate where needed | Raw payloads written directly to canonical tables |

## RESPONSIBILITIES

### Next.js server

- Terminates authenticated product requests and owns secure session cookies.
- Builds an immutable `AuthorizationContext` from verified identity and canonical membership data.
- Validates route parameters and command payloads before invoking application services.
- Composes concrete Auth, repository, storage, audit, and clock adapters at the server entry point.
- Converts application results into serializable DTOs matching ENG-003 contracts.
- Prevents private/internal fields from entering unauthorized responses or shared caches.
- Issues short-lived attachment access only after server authorization.
- Does not run ingestion, headless browsers, long post-match processing, or schema migrations in web requests.

### Application services

- Implement football-workflow use cases through queries and commands.
- Enforce authorization using explicit action and object scope, independent of UI visibility.
- Preserve Public Fact, Verified Fact, Internal Data, Analysis, and Unknown classifications.
- Apply domain rules consistently: membership, squad status, provenance, availability, and conflict handling.
- Call ports only; do not know Supabase tables, RLS helpers, storage buckets, Render jobs, or HTTP details.
- Return application contracts or explicit not-found/forbidden/conflict/unavailable results.

### Database access

- Lives in PostgreSQL repository adapters outside UI/application contracts.
- Uses parameterized queries, bounded transactions, explicit club/season scope, and least-privilege database roles.
- Maps canonical rows into `Player`, `SquadPlayer`, `Fixture`, `Competition`, and `Tactic` contracts.
- Converts database nullability, dates, enums, provenance, and version fields explicitly.
- Uses migrations tracked in Git only after schema implementation is authorized.
- Provides one runtime role for user-scoped reads/writes, narrower worker roles for ingestion, and separate migration/backup credentials.

### Authorization

`AuthorizationContext` should contain only verified values:

```text
userId
clubMembershipIds
activeClubId
roleAssignments
grantedActions
sessionId
authenticationTime
```

The exact role/action matrix is deferred, but roles remain those in the locked system layer: GM/Sporting Director, Head Coach, Assistant Coach, Analyst, Football Operations/Team Manager, Recruitment/Scout, and Medical/Performance.

Authorization is layered:

1. Auth provider proves identity and session state.
2. Canonical membership/role records determine Project GM access.
3. Application services authorize the requested action and data category.
4. PostgreSQL RLS or equivalent policies constrain rows as defense in depth.
5. Storage policies and server-issued access constrain attachment bytes.

Provider workspace roles are not Project GM club roles.

### Ingestion worker

- Runs separately from the Next.js request lifecycle using pinned Python dependencies or a reproducible container.
- Accepts only explicitly approved sources and schedules.
- Creates an immutable run ID, source configuration version, and idempotency key.
- Writes original payloads and retrieval metadata to raw storage/tables.
- Normalizes into staging without overwriting the raw record.
- Validates type, identity, dates, source lineage, duplicates, and football-specific rules.
- Promotes only accepted records to canonical structures in one controlled transaction or batch.
- Records counts, warnings, rejected records, errors, attempts, timing, and canonical changes.
- Never exposes raw or staging structures through application queries.

### Scheduler

- Starts jobs by immutable job identifier and environment-specific configuration.
- Uses UTC schedules while recording the intended football/business timezone.
- Prevents or explicitly handles overlap.
- Sets timeout, retry policy, maximum attempts, backoff, and terminal failure state.
- Sends a stable run/idempotency key so retries do not duplicate facts.
- Alerts only on meaningful failure, missed schedule, stale data, or manual-review requirement.

### Raw data

- Is append-only evidence of what was retrieved, from where, when, under which source configuration.
- Includes content checksum, retrieval status, source URL/reference, observed time, payload location, and run ID.
- May contain untrusted or malformed content and is never treated as canonical truth.
- Has explicit retention, access, and deletion policy before collection begins.

### File storage

- Stores binaries in private object storage, not frontend source or ordinary PostgreSQL columns.
- PostgreSQL stores object ID, club ID, owner/object relationship, data category, object key, checksum, media type, size, status, created-by, timestamps, and retention state.
- Upload is staged/quarantined until validation and malware scanning complete.
- Download requires application authorization and a short-lived signed URL or controlled proxy.
- Object backup/version recovery is separate from database backup; both halves must restore consistently.

### Audit logging

- Records security-relevant reads and all sensitive writes, role changes, exports, attachment access, canonical promotions, and administrative actions.
- Includes actor, club, action, object type/ID, data category, request/run ID, timestamp, outcome, and safe change metadata.
- Avoids copying secrets, tokens, medical content, document bodies, or raw payloads into logs.
- Is append-only to normal application roles and retained according to an approved policy.
- Is distinct from provider deployment/audit logs and from general application diagnostics.

## PORTS AND COMPOSITION

The ENG-003 interfaces remain the client-facing core. Server composition adds provider-neutral responsibilities conceptually:

```text
IdentityPort
  verifySession()

MembershipRepository
  getAuthorizationContext()

PlayerRepository / SquadRepository / FixtureRepository / TacticRepository
  read and write canonical domain records

ObjectStoragePort
  stageUpload(), issueReadAccess(), deleteObject()

AuditPort
  appendSecurityEvent(), appendDomainChange()

IngestionRunRepository
  startRun(), recordAttempt(), finishRun(), requireReview()
```

These are responsibility boundaries, not approved function signatures. ENG-005 should define the minimum executable interfaces only for the Squad/Player slice.

Composition occurs in server-only code:

```text
SupabaseAuthAdapter
SupabasePostgresAdapter
SupabaseStorageAdapter
PostgresAuditAdapter
        |
        v
ProjectGmServerApplication
        |
        v
Next.js route/server entry
```

No provider adapter may be imported by a client component. Build-time checks should prevent `server-only`, database, and secret-bearing modules from entering the browser bundle.

## REQUEST LIFECYCLE

### Authorized read

1. Browser requests Squad or Player data from a server-addressable endpoint/route.
2. Server verifies the session and derives `AuthorizationContext` from canonical membership.
3. Input parser supplies trusted `clubId`, `seasonId`, and optional `playerId`; the browser cannot override club scope.
4. Application query authorizes `squad:read` and requested data categories.
5. Repository reads canonical rows under the authorized scope and RLS/equivalent database context.
6. Mapper produces the existing `SquadPlayer`/`SquadSeason` contract.
7. Server applies authorization-aware cache policy and serializes the response.
8. Audit policy records the read only when its sensitivity or export volume requires it.

### Authorized command

1. Server verifies identity, membership, role/action, CSRF posture, payload schema, and expected version.
2. Application command validates domain invariants.
3. Repository performs the change in a bounded transaction.
4. Audit event is committed with the domain change or through a durable outbox pattern.
5. Server returns explicit success, validation, forbidden, not-found, or conflict result.

## DATA CLASSIFICATION RULES

| Category | Example | Default delivery rule |
|---|---|---|
| Public Fact | Published DOB, public fixture | May be returned without club membership only when the product route is explicitly public. |
| Verified Fact | Club-confirmed registration or result | Authenticated delivery according to workflow and source policy. |
| Internal Data | Salary, contract document, medical or tactical information | Authenticated club membership plus explicit role/action permission; never shared-cacheable. |
| Analysis | Scout recommendation, opponent interpretation | Authenticated club membership plus workflow permission and authorship/audit rules. |
| Unknown | Missing/unverified value | Preserve as unknown/null; never fabricate a replacement. |

Classification is attached to canonical records/fields and preserved by repository mappers. It is not inferred from which screen happens to display the value.

## INGESTION CONTROL FLOW

```text
Render Cron
  -> create run / deterministic idempotency key
  -> invoke Render Workflow or bounded Python command
  -> retrieve approved source
  -> persist raw evidence
  -> normalize staging records
  -> validate + reconcile identity
  -> promote accepted changes to canonical PostgreSQL
  -> append provenance + audit/change history
  -> mark run succeeded / partial / failed / needs review
  -> notify only on actionable state
```

Retries reuse the same logical run and do not create duplicate canonical facts. A failed promotion leaves the last accepted canonical snapshot intact.

## ENVIRONMENT MODEL

| Concern | Local/DEV | Production |
|---|---|---|
| Web | Local conventional Node; optional ephemeral Render DEV | Dedicated Render production service |
| Database/Auth/Storage | Local Supabase or separate hosted non-production project | Separate Supabase production project |
| Worker | Local fixture-driven runs; optional Render DEV workflow | Dedicated production Cron/Workflow configuration |
| Credentials | Non-production only | Separate production secrets with least privilege |
| Data | Synthetic or approved non-production snapshot; no copied private production data by default | Canonical club data |
| Deployment | Manual/CI proof after GitHub durability exists | Explicitly authorized promotion with rollback |

## CACHING AND SERIALIZATION

- Public and internal data never share a cache entry.
- Cache keys include club, user/authorization scope where needed, season, query version, and canonical data version.
- Responses contain only plain serializable application DTOs.
- Database rows, Supabase response objects, JWTs, storage keys, and internal error details do not cross into UI contracts.
- Mutations invalidate only the affected authorized scope.

## FAILURE AND RECOVERY

- Database unavailable: return an explicit unavailable state; do not silently substitute stale static data in production.
- Auth unavailable: fail closed for protected workflows.
- Storage unavailable: keep metadata consistent and avoid issuing unusable access URLs.
- Ingestion failure: preserve raw evidence and the last accepted canonical snapshot; record terminal state and manual-review action.
- Migration failure: deployment does not switch application traffic until migration and smoke checks pass.
- Provider outage: use documented restore/export runbooks; do not improvise credential or data copies.

## IMPLEMENTATION ORDER AFTER APPROVAL

1. Resolve private GitHub durability and establish protected repository access.
2. Run non-production provider/latency/Auth/browser/retry/restore proofs.
3. Define only the Squad/Player server ports and authorization context.
4. Design and approve the canonical Squad/Player schema and migrations.
5. Implement a PostgreSQL adapter behind the existing application query layer.
6. Compare it with the static adapter and approved UI before any production cutover.

## EXPLICITLY DEFERRED

- PostgreSQL tables, migrations, ORM/query library, and API route syntax
- Auth screens, invitation flow, password/MFA policy, and exact role matrix
- Production infrastructure and secrets
- Tactics server persistence
- Attachments implementation and malware vendor
- Any external data source or schedule
- Queue/dead-letter implementation details
- Multi-club product behavior beyond club-aware authorization boundaries
- Production deployment or Sites v14 modification
