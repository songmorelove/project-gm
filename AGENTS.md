# Project GM Engineering Rules

These rules apply to the entire repository.

- `docs/PROJECT_GM_ARCHITECTURE_V1.md` is the locked product scope and canonical architecture.
- Do not add modules outside the locked architecture.
- Do not fabricate football data.
- Preserve source lineage for every public or verified football fact.
- Distinguish Public Fact, Verified Fact, Internal Data, and Analysis in data models and UI.
- Preserve the approved production v14 UI unless a ticket explicitly authorizes a visible change.
- Prefer incremental changes over broad rewrites.
- Run the appropriate build, automated tests, and focused interaction checks before completing engineering work.
- Do not perform a production deployment unless explicitly authorized by the Product Owner.
- Do not introduce external data ingestion without explicit approval for each source.

