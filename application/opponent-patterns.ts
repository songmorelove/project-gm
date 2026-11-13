import type { MatchReport } from './match-report';

/**
 * Season patterns for one club, counted only from official match reports whose events were read
 * (line-up-only matches add to starts but not to goal timing). Pure counting: no estimates.
 */
export type GoalPeriod = { label: string; scored: number; conceded: number };
export type UsualStarter = { number: number; name: string; nameTh: string | null; position: string | null; starts: number };
export type OpponentPatterns = {
  eventMatches: number; lineupMatches: number; periods: GoalPeriod[];
  yellow: number; sentOff: number; usualStarters: UsualStarter[];
  /** First substitution of each match under the current head coach only (13 Nov 2026, tester round 4: Pattaya's
   *  "first change" mixed three coaches' matches under the new coach's name). The coach is the one on the latest team
   *  sheet; a sheet naming nobody counts. `firstSubOtherCoach` = matches left out because another coach was named. */
  firstSubMinutes: number[]; firstSubCoach: string | null; firstSubOtherCoach: number;
};

export const PERIODS = ['1–15', '16–30', '31–45+', '46–60', '61–75', '76–90+'] as const;
const minuteOf = (m: number | string) => typeof m === 'number' ? m : Number(String(m).split('+')[0]);
/** 45+2 belongs to the first half; 90+4 to the last period. */
export function periodIndex(minute: number | string): number {
  const m = minuteOf(minute);
  if (typeof minute === 'string' && minute.startsWith('45+')) return 2;
  return Math.min(5, Math.max(0, Math.ceil(m / 15) - 1));
}

export function opponentPatterns(club: string, reports: readonly MatchReport[], season: string): OpponentPatterns {
  const mine = reports.filter(r => r.season === season && (r.home === club || r.away === club));
  const norm = (n: string) => n.toUpperCase().replace(/\s+/g, ' ').trim();
  const coachOf = (r: MatchReport) => (r as MatchReport & { headCoaches?: Partial<Record<'home' | 'away', string | null>> }).headCoaches?.[r.home === club ? 'home' : 'away'] ?? null;
  const latestNamed = [...mine].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).find(r => coachOf(r));
  const coach = latestNamed ? coachOf(latestNamed) : null;
  let firstSubOtherCoach = 0;
  const periods: GoalPeriod[] = PERIODS.map(label => ({ label, scored: 0, conceded: 0 }));
  let yellow = 0, sentOff = 0, eventMatches = 0;
  const firstSubMinutes: number[] = [];
  const starts = new Map<number, UsualStarter>();
  for (const r of mine) {
    const side = r.home === club ? 'home' : 'away';
    for (const p of r.lineups[side]) {
      if (!p.starter) continue;
      // Shirt numbers are fixed per season in Thai League squads, so they identify the player.
      const row = starts.get(p.number) ?? { number: p.number, name: p.name, nameTh: p.nameTh ?? null, position: p.position, starts: 0 };
      row.starts++; starts.set(p.number, row);
    }
    if (r.eventsAvailable === false) continue;
    eventMatches++;
    for (const e of r.events) {
      const credit = e.type === 'own_goal' ? (e.side === 'home' ? 'away' : 'home') : e.side;
      if (['goal', 'penalty_goal', 'own_goal'].includes(e.type)) periods[periodIndex(e.minute)][credit === side ? 'scored' : 'conceded']++;
      if (e.side !== side) continue;
      if (e.type === 'yellow') yellow++;
      if (e.type === 'second_yellow' || e.type === 'red_card') sentOff++;
    }
    const named = coachOf(r);
    if (coach && named && norm(named) !== norm(coach)) { firstSubOtherCoach++; continue; }
    const firstSub = r.events.find(e => e.side === side && e.type === 'substitution');
    if (firstSub) firstSubMinutes.push(minuteOf(firstSub.minute));
  }
  const usualStarters = [...starts.values()].sort((a, b) => b.starts - a.starts || a.number - b.number).slice(0, 11);
  return { eventMatches, lineupMatches: mine.length, periods, yellow, sentOff, firstSubMinutes, firstSubCoach: coach, firstSubOtherCoach, usualStarters };
}

type Translate = (key: string, values?: Record<string, string | number>) => string;
/** "Their first change usually comes around 58′" — with the number of matches when earlier coaches' matches were left out. */
export function firstChangeLine(p: Pick<OpponentPatterns, 'firstSubMinutes' | 'firstSubOtherCoach'>, t: Translate): string | null {
  const m = averageMinute(p.firstSubMinutes);
  if (m === null) return null;
  return p.firstSubOtherCoach > 0
    ? t('Under the current head coach ({n} matches), their first change usually comes around {m}′.', { n: p.firstSubMinutes.length, m })
    : t('Their first change usually comes around {m}′.', { m });
}

/** Rounded mean. The first change is said as the average minute everywhere (QC 4–5 Nov: the briefing said the median,
 *  46′, beside the substitution habits' and the match brief's average, 51′, for the same club). */
export function averageMinute(values: number[]): number | null {
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
}
export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2);
}
