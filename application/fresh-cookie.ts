/**
 * A short cookie on the browser that just changed something on the players network: for the next minutes its pages check
 * for changes at once instead of once a minute (application/shared-reads.server.ts). It says nothing about the person.
 */
export const FRESH_COOKIE = "gm_fresh";
/** Longer than the minute between checks (CHECK_MS). */
export const FRESH_SECONDS = 120;
const CHANGES = ["/api/network/", "/api/seeking/", "/api/admin/network", "/api/admin/members", "/api/member/delete"];
export const changesSharedLists = (method: string, path: string) => method !== "GET" && method !== "HEAD" && CHANGES.some(p => path.startsWith(p));
