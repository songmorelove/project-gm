import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDataset, displayName, eventStatus, normalizePlayer } from '../scripts/tl-sync/build-public.mjs';

const m = (id, status, date, home, away, hg, ag, extra = {}) => ({ id, match_status: status, start_date: date, start_time: '19:00:00',
  home_team: home, away_team: away, home_team_name_en: home === 1 ? 'Police Tero FC' : 'Kasetsart FC',
  away_team_name_en: away === 1 ? 'Police Tero FC' : 'Kasetsart FC', home_goal_count: hg, away_goal_count: ag,
  match_day_name: '1', stadium_name_en: 'NT STADIUM', is_cancel: false, is_ca_approve: true, ...extra });

function fixtureDir() {
  const dir = mkdtempSync(join(tmpdir(), 'tl-build-'));
  writeFileSync(join(dir, 'teams.json'), JSON.stringify([{ id: 1, name_en: 'Police Tero FC', name: 'โปลิศ เทโร เอฟซี', club_id: 94 }, { id: 2, name_en: 'Kasetsart FC', club_id: 126 }]));
  writeFileSync(join(dir, 'matches.json'), JSON.stringify([
    m(11, 2, '2026-10-10', 1, 2, 2, 1),
    m(12, 0, '2026-10-17', 2, 1, 0, 0),             // scheduled: provider zeros must not become a score
    m(13, 2, '2026-10-01', 2, 1, 0, 0, { is_cancel: true }),
  ]));
  writeFileSync(join(dir, 'standings.json'), JSON.stringify([
    { tournament_team: 2, tournament_team_name_en: 'Kasetsart FC', current_rank: 2, match_play: 1, win: 0, draw: 0, lose: 1, goal_for: 1, goal_against: 2, goal_difference: -1, point: 0, last_match_result: [{ result: 'L' }] },
    { tournament_team: 1, tournament_team_name_en: 'Police Tero FC', current_rank: 1, match_play: 1, win: 1, draw: 0, lose: 0, goal_for: 2, goal_against: 1, goal_difference: 1, point: 3, last_match_result: [{ result: 'W' }] }]));
  writeFileSync(join(dir, 'players.json'), JSON.stringify([
    { team: 1, players: [{ id: 5, full_name_en: 'VALDOMIRO SOARES EGGRES', full_name: 'วัลโดมิโร', tnm_shirt_number: 7, position_short_name: 'FW',
      nationality: { code: 'BR', name: 'Brazil' }, birth_date: '1988-02-08', height: 183, match_count: 1, total_line_up: 1, total_time: 90, goal_for: 2, total_assist: 0, yellow_card: 0 }] },
    { team: 2, players: [{ id: 6, full_name_en: 'Nakarin Woochueku', tnm_shirt_number: null, shirt_number: 16, position_short_name: 'MF', height: 0, goal_for: 1 }] }]));
  writeFileSync(join(dir, 'top-scorers.json'), JSON.stringify([{ person_id: 5, first_name_en: 'VALDOMIRO', last_name_en: 'SOARES EGGRES', goal_for: 2 }]));
  return dir;
}

test('display names: official uppercase becomes title case, mixed case is kept', () => {
  assert.equal(displayName('VALDOMIRO SOARES EGGRES'), 'Valdomiro Soares Eggres');
  assert.equal(displayName('ISSAMA-AIN YAPRAJAN'), 'Issama-Ain Yaprajan');
  assert.equal(displayName('Nakarin  Woochueku'), 'Nakarin Woochueku');
  assert.equal(displayName('  '), null);
});

test('status mapping keeps cancelled and unknown codes distinct', () => {
  assert.equal(eventStatus({ match_status: 2 }), 'FINISHED');
  assert.equal(eventStatus({ match_status: 0 }), 'SCHEDULED');
  assert.equal(eventStatus({ match_status: 2, is_cancel: true }), 'CANCELLED');
  assert.equal(eventStatus({ match_status: 5 }), 'UNKNOWN');
});

test('unknown player values stay null, never 0', () => {
  const p = normalizePlayer({ id: 1, full_name_en: 'A B', height: 0 }, { id: 3, name_en: 'X' });
  assert.equal(p.heightCm, null);
  assert.equal(p.stats.goals, null);
  assert.equal(p.shirtNumber, null);
});

test('dataset: scores only for finished matches, sorted, checks pass, lineage hashes recorded', () => {
  const dir = fixtureDir();
  try {
    const d = buildDataset(dir, { tournamentId: 226, season: { id: 33 }, generatedAt: 'T' });
    assert.deepEqual(d.matches.map(x => [x.providerMatchId, x.eventStatus, x.homeScore]), [[13, 'CANCELLED', null], [11, 'FINISHED', 2], [12, 'SCHEDULED', null]]);
    assert.equal(d.latestResultDate, '2026-10-10');
    assert.equal(d.matches[1].kickoffAsDisplayed, '19:00');
    assert.deepEqual(d.standings.map(s => s.team), ['Police Tero FC', 'Kasetsart FC']);
    assert.equal(d.squads[1][0].name, 'Valdomiro Soares Eggres');
    assert.equal(d.squads[1][0].stats.minutes, 90);
    assert.equal(d.squads[2][0].shirtNumber, 16);
    assert.deepEqual(d.checks.map(c => [c.name, c.ok]), [
      ['Every finished match has a score', true],
      ['Standings games played = results listed', true],
      ['Standings goals = sum of match scores', true],
      ['Player goals never exceed team goals', true],
      ['Player appearances never exceed team games', true],
      ['Implausible or missing heights shown as unknown', true],
      ['Minutes are plausible for appearances', true]]);
    assert.ok(d.sources.every(s => /^[0-9a-f]{64}$/.test(s.sha256)));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('dataset refuses a match that points to an unknown team', () => {
  const dir = fixtureDir();
  try {
    writeFileSync(join(dir, 'matches.json'), JSON.stringify([m(20, 2, '2026-10-10', 1, 9, 1, 0)]));
    assert.throws(() => buildDataset(dir, { tournamentId: 226 }), /unknown team/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a short past-season registration list is completed from the official line-ups without guessing totals', async () => {
  const { squadsFromLineups } = await import('../scripts/tl-sync/build-public.mjs');
  const xi = n => Array.from({ length: 11 }, (_, i) => ({ number: i + 1 + n, name: `PLAYER ${String.fromCharCode(65 + i)}${n}`, position: i ? 'MF' : 'GK', starter: true, captain: false }));
  const report = (events, eventsAvailable = true) => ({ home: 'A FC', away: 'B FC', lineups: { home: [...xi(0), { number: 30, name: 'SUB PLAYER', position: 'FW', starter: false, captain: false }], away: xi(50) }, events, eventsAvailable });
  const fresh = () => ({
    teams: [{ id: 1, name: 'A FC' }, { id: 2, name: 'B FC' }],
    matches: [1, 2].map(id => ({ providerMatchId: id, eventStatus: 'FINISHED', homeTeamId: 1, awayTeamId: 2 })),
    squads: { 1: [{ providerPersonId: 9, shirtNumber: 1, name: 'Player A0', shirtName: null, stats: { appearances: 2 } }] },
  });
  const dataset = fresh();
  squadsFromLineups(dataset, {
    1: report([{ minute: 60, side: 'home', type: 'substitution', player: 30, out: 2 }, { minute: 70, side: 'home', type: 'goal', player: 30 }]),
    2: report([]),
  });
  const a = dataset.squads[1];
  assert.equal(a.length, 12);
  assert.equal(a.find(p => p.shirtNumber === 1).providerPersonId, 9, 'official entry kept');
  const sub = a.find(p => p.shirtNumber === 30);
  assert.deepEqual([sub.stats.appearances, sub.stats.starts, sub.stats.minutes, sub.stats.goals], [1, 0, 30, 1]);
  assert.equal(a.find(p => p.shirtNumber === 2).stats.minutes, 60 + 90);
  // One match without events -> event-based totals unknown, starts still known.
  const partial = fresh();
  squadsFromLineups(partial, { 1: report([], false), 2: report([]) });
  const again = partial.squads[1].find(p => p.shirtNumber === 3);
  assert.equal(again.stats.appearances, null); assert.equal(again.stats.starts, 2);
});

test('the U-21 Youngster League is its own kind, apart from the senior leagues and cups', async () => {
  const { competitionKind } = await import('../scripts/tl-sync/build-public.mjs');
  assert.equal(competitionKind({ name_en: 'PEA U-21 YOUNGSTER LEAGUE 2026/27' }), 'U21');
  assert.equal(competitionKind({ name_en: 'PEA U-21 YOUNGSTER LEAGUE 2025' }), 'U21');
  assert.equal(competitionKind({ name_en: 'BYD SEAL 5 LEAGUE II 2026/27' }), 'T2');
  assert.equal(competitionKind({ name_en: 'CHANG FA CUP 2026/27' }), 'cup');
});
