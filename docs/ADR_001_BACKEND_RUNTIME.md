# ADR 001 — Backend and Runtime Direction

Status: APPROVED

Date: 2 September 2026

Decision owner: Product Owner

Provider selection: OPEN

Scope: The target direction is approved. No infrastructure provider, backend implementation, or database implementation is approved by this decision.

## CONTEXT

Project GM Sites production version 14 is the approved UI/UX baseline. Its recovered source is a Vinext/Vite/React application configured for the Sites/Cloudflare-compatible runtime. Product records are static frontend modules and tactics persistence is browser-local. There is no application backend, PostgreSQL database, API, app-level authorization model, ingestion runtime, attachment store, or audit log.

The locked architecture requires a connected football-department system containing both public football facts and private club information. The future runtime therefore must be evaluated as a data-security and operations decision, not only as a hosting choice.

OpenAI's current Sites documentation describes Sites as a managed beta hosting environment, supports D1/R2 and platform identity patterns, and states that HTTP/HTTPS/WebSockets are supported while raw inbound and outbound TCP connections are not. A Sites frontend can therefore call an external HTTPS API, but it should not be designed to open a normal PostgreSQL connection directly. See [OpenAI Sites documentation](https://learn.chatgpt.com/pt-BR/docs/sites).

## REQUIREMENTS

- Persistent PostgreSQL with controlled migrations
- Authenticated users and server-enforced role-based access
- Strong separation of public facts, verified facts, internal club data, and analysis
- Scheduled ingestion with Python-compatible workloads
- Raw, staging, and canonical data flow with provenance and run history
- File/document attachments with access controls and lifecycle management
- Audit history for sensitive reads and writes where required
- Reliable, testable backup and restore procedures for database and object storage
- Separate development and production environments
- Preservation of the approved v14 UI and responsive interactions
- A migration path that a solo founder can operate without locking core data into UI code

## OPTIONS CONSIDERED

### A. Sites frontend + external backend/API + managed PostgreSQL

Keep the approved frontend on Sites. Add a separately hosted HTTPS API, managed PostgreSQL, identity/authorization integration, object storage, and Python job runtime.

This preserves the current deployment most directly. It also creates an identity, CORS, release, observability, and incident boundary between Sites and the external backend. Sites cannot use a conventional raw PostgreSQL connection, so all protected data access must traverse a supported HTTPS layer.

### B. Current frontend + managed PostgreSQL platform through HTTP/API

Keep the current frontend architecture and use a managed PostgreSQL platform that provides a supported HTTP data API, authentication, authorization primitives, and object storage. Supabase is a representative implementation: it exposes an auto-generated REST API over PostgreSQL, supports PostgreSQL Row Level Security, and provides Auth and Storage around the database. Official references: [Data REST API](https://supabase.com/docs/guides/api), [database overview](https://supabase.com/docs/guides/database/overview), and [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).

This is the fastest route to durable data while Sites remains the frontend host. It requires disciplined grants/RLS and a server-side boundary for privileged operations; exposing provider SDK calls throughout UI components would create a new form of coupling. Database cron is useful for short SQL/functions/HTTP triggers, but Supabase recommends jobs run no longer than ten minutes, so substantial Python ingestion still needs a separate runtime. See [Supabase Cron](https://supabase.com/docs/guides/cron).

### C. Conventional web runtime + managed PostgreSQL + separate workers/jobs

Move the recovered application, without redesigning its UI, to a conventional production web runtime. Run the web UI and a server-side application/API boundary on a Node-compatible service, use managed PostgreSQL, and run ingestion as separately deployable Python cron jobs/workers. Store attachments in managed object storage with database metadata.

This requires a bounded runtime migration because the current build is Vinext/Cloudflare-oriented. Most React components, CSS, assets, interaction logic, and view models can remain. A provider can host the services together or they can be split later. Render is one representative capability reference: its official documentation lists web/private services, background workers, cron jobs, managed PostgreSQL, and Python-compatible service runtimes, while paid PostgreSQL provides point-in-time recovery. See [Render service types](https://render.com/docs/service-types) and [PostgreSQL backups](https://render.com/docs/postgresql-backups). This ADR does not select Render or any other provider.

## COMPARISON

Scores use 1 (poor) to 5 (strong). For implementation and operations complexity, 5 means simpler/lower burden. Scores are relative to Project GM v1.0 requirements, not general platform quality.

| Criterion | A: Sites + external API | B: managed PostgreSQL HTTP platform | C: conventional web + PostgreSQL + workers |
|---|---:|---:|---:|
| Implementation complexity | 3 | 4 | 3 |
| Compatibility with current source | 5 | 5 | 4 |
| Ability to preserve approved UI | 5 | 5 | 5 |
| PostgreSQL support | 4 | 5 | 5 |
| Authentication / permissions | 3 | 5 | 5 |
| Scheduled job support | 3 | 3 | 5 |
| Python ingestion compatibility | 3 | 3 | 5 |
| Operational simplicity | 3 | 4 | 3 |
| Cost suitability for a solo founder | 4 | 4 | 3 |
| Migration risk | 4 | 4 | 3 |
| Long-term maintainability | 3 | 4 | 5 |
| **Total / 55** | **40** | **46** | **46** |

Option B and C tie numerically for different reasons. B optimizes the first durable-data increment. C better fits the complete v1.0 operating model because Python ingestion, private authorization, auditability, and environment separation become first-class services instead of appendages to the frontend host.

## RECOMMENDED OPTION

Adopt **Option C as the target architecture**, using a modular monolith for the web/application API plus a separate Python ingestion runtime. Use the adapter strategy in `docs/FRONTEND_DATA_BOUNDARY.md` so the approved UI remains stable throughout the move.

Option B is a valid implementation pattern for the managed data platform inside Option C, or as a short transition while Sites remains live, but it should not cause provider-specific queries, keys, or authorization assumptions to spread into UI components. Option A may serve as a temporary deployment state; it is not the recommended permanent system boundary.

Target logical shape:

```text
Approved React UI
        ↓
Application queries / commands
        ↓
Server-side modular API and authorization
        ↓
Managed PostgreSQL + object storage
        ↑
Python scheduled jobs / workers
        ↓
raw → staging → canonical + provenance/audit
```

## WHY

- It gives private club information one server-enforced authorization boundary rather than relying on browser behavior.
- It lets the application use standard pooled PostgreSQL connectivity on the server while keeping the browser isolated from database credentials.
- It treats Python ingestion, scheduling, retries, observability, and long-running work as a separate operational concern.
- It preserves the approved UI: React components, CSS, assets, tactics interaction, and view models can migrate independently of the data source.
- It keeps canonical PostgreSQL data portable. Provider selection can change without rewriting every UI component.
- It supports environment separation and explicit migrations more naturally than extending the current static deployment into several hidden platform-specific paths.
- It allows managed backup/PITR features while retaining the requirement to test restores and separately protect object-storage content.

## TRADE-OFFS

- The initial runtime migration is more work than connecting a browser SDK to an HTTP data platform.
- Web, database, object storage, identity, and worker operations must be designed and monitored, even if managed services provide them.
- A solo founder will pay for at least production database and compute resources once reliability requirements exceed free tiers.
- The current Vinext/Sites build configuration is not automatically identical to a conventional Node deployment; a focused compatibility spike is required.
- A modular monolith requires discipline to keep domain, application, and infrastructure boundaries clear without prematurely creating microservices.
- If a managed data platform is selected, its RLS, auth, storage, and backup behavior still require explicit threat modeling and restore tests. Database backups alone may not include stored file objects.

## MIGRATION IMPACT

1. Keep Sites v14 and the ENG-001 tag immutable as reference baselines.
2. Introduce transport-neutral frontend data contracts and a static adapter that returns the current embedded records unchanged.
3. Prove the recovered UI on a conventional Node-capable runtime in a non-production branch/environment; compare screenshots and interactions to v14.
4. After Product Owner approval, select providers and define identity, RBAC, environments, secrets, backup objectives, and attachment handling.
5. Design the canonical PostgreSQL model and API contract in a separate ticket. Do not expose raw/staging data to UI consumers.
6. Replace static reads one workflow at a time, beginning with Squad, while retaining the static adapter as a parity fixture.
7. Add Python ingestion only after individual sources and schedules are approved. Promote validated records from raw to staging to canonical with idempotent runs and provenance.
8. Cut production hosting only after functional, visual, authorization, backup-restore, and rollback acceptance checks pass.

## WHAT REMAINS UNDECIDED

- Conventional web/runtime provider and deployment topology
- Managed PostgreSQL provider, region, connection/pooling model, and migration tool
- Identity provider, session design, invitation lifecycle, and exact role/permission matrix
- Whether a managed data platform's HTTP API/RLS forms part of the backend implementation
- Object-storage provider, encryption, retention, malware scanning, and independent backup policy
- Python worker/job provider, queue technology, retry/dead-letter policy, and observability stack
- Data residency and legal/privacy requirements for internal club and medical/performance information
- Development/staging/production environment count and promotion process
- Backup RPO/RTO, retention, off-site export, and restore-test frequency
- API style, versioning, caching, pagination, and optimistic-concurrency policy
- Multi-club/tenant assumptions; v1.0 should not add multi-tenancy without Product Owner approval
- Approved external data sources, licensing, ingestion frequency, and source-specific validation rules

The Product Owner approved Option C as the target direction for ENG-003. Provider selection and implementation remain subject to separate approval.
