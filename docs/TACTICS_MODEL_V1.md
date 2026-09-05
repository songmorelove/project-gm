# Master Tactics V1 — ENG-010

Status: Local implementation; provider approval and live validation pending.

## Scope and baseline

Master Tactics are reusable club-season coaching templates, classified as InternalData. Fixture Tactical Plans remain separate and deferred. No fixture, opponent, match-day or recommendation workflow is introduced.

The inspected ENG-009 screen had one browser key, `project-gm-master-tactic-v1`; a name; six formations; five phase shapes and slot maps; a shared XI of up to eleven players; bench selection; a last-edited timestamp; pointer drag and select-then-place; swaps; formation remapping; and bench/remaining moves. Coordinates were fixed by formation. There were no drawing, annotation, animation, Set Piece, multi-tactic selection, or cancel controls.

The six formation templates and all 66 slot coordinates were extracted unchanged into `application/tactic-shapes.ts`. Changing the formation retains the existing player-order remapping. Adding a player to the XI still places them into an empty slot in the other phases, matching the existing interaction rather than recommending a position.

## Canonical model

- `project_gm_tactics`: opaque server-generated TAC UUID identity; club and season; name; active/default flags; optimistic revision; InternalData; creator/updater identities and timestamps. Multiple active templates are allowed, with at most one default per club-season. A default must be active.
- `project_gm_tactic_roster`: canonical player references and ordered XI/bench selection. The roster is a coaching selection, not a canonical Squad-membership update.
- `project_gm_tactic_phases`: exactly BASE, IN_POSSESSION, OUT_OF_POSSESSION, POSSESSION_WON and POSSESSION_LOST, linked to scoped boards.
- `project_gm_tactical_boards`: shared domain object with its own identity, club-season scope, formation and PERCENT_TOP_LEFT coordinate system. Ownership is linked through the tactic phase, not encoded in component JSON.
- `project_gm_tactical_board_frames`: one index-zero frame per current board. Extra frames and animation are deferred.
- `project_gm_tactical_board_objects`: eleven PLAYER_MARKER slots per frame, with nullable canonical player assignment. These rows are the phase assignment model; a duplicate assignment table is deliberately avoided.
- `project_gm_tactic_slot_templates`: neutral versioned formation geometry (slot, role, coordinates and display order). Objects reference this geometry rather than copying fixed coordinates into each tactic.

Board contracts expose frames, marker type, slot, role, coordinates and player reference. No annotations or drawing features are added. SQL is relational; the read view assembles a JSON application snapshot only at the query boundary.

## Assignment and persistence rules

Each selected player must be a canonical member of the tactic club-season with one of the two existing explicit Current squad statuses. ENG-006 has no separate active boolean: this adapter recognizes only `Current squad — club confirmed` and `Current squad — public listing only`. A future membership lifecycle must extend this predicate explicitly; unknown statuses fail closed.

XI and bench are disjoint and contain no duplicate IDs. Every XI player occurs exactly once in each phase; no extra or duplicate slot is accepted. A tactical role need not match the player's factual position. No save updates player identity, positions, membership, contracts, Squad Depth, fixtures or competition data.

The application validates the command, then checks active members through an authorized port. The database RPC independently validates scope, permission, arrays, formation slots, player membership and revision. It commits roster, five phases and five boards atomically. A club-season advisory lock serializes default changes; stale saves fail with conflict. Changing default also increments the previous default's revision and stamps its updater.

The old localStorage key is neither read, migrated nor deleted. The browser holds only a draft. Save sends the expected revision to the same-origin API. A failed save retains the draft. Cancel restores the selected server snapshot with no write. Reload fetches persisted records. The only added controls are create/select, cancel, active/default and persistence feedback.

The initial database has zero tactics. The visible empty 4-3-3 draft is explicitly unsaved and is not a claim about Police Tero's tactics. Formation templates are UI geometry, not seeded real-club tactical data.

## Application boundary

`TacticsView → /api/tactics → MasterTacticsService → MasterTacticsRepository → MasterTacticsDatabaseAdapter → PostgreSQL`.

The existing Tactic draft shape remains compatible. MasterTactic adds stable identity, scope, audit, revision and board contracts. Provider names and row shapes remain in the database adapter. The direct `/tactics` route supports a least-privilege Tactics role without requiring Fixtures or Squad Depth access. The existing combined-role dashboard continues using its approved hash navigation.

## Local validation and limits

Focused Node tests exercise identities, scope, memberships, phase/formation/board contracts, duplicates, read/write authorization, reload, adapter headers and removal of browser storage authority.

`validation/eng010` has a separately pinned test-only PGlite and Playwright dependency lock. Its PostgreSQL test applies the existing ENG-006–009 migrations and ENG-010 in an in-memory database, uses synthetic identities with the actual authorization helper, and checks saves, RLS, revisions, default selection, rollback on rejected writes and canonical equality. This does not validate Supabase hosting, Auth delivery or PostgREST and does not substitute for the approved live provider proof.

The browser harness renders the existing product against a local synthetic endpoint. Provider-connected desktop/mobile checks subsequently passed through the conventional Node runtime; see TACTICS_AUTHORIZATION_ENG_010.md for the separate real Auth/session evidence.

Commands:

    npm ci --ignore-scripts --prefix validation/eng010
    npm test --prefix validation/eng010
    node --test validation/eng010/browser.test.mjs
    node --test --test-concurrency=1 tests/*.test.mjs

Browser tests use installed Edge on Windows by default, or ENG010_BROWSER_PATH for another Chromium binary. They do not download a browser or use real credentials.

## Rollback and deferred scope

`supabase/rollback/202609050002_eng010_master_tactics.rollback.sql` removes only ENG-010 objects and Tactics role assignments/catalogue entries. Saved tactics would be lost: export first and obtain separate destructive approval. A code rollback does not delete or restore provider data. The ENG-009 code has browser-local behavior and must not be treated as an automatic data migration back.

The approved provider migration has been applied once, with zero tactics seeded by migration. Provider validation subsequently saved one clearly named disposable synthetic DEV tactic, now revision 3, using existing identities. Cleanup needs separate approval. Production recovery and Node-version gates from ENG-005 remain unchanged.

The isolated authenticated.mjs runner is an explicitly approval-gated destructive credential-reset/validation utility, not part of normal tests or CI. It resets only the three listed synthetic identities and expects the existing tactic at revision 2, so do not rerun it after completed validation without a fresh reviewed plan. It consumes PROJECT_GM_SUPABASE_URL, PROJECT_GM_SUPABASE_SECRET_KEY and ENG010_PUBLIC_KEY only in the isolated process. Never put secret values in command arguments, logs or files. The admin credential is excluded from application/browser child environments. The official Supabase SDK is pinned in this test-only package, not added to product dependencies.

Deferred: Fixture Tactical Plans, opponents, automatic XI, recommendations, suitability scoring, match-day selection, Set Pieces, drawing/annotations/animation, Training, Scouting, events, player statistics, ingestion and production deployment.
