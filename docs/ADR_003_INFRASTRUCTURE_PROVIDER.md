# ADR 003 — Infrastructure Provider Recommendation

Status: ACCEPTED — validated by ENG-005 on 4 September 2026

Date: 3 September 2026

Decision owner: Product Owner

Supersedes: the provider-selection question left open by ADR 001 and ADR 002; it does not authorize provisioning

## DECISION SUMMARY

Recommend the following Project GM v1.0 architecture:

- **Render Web Service, Singapore** for the conventional Next.js/Node application server.
- **Supabase Pro, Singapore** for canonical PostgreSQL, Supabase Auth, and private Supabase Storage.
- **Render Cron Job** for scheduled triggers and short, bounded Python jobs.
- **Render Workflows** for Python ingestion that needs managed queues, automatic retries, run history, or execution beyond ordinary cron handling.
- **Local development plus a separate non-production Supabase project** before any production project is created.

This is Option C, the hybrid data-platform architecture. It is the only recommendation in this ADR. The Product Owner must approve it before ENG-005 may provision or implement any provider resource.

## REPOSITORY EVIDENCE

ENG-003 proved that the approved UI builds and runs as a conventional Next.js `16.2.6` application without a component, CSS, asset, navigation, or interaction rewrite. The UI already consumes provider-neutral application contracts through query/data ports for Squad, Player, and Fixtures. This makes the web host replaceable and allows a PostgreSQL adapter to remain behind the existing boundary.

The product needs more than web hosting: authenticated club users, private club data, roles, attachments, audit history, PostgreSQL recovery, and separately operated Python ingestion. The recommendation therefore optimizes the complete v1.0 operating model rather than the lowest-cost demo.

## NON-NEGOTIABLE GATE RESULT

| Option | Gate result | Qualification |
|---|---|---|
| A — Render-first | Conditional pass | Strong web and worker platform, but Render does not supply application-user authentication or a managed object store as an integrated data plane. At least one additional identity/storage provider and a second authorization model are required. |
| B — Railway-first | Conditional pass | Strong low-cost runtime, environment isolation, PostgreSQL, and private S3-compatible buckets. It still needs an application Auth solution, and reliable retries/dead-letter handling require a queue/worker design beyond Railway Cron. |
| C — Supabase data platform + Render compute | Pass with controls | Integrated PostgreSQL/Auth/RLS/Storage plus strong Node and Python execution. Cross-provider database traffic must use TLS, object recovery must be independent from database backups, and Render Workflows maturity must be proven before production. |

No option passes merely by existing on a paid plan. Backup restoration, authorization isolation, job failure behavior, browser automation, and data export remain acceptance tests.

## WEIGHTED DECISION MATRIX

Scores are 1 (poor) to 5 (strong). The weighted total is out of 5 and uses the approved ADR 002 weights.

| Approved criterion | Weight | A Render-first | B Railway-first | C Hybrid Supabase + Render |
|---|---:|---:|---:|---:|
| Security, private networking, secret isolation | 20% | 4 | 4 | 4 |
| Runtime and current-source compatibility | 15% | 5 | 5 | 5 |
| Python jobs, scheduling, retries, observability | 15% | 5 | 3 | 5 |
| Backups, recovery, availability, incident controls | 15% | 4 | 3 | 4 |
| Solo-founder operational overhead | 15% | 3 | 3 | 4 |
| Predictable development and production cost | 10% | 3 | 5 | 4 |
| Environment separation and deployment/rollback | 5% | 4 | 5 | 4 |
| Portability and growth beyond the current club | 5% | 4 | 5 | 4 |
| **Weighted total / 5** | **100%** | **4.05** | **3.90** | **4.30** |

The hybrid option loses one point on security because Render-to-Supabase traffic does not use a shared private network, and one on portability because Auth and Storage policy behavior are Supabase-specific. It still wins because those controls are centralized behind adapters instead of being rebuilt by a solo founder.

## ENG-005 VALIDATION EVIDENCE

ENG-005 validated the recommendation in isolated non-production resources. The conventional Next.js application deployed on Render Singapore; Render reached Supabase Singapore over TLS; Auth, RLS, private Storage, signed access, and object-deletion invalidation passed; and a Python Render Workflow proved success, automatic retry, terminal failure, logs, and run history. Twelve warm cross-provider requests returned HTTP 200 with 169.20 ms p50 total latency and 37.21 ms p50 database latency.

The recommendation remains accepted with one mandatory Production Release Gate: the Supabase Free validation plan has no managed backups, so an isolated restore could not be proved without a separate recovery target or paid plan. This does not block DEV Data Foundation work. It does block production release and the placement of real private/internal club data into production until the recovery exercise defined in `BACKUP_RECOVERY_VALIDATION_V1.md` passes. The production Node major must also be pinned before production provisioning. No production provider spending or production infrastructure is authorized by this decision.

## MATERIAL TRADE-OFFS

| Dimension | A — Render-first | B — Railway-first | C — Hybrid recommendation |
|---|---|---|---|
| Current code compatibility | Conventional Node is native; minimal runtime change. | Conventional Node is native; minimal runtime change. | Render hosts the already-proven Node build; Supabase stays behind server adapters. |
| UI preservation risk | Low. | Low. | Low; no UI provider SDK is permitted. |
| Implementation complexity | Medium-high because Auth, roles, object policy, and storage lifecycle must be assembled. | Medium-high because app Auth/RBAC and durable job retries must be assembled. | Medium: two providers, but Auth/RLS/Storage share one policy-bearing data platform. |
| Authentication | Requires a separate end-user identity product or a self-managed Auth system. Render workload OIDC is not application-user Auth. | Requires a separate end-user identity product or a self-managed Auth system. | Supabase Auth supports server-side cookie sessions for Next.js; the current SSR helper is documented as beta and must be pinned/tested. |
| Authorization and roles | Application server plus PostgreSQL policies must be designed independently of the Auth provider. | Application server plus PostgreSQL policies must be designed independently of the Auth provider. | Supabase documents Auth custom claims with PostgreSQL RLS. Server authorization remains mandatory; RLS is defense in depth. |
| PostgreSQL and migrations | Managed Render Postgres, pooling, logical export, PITR on paid databases. | PostgreSQL runs as a Railway service on a volume; standard SQL and `pg_dump` remain portable. | Full PostgreSQL with direct/session/transaction poolers and migration files managed in Git. |
| Backup and recovery | Paid Postgres has 3-day PITR on Hobby workspace or 7-day on Pro; logical exports are portable. Object storage remains separate. | Volume snapshots and CLI-configured PITR are available, but deletion of a volume also deletes its snapshots; offsite logical dumps are essential. | Pro has seven daily database backups; optional PITR is expensive. Database backups do not contain Storage objects, so object backup/export is a separate control. |
| Object storage | No integrated managed object store; use external S3-compatible storage or self-host MinIO, increasing operations. | Private S3-compatible buckets, environment-isolated credentials, presigned URLs, low usage price. Buckets are on the public network. | Private Storage with RLS-backed access control and signed URLs. Signed URL revocation is limited, so use short TTLs and proxy highly sensitive reads. |
| Python and browser automation | Native Python, Docker, Cron, background workers, and Workflows. Docker permits pinning Chromium/Playwright dependencies. | Python/Docker services are suitable, but a deployment proof is still required for browser packages and memory limits. | Render owns Python/browser execution; browsers never run in the Next.js request lifecycle or Supabase. |
| Scheduled jobs | Native Cron, UTC, one active run; overlapping schedules are delayed. | Native Cron, UTC; overlapping schedules are skipped, and Railway does not terminate stuck runs automatically. | Render Cron triggers short jobs or Workflows. Every job also records an application run row in PostgreSQL. |
| Long-running jobs and retries | Workflows support Python, managed queuing, configurable automatic retries, and up to 24-hour task runs; Cron supports up to 12 hours. | Always-on workers plus Redis/RabbitMQ can implement retries/dead letters, but the team operates that topology. | Render Workflows is the preferred execution path after a production proof; an ordinary worker/queue is the fallback if Workflow limitations fail acceptance. |
| Observability | Strong service, cron, and workflow run logs; external long-retention sink may still be required. | Structured logs and service metrics; Pro log retention is 30 days, with external forwarding needed for longer retention. | Render covers compute runs; PostgreSQL stores durable application audit/ingestion history. Supabase and Render platform logs do not replace product audit records. |
| Secrets | Environment-scoped Render secrets. | Environment variables and isolated Railway environments. | Render keeps server/worker credentials; Supabase public and secret keys are separated. Service-role or database-owner credentials never reach the browser. |
| DEV/PROD separation | Two Render project environments; preview environments require Pro. | Environments have isolated networks; duplicated resources are usage-billed. | Separate Supabase projects and Render environments. Production data is never copied to preview environments by default. |
| Vendor lock-in | Low for compute/Postgres, higher for whichever Auth/storage products are added. | Low for compute/Postgres/S3; Auth choice creates its own coupling. | Medium: PostgreSQL and object exports are portable, but Auth/RLS/Storage integration needs replacement adapters if Supabase is left. |
| Operational burden | One compute platform but multiple security/storage products. | One infrastructure canvas, but more security and queue responsibility rests with the founder. | Two dashboards and public-TLS connectivity, offset by one integrated identity/data/storage control plane. |
| Scaling beyond Police Tero | Strong technically; tenancy model remains application work. | Strong technically; tenancy model remains application work. | `club_id`-scoped authorization and RLS can grow to multiple clubs without implementing multi-tenancy prematurely in v1.0. |
| Ease of later migration | Standard Node/Postgres are portable; Auth/storage depend on chosen products. | Strong: standard containers, PostgreSQL, and S3 interface. | Web and contracts are portable; PostgreSQL exports are standard. Supabase Auth/Storage replacement is a bounded adapter/policy migration, not a UI rewrite. |

## COST MODEL

Costs are estimates in USD as of 3 September 2026, before tax, domain/email delivery, support, observability exports, and data-provider fees. They must be re-priced before approval.

| Scenario | Monthly estimate | 12-month estimate | Assumptions |
|---|---:|---:|---|
| Low production | $51–60 | $612–720 | Supabase Pro $25 including one Micro project; one $25 Render web service; $1–10 of cron/workflow execution; development database is local. |
| Base with hosted DEV separation | $61–80 | $732–960 | Adds a separate Supabase project from $10/month and modest job/storage usage. Render DEV is ephemeral or created only when needed. |
| Higher-recovery/ingestion | $176–240 | $2,112–2,880 | Adds Supabase 7-day PITR at about $100/month, required compute uplift, heavier browser/workflow usage, and external backup/observability storage. |

For comparison:

- Render's official current example prices a standard web service, standard worker, and managed PostgreSQL at approximately $69/month before Auth and object storage.
- Railway Pro starts at $20/month including the first $20 of resource usage; usage is then metered at $10/GB-month RAM, $20/vCPU-month, $0.15/GB-month volume, and $0.05/GB egress. This is the lowest entry cost, but not the lowest implementation responsibility.
- Supabase Pro starts at $25/month, includes $10 of compute credit for one Micro project, seven daily backups, 100 GB file storage, and 100,000 monthly active users. A second project starts from $10/month. PITR is not included and currently starts around $100/month for seven days.

## RECOMMENDED TOPOLOGY

```text
Browser
  |
  | HTTPS + secure session cookie
  v
Render Next.js Web Service (Singapore)
  |-- Auth adapter verifies Supabase session/JWT
  |-- Application services enforce club role + data classification
  |-- Repository adapters map rows to ENG-003 contracts
  |
  | TLS using least-privilege credentials / user-scoped token
  v
Supabase Project (Singapore)
  |-- Canonical PostgreSQL + RLS
  |-- Supabase Auth
  |-- Private Storage + object policies
  |-- Audit and ingestion-run records
  ^
  | TLS; privileged worker role, never browser-visible
  |
Render Cron -> Render Python Workflow/Worker
  |-- raw capture
  |-- staging validation
  |-- canonical promotion
  `-- retry / failure / run telemetry
```

Render and Supabase both offer Singapore regions, but they do not share private networking. ENG-005 must measure web-to-database latency and require TLS. Use Supabase's direct connection where IPv6 and a persistent pool are proven; otherwise use the session pooler for the persistent Render server. Migrations and `pg_dump` use an appropriate direct or session connection outside browser code.

## SECURITY AND OPERATING CONDITIONS

Approval should include these conditions:

1. All product reads and writes enter through the Next.js server. No UI component imports a Supabase/Render SDK or sees database credentials.
2. Server authorization checks membership, club, role, action, and data category before invoking repositories.
3. PostgreSQL RLS or equivalent policies provide defense in depth for club-scoped and user-scoped data.
4. The browser receives only fields authorized for that request; cache keys include club, role/scope, season, and data version.
5. Supabase service-role and database-owner credentials are limited to migrations or controlled server/worker duties and never used as a general browser path.
6. Storage objects are private. PostgreSQL stores object ownership, classification, checksum, status, and audit references. Short-lived signed URLs are issued only after authorization.
7. Product audit records are append-only from application code. Provider platform logs are operational evidence, not the product audit ledger.
8. Raw/staging ingestion data is inaccessible to UI queries. Only validated canonical records cross the application boundary.
9. Database restore and object recovery are tested independently before production cutover.
10. Production and non-production use different Supabase projects, Render environments, credentials, storage buckets, and datasets.

## RISKS AND MITIGATIONS

- **Cross-provider network path:** Render-to-Supabase traffic traverses provider boundaries. Co-locate in Singapore, require TLS, pool connections, measure p50/p95/p99 latency, and fail ENG-005 if performance or reliability is unacceptable.
- **Supabase coupling:** Auth JWT claims, RLS helpers, and Storage policies are provider-specific. Confine them to Auth, repository, and storage adapters; keep ENG-003 contracts unchanged.
- **SSR helper maturity:** Supabase documents `@supabase/ssr` as beta. Pin versions, wrap it behind an Auth port, and add session refresh/revocation tests.
- **Workflow maturity:** Render Workflows has limitations, including no native scheduling and no Blueprint support. Trigger it from Cron and require a retry/failure proof. Fall back to a conventional background worker and queue if the proof fails.
- **Storage recovery gap:** Supabase database backups exclude stored objects. Add versioning/export or an independent object backup process and test restoration.
- **Signed URL revocation:** Existing signed URLs remain usable until expiry. Keep TTLs short and proxy access to the most sensitive club documents.
- **PITR cost:** Supabase PITR is a significant add-on. Begin with daily backups plus offsite logical exports only if the Product Owner accepts the resulting RPO; otherwise budget PITR before storing irreplaceable data.
- **GitHub durability:** No authenticated GitHub publication path is available in the current environment. Do not provision production infrastructure until full history and the baseline tag are in a private durable repository.

## APPROVAL GATE FOR ENG-005

Before provisioning, the Product Owner must approve:

- this one recommended topology and the expected monthly range
- Singapore as the initial data/runtime region, subject to legal and latency review
- recovery objectives and whether Supabase PITR is required at launch
- Supabase Auth as the identity provider and the future invitation policy
- Render Workflows as a candidate pending a non-production retry/browser proof
- the separate database and object-storage backup obligations
- resolution of the GitHub durable-repository blocker

## OFFICIAL SOURCES

- [Render regions](https://render.com/docs/regions)
- [Render web services](https://render.com/docs/web-services)
- [Render native runtimes](https://render.com/docs/native-runtimes)
- [Render Docker support](https://render.com/docs/docker)
- [Render Cron jobs](https://render.com/docs/cronjobs)
- [Render Workflows](https://render.com/docs/workflows)
- [Render Workflows limits and pricing](https://render.com/docs/workflows-limits)
- [Render PostgreSQL backups](https://render.com/docs/postgresql-backups)
- [Render projects and environments](https://render.com/docs/projects)
- [Railway pricing](https://docs.railway.com/pricing/plans)
- [Railway private networking](https://docs.railway.com/networking/private-networking/how-it-works)
- [Railway Cron](https://docs.railway.com/cron-jobs)
- [Railway PostgreSQL backup and restore](https://docs.railway.com/guides/postgres-backups-restores)
- [Railway buckets](https://docs.railway.com/storage-buckets)
- [Supabase pricing](https://supabase.com/pricing)
- [Supabase server-side Auth](https://supabase.com/docs/guides/auth/server-side)
- [Supabase RBAC custom claims](https://supabase.com/docs/guides/api/custom-claims-and-role-based-access-control-rbac)
- [Supabase PostgreSQL RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control)
- [Supabase database connections](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [Supabase backups](https://supabase.com/docs/guides/platform/backups)
- [Supabase environments](https://supabase.com/docs/guides/deployment/managing-environments)
- [Supabase regions](https://supabase.com/docs/guides/platform/regions)

## DECISION

**Recommend Supabase Pro for PostgreSQL, Auth, and Storage, with Render in Singapore for the conventional Next.js server and scheduled/long-running Python execution.**

This recommendation is subject to Product Owner approval. It does not authorize provisioning, database implementation, authentication implementation, ingestion, deployment, or production changes.
