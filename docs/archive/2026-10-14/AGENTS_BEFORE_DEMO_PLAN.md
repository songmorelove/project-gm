# Project GM Engineering Rules

These rules apply to the entire repository.

## Documentation reading order

- Start with `docs/README.md`, then `docs/PROJECT_PM_ROADMAP.md`. Use `docs/DEVELOPMENT.md` for local tooling and only the relevant guide section, acceptance record or evidence for the task; the full illustrated guide/catalog is not mandatory reading each turn.
- Use `docs/DOCUMENT_CATALOG.md` to find historical evidence and technical references. Historical checkpoints, candidate snapshots and drafts are not fresh instructions or current completion claims.
- Update the existing roadmap for current status; do not append competing “latest” checkpoints or create repetitive handoff documents. Preserve dated evidence and safety/authorization boundaries.

## Product and engineering constraints

- `docs/PROJECT_GM_ARCHITECTURE_V1.md` is the locked product scope and canonical architecture.
- Do not add modules outside the locked architecture.
- Do not fabricate football data.
- Preserve source lineage for every public or verified football fact.
- Distinguish Public Fact, Verified Fact, Internal Data, and Analysis in data models. Clarify in UI only when confusion affects a decision (for example planned versus actual lineup); do not repeat source/classification badges across everyday screens.
- Coach-facing UI: one concise title, compact controls, football information first. Preserve provenance in metadata/docs, not permanent banners or technical footers. Missing data uses a short neutral empty state.
- Current presentation direction: `docs/COACH_FACING_UI_RULES.md`. Historical audits and older drafts are not new UI requirements.
- Preserve the approved UI, including subsequent owner-approved changes. Production v14 is the historical baseline, not an instruction to revert those approved changes; new visible changes still require task authorization.
- Prefer incremental changes over broad rewrites.
- Run the appropriate build, automated tests, and focused interaction checks before completing engineering work.
- Do not perform a production deployment unless explicitly authorized by the Product Owner.
- Do not introduce external data ingestion without explicit approval for each source.

For Markdown-only work, run `node scripts/check-docs.mjs` and review factual scope; an application build is not required unless runtime code also changes. The checker verifies document structure/links, not football accuracy or release readiness.

