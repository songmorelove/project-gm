# PIPE-03 — History identity and completeness guard

**Superseded for current UI/API status:** [Authenticated QC and pagination](PIPE03_HISTORY_PAGINATION_QC.md). The 100-row fail-closed limit and pending-login statements below record the earlier checkpoint, not the current implementation.

29 September 2026 · continuation after the 75-player / 45-performance publication. No new database writes, schema/RLS changes or deployment in this checkpoint.

## Implemented

- API selects the stored source reference and revision, checks them against the report edition/match number and performance payload, and rejects duplicate current-match entries or mismatched revisions.
- Profile rows use source-reference/revision keys rather than date. Two matches on the same date remain distinct; a rescheduled date does not become an invented match identity.
- Provider request has deterministic reference/revision ordering. Validated response is displayed newest date first, with a stable reference tie-breaker.
- Requests 101 rows and exact count, accepts only a complete response of at most 100. Missing/inconsistent Content-Range, provider truncation and more than 100 rows return the neutral unavailable state instead of silently presenting partial history as complete.
- The component rejects duplicate references and invalid revision identities before rendering.

This is a **bounded correctness guard, not completed pagination**. Histories beyond 100 require the next pagination implementation; currently they fail closed. No claim of complete career/season history is made. The reviewed roster bridge still covers the one-match pilot, not the entire league.

The exact-count check follows [PostgREST pagination/count documentation](https://docs.postgrest.org/en/stable/references/api/pagination_count.html), including the possibility that a provider returns fewer rows than requested. Supabase changelog was checked; no extension, self-hosted gateway or Management Logs change was involved in this work.

## Verification

- Focused API/component tests: 12/12.
- Related identity/history/revision/enrichment suite: 33/33.
- Build: `npx vinext build` passed.
- Focused ESLint passed. Type-check still reports the same three existing Cloudflare ambient-type errors; no new errors from these changes.
- Browser fixture sweep: 84 selected profiles, 45 with history / 39 empty / zero unexpected states or console warnings/errors. Real component and CSS, fixture API only.
- Read-only validation audit: 45 selections, 22 starters / 10 used substitutes / 13 unused substitutes, 3 goals, all football facts equal reviewed projection; RLS and write denial unchanged.
- The previous 304-test full regression belongs to the preceding checkpoint. It was not rerun or relabelled as a new full-suite result here.

Real-user end-to-end QC remains pending at the blank login form. This checkpoint does not claim that an authenticated PostgREST request was exercised by the browser. Pagination and canonical fixture linkage remain next gates in [the draft](PIPE03_NEXT_FIXTURE_GATE_DRAFT.md).
