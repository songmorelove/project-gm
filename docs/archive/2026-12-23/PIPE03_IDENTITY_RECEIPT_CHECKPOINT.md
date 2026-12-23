# Identity publication reconciliation checkpoint

> Historical checkpoint. The later same-day publication committed 37 identities and reconciled successfully; current validation totals are 75 players / 45 performances. See [publication closeout](PIPE03_PUBLICATION_CLOSEOUT_2026-09-29.md). The uncommitted statements below describe this earlier checkpoint only.

2026-09-29. Publication remains incomplete; no new identities were committed.

Implemented `identity-batch-receipt.mjs` and the server-only database reader
`identity-batch-reconcile.server.mjs`. Receipts include exact field hashes for
players, source records, source policies, observations, fact evidence, and match
performances. They identify a historical report revision and its hash. An
existing report alone never establishes that its identity enrichment committed.

The reader uses one parameterized SELECT so all six collections share a statement
snapshot. Table identifiers are fixed in code. It distinguishes COMMITTED,
NOT_OBSERVED, PARTIAL_REVIEW_REQUIRED, and CONFLICT. It performs no writes and
does not automatically retry an import. Receipt hashes detect accidental changes;
they are not authentication signatures. Receipts must originate from trusted
publication code, not browser input.

Verification:

- 19 focused tests passed, including the existing enrichment writer tests.
- ESLint passed for both new modules and their tests.
- A read-only probe against validation used deliberately nonexistent probe IDs
  across all six collections and the existing match35 revision. Result:
  NOT_OBSERVED, observed 0 / total 6. This verifies real SQL execution, not a
  successful import or a real lost-connection recovery.
- No schema, RLS, production, UI, or database-data changes in this checkpoint.

Still required: build the frozen-manifest publication payload, integrate this
receipt into the atomic writer, test rollback and uncertain-commit handling,
perform a real validation dry-run, then publish and verify before expanding the
Profile bridge. Do not label PIPE03 complete on the basis of this checkpoint.
