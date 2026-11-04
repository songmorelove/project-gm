/**
 * Leagues played in regional zones (Thai League 3: six zones, then a national stage). Owner, 4 Nov 2026: "ลีค 3 ต้อง
 * แยกโซนออกจากกัน" — each zone is shown as its own league (table, results, stats, coaches), FM style, and the national
 * stage (the zone winners' and runners-up's groups and knockout ties) has its own view.
 *
 * Everything is read from the competition's own data: a zone is a standings group that is not a national-stage group,
 * and a zone's matches are the matches whose stage names that zone. Pure functions; results cached per dataset.
 */
import type { PublicDataset, PublicMatch, StandingsRow } from './public-dataset';

/** National-stage groups and rounds ("CHAMPIONS LEAGUE GROUP A", "CHAMPIONSHIP"), as opposed to regional zones. */
export const isNationalStage = (name: string | null | undefined) => /CHAMPION/i.test(name ?? '');
/** The order the league announces its zones in (north first); zones not listed keep the data's order after these. */
const ORDER = ['NORTH', 'CENTRAL', 'NORTHEAST', 'EAST', 'WEST', 'SOUTH'];
/** Short zone names for chips and table cells: [English, Thai]. Unknown zones fall back to the data's name. */
export const ZONE_SHORT: Record<string, [string, string]> = { NORTH: ['North', 'เหนือ'], NORTHEAST: ['Northeast', 'อีสาน'], EAST: ['East', 'ตะวันออก'], WEST: ['West', 'ตะวันตก'], CENTRAL: ['Central', 'กลาง'], SOUTH: ['South', 'ใต้'] };
export const zoneShort = (zone: string, locale: string) => ZONE_SHORT[zone]?.[locale === 'th' ? 1 : 0] ?? zone.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
/** Full English zone name ("Northeast"), the key the translation files use for the long Thai name. */
export const zoneName = (zone: string) => ZONE_SHORT[zone]?.[0] ?? zone.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

export type Zone = { id: string; teams: string[] };
const cache = new WeakMap<PublicDataset, Map<string, unknown>>();
function memo<T>(d: PublicDataset, key: string, make: () => T): T {
  let m = cache.get(d); if (!m) { m = new Map(); cache.set(d, m); }
  if (!m.has(key)) m.set(key, make());
  return m.get(key) as T;
}

/** The competition's regional zones (none for a single-table league or a cup). */
export function zonesOf(d: PublicDataset | null | undefined): Zone[] {
  if (!d) return [];
  return memo(d, 'zones', () => {
    const by = new Map<string, string[]>();
    for (const s of d.standings) { if (!s.group || !s.team || isNationalStage(s.group)) continue; const list = by.get(s.group) ?? []; list.push(s.team); by.set(s.group, list); }
    if (by.size < 2) return [];
    const ids = [...by.keys()].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
    return ids.map(id => ({ id, teams: by.get(id)! }));
  });
}
export const hasZones = (d: PublicDataset | null | undefined) => zonesOf(d).length > 1;
/** The zone a club plays in (null outside a zoned league). */
export function zoneOfClub(d: PublicDataset | null | undefined, club: string | null | undefined): string | null {
  if (!club) return null;
  const up = club.toUpperCase();
  return zonesOf(d).find(z => z.teams.some(t => t.toUpperCase() === up))?.id ?? null;
}
const zoneMatch = (m: PublicMatch, zone: Zone) => m.stage ? m.stage === zone.id : zone.teams.includes(m.home) && zone.teams.includes(m.away);

/**
 * One zone as a competition of its own: its teams, matches, table, scorers and squads. Every page that reads a
 * competition (totals, leaders, team stats, the table) then works unchanged on a single zone.
 */
export function zoneDataset(d: PublicDataset, zoneId: string): PublicDataset {
  return memo(d, 'zone|' + zoneId, () => {
    const zone = zonesOf(d).find(z => z.id === zoneId);
    if (!zone) return d;
    const names = new Set(zone.teams);
    const teams = d.teams.filter(t => names.has(t.name));
    const ids = new Set(teams.map(t => String(t.id)));
    const squads = Object.fromEntries(Object.entries(d.squads ?? {}).filter(([k]) => ids.has(k)));
    const people = new Set(Object.values(squads).flat().map(p => p.providerPersonId).filter(x => x !== null && x !== undefined));
    return {
      ...d, zone: zoneId, teams, squads,
      matches: d.matches.filter(m => zoneMatch(m, zone)),
      standings: d.standings.filter(s => s.group === zoneId),
      topScorers: d.topScorers.filter(s => people.has(s.providerPersonId)),
    };
  });
}

export type Leg = PublicMatch;
export type Tie = { a: string; b: string; legs: Leg[]; aggA: number | null; aggB: number | null; winner: string | null; decided: 'aggregate' | 'penalties' | null };
export type KnockoutRound = { round: string; ties: Tie[] };
export type NationalGroup = { group: string; rows: StandingsRow[] };
const played = (m: PublicMatch) => m.eventStatus === 'FINISHED' && m.homeScore !== null && m.awayScore !== null;
const ROUND_ORDER = (r: string) => /SEMI/i.test(r) ? 1 : /THIRD/i.test(r) ? 2 : /FINAL/i.test(r) ? 3 : 0;

/**
 * The national stage as recorded: its group tables and its knockout ties (two legs each, aggregate score; a level
 * aggregate goes to the penalties when the data has them, otherwise the winner stays unknown). Empty until played.
 */
export function nationalStage(d: PublicDataset | null | undefined): { groups: NationalGroup[]; rounds: KnockoutRound[] } {
  if (!d) return { groups: [], rounds: [] };
  return memo(d, 'national', () => {
    const groups = new Map<string, StandingsRow[]>();
    for (const s of d.standings) {
      if (!s.team || !isNationalStage(s.group)) continue;
      const rows = groups.get(s.group!) ?? [];
      rows.push([s.rank, s.team, s.played, s.won, s.drawn, s.lost, s.goalsFor, s.goalsAgainst, s.goalDifference, s.points, s.form.slice(0, 5).reverse().join('')] as const);
      groups.set(s.group!, rows);
    }
    const ko = d.matches.filter(m => isNationalStage(m.stage) && !/GROUP/i.test(m.stage ?? ''));
    const byRound = new Map<string, Map<string, Leg[]>>();
    for (const m of ko) {
      const round = String(m.round), pair = [m.home, m.away].sort().join('|');
      const r = byRound.get(round) ?? new Map<string, Leg[]>();
      r.set(pair, [...(r.get(pair) ?? []), m]); byRound.set(round, r);
    }
    const rounds: KnockoutRound[] = [...byRound.entries()].sort((a, b) => ROUND_ORDER(a[0]) - ROUND_ORDER(b[0])).map(([round, pairs]) => ({
      round,
      ties: [...pairs.values()].map(legs => {
        legs.sort((x, y) => (x.date ?? '').localeCompare(y.date ?? ''));
        const a = legs[0].home, b = legs[0].away, done = legs.every(played);
        const goals = (team: string) => legs.reduce((s, m) => s + (m.home === team ? m.homeScore ?? 0 : m.awayScore ?? 0), 0);
        const aggA = legs.some(played) ? goals(a) : null, aggB = legs.some(played) ? goals(b) : null;
        let winner: string | null = null, decided: Tie['decided'] = null;
        if (done && aggA !== null && aggB !== null) {
          if (aggA !== aggB) { winner = aggA > aggB ? a : b; decided = 'aggregate'; }
          else {
            const last = legs[legs.length - 1];
            if (last.homePenalties !== null && last.awayPenalties !== null && last.homePenalties !== last.awayPenalties) {
              winner = last.homePenalties > last.awayPenalties ? last.home : last.away; decided = 'penalties';
            }
          }
        }
        return { a, b, legs, aggA, aggB, winner, decided };
      }),
    }));
    return { groups: [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([group, rows]) => ({ group, rows: rows.sort((x, y) => (x[0] ?? 99) - (y[0] ?? 99)) })), rounds };
  });
}

export type ZoneRace = { zone: string; rows: StandingsRow[]; gap: number | null };
/** Each zone's top `places` now and the points the next club is behind the last of them ("if the season ended today"). */
export function zoneRace(d: PublicDataset | null | undefined, places = 2): ZoneRace[] {
  if (!d) return [];
  return zonesOf(d).map(z => {
    const rows = d.standings.filter(s => s.group === z.id && s.team).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
      .map(s => [s.rank, s.team!, s.played, s.won, s.drawn, s.lost, s.goalsFor, s.goalsAgainst, s.goalDifference, s.points, s.form.slice(0, 5).reverse().join('')] as const);
    const last = rows[places - 1], next = rows[places];
    const gap = last && next && typeof last[9] === 'number' && typeof next[9] === 'number' ? last[9] - next[9] : null;
    return { zone: z.id, rows: rows.slice(0, places + 1), gap };
  });
}
