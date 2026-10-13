# DATA-01 — Offline fixture readiness
Updated 26 September 2026.

## Result

This is an offline preflight against reviewed local files, not a database import preview. No live database was read or written.

| Check | Result |
|---|---:|
| Clubs | 18 |
| Fixtures | 306 |
| Fixtures involving only existing mapping candidates | 210 |
| Fixtures requiring club identity review | 96 |
| Published detailed reports matched by season/date/teams/score | 35 |
| Completed fixture without a published detailed report | 1 |

The 96 fixtures involve Nakhonpathom, Nakhonratchasima, or Mahasarakham; intersections are counted once. Each club has 34 fixtures. The other 210 are still candidates, not approved import rows.

## Run

`node scripts/preview-league-readiness.mjs`

Prints JSON to stdout only. No network, database client, credential reads, filesystem writes or SQL generation.

The script:
- preserves null candidate identity for Mahasarakham; no CC/SBT auto-merge;
- does not resolve spelling differences using fuzzy matching;
- flags duplicate labels, candidate IDs, same-team fixtures, duplicate home/away pairs and reports;
- links a report only when season, date, home/away and score all agree;
- treats a changed date for the same season/home/away pair as a review conflict, not a new database fixture;
- labels that tuple as a review key, never a provider ID or stable database key;
- leaves insert/update/unchanged/conflicts counts null because no target snapshot exists;
- always returns canImport=false.

Review keys are tailored to this league's home-and-away schedule, not a generic cup/replay identity scheme.

## Verification

50 focused tests pass across readiness, club mapping and report batches, including synthetic duplicate/reschedule/score-correction cases and exclusion of imported-but-unpublished reports. vinext build passes. No UI changed; no additional browser QC claimed for this backend-only preflight.

## Next gate

1. Identify the target validation database and obtain a read-only inventory.
2. Resolve the two spelling bridges and Mahasarakham continuity using reviewed evidence.
3. Verify competition-season ID, stable fixture identity, and kickoff timezone. Do not convert displayed kickoff into UTC by assuming a timezone.
4. Compare against actual target rows to calculate insert/update/unchanged/conflicts.
5. Prepare explicit write scope and rollback before requesting import approval.

Do not use seed candidate IDs as proof that those rows exist in a live database. Do not import roster players using shirt numbers or names alone as canonical identities.

