# Coaching plan library — implementation and QC

Status: **Core save/reload workflow passed in the authenticated browser. Extended acceptance remains below. Validation only.**

## Scope

- Validation database only: `project-gm-validation`. No production deployment.
- Planner: named internal formation depth plans, save/open/new/copy, revision conflict protection.
- Line Up: restored access to saved server plans; new/copy/reopen/refresh; explicit import of first choices from a saved Planner.
- Tactical Board: club storage, device JSON backups retained, new/copy/open/reopen. Saves objects, names, coordinates, pitch half view and optional Line Up source/revision.
- Copies are intentional: changing Planner does not silently change Line Up; changing Line Up does not silently overwrite an annotated board. Use Load current XI explicitly.
- Repeated first choices in Planner leave subsequent Line Up positions empty. Bench is selected explicitly, up to the existing provisional 9-player UI limit.
- Unsaved changes warn before document navigation and replacement. Failed writes retain draft. Existing facts and player positions are untouched.

## Bug found during real use

Initial Planner save was rejected because Next's internal request URL differed from browser origin `http://127.0.0.1:3000`. Coaching document and master-tactic writes now use the existing exact configured-origin validator, not incoming proxy headers. Existing origin security tests pass.

## Verified

- Browser: created `QC · Early cross depth · 24 Sep`, filled all 11 first choices plus Chawin as GK backup (12 players); saved r1; reloaded and confirmed restored formation/players and Saved r1.
- TypeScript conventional config passes.
- `npx vinext build` passes (no deployment).
- `node --test --test-concurrency=1 tests/coaching-documents.test.mjs tests/eng010-master-tactics.test.mjs tests/eng019-origin.test.mjs`: 20/20 pass.
- Live database transaction tests: revision increment, stale update affects zero rows, unknown player rejected, immutable scope, unauthorized read denied. Transaction rolled back; r1 test plan unchanged.
- Live board transaction: pass endpoints and half view round trip, out-of-bounds coordinates rejected, unauthorized insert and anonymous read denied; rolled back.
- RLS enabled, explicit read/insert/update policies by existing club permission; no delete grant; insert/update column grants prevent scope/audit mutation; trigger is SECURITY INVOKER with empty search_path.

## Authenticated browser follow-up

- Imported saved Planner first choices into `QC · Early cross depth · 24 Sep · Line Up`, selected 9 substitutes, saved r1 and fully reloaded. All 11 starters and S1–S9 restored.
- Created `QC · Early cross to far post`: 11 players, one early-cross pass, three CB/CM/CAM run arrows and one coaching annotation. Saved r1, fully reloaded and verified all objects and source Line Up r1 returned.
- Board edits left the saved Line Up unchanged.
- New board starts empty; Load current XI explicitly inserts 11 players.
- Save a copy created `QC · Early cross · copy check` r1 independently; original remained r1 and could be reopened.
- Dirty replacement now uses an accessible in-page confirmation instead of native confirm. Keep editing retained the draft; Continue restored the saved board and cleared undo history. Native before-unload protection remains for browser navigation.
- Board menu visually inspected on desktop and 1180×820 iPad landscape; menu and pitch stayed within the viewport. Temporary viewport override reset.
- TypeScript and vinext build passed after confirmation changes. A subsequent message-only cleanup removed misleading "Opened from club storage" text on new boards.

## Extended checks not claimed as passed

- Two-tab stale revision interaction in the browser (database stale-write denial already verified).
- Separate New/copy interaction walkthrough on Planner and Line Up; shared library board copy was exercised.
- All viewport sizes and full-site regression are outside this acceptance result.
- Original test tab hit a native-confirm automation limitation before the in-page fix; a separate authenticated tab was used for follow-up. No authentication bypass.

## Existing database advisory notices (outside this change)

No advisory identified the new coaching table or trigger. Existing notices remain on older functions and ingestion tables; this is not a clean security audit for the whole project.

- [SECURITY DEFINER executable grants](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable): existing `rls_auto_enable`, plus authenticated legacy RPCs; review separately, do not revoke blindly.
- [RLS without policy](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy): seven existing ingestion/provenance tables (may intentionally deny clients).
- [Leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection): existing auth setting disabled; not changed.

Supabase skill informed the RLS/grants/validation checks. Reference: [RLS documentation](https://supabase.com/docs/guides/database/postgres/row-level-security).
