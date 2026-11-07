/**
 * All official competitions of the selected season, held in one place for the pages.
 *
 * The provider (app/football-data.tsx) loads every competition file of the season from
 * data/public and calls setSeasonData; pages then read synchronously. Until that load the
 * store holds Thai League 2 2026/27 (bundled), so server render and tests keep working.
 */
import t2 from '../data/public/thaileague-226.json';
import { withHonestAssists, type PublicDataset, type PublicMatch, type PublicPlayer, type PublicTeam, type StandingsRow } from './public-dataset';
import clubIndex from '../data/public/clubs.json';

export type CompetitionKind = 'T1' | 'T2' | 'T3' | 'cup';
export type IndexEntry = {
  id: number; season: number; seasonLabel: string | null; kind: CompetitionKind | 'U21'; name: string | null; nameTh: string | null;
  file: string; lineupsFile: string | null; latestResultDate: string | null; matches: number; finished: number; teams: number; players: number;
};
export type SeasonData = { seasonLabel: string; competitions: PublicDataset[]; lineups: Record<string, unknown>[]; /** When the published data was built (index.json). */ generatedAt?: string | null };

const bundled = withHonestAssists(t2 as unknown as PublicDataset);
let state: SeasonData = { seasonLabel: '2026/27', competitions: [bundled], lineups: [] };
let version = 0;
const listeners = new Set<() => void>();

export function setSeasonData(next: SeasonData) { state = { ...next, competitions: next.competitions.map(withHonestAssists) }; version++; loadState = 'loaded'; cache.clear(); listeners.forEach(fn => fn()); }
/** 'pending' while only the bundled Thai League 2 file is present (no cups yet): pages that pick the
 *  next match wait, so they never show a league fixture ahead of an earlier cup tie. */
let loadState: 'pending' | 'loaded' | 'failed' = 'pending';
export const seasonLoadState = () => loadState;
export function markSeasonLoadFailed() { if (loadState === 'pending') { loadState = 'failed'; version++; listeners.forEach(fn => fn()); } }
export const seasonData = () => state;
export const dataVersion = () => version;
export function onSeasonData(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

const cache = new Map<string, unknown>();
function memo<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

const kindOf = (d: PublicDataset): CompetitionKind => {
  if (d.competition?.kind && d.competition.kind !== 'U21') return d.competition.kind;
  const name = d.competition?.name ?? '';
  return /CUP/i.test(name) ? 'cup' : /\bLEAGUE III\b|THAI LEAGUE 3/i.test(name) ? 'T3' : /\bLEAGUE II\b|^MUANG THAI LEAGUE/i.test(name) || d.tournament === 226 ? 'T2' : 'T1';
};
const ORDER: Record<CompetitionKind, number> = { T1: 1, T2: 2, T3: 3, cup: 4 };
export function competitions(): PublicDataset[] {
  return memo('competitions', () => [...state.competitions].sort((a, b) => ORDER[kindOf(a)] - ORDER[kindOf(b)] || a.tournament - b.tournament));
}
export const competitionKind = kindOf;
export const competitionById = (id: number) => competitions().find(d => d.tournament === id) ?? null;

/** Every match of the season across competitions (league + cups). */
export function allMatches(): PublicMatch[] {
  return memo('matches', () => competitions().flatMap(d => d.matches));
}
export function teamsByName(): Map<string, PublicTeam> {
  return memo('teams', () => { const m = new Map<string, PublicTeam>(); for (const d of competitions()) for (const t of d.teams) if (!m.has(t.name)) m.set(t.name, t); return m; });
}
// Clubs of other seasons (official team lists in data/public/clubs.json) keep their Thai names too (QC 30 Oct: last
// season's clubs showed in English in the Thai club picker).
const clubThai = new Map((clubIndex as { clubs: { name: string; nameTh: string | null }[] }).clubs.filter(c => c.nameTh).map(c => [c.name.toUpperCase(), c.nameTh as string]));
export function teamThai(name: string): string | null {
  return teamsByName().get(name)?.nameTh ?? clubThai.get(name.toUpperCase()) ?? null;
}
/** The league (T1/T2/T3) a club plays in this season, if any. */
export function leagueOf(club: string): PublicDataset | null {
  return competitions().find(d => kindOf(d) !== 'cup' && d.teams.some(t => t.name === club)) ?? null;
}
/** Squad with official season stats; the club's league registration first, then any cup squad. */
export function squadOf(club: string): PublicPlayer[] | null {
  return memo(`squad|${club}`, () => {
    for (const d of [...competitions()].sort((a, b) => Number(kindOf(a) === 'cup') - Number(kindOf(b) === 'cup'))) {
      const team = d.teams.find(t => t.name === club);
      const squad = team ? d.squads[String(team.id)] : undefined;
      if (squad?.length) return squad;
    }
    return null;
  });
}
export function clubNames(): string[] {
  return memo('clubs', () => [...teamsByName().keys()].sort((a, b) => a.localeCompare(b, 'en')));
}

/** Table rows (rank, club, P, W, D, L, GF, GA, GD, Pts, form) for one competition, by group.
 *  The provider lists form newest first; we show the last five oldest → newest (latest on the right, owner 21 Oct). */
export function standingsGroups(d: PublicDataset): { group: string | null; groupTh: string | null; rows: StandingsRow[] }[] {
  const groups = new Map<string, { group: string | null; groupTh: string | null; rows: StandingsRow[] }>();
  for (const s of d.standings) {
    if (!s.team) continue;
    const key = s.group ?? '';
    const g = groups.get(key) ?? { group: s.group ?? null, groupTh: s.groupTh ?? null, rows: [] };
    g.rows.push([s.rank, s.team, s.played, s.won, s.drawn, s.lost, s.goalsFor, s.goalsAgainst, s.goalDifference, s.points, s.form.slice(0, 5).reverse().join('')] as const);
    groups.set(key, g);
  }
  return [...groups.values()];
}

/** Short, language-neutral competition key for tags: 'Thai League 1', 'FA Cup', 'League Cup'... */
export function competitionShort(d: PublicDataset | null): string {
  if (!d) return '';
  const k = kindOf(d);
  if (k !== 'cup') return `Thai League ${k.slice(1)}`;
  return /FA CUP/i.test(d.competition?.name ?? '') ? 'FA Cup' : 'League Cup';
}
