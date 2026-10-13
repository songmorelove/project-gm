# Coach-facing UI rules

Owner direction: 2026-09-25, updated 2026-10-07 for the [four-page presentation brief](design-drafts/PROJECT_GM_DESIGN_DRAFT.md). Supersedes conflicting presentation wording in older drafts, not factual accuracy or security requirements.

- Current presentation: **Squad, Tactics, Opposition Report, Matchday**; **Opposition Report** is the proposed English label replacing Team Report after the owner's draft 0.5 feedback. Details/Competitions are nested. Other modules are parked from navigation, not deleted.
- Approved direction **A**: professional light surfaces, clear names/numbers, restrained club accents, icons with labels. English first; notebook demonstration is primary. The owner supports the other pages' direction and wants incremental refinement; this is not blanket approval of detailed mockups or authorization to implement them.
- A main-club selector changes public viewing context across all four pages (Tero default). Opposition Report prepares for that club's opponent: default to its next scheduled fixture supported by available fixture evidence, and show the opponent's recent form, latest evidenced actual XI, available statistical leaders and evidenced captain. Identify the match/date of the XI; do not infer a permanent captain, predicted XI or unavailable statistics. This is not the main club's report or a generic club encyclopedia.
- Choosing another opponent is a separate, explicitly hypothetical preparation context and does not change the main club. Clearly distinguish **Next opponent** from **Selected opponent**; a manually selected club must not inherit the real next fixture's date, venue or competition. Changing the main club/season resolves its next opponent again, without retaining the previous club's opponent or fixture details.
- If no upcoming fixture is evidenced for the active main-club/season context, show **No upcoming fixture** and allow explicit opponent selection for hypothetical preparation. Do not fabricate a fixture or silently substitute the main club, a past opponent or an arbitrary team. While loading or after a lookup failure, use the matching neutral state rather than claiming no fixture exists. Public viewing and opponent selection do not grant access to another club's private workspace.
- Tactics and Board are interactive temporary experiments, not read-only illustrations; hide Save/Open/library and avoid durable writes in the demo. New sessions start from the latest evidenced XI; never present an experimental formation as an official one.

- One concise title. No slogans, repeated season headings or engineering breadcrumbs.
- No permanent source, verified, snapshot, classification, reconciliation or audit banners.
- Preserve provenance in records and documentation. Keep freshness available unobtrusively; never imply live updates.
- Short empty states, not ingestion-pipeline explanations.
- Match detail appears after selection. No default selected-match footer unrelated to the active round.
- Matchday and Competitions auto-fit without a visible zoom toolbar. No Club plans & training shortcut in that header (owner request). Existing training/tactics routes remain unchanged.
- Planned lineups are not official lineups. Unknown statistics are not zero.

## Review scope

Reviewed AGENTS.md, UX_PRODUCT_IA.md, FRONTEND_DATA_BOUNDARY.md, the master design draft and Matchday tracker. No project-local SKILL.md found outside dependencies; installed global skills were not modified.

Clarified the overly broad AGENTS instruction to display classifications in UI. FRONTEND_DATA_BOUNDARY already treats lineage as domain metadata, not decoration; retain this principle. Historical architecture/security/ingestion documents remain available, but do not require audit prose on coach screens. No files deleted and no authorization rules weakened.
