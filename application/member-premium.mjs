/**
 * Membership (owner, 9 Nov 2026, dev only): which views are for members. Everything else stays free: Home, Squad,
 * calendar, results, the senior League & Stats tables, Player search, Transfers, About.
 *
 * Kept as one self-contained function (no outside names) because the root layout also inlines it as a tiny script
 * that hides a members-only page before it paints, until the page knows whether this visitor may see it.
 *
 * Returns the feature key, or null for a free view.
 */
export function premiumFeature(href) {
  var u = new URL(href || "/", "http://local.invalid");
  var path = u.pathname.replace(/\/+$/, "") || "/", hash = u.hash, q = u.searchParams;
  if (path === "/brief") return "brief";
  if (path === "/matchday") return "matchday";
  if (path === "/coaches") return "coaches";
  if (path === "/opponents" || (path === "/" && hash === "#opposition")) return "opposition";
  if (path === "/" && hash === "#competitions" && q.get("competition") === "u21") return "u21";
  if (path === "/" && hash === "#players" && (q.get("compare") || "").split(",").filter(Boolean).length >= 2) return "compare";
  return null;
}

/** The members-only features, in the order the plans page lists them (English UI strings; Thai in i18n-th.ts). */
export const PREMIUM_FEATURES = [
  { key: "opposition", label: "Opposition Report", note: "Form, goals, set pieces and key players of any opponent" },
  { key: "brief", label: "Match brief", note: "The one-page opponent brief to send as an image or PDF" },
  { key: "matchday", label: "Matchday mode", note: "The next match on one phone page" },
  { key: "compare", label: "Player comparison", note: "Two or three players side by side" },
  { key: "u21", label: "U-21 League", note: "Tables, results, young players and who gives them minutes" },
  { key: "coaches", label: "Coaches", note: "Every head coach, changes of coach and each coach's record" },
];

/** What stays free for everyone. */
export const FREE_FEATURES = ["League tables", "Fixtures and results", "Goal highlights", "Squads and player search", "Transfers"];
