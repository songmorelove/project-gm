# Project GM Environment Strategy V1

Status: VALIDATED FOR ENG-005; production provisioning is not authorized

## Isolation model

| Concern | Development / validation | Production target |
|---|---|---|
| Git | Feature branch and pull request | Protected `main` plus approved release commit/tag |
| Render project | `Project GM` | May remain the project container |
| Render environment | `development` | Separate `production` environment |
| Render services | Names suffixed `-validation-*` | Separate production services and credentials |
| Supabase project | `project-gm-validation` | Separate production Supabase project |
| Data | Synthetic disposable records only | Approved canonical and internal club data |
| Secrets | Validation-only encrypted provider variables | Independently generated production credentials |
| Storage | Private validation bucket | Separate private production bucket and policy set |

The Supabase dashboard labels the validation project's default branch `main / PRODUCTION`; this is Supabase's internal branch label. The project itself remains explicitly non-production and must never share credentials or data with the future production project.

## Promotion rules

1. Application code moves through Git; provider data and secrets do not.
2. Migration files are reviewed and applied independently in each environment.
3. Production credentials are generated in production and never copied from validation.
4. No production data is copied into previews or development by default.
5. Render-to-Supabase traffic uses HTTPS/TLS and provider credentials remain behind server or worker adapters.
6. Production deployment requires an explicit ticket and Product Owner authorization.
7. Recovery must be proven in an isolated target before the system stores irreplaceable data.

## Configuration contract

The ENG-005 proof used only these server-side categories:

- Supabase project URL
- Supabase server secret key
- synthetic validation-owner identifier
- an explicit environment marker

Names may be documented, but values must remain in provider secret stores or local ignored environment files. No privileged value is exposed to browser bundles.

## Operational boundaries

- The Next.js web runtime serves application requests.
- Python Cron/Workflow resources execute bounded asynchronous validation or future approved ingestion work.
- Supabase supplies PostgreSQL, Auth, RLS, and private Storage.
- Provider-specific logic remains inside adapters; UI components consume the ENG-003 application contracts.
- The validation Cron remains suspended after proof to prevent recurring executions and unnecessary cost.

