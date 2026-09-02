# ADR 002 — Infrastructure Provider Selection Criteria

Status: Proposed criteria; provider selection OPEN

Date: 2 September 2026

Decision owner: Product Owner

## CONTEXT

ADR 001 approves a conventional production web runtime, managed PostgreSQL, and separate Python ingestion workers/jobs. ENG-003 proves that the approved UI can run through a standard Next.js production build and Node server. No provider is selected or provisioned.

The provider decision must optimize the complete Project GM operating model rather than a single deployment demo.

## NON-NEGOTIABLE GATES

A candidate architecture is rejected if it cannot provide all of the following:

- private production and development environments with separate secrets and data
- a standard Node-compatible production path for the approved application
- full managed PostgreSQL access without requiring provider types in UI code
- encrypted transport and server-side secret management
- server-enforced authentication and role-based authorization integration
- scheduled Python execution with logs, exit status, and failure visibility
- recoverable database backups plus documented restore procedures
- object storage suitable for private club documents and signed access
- data export paths that avoid permanent lock-in
- an operating model and minimum monthly cost the Product Owner explicitly accepts

## WEIGHTED DECISION MODEL

Score each candidate from 1 to 5, then multiply by the weight.

| Criterion | Weight |
|---|---:|
| Security, private networking, and secret isolation | 20% |
| Runtime and current-source compatibility | 15% |
| Python jobs, scheduling, retries, and observability | 15% |
| Backups, recovery, availability, and incident controls | 15% |
| Solo-founder operational overhead | 15% |
| Predictable development and production cost | 10% |
| Environment separation and deployment/rollback workflow | 5% |
| Portability and growth beyond the current club | 5% |

Passing the weighted score does not override a failed non-negotiable gate.

## WEB RUNTIME CRITERIA

- Builds and runs the current Next.js/React source with minimal adapter configuration
- Supports a long-running Node server or an equivalent server model suitable for application queries and commands
- Provides preview/development and production environments without sharing secrets
- Supports region placement close to PostgreSQL and the primary users
- Provides HTTPS, health checks, logs, metrics, rollback, and deployment history
- Supports private service-to-database connectivity or narrowly restricted database access
- Documents request duration, memory, file-system, concurrency, and cold-start constraints
- Allows background work to remain outside the web request lifecycle
- Has predictable low-traffic pricing without making security or backups optional
- Does not require rewriting UI components into provider-specific primitives

## POSTGRESQL PROVIDER CRITERIA

- Provides standard PostgreSQL semantics, connections, migrations, and export tools
- Offers connection pooling appropriate to the selected web runtime
- Supports private networking, TLS, least-privilege roles, credential rotation, and IP restrictions where applicable
- Provides automated backups and point-in-time recovery on the intended production plan
- Documents recovery window, restore procedure, restore duration, and backup deletion behavior
- Supports separate development and production databases
- Provides monitoring for storage, connections, slow queries, replication, and failure events
- Allows portable logical exports with `pg_dump`/`pg_restore` or an equivalent standard path
- Offers a clear upgrade path for storage, compute, availability, and read workloads
- Does not force browser clients to hold privileged database credentials

## OBJECT STORAGE CRITERIA

- Supports private buckets/containers and short-lived signed URLs
- Encrypts data in transit and at rest with documented key-management options
- Supports object versioning or an equivalent recovery strategy
- Provides lifecycle, retention, deletion, and legal-hold controls where required
- Supports metadata linking each object to authorization, classification, source, and audit records in PostgreSQL
- Documents backup and cross-region recovery independently of database backups
- Provides access logs and supports malware-scanning workflows before documents become available
- Uses a portable API, preferably S3-compatible, or provides a tested export path
- Supports development and production isolation
- Has predictable storage, request, and egress pricing

## PYTHON WORKER AND SCHEDULER CRITERIA

- Supports a maintained Python runtime and locked dependency installation
- Runs scheduled jobs and manually triggered jobs from the same immutable build
- Provides explicit timeouts, concurrency control, overlapping-run policy, cancellation, and exit codes
- Supports retries with backoff and a dead-letter/manual-review path
- Can use private networking to PostgreSQL and object storage where available
- Provides per-run logs, metrics, alerts, history, and correlation/run IDs
- Supports long-running or memory-intensive ingestion outside web request limits
- Keeps source credentials and database credentials in managed secrets
- Supports raw → staging → canonical promotion without exposing staging data to the UI
- Charges predictably for low-frequency schedules and permits growth to queued workers

## CROSS-PROVIDER OPERATING CRITERIA

- Prefer the fewest providers that meet the gates, but do not combine services solely for billing convenience if security or portability suffers.
- Co-locate web, PostgreSQL, and workers when it materially reduces latency and networking risk.
- Require an infrastructure inventory, owner, environment, region, cost centre, and recovery responsibility for every service.
- Require automated configuration or reproducible runbooks before production launch.
- Test backup restoration and rollback; the presence of a backup checkbox is not sufficient evidence.
- Model growth beyond Police Tero through stable club-aware application boundaries and capacity planning, not by prematurely implementing multi-tenancy.
- Record contractual data residency, support, service-level, and exit/export terms before storing private club information.

## EVALUATION EVIDENCE REQUIRED

Each shortlisted provider combination must produce:

- a documented architecture diagram and trust boundaries
- a 12-month low/base/high cost estimate using Project GM workloads
- a non-production build/deploy result from this repository
- measured web-to-database latency in the proposed region
- a Python scheduled-job proof with retry/failure evidence
- a database backup and isolated restore exercise
- an object upload, signed-read, revoke/delete, and recovery exercise
- environment and secret-isolation evidence
- a portability/exit test for code, PostgreSQL data, and objects
- a list of provider-specific code and operational dependencies

## DECISION

No provider is selected by ADR 002. These gates and weights are the approved evaluation framework only after Product Owner review. Provisioning any candidate requires separate authorization.
