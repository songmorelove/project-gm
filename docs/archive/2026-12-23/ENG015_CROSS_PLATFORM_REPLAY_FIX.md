# ENG-015 post-merge cross-platform replay correction

Date: 2026-09-10. Parent merge: 2b2a50db6f524f5814a7911319d87f9603472b63.
No provider mutation, migration, rollback, ledger repair, publication or ENG-016 work.

## Root cause and scope

Windows core.autocrlf converted SQL working files to CRLF. The PT409 migration compares an LF-normalized stored function with its verbatim expected-body literal. A CRLF literal therefore fails the guard despite identical SQL content. The hosted LF execution was unaffected.

.gitattributes now declares text eol=lf for /supabase/migrations/*.sql and /supabase/rollback/*.sql. This governs the actual CLI input files, not only a harness. Existing working copies were mechanically refreshed from CRLF to LF after verifying each resulting byte sequence equalled its tracked blob. No SQL content/version/filename changed; no new migration is needed.

Git can initially report stat/attribute changes after refreshing working files. Every SQL file was compared byte-for-byte with HEAD before index refresh; migration content diffs remain empty. No new migration blob is committed.

## Applied migration immutability

Approved commit: e16431e413d1146504d192bb7e7f9635b9bf42c0.
Working-file Git hashes equal approved blob IDs:
- 20260909152338_eng015_opponent_intelligence.sql: 8acbfb7aeed23730b110d393f46492732481df16
- 20260910011421_eng015_opponent_conflict_pt409.sql: 2952fcc4db4a3ddb577b9323383c716e3250dc7b

Read-only hosted ledger body comparison matched all 28 base and 4 corrective statements exactly after LF normalization, ignoring only outer comments/whitespace and statement separators. No function-body text normalization beyond line endings was used.
Hosted save RPC MD5 remains 6e9f63095a30f5be26e37d5f3ec7bca8.

## Regression coverage

Migration discovery checks all forward/rollback SQL for CRLF before CLI/replay, verifies Git text/eol attributes, and compares both ENG015 files byte-for-byte with the approved commit. Real Git checkout filters are exercised with core.autocrlf=true and false; both return approved LF bytes.

The full PostgreSQL chain executes actual unnormalized working files. The new ENG015 negative test introduces an unexpected function-body comment only in disposable local PostgreSQL and confirms the corrective guard refuses it. The reviewed body is restored locally, then the unchanged migration succeeds. All three PT409 conflict paths, atomicity and authorization remain covered. Rollbacks remain excluded from forward discovery.

## Final results

- PostgreSQL 8/8 PASS, including ENG014 full-chain and ENG015 replay.
- Node 83/83 PASS; focused migration discovery 3/3 PASS.
- Browser desktop/mobile 4/4 PASS.
- Python 3/3 PASS.
- Vinext and conventional Next.js production builds PASS.
- TypeScript and full lint PASS; changed tests lint rechecked.
- ENG006–015 canonical, parity, authorization, snapshot, revision and isolation regressions PASS.
- Credential scan of correction files and client bundles: zero matches.

The first new guard-test attempt had a JavaScript replacement-string dollar escaping error, fixed by a replacement callback. It was confined to the new local test; the final 8/8 replay result includes the corrected negative test.

## Read-only hosted baseline

Exactly 17 aligned ledger versions, each ENG015 version once. Knowledge/report/temporary assignments remain 0/0/0. All 48 canonical/protected data-table fingerprints and identity/membership/assignment fingerprints match the approved cleanup baseline.

Players 30, positions 30, unknown positions 2, Matches 17. ENG008 frozen hash unchanged (9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607).
ENG013 103/102/1; seven ENG014 foundation tables empty. No new hosted synthetic content or Auth action.

## Delivery

One narrow follow-up commit on main preserves the existing merge and approved implementation history. Main is not pushed; Product Owner publication review is required.
