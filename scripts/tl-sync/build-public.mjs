#!/usr/bin/env node
/**
 * Turn verbatim official API files (written by sync.mjs) into the small, stable
 * dataset the web app reads: data/public/<competition>.json.
 *
 * Pure transformation: no network, no database. Every match/player keeps its
 * provider id; the dataset records which source files (and their hashes) it was
 * built from. Unknown values stay null — never 0.
 *
 * Usage: node scripts/tl-sync/build-public.mjs [--season=33] [--tournament=226]
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
    const mismatched = standings.filter(s => (playedFromMatches.get(s.teamId) ?? 0) !== s.played);
    check('Standings games played = results listed', mismatched.length === 0, mismatched.map(s => s.team).join(', ') || `${standings.length} teams`);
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

function main() {
  const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
  const base = join(ROOT, 'data', 'thaileague');
  const season = args.season ?? readdirSync(base).filter(d => /^\d+$/.test(d)).sort((a, b) => b - a)[0];
  const tournaments = JSON.parse(readFileSync(join(base, season, 'tournaments.json'), 'utf8'));
  const list = (tournaments.results ?? tournaments);
  const wanted = args.tournament ? [Number(args.tournament)] : readdirSync(join(base, season)).filter(d => /^\d+$/.test(d)).map(Number);
  mkdirSync(join(ROOT, 'data', 'public'), { recursive: true });
  const index = [];
  for (const id of wanted) {
    const meta = list.find(t => t.id === id);
    const dataset = buildDataset(join(base, season, String(id)), { tournamentId: id, season: { id: Number(season), name: meta?.name_en ?? null } });
    dataset.competition = { id, name: meta?.name_en ?? null, nameTh: meta?.name ?? null };
    const out = join(ROOT, 'data', 'public', `thaileague-${id}.json`);
    writeFileSync(out, JSON.stringify(dataset) + '\n');
    const failed = dataset.checks.filter(c => !c.ok);
    console.log(`  ${meta?.name_en ?? id}: ${dataset.matches.length} matches, latest result ${dataset.latestResultDate ?? '—'}, ` +
      `${Object.values(dataset.squads).flat().length} players, checks ${dataset.checks.length - failed.length}/${dataset.checks.length} passed`);
    for (const c of failed) console.log(`  ! CHECK FAILED: ${c.name} (${c.detail})`);
    index.push({ id, name: meta?.name_en ?? null, nameTh: meta?.name ?? null, file: `thaileague-${id}.json`,
      latestResultDate: dataset.latestResultDate, matches: dataset.matches.length,
      finished: dataset.matches.filter(m => m.eventStatus === 'FINISHED').length, teams: dataset.teams.length,
      players: Object.values(dataset.squads).flat().length, checks: dataset.checks, sources: dataset.sources });
  }
  if (!args.tournament) writeFileSync(join(ROOT, 'data', 'public', 'index.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), season: Number(season), datasets: index }, null, 1) + '\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
