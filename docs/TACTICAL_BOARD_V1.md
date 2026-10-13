# Tactical Board — local coaching workspace

Latest owner scope: the Tactics workspace now exposes **Line Up** and **Tactical Board** only. Set Piece is removed from this workspace; older references below describe historical implementation. Desktop approval comes before further mobile development. The reference remains tactical-board.com; matching its complete functionality is not claimed.

Purpose: explain movements and passing patterns from the current Tactics XI without changing the selection or master tactic. This is the shared-tool foundation described in Architecture §5.4, not another squad-selection module.

## Implemented

- Second tab after Line Up; initializes only when first opened, using the current selected players and shape.
- Independent board state survives tab switches. Load current XI explicitly replaces the board with confirmation and undo.
- Move players, add generic opponents and a ball, draw run arrows, dashed passes, zones and text.
- Pointer/touch interaction, keyboard arrow movement and Delete, Undo/Redo, full/half pitch and browser fullscreen.
- Desktop pitch fits the workspace; mobile uses portrait coordinates with readable upright labels and a wrapping toolbar.
- Save board downloads a JSON file; Open board validates the chosen local file before replacing a draft. Export PNG renders the current view without the selection halo.
- No automatic localStorage/sessionStorage persistence; no new server endpoints, database writes, permissions, or external-site data transmission.
- Existing read-only access disables editing. Internal coaching data is not presented as verified football facts.

## Explicit limits

This version saves files to the user's device, not the club server. Downloaded tactical files contain player names; users should store/share them appropriately. Unsaved changes trigger a navigation warning. Animation, multi-frame playback, server attachment and cross-device sync are not implemented. Partial XI remains partial; no players are invented to fill gaps. Half view hides the other half without deleting its objects.

## Verification

Extended `validation/eng010/tactics-founder-browser.test.mjs`: desktop 1440×768, 1366×768, 1920×1080, tablet 1024×900, phone 390×900; verifies initial XI, keyboard adjustment, undo/redo, opponent placement/deletion, line drawing, board download/reopen, PNG download, view switching, tab retention and no mutation of Tactics XI. Existing Set Piece, bench and permission checks remain in the same test.

Reference studied: https://tactical-board.com/th/big-football. UI implemented independently; no source/assets copied.

## UX refinement — 21 September

- Replaced mixed emoji/text icons with the existing Lucide icon family; compact, labelled desktop tool rail and touch-accessible narrow-screen rail.
- Consolidated CSS into one responsive layout. File actions use a menu; contextual editing remains over the pitch. Status no longer inherits a global toast layout.
- Selected text/opponent labels can be edited; run/pass endpoints and zone extents can be adjusted numerically. Non-player objects can be duplicated without creating duplicate XI identities.
- Escape returns to Move and closes contextual selection/file menus. Board download remains an explicitly local file, not server persistence.
- Browser regression covers endpoint editing and duplication/deletion alongside existing text edits, files, pitch input, selection isolation and responsive checks.
