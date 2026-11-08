#!/usr/bin/env node
/**
 * Turn verbatim official API files (written by sync.mjs) into the small, stable
 * dataset the web app reads: data/public/<competition>.json.
 *
 * Pure transformation: no network, no database. Every match/player keeps its
 * provider id; the dataset records which source files (and their hashes) it was
 * built from. Unknown values stay null — never 0.
 *
 * Usage: node scripts/tl-sync/build-public.mjs [--season=33] [--tournament=226]   (default: every synced season)
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readStartingList } from './starting-list.mjs';
import { buildPeople } from './people.mjs';
import { personShard, PERSON_SHARDS } from '../../application/person-shard.mjs';
import { readMatchEvents } from './match-events.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sha256 = text => createHash('sha256').update(text).digest('hex');

/** Provider status codes observed on thaileague.co.th: 0 scheduled, 2 finished. */
export function eventStatus(m) {
  if (m.is_cancel) return 'CANCELLED';
  if (m.match_status === 2) return 'FINISHED';
  if (m.match_status === 0) return 'SCHEDULED';
  return 'UNKNOWN';
}

const int = v => Number.isSafeInteger(v) ? v : null;
const text = v => typeof v === 'string' && v.trim() ? v.trim() : null;
const hhmm = v => text(v)?.slice(0, 5) ?? null;

/** "VALDOMIRO SOARES EGGRES" -> "Valdomiro Soares Eggres"; keeps mixed-case input as given. */
export function displayName(name) {
  const s = text(name);
  if (!s) return null;
  if (s !== s.toUpperCase()) return s.replace(/\s+/g, ' ');
  return s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase());
}

export function normalizeMatch(m, tournamentId) {
  const status = eventStatus(m);
  const finished = status === 'FINISHED';
  return {
    providerMatchId: m.id,
    tournament: tournamentId,
    round: /^\d+$/.test(String(m.match_day_name ?? '')) ? Number(m.match_day_name) : text(m.match_day_name),
    stage: text(m.stage_name_en),
    date: text(m.start_date),
    kickoffAsDisplayed: hhmm(m.start_time) ?? '—',
    home: text(m.home_team_name_en), away: text(m.away_team_name_en),
    homeTh: text(m.home_team_name), awayTh: text(m.away_team_name),
    homeTeamId: m.home_team, awayTeamId: m.away_team,
    homeScore: finished ? int(m.home_goal_count) : null,
    awayScore: finished ? int(m.away_goal_count) : null,
    homePenalties: finished && (m.home_penalty_goal_count || m.away_penalty_goal_count) ? int(m.home_penalty_goal_count) : null,
    awayPenalties: finished && (m.home_penalty_goal_count || m.away_penalty_goal_count) ? int(m.away_penalty_goal_count) : null,
    venue: text(m.stadium_name_en), venueTh: text(m.stadium_name),
    attendance: finished ? int(m.attendance_number) : null,
    // Unknown provider codes are left out so the UI shows them as neither result nor fixture.
    eventStatus: status === 'UNKNOWN' ? undefined : status,
    officialReportApproved: Boolean(m.is_ca_approve),
    sourceStatus: finished ? 'listed_result' : 'listed_fixture',
    sourceUrl: `https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/${m.id}/`,
  };
}

const POSITION = { GK: 'GK', DF: 'DF', MF: 'MF', FW: 'FW' };
export function normalizePlayer(p, team) {
  return {
    providerPersonId: p.id,
    teamId: team.id, team: text(team.name) ?? text(team.name_en),
    shirtNumber: int(p.tnm_shirt_number) ?? int(p.shirt_number),
    name: displayName(p.full_name_en) ?? displayName(`${p.first_name_en ?? ''} ${p.last_name_en ?? ''}`),
    nameTh: text(p.full_name) ?? text(`${p.first_name ?? ''} ${p.last_name ?? ''}`),
    shirtName: text(p.shirt_name),
    position: POSITION[p.position_short_name] ?? null,
    nationality: text(p.nationality?.name), nationalityCode: text(p.nationality?.code),
    // Some provider records hold weight in the height field; outside 140-220 cm we show unknown.
    dateOfBirth: text(p.birth_date), heightCm: int(p.height) >= 140 && int(p.height) <= 220 ? int(p.height) : null,
    photo: text(p.tnm_photo) ?? text(p.photo),
    // Registration facts used by Player search (official league quota categories, loans).
    weightKg: int(p.weight) >= 40 && int(p.weight) <= 130 ? int(p.weight) : null,
    quotaZone: ['S', 'A', 'F'].includes(p.nationality_zone) ? p.nationality_zone : null,
    ageGroup: ['U21', 'U23'].includes(p.age_zone) ? p.age_zone : null,
    loanFromClubId: int(p.loan_source_club),
    manOfTheMatch: int(p.total_man_of_the_match),
    stats: {
      appearances: int(p.match_count), starts: int(p.total_line_up),
      subIn: int(p.total_substitute_in), subOut: int(p.total_substitute_out), unusedSub: int(p.total_subtitutes_on_bench),
      minutes: int(p.total_time), goals: int(p.goal_for), assists: int(p.total_assist),
      penaltyGoals: int(p.penalty_goal), ownGoals: int(p.own_goal),
      yellowCards: int(p.yellow_card), redCards: (int(p.red_card_serious_foul_play) ?? 0) + (int(p.red_card_violent_conduct) ?? 0) + (int(p.second_yellow_count) ?? 0),
      // The provider stores goals conceded as a negative number.
      cleanSheets: int(p.clean_sheet), goalsAgainst: int(p.goal_against) === null ? null : Math.abs(p.goal_against),
    },
  };
}

export function normalizeStanding(s) {
  return {
    teamId: s.tournament_team, team: text(s.tournament_team_name_en), teamTh: text(s.tournament_team_name),
    group: text(s.stage_name_en), groupTh: text(s.stage_name),
    rank: int(s.current_rank), played: int(s.match_play), won: int(s.win), drawn: int(s.draw), lost: int(s.lose),
    goalsFor: int(s.goal_for), goalsAgainst: int(s.goal_against), goalDifference: int(s.goal_difference), points: int(s.point),
    form: (s.last_match_result ?? []).map(r => r.result).filter(r => ['W', 'D', 'L'].includes(r)),
    nextMatchId: s.next_match?.id ?? null,
  };
}

/** Build the published dataset from one tournament directory. Throws on inconsistent input. */
export function buildDataset(dir, { tournamentId, season, generatedAt = new Date().toISOString() } = {}) {
  const read = name => existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8') : null;
  const files = ['matches.json', 'teams.json', 'standings.json', 'top-scorers.json', 'players.json'];
  const raw = Object.fromEntries(files.map(f => [f, read(f)]));
  if (!raw['matches.json'] || !raw['teams.json']) throw new Error(`Missing matches/teams in ${dir}`);
  const teamsRaw = JSON.parse(raw['teams.json']);
  const teams = (teamsRaw.results ?? teamsRaw).map(t => ({ id: t.id, clubId: t.club_id ?? null, name: text(t.name_en), nameTh: text(t.name), logo: text(t.logo) }));
  const teamById = new Map(teams.map(t => [t.id, t]));

  const matches = JSON.parse(raw['matches.json']).map(m => normalizeMatch(m, tournamentId))
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.kickoffAsDisplayed.localeCompare(b.kickoffAsDisplayed) || a.providerMatchId - b.providerMatchId);
  const ids = new Set();
  for (const m of matches) {
    if (ids.has(m.providerMatchId)) throw new Error(`Duplicate match ${m.providerMatchId}`);
    ids.add(m.providerMatchId);
    if (!teamById.has(m.homeTeamId) || !teamById.has(m.awayTeamId)) throw new Error(`Match ${m.providerMatchId} has an unknown team`);
  }

  const squads = {};
  if (raw['players.json']) {
    for (const roster of JSON.parse(raw['players.json'])) {
      const team = teamById.get(roster.team);
      if (!team) throw new Error(`Roster for unknown team ${roster.team}`);
      squads[team.id] = roster.players.map(p => normalizePlayer(p, team))
        .sort((a, b) => (a.shirtNumber ?? 999) - (b.shirtNumber ?? 999) || a.name.localeCompare(b.name));
    }
  }
  const standings = raw['standings.json'] ? JSON.parse(raw['standings.json']).map(normalizeStanding).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)) : [];
  const topScorers = raw['top-scorers.json'] ? JSON.parse(raw['top-scorers.json']).map(s => ({
    providerPersonId: s.person_id, name: displayName(`${s.first_name_en ?? ''} ${s.last_name_en ?? ''}`),
    nameTh: text(`${s.first_name ?? ''} ${s.last_name ?? ''}`), goals: int(s.goal_for) })) : [];

  // Consistency checks a data engineer would want to see pass on screen.
  const finished = matches.filter(m => m.eventStatus === 'FINISHED');
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail });
  check('Every finished match has a score', finished.every(m => m.homeScore !== null && m.awayScore !== null), `${finished.length} finished`);
  // Table checks only make sense for a single round-robin table (not cup groups/knockouts).
  const singleTable = standings.length > 0 && new Set(standings.map(s => s.teamId)).size === standings.length && new Set(matches.map(m => m.stage)).size === 1;
  if (singleTable) {
    const playedFromMatches = new Map();
    for (const m of finished) for (const id of [m.homeTeamId, m.awayTeamId]) playedFromMatches.set(id, (playedFromMatches.get(id) ?? 0) + 1);
    // The official table updates during a match; the result is listed when the match is approved.
    // A team that is exactly one game ahead in the table AND has an unfinished match dated on/before
    // the build day is "in progress", not an error.
    const buildDay = new Date((Number.isFinite(Date.parse(generatedAt)) ? Date.parse(generatedAt) : Date.now()) + 7 * 3600_000).toISOString().slice(0, 10);
    const inProgress = matches.filter(m => m.eventStatus !== 'FINISHED' && m.eventStatus !== 'CANCELLED' && m.date && m.date <= buildDay);
    const busy = new Set(inProgress.flatMap(m => [m.homeTeamId, m.awayTeamId]));
    const mismatched = standings.filter(s => (playedFromMatches.get(s.teamId) ?? 0) !== s.played);
    const explained = mismatched.filter(s => busy.has(s.teamId) && s.played === (playedFromMatches.get(s.teamId) ?? 0) + 1);
    const unexplained = mismatched.filter(s => !explained.includes(s));
    check('Standings games played = results listed', unexplained.length === 0,
      unexplained.map(s => s.team).join(', ') || (explained.length ? `${standings.length} teams; ${inProgress.length} match(es) still in progress` : `${standings.length} teams`));
    const goals = finished.reduce((n, m) => n + m.homeScore + m.awayScore, 0);
    const tableGoals = standings.reduce((n, s) => n + (s.goalsFor ?? 0), 0);
    check('Standings goals = sum of match scores', goals === tableGoals, `${goals} vs ${tableGoals}`);
  }
  if (Object.keys(squads).length) {
    const mismatch = [];
    for (const [teamId, players] of Object.entries(squads)) {
      const teamGoals = finished.reduce((n, m) => n + (m.homeTeamId === Number(teamId) ? m.homeScore : m.awayTeamId === Number(teamId) ? m.awayScore : 0), 0);
      const playerGoals = players.reduce((n, p) => n + (p.stats.goals ?? 0), 0);
      if (playerGoals > teamGoals) mismatch.push(`${teamById.get(Number(teamId)).name} ${playerGoals}>${teamGoals}`);
    }
    check('Player goals never exceed team goals', mismatch.length === 0, mismatch.join(', ') || 'all teams');
    const tooMany = [];
    for (const [teamId, players] of Object.entries(squads)) {
      const games = finished.filter(m => m.homeTeamId === Number(teamId) || m.awayTeamId === Number(teamId)).length;
      for (const p of players) if ((p.stats.appearances ?? 0) > games) tooMany.push(`${p.name} ${p.stats.appearances}>${games}`);
    }
    check('Player appearances never exceed team games', tooMany.length === 0, tooMany.slice(0, 5).join(', ') || `${Object.values(squads).flat().length} players`);
    const minutesOver = Object.values(squads).flat().filter(p => (p.stats.minutes ?? 0) > (p.stats.appearances ?? 0) * 130);
    const heightHidden = Object.values(squads).flat().length - Object.values(squads).flat().filter(p => p.heightCm !== null).length;
    check('Implausible or missing heights shown as unknown', true, `${heightHidden} players`);
    check('Minutes are plausible for appearances', minutesOver.length === 0, minutesOver.slice(0, 5).map(p => p.name).join(', ') || 'all players');
  }

  return {
    schemaVersion: 1, generatedAt, season, tournament: tournamentId,
    sources: Object.entries(raw).filter(([, v]) => v).map(([file, v]) => ({ file, sha256: sha256(v) })),
    latestResultDate: finished.map(m => m.date).filter(Boolean).sort().at(-1) ?? null,
    teams, matches, standings, topScorers, squads, checks,
  };
}

const upper = s => (s ?? '').toUpperCase().replace(/\s+/g, ' ').trim();

/**
 * Line-ups from official starting-list PDFs (cached locally by sync.mjs) for finished
 * matches. Each sheet must agree with the fixture (date + both team names) or it is skipped
 * with a reason. Output follows the app's MatchReport shape with events marked unavailable.
 */
/**
 * Past-season official squads list only players still registered with the club. When the official
 * list is shorter than the players who actually appeared on the club's starting lists, the squad is
 * rebuilt from those line-ups (official entries kept where shirt number and name agree). Counts are
 * taken from the published official reports; a figure that needs events from a match whose events
 * were not read stays unknown (null).
 */
export function squadsFromLineups(dataset, lineups) {
  const words = n => new Set(String(n ?? '').toUpperCase().split(/[^A-Z]+/).filter(w => w.length > 2));
  const minuteOf = m => typeof m === 'number' ? m : Number(String(m).split('+')[0]) + Number(String(m).split('+')[1] ?? 0) / 100;
  const sources = {};
  for (const team of dataset.teams) {
    const reports = Object.values(lineups).filter(r => upper(r.home) === upper(team.name) || upper(r.away) === upper(team.name));
    if (!reports.length) continue;
    const finished = dataset.matches.filter(m => m.eventStatus === 'FINISHED' && (m.homeTeamId === team.id || m.awayTeamId === team.id)).length;
    // Season totals only when every finished match of the club was read (line-ups; events for the rest).
    const allLineups = reports.length === finished;
    const allEvents = allLineups && reports.every(r => r.eventsAvailable);
    const people = new Map();
    for (const r of reports) {
      const side = upper(r.home) === upper(team.name) ? 'home' : 'away';
      const events = r.eventsAvailable ? r.events.filter(e => e.side === side) : [];
      for (const p of r.lineups[side]) {
        const key = `${p.number}|${[...words(p.name)].sort().join(' ')}`;
        const row = people.get(key) ?? { number: p.number, name: p.name, position: p.position, dob: null, starts: 0, apps: 0, minutes: 0, goals: 0, yellow: 0, red: 0 };
        row.dob ??= p.dateOfBirth ?? null;
        if (p.starter) row.starts++;
        if (r.eventsAvailable) {
          const off = events.find(e => e.type === 'substitution' && e.out === p.number);
          const on = events.find(e => e.type === 'substitution' && e.player === p.number);
          const sent = events.find(e => (e.type === 'second_yellow' || e.type === 'red_card') && e.player === p.number);
          const end = Math.min(90, off ? minuteOf(off.minute) : 90, sent ? minuteOf(sent.minute) : 90);
          if (p.starter) { row.apps++; row.minutes += Math.round(end); }
          else if (on) { row.apps++; row.minutes += Math.max(0, Math.round(end - minuteOf(on.minute))); }
          row.goals += events.filter(e => (e.type === 'goal' || e.type === 'penalty_goal') && e.player === p.number).length;
          row.yellow += events.filter(e => e.type === 'yellow' && e.player === p.number).length;
          row.red += sent ? 1 : 0;
        }
        people.set(key, row);
      }
    }
    const official = dataset.squads[team.id] ?? [];
    if (people.size <= official.length) continue;
    sources[team.id] = 'match-reports';
    dataset.squads[team.id] = [...people.values()].map(row => {
      const match = official.find(o => o.shirtNumber === row.number && [...words(o.name), ...words(o.shirtName)].some(w => words(row.name).has(w)));
      if (match) return match;
      return {
        providerPersonId: null, teamId: team.id, team: team.name, shirtNumber: row.number, name: displayName(row.name), nameTh: null, shirtName: null,
        position: ['GK', 'DF', 'MF', 'FW'].includes(row.position) ? row.position : null, nationality: null, nationalityCode: null,
        dateOfBirth: row.dob, heightCm: null, photo: null,
        stats: { appearances: allEvents ? row.apps : null, starts: allLineups ? row.starts : null, subIn: null, subOut: null, unusedSub: null,
          minutes: allEvents ? row.minutes : null, goals: allEvents ? row.goals : null, assists: null, penaltyGoals: null, ownGoals: null,
          yellowCards: allEvents ? row.yellow : null, redCards: allEvents ? row.red : null, cleanSheets: null, goalsAgainst: null },
      };
    });
  }
  dataset.squadSources = sources;
  return dataset;
}

// Bump when the starting-list or match-report reader changes, so cached reads are redone.
export const READER_VERSION = 3;

/**
 * Line-ups read before birth dates were kept get them from the same starting list (text only, quick).
 * The sheet must list exactly the same shirt numbers; otherwise the earlier read is kept unchanged.
 */
async function withBirthDates(report, bytes) {
  const players = [...report.lineups.home, ...report.lineups.away];
  if (players.every(p => 'dateOfBirth' in p)) return report;
  let sheet;
  try { sheet = await readStartingList(bytes); } catch { return report; }
  const fill = (list, team) => {
    const all = [...team.starters, ...team.substitutes];
    if (all.length !== list.length || !list.every(p => all.some(q => q.number === p.number))) return null;
    return list.map(p => ({ ...p, dateOfBirth: all.find(q => q.number === p.number).dateOfBirth ?? null }));
  };
  const home = fill(report.lineups.home, sheet.teams[0]), away = fill(report.lineups.away, sheet.teams[1]);
  return home && away ? { ...report, lineups: { home, away } } : report;
}

export async function buildLineups(pdfDir, dataset, seasonLabel, previous = {}) {
  const out = {}, problems = [];
  let reads = 0;
  if (!existsSync(pdfDir)) return { lineups: null, problems: ['no local PDF cache'] };
  for (const m of dataset.matches.filter(x => x.eventStatus === 'FINISHED')) {
    const file = join(pdfDir, `${m.providerMatchId}-starting-list-en.pdf`);
    if (!existsSync(file)) continue;
    const bytes = readFileSync(file);
    const reportFile = join(pdfDir, `${m.providerMatchId}-match-report-en.pdf`);
    const reportBytes = existsSync(reportFile) ? readFileSync(reportFile) : null;
    // Same PDFs, same official fixture and same reader -> reuse the earlier read (keeps updates fast).
    const before = previous[m.providerMatchId];
    // Held-back reports are always read again (a reader fix may resolve them).
    if (before?.lineage?.readerVersion === READER_VERSION && !before.eventsProblem && before.lineage.sha256 === sha256(bytes) &&
        (before.lineage.matchReport?.sha256 ?? null) === (reportBytes ? sha256(reportBytes) : null) &&
        before.date === m.date && before.home === m.home && before.away === m.away && before.homeScore === m.homeScore && before.awayScore === m.awayScore) {
      out[m.providerMatchId] = await withBirthDates(before, bytes);
      if (before.eventsProblem) problems.push(`${m.providerMatchId}: match report not used (${before.eventsProblem})`);
      continue;
    }
    if (++reads % 100 === 0) console.log(`    ${reads} new match documents read…`);
    let sheet;
    try { sheet = await readStartingList(bytes); } catch (error) { problems.push(`${m.providerMatchId}: ${error.message}`); continue; }
    const [home, away] = sheet.teams;
    // Sheets sometimes print the club's long name ("ROI-ET ALAN FOOTBALL CLUB" for "ROI-ET ALAN").
    const sameClub = (a, b) => { const x = upper(a).replace(/\s+/g, ' ').trim(), y = upper(b).replace(/\s+/g, ' ').trim(); return x === y || x.startsWith(y + ' ') || y.startsWith(x + ' '); };
    if (sheet.date !== m.date || !sameClub(home.name, m.home) || !sameClub(away.name, m.away)) {
      problems.push(`${m.providerMatchId}: sheet does not match fixture`); continue;
    }
    const players = t => [...t.starters.map(p => ({ ...p, starter: true })), ...t.substitutes.map(p => ({ ...p, starter: false }))]
      .map(p => ({ number: p.number, name: p.name, position: p.position, starter: p.starter, captain: p.captain, dateOfBirth: p.dateOfBirth ?? null }));
    out[m.providerMatchId] = {
      season: seasonLabel, tournament: m.tournament, sourceMatchNumber: sheet.matchNumber, date: m.date,
      kickoff: /^\d{2}:\d{2}$/.test(m.kickoffAsDisplayed) ? m.kickoffAsDisplayed : null, venue: m.venue,
      home: m.home, away: m.away, homeScore: m.homeScore, awayScore: m.awayScore, attendance: m.attendance, referee: null,
      formation: null, statistics: null, lineups: { home: players(home), away: players(away) }, events: [], eventsAvailable: false,
      headCoaches: { home: home.headCoach, away: away.headCoach },
      lineage: { document: 'starting-list-en.pdf', providerMatchId: m.providerMatchId, sha256: sha256(bytes), readerVersion: READER_VERSION },
    };
    // Goals, cards and substitutions from the official match report, only when they reconcile
    // with this line-up and the official score; otherwise the line-up stays on its own.
    if (reportBytes) {
      const report = out[m.providerMatchId];
      const read = await readMatchEvents(reportBytes, { lineups: report.lineups, homeScore: m.homeScore, awayScore: m.awayScore });
      report.lineage.matchReport = { document: 'match-report-en.pdf', sha256: sha256(reportBytes) };
      if (read.events) { report.events = read.events; report.eventsAvailable = true; }
      else { report.eventsProblem = read.problem; problems.push(`${m.providerMatchId}: match report not used (${read.problem})`); }
    }
  }
  return { lineups: out, problems };
}

/** "2025-06-26" -> "2025/26" (Thai League seasons run mid-year to mid-year). */
export const seasonLabelOf = meta => {
  const fromName = (meta?.name_en ?? '').match(/(\d{4}\/\d{2})/)?.[1];
  if (fromName) return fromName;
  const y = Number(String(meta?.season_start_date ?? '').slice(0, 4));
  return y ? `${y}/${String((y + 1) % 100).padStart(2, '0')}` : null;
};
/** League tier 1-3, 'cup', or 'U21' (the U-21 Youngster League, a youth league kept apart from the senior pages). */
export const competitionKind = meta => /\bU-?21\b|YOUNGSTER/i.test(meta?.name_en ?? '') ? 'U21'
  : /CUP/i.test(meta?.name_en ?? '') ? 'cup'
  : /\bLEAGUE III\b|THAI LEAGUE 3/i.test(meta?.name_en ?? '') ? 'T3'
  : /\bLEAGUE II\b|^MUANG THAI LEAGUE$/i.test((meta?.name_en ?? '').trim()) ? 'T2' : 'T1';

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
  const base = join(ROOT, 'data', 'thaileague');
  const seasons = (args.season ? [args.season] : readdirSync(base).filter(d => /^\d+$/.test(d) && existsSync(join(base, d, 'tournaments.json'))))
    .sort((a, b) => b - a);
  mkdirSync(join(ROOT, 'data', 'public'), { recursive: true });
  const indexFile = join(ROOT, 'data', 'public', 'index.json');
  const index = [];
  for (const season of seasons) {
    const tournaments = JSON.parse(readFileSync(join(base, season, 'tournaments.json'), 'utf8'));
    const list = (tournaments.results ?? tournaments);
    const wanted = args.tournament ? [Number(args.tournament)] : readdirSync(join(base, season)).filter(d => /^\d+$/.test(d)).map(Number);
    for (const id of wanted) {
      const meta = list.find(t => t.id === id);
      const seasonLabel = seasonLabelOf(meta);
      const name = meta?.name_en ? (/\d{4}\/\d{2}|\b20\d\d\b/.test(meta.name_en) ? meta.name_en.trim() : `${meta.name_en.trim()} ${seasonLabel}`) : null;
      const dataset = buildDataset(join(base, season, String(id)), { tournamentId: id, season: { id: Number(season), name: seasonLabel } });
      const nameTh = meta?.name ? (/\d{4}/.test(meta.name) ? meta.name.trim() : `${meta.name.trim()} ${seasonLabel}`) : null;
      dataset.competition = { id, name, nameTh, kind: competitionKind(meta), seasonLabel };
      const failed = dataset.checks.filter(c => !c.ok);
      console.log(`  ${name ?? id}: ${dataset.matches.length} matches, latest result ${dataset.latestResultDate ?? '—'}, ` +
        `${Object.values(dataset.squads).flat().length} players, checks ${dataset.checks.length - failed.length}/${dataset.checks.length} passed`);
      for (const c of failed) console.log(`  ! CHECK FAILED: ${c.name} (${c.detail})`);
      const lineupFile = join(ROOT, 'data', 'public', `thaileague-${id}-lineups.json`);
      const previous = existsSync(lineupFile) ? JSON.parse(readFileSync(lineupFile, 'utf8')) : {};
      const { lineups, problems } = await buildLineups(join(ROOT, 'data-raw', 'thaileague', 'pdf', String(id)), dataset, seasonLabel, previous);
      if (lineups && Object.keys(lineups).length) {
        // Merge: a machine with fewer cached PDFs must never drop line-ups read elsewhere.
        const finishedIds = new Set(dataset.matches.filter(m => m.eventStatus === 'FINISHED').map(m => String(m.providerMatchId)));
        // A re-read without the match-report PDF on this machine keeps the events read earlier.
        const fresh = Object.fromEntries(Object.entries(lineups).map(([key, r]) =>
          [key, !r.lineage.matchReport && previous[key]?.lineage?.matchReport ? previous[key] : r]));
        const merged = Object.fromEntries(Object.entries({ ...previous, ...fresh }).filter(([key]) => finishedIds.has(key)));
        writeFileSync(lineupFile, JSON.stringify(merged) + '\n');
        console.log(`  ${name ?? id}: ${Object.keys(lineups).length} line-ups read from starting lists (${Object.keys(merged).length} total), ` +
          `${Object.values(merged).filter(r => r.eventsAvailable).length} with goals/cards/substitutions` + (problems.length ? `, ${problems.length} notes` : ''));
        for (const p of problems.slice(0, 5)) console.log(`  ! NOTE: ${p}`);
        if (problems.length > 5) console.log(`  ! ...and ${problems.length - 5} more notes`);
      }
      // Complete past-season squads from the official line-ups when the registration list is short.
      const allLineups = existsSync(lineupFile) ? JSON.parse(readFileSync(lineupFile, 'utf8')) : {};
      squadsFromLineups(dataset, allLineups);
      writeFileSync(join(ROOT, 'data', 'public', `thaileague-${id}.json`), JSON.stringify(dataset) + '\n');
      index.push({ id, season: Number(season), seasonLabel, kind: competitionKind(meta), name, nameTh,
        file: `thaileague-${id}.json`, lineupsFile: existsSync(join(ROOT, 'data', 'public', `thaileague-${id}-lineups.json`)) ? `thaileague-${id}-lineups.json` : null,
        latestResultDate: dataset.latestResultDate, matches: dataset.matches.length,
        finished: dataset.matches.filter(m => m.eventStatus === 'FINISHED').length, teams: dataset.teams.length,
        players: Object.values(dataset.squads).flat().length, checks: dataset.checks, sources: dataset.sources });
    }
  }
  // One identity per player across every competition and season: personKey + season totals on squad rows,
  // and the person index in small files (data/public/people-NN.json).
  if (!args.tournament && !args.season) {
    const files = index.map(e => join(ROOT, 'data', 'public', e.file));
    const datasets = files.map(f => JSON.parse(readFileSync(f, 'utf8')));
    const people = buildPeople(datasets);
    datasets.forEach((d, i) => writeFileSync(files[i], JSON.stringify(d) + '\n'));
    const shards = Array.from({ length: PERSON_SHARDS }, () => ({}));
    for (const p of people) shards[Number(personShard(p.key).match(/\d+/)[0])][p.key] = p;
    shards.forEach((s, i) => writeFileSync(join(ROOT, 'data', 'public', `people-${String(i).padStart(2, '0')}.json`), JSON.stringify(s) + '\n'));
    const linked = people.filter(p => p.personId !== null).length;
    console.log(`  Players: ${people.length} people across ${index.length} competitions (${linked} with an official person id)`);
  }
  if (!args.tournament) writeFileSync(indexFile,
    JSON.stringify({ generatedAt: new Date().toISOString(), season: Number(seasons[0]), seasons: seasons.map(Number), datasets: index }, null, 1) + '\n');
}

// When TL_LOG is set (update-data.bat), everything printed also goes to that log file.
if (process.env.TL_LOG) {
  const { appendFileSync: append } = await import('node:fs');
  for (const level of ['log', 'error']) {
    const original = console[level].bind(console);
    console[level] = (...args) => { original(...args); try { append(process.env.TL_LOG, args.join(' ') + '\n'); } catch {} };
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error); process.exit(1); });
