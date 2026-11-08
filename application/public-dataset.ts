/**
 * The official public dataset built by scripts/tl-sync (data/public/*.json).
 * Read-only presentation data with provider ids and source hashes; never a
 * canonical identity or a club workspace grant.
 */
import t2 from '../data/public/thaileague-226.json';

export type PublicStats = {
  appearances: number | null; starts: number | null; subIn: number | null; subOut: number | null; unusedSub: number | null;
  minutes: number | null; goals: number | null; assists: number | null; penaltyGoals: number | null; ownGoals: number | null;
  yellowCards: number | null; redCards: number | null; cleanSheets: number | null; goalsAgainst: number | null;
};
export type PublicPlayer = {
  /** Official person id; null for a player known only from official line-ups (past seasons). */
  providerPersonId: number | null; teamId: number; team: string | null; shirtNumber: number | null; name: string; nameTh: string | null;
  shirtName: string | null; position: 'GK' | 'DF' | 'MF' | 'FW' | null; nationality: string | null; nationalityCode: string | null;
  dateOfBirth: string | null; heightCm: number | null; photo: string | null; stats: PublicStats;
  /** Official registration facts (absent in older data files). quotaZone: S = ASEAN, A = AFC (Asian), F = other foreign. */
  weightKg?: number | null; quotaZone?: 'S' | 'A' | 'F' | null; ageGroup?: 'U21' | 'U23' | null; loanFromClubId?: number | null; manOfTheMatch?: number | null;
  /** One player across competitions and seasons (data/public/people-NN.json). */
  personKey?: string;
  /** This season for this club across every competition (league + cups); null where any competition is unknown. */
  seasonTotals?: Pick<PublicStats, 'appearances' | 'starts' | 'minutes' | 'goals' | 'assists' | 'yellowCards' | 'redCards'>;
  /** Tournament ids behind seasonTotals. */
  seasonCompetitions?: number[];
};
export type PublicMatch = {
  providerMatchId: number; tournament: number; /** League matchday number, or the cup round name. */ round: number | string; stage: string | null; date: string | null;
  kickoffAsDisplayed: string; home: string; away: string; homeTh: string | null; awayTh: string | null; homeTeamId: number; awayTeamId: number;
  homeScore: number | null; awayScore: number | null; homePenalties: number | null; awayPenalties: number | null;
  venue: string | null; venueTh: string | null; attendance: number | null;
  eventStatus?: 'FINISHED' | 'SCHEDULED' | 'CANCELLED'; officialReportApproved: boolean;
  sourceStatus: 'listed_result' | 'listed_fixture'; sourceUrl: string;
};
export type PublicStanding = {
  teamId: number; team: string | null; teamTh: string | null; /** Group or stage of the table (T3 regions, cup rounds). */ group?: string | null; groupTh?: string | null; rank: number | null; played: number | null; won: number | null;
  drawn: number | null; lost: number | null; goalsFor: number | null; goalsAgainst: number | null; goalDifference: number | null;
  points: number | null; form: ('W' | 'D' | 'L')[]; nextMatchId: number | null;
};
export type PublicTeam = { id: number; clubId: number | null; name: string; nameTh: string | null; logo: string | null };
export type PublicDataset = {
  schemaVersion: 1; generatedAt: string; season: { id: number; name: string | null }; tournament: number;
  competition?: { id: number; name: string | null; nameTh: string | null; kind?: 'T1' | 'T2' | 'T3' | 'cup' | 'U21'; seasonLabel?: string | null };
  sources: { file: string; sha256: string }[]; latestResultDate: string | null;
  teams: PublicTeam[]; matches: PublicMatch[]; standings: PublicStanding[];
  topScorers: { providerPersonId: number; name: string | null; nameTh: string | null; goals: number | null }[];
  squads: Record<string, PublicPlayer[]>; checks: { name: string; ok: boolean; detail: string }[];
  /** Assists the official data records against goals scored, counted before assists are hidden (withHonestAssists). */
  assistCoverage?: { recorded: number; goals: number; complete: boolean };
  /** Set when this is one zone of a league played in zones (application/league-zones.ts zoneDataset). */
  zone?: string;
};

/** Share of goals that must carry an official assist before assist counts are shown. */
export const ASSIST_COVERAGE_MIN = 0.5;
/**
 * The official data records assists for only a small share of goals (T2 2026/27: 20 for 172), so a player's 0 would
 * read as "no assists" when it means "not recorded". Below ASSIST_COVERAGE_MIN every player's assist count becomes
 * null (shown as "—"); the recorded and goal totals stay on `assistCoverage` for the note that explains why.
 */
export function withHonestAssists(d: PublicDataset): PublicDataset {
  if (d.assistCoverage) return d;
  const all = Object.values(d.squads ?? {}).flat();
  const goals = all.reduce((t, p) => t + (p.stats?.goals ?? 0), 0), recorded = all.reduce((t, p) => t + (p.stats?.assists ?? 0), 0);
  const complete = goals > 0 && recorded >= goals * ASSIST_COVERAGE_MIN;
  if (complete) return { ...d, assistCoverage: { recorded, goals, complete } };
  const squads = Object.fromEntries(Object.entries(d.squads ?? {}).map(([k, list]) => [k, list.map(p => ({
    ...p, stats: { ...p.stats, assists: null }, ...(p.seasonTotals ? { seasonTotals: { ...p.seasonTotals, assists: null } } : {}),
  }))]));
  return { ...d, squads, assistCoverage: { recorded, goals, complete } };
}

export const thaiLeague2 = withHonestAssists(t2 as unknown as PublicDataset);

export function publicTeamByName(name: string, dataset: PublicDataset = thaiLeague2): PublicTeam | null {
  return dataset.teams.find(t => t.name === name) ?? null;
}

export function publicSquad(clubName: string, dataset: PublicDataset = thaiLeague2): PublicPlayer[] | null {
  const team = publicTeamByName(clubName, dataset);
  return team ? dataset.squads[String(team.id)] ?? null : null;
}

/** League table rows in the classic order: rank, club, P, W, D, L, GF, GA, GD, Pts, form ("WDL…"). Unknown = null. */
export type StandingsRow = readonly [number | null, string, number | null, number | null, number | null, number | null,
  number | null, number | null, number | null, number | null, string];
export function standingsTable(dataset: PublicDataset = thaiLeague2): StandingsRow[] {
  return dataset.standings.filter(s => s.team).map(s => [s.rank, s.team!, s.played, s.won, s.drawn, s.lost,
    s.goalsFor, s.goalsAgainst, s.goalDifference, s.points, [...s.form].reverse().join('')] as const);
}
