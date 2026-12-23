# ENG-008 Static / Database Fixture Parity

Status: local, live provider, authorization, and UI parity passed

Date: 4 September 2026

## Frozen oracle

The parity oracle is the approved static `app/fixture-data.ts` snapshot descended from source commit `5f39a59f415eaa43b5d96ef895b8d4dbd61da21b`, original Git blob `57314b22668df740ec012e500ea1d21084c6e229`.

The deterministic canonical payload contains one source reference, one competition context, and 17 ordered Matches. Its SHA-256 is `9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607`.

## Expected parity

| Dimension | Required result |
| --- | --- |
| Fixture / Match count | 17 / 17 |
| Legacy identities | `md01`–`md17`, in order |
| Canonical identities | `MCH_ENG008_001`–`MCH_ENG008_017` |
| Competition | `Thai League 2`, `2026/27` |
| Participants | 18 unique clubs; Police Tero plus the same 17 opponents |
| Relationships | Same opponent and Police Tero home/away side for every Match |
| Kickoff | Same ICT calendar date and local time for every Match |
| Venue | Same `NT Stadium` values and nulls |
| State | All `Scheduled`; all scores null |
| Lineage | Same source label, URL, and `27 Aug 2026` verification label |

## Local evidence

- The generator validated all 17 legacy and canonical identities, the exact opponent identity map, 18 unique participants, scheduled status, null results, and complete lineage.
- Contract tests deep-compared all mapped database row shapes against the static `Match` and `Competition` objects.
- Authorization tests proved `fixtures:read` is required before either database repository is called and retained the full authorized 30-player Squad path.
- Client-boundary tests proved Fixtures, Calendar, and Competitions receive application contracts and contain no Supabase/database identifiers.

## Live provider evidence

After explicit Product Owner approval, both migrations were applied to non-production project `fkfzuvuiqlvioamcnyqe` in the required order. The evidence was:

- Schema verification found exactly five ENG-008 tables, two security-invoker views, RLS enabled on all five tables, one `fixtures:read` permission, and one role-permission mapping.
- The seed and its rerun preserved exactly 17 Matches, IDs `MCH_ENG008_001`–`MCH_ENG008_017`, legacy IDs `md01`–`md17`, 18 participants, 17 opponent clubs, nine known venues, eight null venues, scheduled status, and null scores. The import rerun result was `matched`.
- Authenticated provider exports from both views passed `npm run data:verify-eng008-provider`, including exact deep equality with the frozen static oracle.
- An authorized Police Tero member read 17 fixtures, one competition, and 30 players. The no-membership user and cross-club query read zero rows. Anonymous REST reads failed closed with HTTP 401.
- The database-backed conventional Node runtime passed Squad, Player Profile, Fixtures and its 17/9/8 filters, Calendar, Competitions, and Tactics formation/player-placement checks. Desktop and mobile layouts had no unexpected body overflow and emitted no browser console or page errors.

The database-backed snapshot is therefore the approved DEV direction for this slice. The static adapter remains the parity and rollback oracle, not the future source of truth.
