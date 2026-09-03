# Project GM Backup and Recovery Validation V1

Status: MANDATORY PRODUCTION RELEASE GATE; does not block DEV Data Foundation work

Validation date: 4 September 2026

## Evidence

The Supabase dashboard for `project-gm-validation` states that the Free plan does not include project backups and offers scheduled backups only after upgrading to Pro. Supabase's official documentation recommends regular off-site logical exports for Free projects. It also states that database backups do not contain Storage objects.

No restore was run against the validation project because an in-place restore is destructive. No second isolated target project or paid backup capability was authorized, so ENG-005 cannot claim an end-to-end restore pass. The Product Owner approved continued DEV Data Foundation work with this limitation, but production release and the use of real private/internal club data in production remain blocked until the isolated recovery exercise passes.

No production provider spending or production infrastructure is authorized by this decision.

## Required production controls

| Asset | Backup control | Restore proof |
|---|---|---|
| PostgreSQL schema | Versioned migrations in Git | Apply to an empty isolated database and verify schema checks |
| PostgreSQL data | Supabase Pro daily backups plus encrypted off-site logical exports | Restore to a separate project, verify counts/checksums/RLS, then discard the target |
| Auth identities | Provider-managed Auth plus approved export/recovery procedure | Verify user identifiers and authorization claims in the isolated target without copying passwords into source control |
| Storage metadata | Included in database logical/managed backup according to schema scope | Cross-check metadata against object inventory |
| Storage objects | Independent encrypted object export; database backups are insufficient | Restore into a separate private bucket and verify hashes, ownership, policy, and signed access |
| Secrets | Provider secret stores and a separate owner-controlled recovery record | Rotate in the isolated target; never restore secrets from Git |

## Minimum recovery exercise before production cutover

1. Provision an explicitly isolated recovery target under a separately approved ticket.
2. Capture a logical database export and a private object export.
3. Restore schema and data to the recovery target.
4. Restore objects independently.
5. Validate row counts, selected checksums, foreign keys, RLS owner/cross-owner behavior, and private-object access.
6. Record actual recovery point and recovery time.
7. Rotate target credentials and remove the recovery target after approval.

## Recommended initial recovery level

Supabase Pro daily backups provide seven-day retention and are the minimum production baseline. Maintain portable logical exports outside the provider. Add seven-day PITR only if the Product Owner accepts the approximately $100/month add-on and the product's recovery-point objective requires it.

Official references:

- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/pricing

