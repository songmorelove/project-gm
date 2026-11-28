#!/usr/bin/env node
/**
 * thailand-sync — the Thailand national teams (owner, 28 Nov 2026: "ขอหน้าทีมชาติไทยทีครับ … ตารางแข่ง ผลการแข่งขัน
 * ล่าสุด อันดับต่างๆถ้าแข่งอยู่ … รายชื่อชุดทีมชาติล่าสุด", before the 1 Dec launch).
 *
 * Sources, read-only HTTP GETs with no credentials:
 *  - FIFA's match calendar for the senior men's team (api.fifa.com/api/v3/calendar/matches, team 43839) and, for each
 *    played match it lists, FIFA's match centre (api.fifa.com/api/v3/live/football/…): scorers, line-ups, substitutes.
 *  - FIFA's world ranking: the last official ranking (inside.fifa.com/api/ranking-overview) and the matches of the
 *    current ranking window with each team's points after them (…/live-world-ranking/get-match-window-matches). The
 *    current table is the official one with those points, the way FIFA's own ranking page shows it. The window also
 *    lists matches the calendar leaves out (the King's Cup).
 *  - The AFC's fixtures and standings JSON (as scripts/asia-sync reads them) for the AFC Asian Cup 2027 and the AFC U23
 *    Asian Cup 2026; the AFC marks postponed matches, which the FIFA calendar still lists on their old dates.
 *  - data/thailand/squads.json: the latest squad as the Football Association of Thailand announced it (typed in by
 *    hand from the announcement, with its date and the report it was read from).
 * If one source fails, that part keeps its last good copy; the file is rewritten only when something changed.
 *
 * Output (committed): data/public/thailand.json
 * Usage: node scripts/thailand-sync/sync.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const UA = 'Mozilla/5.0 (compatible; ProjectGM-DataSync/1.0; read-only)';
export const FIFA_TEAM = '43839';
/** The years the calendar is read for (one request per year: FIFA answers nothing for longer spans). */
export const YEARS = ['2025-07-01/2025-12-31', '2026-01-01/2026-12-31', '2027-01-01/2027-12-31', '2028-01-01/2028-06-30'];

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, { tries = 3, fetchImpl = fetch } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetchImpl(url, { headers: { accept: 'application/json', 'user-agent': UA }, signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (error) {
      if (attempt >= tries) throw new Error(`${url.split('?')[0]}: ${error.message}`);
      await sleep(1500 * attempt);
    }
  }
}

const pad = n => String(n).padStart(2, '0');
/** A UTC instant as the Bangkok date and time (Thailand has no daylight saving: UTC+7). */
export function bangkok(isoUtc) {
  const t = Date.parse(isoUtc);
  if (Number.isNaN(t)) return { date: null, time: null };
  const d = new Date(t + 7 * 3600e3);
  return { date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` };
}
const num = v => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const en = v => (Array.isArray(v) ? v.find(x => /^en/i.test(x?.Locale ?? ''))?.Description ?? v[0]?.Description : v) ?? null;
const clean = s => (s === null || s === undefined ? null : String(s).replace(/\s+/g, ' ').trim() || null);
/** "Patiwat KHAMMAI" → "Patiwat Khammai" (FIFA writes family names in capitals). */
export function personCase(name) {
  return clean(name)?.split(' ').map(w => (/^[A-Z][A-Z'-]+$/.test(w) ? w.split('-').map(p => p.charAt(0) + p.slice(1).toLowerCase()).join('-') : w)).join(' ') ?? null;
}
const nameKey = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]+/g, ' ').trim();

/* ---------- competitions ---------- */

/** One name per competition for the page, from FIFA's competition and season names (or the AFC's code). */
export function competitionOf(competitionName, seasonName, date) {
  const c = String(competitionName ?? ''), s = String(seasonName ?? '');
  const year = (/(20\d\d)/.exec(s) ?? /(20\d\d)/.exec(date ?? '') ?? [])[1] ?? '';
  if (/asian (nations )?cup/i.test(s) && /prel|qualif/i.test(s + c)) return { id: `asian-cup-${year}-q`, name: `AFC Asian Cup ${year} qualifiers`, short: 'Asian Cup Q' };
  if (/u-?23/i.test(c + s)) return { id: `u23-asian-cup-${year}`, name: `AFC U23 Asian Cup ${year}`, short: 'U23 Asian Cup' };
  if (/asian cup/i.test(c + s)) return { id: `asian-cup-${year}`, name: `AFC Asian Cup ${year}`, short: 'Asian Cup' };
  if (/fifa asean cup/i.test(c + s)) return { id: `fifa-asean-cup-${year}`, name: `FIFA ASEAN Cup ${year}`, short: 'FIFA ASEAN Cup' };
  if (/asean (championship|hyundai|mitsubishi)/i.test(c + s)) return { id: `asean-championship-${year}`, name: `ASEAN Championship ${year}`, short: 'ASEAN Championship' };
  if (/king'?s cup/i.test(c + s)) return { id: `kings-cup-${year}`, name: `King's Cup ${year}`, short: "King's Cup" };
  if (/friendl/i.test(c + s)) return { id: `friendlies-${year}`, name: 'International friendlies', short: 'Friendly' };
  return { id: `${nameKey(c || s).toLowerCase().replace(/ /g, '-')}-${year}`, name: clean(s || c) ?? 'Match', short: clean(c || s) ?? 'Match' };
}

/* ---------- FIFA calendar and match centre ---------- */

const side = (t, fallbackName) => ({ name: clean(en(t?.TeamName) ?? t?.ShortClubName ?? fallbackName), code: clean(t?.IdCountry ?? t?.Abbreviation) });
/** A match of FIFA's calendar (or of the ranking window, which has the same shape with fewer fields). */
export function fifaMatch(x) {
  const at = bangkok(x.Date);
  const comp = competitionOf(en(x.CompetitionName), en(x.SeasonName), at.date);
  const played = x.MatchStatus === 0 && num(x.HomeTeamScore) !== null && num(x.AwayTeamScore) !== null;
  const hp = num(x.HomeTeamPenaltyScore), ap = num(x.AwayTeamPenaltyScore);
  // The calendar has no kick-off time for some fixtures (00:00 UTC): a date only.
  const noTime = /T00:00:00/.test(x.Date ?? '') && !played;
  return {
    id: clean(x.IdMatch) ?? `w-${at.date}-${side(x.Home).code}-${side(x.Away).code}`,
    source: 'fifa',
    ref: x.IdMatch ? { competition: x.IdCompetition, season: x.IdSeason, stage: x.IdStage, match: x.IdMatch } : null,
    competition: comp.id, competitionName: comp.name,
    stage: clean(en(x.StageName)), group: clean(en(x.GroupName)),
    date: at.date, time: noTime ? null : at.time,
    venue: clean(en(x.Stadium?.Name)), city: clean(en(x.Stadium?.CityName)),
    home: side(x.Home ?? x.HomeTeam), away: side(x.Away ?? x.AwayTeam),
    status: played ? 'played' : 'scheduled',
    score: played ? [num(x.HomeTeamScore), num(x.AwayTeamScore)] : null,
    penalties: played && (hp || ap) ? [hp, ap] : null,
    goals: [], lineup: null,
  };
}

/** Scorers and Thailand's line-up from FIFA's match centre. Own goals are the other side's players. */
export function matchDetail(live, thaiSide) {
  const teams = { home: live?.HomeTeam, away: live?.AwayTeam };
  const people = new Map();
  for (const s of ['home', 'away']) for (const p of teams[s]?.Players ?? []) people.set(String(p.IdPlayer), { side: s, name: personCase(en(p.PlayerName) ?? en(p.ShortName)) });
  const goals = [];
  // Period 11 is the shoot-out: those kicks are not goals of the match (the penalties score says how it went).
  for (const s of ['home', 'away']) for (const g of teams[s]?.Goals ?? []) {
    if (g.Period === 11) continue;
    const who = people.get(String(g.IdPlayer));
    goals.push({ minute: clean(g.Minute), player: who?.name ?? null, side: s, ownGoal: !!who && who.side !== s });
  }
  goals.sort((a, b) => (parseInt(a.minute, 10) || 0) - (parseInt(b.minute, 10) || 0));
  const t = teams[thaiSide];
  let lineup = null;
  // Some match centres list one player only: a line-up counts when it has the whole starting eleven.
  if ((t?.Players ?? []).filter(p => p.Status === 1).length >= 11) {
    const on = new Set((t.Substitutions ?? []).map(s => String(s.IdPlayerOn)));
    const row = p => ({ id: String(p.IdPlayer), name: personCase(en(p.PlayerName) ?? en(p.ShortName)), number: num(p.ShirtNumber), position: num(p.Position), captain: !!p.Captain });
    lineup = {
      starters: t.Players.filter(p => p.Status === 1).map(row),
      cameOn: t.Players.filter(p => p.Status === 2 && on.has(String(p.IdPlayer))).map(row),
      bench: t.Players.filter(p => p.Status === 2 && !on.has(String(p.IdPlayer))).map(row),
      coach: personCase(en(t.Coaches?.find(c => c.Role === 0)?.Name ?? t.Coaches?.[0]?.Name)),
    };
  }
  // Scorers only when they add up to the score (some match centres list none, or only some).
  const score = [num(live?.HomeTeam?.Score), num(live?.AwayTeam?.Score)];
  return { goals: goalsAddUp(goals, score) ? goals : [], lineup };
}
/** Scorers that add up to the score, side by side. */
export const goalsAddUp = (goals, score) => Array.isArray(score) && score.every(v => Number.isInteger(v))
  && goals.filter(g => g.side === 'home').length === score[0] && goals.filter(g => g.side === 'away').length === score[1];

/* ---------- FIFA ranking ---------- */

/**
 * The current ranking as FIFA's ranking page shows it: every team's points after its last match of the current window,
 * else its points in the last official ranking, highest first. Also the rank among AFC members.
 */
export function currentRanking(official, windowMatches, teamId = FIFA_TEAM) {
  const base = (official?.rankings ?? []).map(x => ({ id: String(x.rankingItem?.idTeam), code: x.rankingItem?.countryCode ?? null,
    points: num(x.rankingItem?.totalPoints), rank: num(x.rankingItem?.rank), confederation: x.tag?.id ?? null })).filter(x => x.id && x.points !== null);
  if (!base.length) return null;
  const latest = new Map();
  for (const [id, v] of Object.entries(windowMatches?.matches ?? {})) for (const x of v?.MatchesList ?? []) {
    const p = x.TeamAId === id ? num(x.TeamAPoints) : x.TeamBId === id ? num(x.TeamBPoints) : null;
    if (p === null) continue;
    const cur = latest.get(id);
    if (!cur || String(x.Date) > cur.date) latest.set(id, { date: String(x.Date), points: p });
  }
  const table = base.map(t => ({ ...t, current: latest.get(t.id)?.points ?? t.points })).sort((a, b) => b.current - a.current);
  const i = table.findIndex(t => t.id === teamId);
  if (i < 0) return null;
  const me = table[i];
  return {
    rank: i + 1, points: Math.round(me.current * 100) / 100,
    asiaRank: table.filter(t => t.confederation === 'AFC').findIndex(t => t.id === teamId) + 1 || null,
    official: { rank: me.rank, points: me.points, date: (official.rankings?.[0]?.lastUpdateDate ?? '').slice(0, 10) || null },
    teams: table.length,
  };
}

/* ---------- AFC ---------- */

export function afcFixture(x) {
  const kick = x.dateVenue ? bangkok(`${x.dateVenue}T${x.noTime || !x.timeVenueUTC ? '12:00:00' : x.timeVenueUTC}Z`) : { date: null, time: null };
  const played = x.status === 'played', r = x.result ?? {};
  const comp = competitionOf(x.competitionName ?? x.competition?.name ?? (x.__code === 'afc-u23-asian-cup' ? 'AFC U23 Asian Cup' : 'AFC Asian Cup'), x.__season, kick.date);
  const team = t => ({ name: clean(t?.name), code: clean(t?.teamCountryCode) });
  const home = team(x.homeTeam), away = team(x.awayTeam);
  const sideOf = id => (id === x.homeTeam?.id ? 'home' : id === x.awayTeam?.id ? 'away' : null);
  const pens = r.scoreByPeriods?.penalty;
  return {
    id: String(x.matchId), source: 'afc', ref: null,
    competition: comp.id, competitionName: comp.name,
    stage: clean(x.stage?.name), group: clean(typeof x.group === 'string' ? x.group : x.group?.name),
    date: kick.date, time: x.noTime ? null : kick.time,
    venue: clean(x.stadium?.name), city: null, home, away,
    status: played ? 'played' : x.status === 'postponed' ? 'postponed' : 'scheduled',
    score: played ? [num(r.homeGoals), num(r.awayGoals)] : null,
    penalties: played && num(pens?.home) !== null && num(pens?.away) !== null ? [num(pens.home), num(pens.away)] : null,
    goals: played ? (r.goals ?? []).map(g => ({ minute: g.timeMinSecAdvanced ?? null, player: clean(g.playerName), side: sideOf(g.teamId), ownGoal: !!g.ownGoal }))
      .filter(g => g.side) : [],
    lineup: null,
  };
}
export function afcTables(standings, compId) {
  return (standings?.data ?? []).map(g => ({
    competition: compId, stage: g.stageName ?? null, group: g.groupName ?? null,
    rows: (g.standings ?? []).map(s => ({ rank: num(s.rank), team: { name: clean(s.name), code: clean(s.teamCountryCode) },
      played: num(s.played), won: num(s.won), drawn: num(s.drawn), lost: num(s.lost), goalsFor: num(s.goalsFor), goalsAgainst: num(s.goalsAgainst),
      points: num(s.points) })).sort((a, b) => a.rank - b.rank),
  })).filter(t => /^group\s/i.test(t.group ?? '') && t.rows.some(r => r.team.code === 'THA'));
}
async function afc(code, season, opts) {
  const q = new URLSearchParams({ competitionCodes: code, season, dateFrom: '', dateTo: '', locale: 'en', source: 'opta', filterStages: '', excludeGroups: '', excludeStages: '' });
  const fixtures = await get(`https://www.the-afc.com/api/live/fixtures?${q}`, opts);
  const standings = await get(`https://api.the-afc.com/sportdb-connector/api/v1/standings?${new URLSearchParams({ competitionCode: code, locale: 'en', season, source: 'opta' })}`, opts);
  const all = (fixtures?.data ?? []).map(x => afcFixture({ ...x, __code: code, __season: season }));
  const compId = all[0]?.competition ?? null;
  const tables = afcTables(standings, compId);
  const groups = new Set(tables.map(t => t.group));
  return { matches: all.filter(m => m.home.code === 'THA' || m.away.code === 'THA' || (m.group && groups.has(m.group))), tables };
}

/* ---------- build ---------- */

const isThai = t => t?.code === 'THA';
const thaiSide = m => (isThai(m.home) ? 'home' : isThai(m.away) ? 'away' : null);
const sameDay = (a, b) => a.date === b.date && [a.home.code, a.away.code].sort().join() === [b.home.code, b.away.code].sort().join();
const order = (a, b) => `${a.date ?? '9999'} ${a.time ?? '99'}`.localeCompare(`${b.date ?? '9999'} ${b.time ?? '99'}`) || a.id.localeCompare(b.id);

/** Calendar first; a window match the calendar lacks is added; an AFC fixture replaces the calendar's copy of it
 *  (the AFC knows it is postponed). */
export function mergeMatches(calendar, windowList, afcList) {
  const out = [...calendar];
  for (const w of windowList) if (!out.some(m => sameDay(m, w) || (w.ref && m.id === w.id))) out.push(w);
  for (const a of afcList.filter(m => thaiSide(m))) {
    const i = out.findIndex(m => m.competition === a.competition && [m.home.code, m.away.code].sort().join() === [a.home.code, a.away.code].sort().join());
    if (i >= 0) out[i] = { ...a, ref: out[i].ref, goals: a.goals.length ? a.goals : out[i].goals, lineup: out[i].lineup }; else out.push(a);
  }
  return out.filter(m => thaiSide(m)).sort(order);
}

/**
 * Appearances (starters and players who came on), starts and goals of each name in the line-ups we have. Keyed by the
 * name: FIFA's match centre gives one player two ids (its own and Opta's) depending on the competition.
 */
export function playerTotals(matches) {
  const totals = new Map();
  for (const m of matches) {
    if (m.status !== 'played' || !m.lineup) continue;
    const s = thaiSide(m);
    const starters = new Set(m.lineup.starters.map(p => nameKey(p.name)));
    for (const p of [...m.lineup.starters, ...m.lineup.cameOn]) {
      const k = nameKey(p.name);
      const t = totals.get(k) ?? { name: p.name, apps: 0, starts: 0, goals: 0 };
      t.apps++; if (starters.has(k)) t.starts++;
      totals.set(k, t);
    }
    for (const g of m.goals) if (g.side === s && !g.ownGoal) { const t = totals.get(nameKey(g.player)); if (t) t.goals++; }
  }
  return totals;
}

/** The squad file with each player's line-up totals, under the names FIFA spells him with (squads.json fifaNames); a
 *  player FIFA's line-ups do not have gets no totals (null), never a guessed 0. */
export function squadWithTotals(squad, totals, matchesWithLineups) {
  if (!squad) return null;
  return { ...squad, lineupMatches: matchesWithLineups,
    players: (squad.players ?? []).map(p => {
      // His English name and FIFA's spellings of it, each counted once (as the page counts them).
      const found = [...new Set([p.en, ...(p.fifaNames ?? [])].map(nameKey))].map(k => totals.get(k)).filter(Boolean);
      const sum = k => found.reduce((s, t) => s + t[k], 0);
      return { ...p, apps: found.length ? sum('apps') : null, starts: found.length ? sum('starts') : null, goals: found.length ? sum('goals') : null };
    }) };
}

export function problems(team) {
  const p = [];
  if (!team.matches.length) p.push('no matches');
  for (const m of team.matches) {
    if (!m.date && m.status !== 'postponed') p.push(`${m.id}: no date`);
    if (m.status === 'played' && (m.score?.length !== 2 || m.score.some(v => !Number.isInteger(v) || v < 0))) p.push(`${m.id}: bad score`);
    if (!thaiSide(m)) p.push(`${m.id}: Thailand not in it`);
  }
  for (const t of team.tables ?? []) for (const r of t.rows)
    if (r.played !== r.won + r.drawn + r.lost || r.points !== r.won * 3 + r.drawn) p.push(`${t.group} ${r.team.name}: table row does not add up`);
  if (team.ranking && !(team.ranking.rank > 0 && team.ranking.points > 0)) p.push('bad ranking');
  return p;
}

async function senior(previous, opts, log) {
  const calendar = [];
  for (const span of YEARS) {
    const [from, to] = span.split('/');
    const res = await get(`https://api.fifa.com/api/v3/calendar/matches?from=${from}T00:00:00Z&to=${to}T23:59:59Z&idTeam=${FIFA_TEAM}&language=en&count=300`, opts);
    for (const x of res?.Results ?? []) calendar.push(fifaMatch(x));
  }
  let windowMatches = null, ranking = previous?.ranking ?? null, windowList = [];
  try {
    windowMatches = await get('https://inside.fifa.com/api/live-world-ranking/get-match-window-matches?locale=en&gender=1&rankingType=0', opts);
    windowList = (windowMatches?.matches?.[FIFA_TEAM]?.MatchesList ?? []).map(x => fifaMatch({ ...x, IdMatch: x.IdMatch || null }));
    const byCountry = await get('https://inside.fifa.com/api/rankings/by-country?gender=1&countryCode=THA&locale=en', opts);
    const schedule = [...(byCountry?.rankings ?? [])].sort((a, b) => String(b.PubDate).localeCompare(String(a.PubDate)))[0]?.IdSchedule;
    const official = schedule ? await get(`https://inside.fifa.com/api/ranking-overview?locale=en&dateId=${schedule}`, opts) : null;
    ranking = currentRanking(official, windowMatches) ?? ranking;
  } catch (error) { log(`! ranking: ${error.message} (kept the last good copy)`); }
  let afcCup = { matches: [], tables: previous?.tables ?? [] };
  try { afcCup = await afc('afc-asian-cup', '2027', opts); } catch (error) { log(`! AFC Asian Cup: ${error.message}`); }
  const matches = mergeMatches(calendar, windowList, afcCup.matches);
  // Match centre once per played match; a match already read keeps its details.
  const before = new Map((previous?.matches ?? []).map(m => [m.id, m]));
  for (const m of matches) {
    if (m.status !== 'played') continue;
    const old = before.get(m.id);
    // A match already read keeps its details while they still hold (the whole XI, scorers that add up to the score).
    if (old?.status === 'played' && (old.lineup?.starters?.length ?? 0) >= 11 && goalsAddUp(old.goals ?? [], m.score)) { m.goals = old.goals; m.lineup = old.lineup; continue; }
    if (!m.ref) continue;
    try {
      const live = await get(`https://api.fifa.com/api/v3/live/football/${m.ref.competition}/${m.ref.season}/${m.ref.stage}/${m.ref.match}?language=en`, { ...opts, tries: 2 });
      const d = matchDetail(live, thaiSide(m));
      m.goals = d.goals; m.lineup = d.lineup;
    } catch (error) { log(`  (no match centre for ${m.date} ${m.home.name}–${m.away.name}: ${error.message})`); }
  }
  for (const m of matches) delete m.ref;
  const coach = [...matches].reverse().find(m => m.lineup?.coach)?.lineup.coach ?? previous?.coach ?? null;
  return { matches, tables: afcCup.tables, ranking, coach };
}

async function u23(previous, opts) {
  const cup = await afc('afc-u23-asian-cup', '2026', opts);
  return { matches: cup.matches.filter(m => thaiSide(m)).sort(order), tables: cup.tables, ranking: null, coach: previous?.coach ?? null };
}

export async function run({ fetchImpl = fetch, now = new Date(), root = ROOT, log = console.log } = {}) {
  const file = join(root, 'data/public/thailand.json');
  const previous = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const squads = JSON.parse(readFileSync(join(root, 'data/thailand/squads.json'), 'utf8'));
  const opts = { fetchImpl };
  const teams = [];
  const failures = [];
  for (const [id, label, build] of [['senior', 'Thailand', senior], ['u23', 'Thailand U23', u23]]) {
    const old = previous?.teams?.find(t => t.id === id) ?? null;
    let team = null;
    try {
      const built = await build(old, opts, log);
      team = { id, name: label, ...built };
      const p = problems(team);
      if (p.length) throw new Error(p.slice(0, 5).join('; '));
    } catch (error) {
      failures.push(`${id}: ${error.message}`);
      team = old ? { ...old, stale: true } : null;
    }
    if (!team) continue;
    const totals = playerTotals(team.matches);
    team.squad = squadWithTotals(squads[id] ?? null, totals, team.matches.filter(m => m.status === 'played' && m.lineup).length);
    teams.push(team);
  }
  for (const f of failures) log(`! ${f}`);
  if (!teams.length) throw new Error('No team could be read and there is no earlier copy.');
  const body = { teams };
  const same = previous && JSON.stringify({ teams: previous.teams }) === JSON.stringify(body);
  if (same) { log('No changes.'); return { changed: false, failures }; }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ generatedAt: now.toISOString(), ...body }) + '\n');
  for (const t of teams) log(`${t.name}: ${t.matches.length} matches (${t.matches.filter(m => m.lineup).length} with line-ups), ${t.tables.length} tables${t.ranking ? `, FIFA rank ${t.ranking.rank} (${t.ranking.points})` : ''}${t.stale ? ' (kept the last good copy)' : ''}`);
  return { changed: true, failures };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run().then(() => {}, e => { console.error(e.message); process.exitCode = 1; });
}
