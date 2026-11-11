/**
 * Which matches the opposition report counts (11 Nov 2026, testers: "watch #22, 5 of 19 goals" — all five in the FA Cup,
 * three of them in an 8–0 against a lower-league side; in the league he had none). League matches by default; one
 * switch shows every competition. The choice is kept for the visit (summary and goals tab read the same one).
 * 12 Nov 2026 (owner: team summaries — form, when goals come and go, top scorers — count league matches by default):
 * the same switch now also drives Squad (players, our team, goals) and the opposition report's form; Home and the
 * team page, which have no switch, show league matches and say so.
 */
export type ReportScope = 'league' | 'all';

let scope: ReportScope = 'league';
const listeners = new Set<() => void>();

export const reportScope = () => scope;
export function setReportScope(next: ReportScope) {
  if (next === scope) return;
  scope = next;
  listeners.forEach(fn => fn());
}
export function onReportScope(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** The reports in scope: the club's league matches only (when its league is known), or every competition. */
export function inScope<R extends { tournament?: number | null }>(items: readonly R[], s: ReportScope, leagueId: number | null): R[] {
  return s === 'all' || leagueId === null ? [...items] : items.filter(r => r.tournament === leagueId);
}
