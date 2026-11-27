// The Thailand national teams (28 Nov 2026): the parsers for FIFA's calendar, match centre and ranking window and the
// AFC feed, on samples shaped like the real responses, plus checks on the published file when it exists (run by the
// data workflow after each download).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { afcFixture, bangkok, competitionOf, currentRanking, fifaMatch, goalsAddUp, matchDetail, mergeMatches, personCase, playerTotals, problems, squadWithTotals } from '../scripts/thailand-sync/sync.mjs';

const tName = d => [{ Locale: 'en-GB', Description: d }];
const cal = (o = {}) => ({ IdCompetition: '10013', IdSeason: '293308', IdStage: '293309', IdMatch: '400022948', Date: '2026-09-29T12:30:00Z', MatchStatus: 0,
  CompetitionName: tName('FIFA ASEAN Cup™'), SeasonName: tName('FIFA ASEAN Cup 2026™'), StageName: tName('FIFA ASEAN Cup'), GroupName: tName('Group B'),
  Home: { TeamName: tName('Thailand'), IdCountry: 'THA' }, Away: { TeamName: tName('Vietnam'), IdCountry: 'VIE' }, HomeTeamScore: 2, AwayTeamScore: 0,
  Stadium: { Name: tName('Si Jalak Harupat Stadium'), CityName: tName('Bandung') }, ...o });

test('FIFA calendar: Bangkok time, competition names, a score only once played, penalties kept', () => {
  const m = fifaMatch(cal());
  assert.equal(m.date, '2026-09-29'); assert.equal(m.time, '19:30');
  assert.equal(m.competition, 'fifa-asean-cup-2026'); assert.equal(m.group, 'Group B');
  assert.deepEqual(m.score, [2, 0]); assert.equal(m.penalties, null); assert.equal(m.venue, 'Si Jalak Harupat Stadium');
  const f = fifaMatch(cal({ Date: '2026-10-05T13:00:00Z', HomeTeamScore: 2, AwayTeamScore: 2, HomeTeamPenaltyScore: 4, AwayTeamPenaltyScore: 2 }));
  assert.deepEqual(f.penalties, [4, 2]);
  const s = fifaMatch(cal({ MatchStatus: 1, Date: '2027-01-11T00:00:00Z', HomeTeamScore: null, AwayTeamScore: null }));
  assert.equal(s.status, 'scheduled'); assert.equal(s.score, null); assert.equal(s.time, null, 'no kick-off time in the calendar');
  assert.equal(competitionOf('Continental Qualifier', 'Asian Nations Cup 2027 Prel. Comp.').id, 'asian-cup-2027-q');
  assert.equal(competitionOf(null, 'Kings Cup 2026').id, 'kings-cup-2026');
  assert.equal(competitionOf('ASEAN Championship', 'ASEAN Hyundai Cup 2026').id, 'asean-championship-2026');
  assert.equal(competitionOf('Friendlies', null, '2026-06-05').id, 'friendlies-2026');
  assert.equal(bangkok('2026-11-14T12:30:00+00:00').time, '19:30');
});

test('FIFA match centre: scorers by name with own goals, Thailand line-up with who came on', () => {
  const p = (id, n, status, pos = 2) => ({ IdPlayer: id, PlayerName: tName(n), Status: status, Position: pos, ShirtNumber: 1, Captain: false });
  const live = {
    HomeTeam: { Score: 1, Players: [p('9', 'Yousuf BUTT', 1, 0)], Goals: [{ IdPlayer: '1', Minute: "70'" }] },
    AwayTeam: { Score: 2, Players: [p('1', 'Teerasak POEIPHIMAI', 1, 3), p('2', 'Seksan RATREE', 1), ...[...Array(9).keys()].map(i => p(`x${i}`, `Player ${i}`, 1)), p('3', 'Supachok Sarachat', 2), p('4', 'Saranon ANUIN', 2, 0)],
      Goals: [{ IdPlayer: '1', Minute: "31'" }, { IdPlayer: '9', Minute: "50'" }], Substitutions: [{ IdPlayerOff: '2', IdPlayerOn: '3' }],
      Coaches: [{ Name: tName('Anthony HUDSON'), Role: 0 }] },
  };
  const d = matchDetail(live, 'away');
  assert.deepEqual(d.goals.map(g => [g.minute, g.player, g.side, g.ownGoal]),
    [["31'", 'Teerasak Poeiphimai', 'away', false], ["50'", 'Yousuf Butt', 'away', true], ["70'", 'Teerasak Poeiphimai', 'home', true]]);
  assert.deepEqual(d.lineup.starters.slice(0, 2).map(x => x.name), ['Teerasak Poeiphimai', 'Seksan Ratree']);
  assert.equal(d.lineup.starters.length, 11);
  // A match centre with one player listed, or scorers that do not add up to the score: no line-up, no scorers.
  const thin = matchDetail({ HomeTeam: { Score: 0, Players: [], Goals: [] }, AwayTeam: { Score: 4, Players: [p('1', 'A B', 1)], Goals: [{ IdPlayer: '1', Minute: "9'" }] } }, 'away');
  assert.equal(thin.lineup, null); assert.deepEqual(thin.goals, []);
  // Shoot-out kicks (period 11) are left out, so a 2–2 decided on penalties keeps its two goals a side.
  const pens = matchDetail({ HomeTeam: { Score: 1, Players: [p('9', 'Yousuf BUTT', 1, 0)], Goals: [{ IdPlayer: '9', Minute: "20'", Period: 3 }, { IdPlayer: '9', Minute: "120'+1'", Period: 11 }] },
    AwayTeam: { Score: 0, Players: [], Goals: [{ IdPlayer: '9', Minute: "120'+2'", Period: 11 }] } }, 'away');
  assert.deepEqual(pens.goals.map(g => g.minute), ["20'"]);
  assert.equal(goalsAddUp([{ side: 'home' }, { side: 'home' }, { side: 'away' }], [1, 1]), false, 'a saved copy with shoot-out kicks is read again');
  assert.equal(goalsAddUp([], [0, 0]), true);
  assert.deepEqual(d.lineup.cameOn.map(x => x.name), ['Supachok Sarachat']);
  assert.deepEqual(d.lineup.bench.map(x => x.name), ['Saranon Anuin']);
  assert.equal(d.lineup.coach, 'Anthony Hudson');
  assert.equal(personCase('Jude SOONSUP-BELL'), 'Jude Soonsup-Bell');
});

test('ranking: the official table with each team’s points after its last window match, as FIFA’s page shows it', () => {
  const row = (id, code, pts, rank, conf = 'AFC') => ({ rankingItem: { idTeam: id, countryCode: code, totalPoints: pts, rank }, tag: { id: conf }, lastUpdateDate: '2026-07-20T10:00:00+00:00' });
  const official = { rankings: [row('1', 'ESP', 1900, 1, 'UEFA'), row('2', 'SYR', 1260, 2), row('43839', 'THA', 1250.8, 3), row('4', 'ZAM', 1252, 4, 'CAF')] };
  const window = { matches: { 43839: { MatchesList: [
    { Date: '2026-11-14T12:30:00+00:00', TeamAId: '43839', TeamAPoints: 1255.1 },
    { Date: '2026-11-17T12:30:00+00:00', TeamBId: '43839', TeamBPoints: 1257.911814 }] } } };
  const r = currentRanking(official, window);
  assert.equal(r.rank, 3); assert.equal(r.points, 1257.91); assert.equal(r.asiaRank, 2);
  assert.deepEqual(r.official, { rank: 3, points: 1250.8, date: '2026-07-20' });
});

test('merge: the window adds the King’s Cup the calendar lacks; the AFC’s copy of an Asian Cup match says postponed', () => {
  const calendar = [fifaMatch(cal()), fifaMatch(cal({ IdMatch: 'qat', IdCompetition: '400132628', CompetitionName: tName('AFC Asian Cup'), SeasonName: tName('AFC Asian Cup 2027'),
    MatchStatus: 1, Date: '2027-01-11T00:00:00Z', HomeTeamScore: null, AwayTeamScore: null, Home: { TeamName: tName('Qatar'), IdCountry: 'QAT' }, Away: { TeamName: tName('Thailand'), IdCountry: 'THA' } }))];
  const windowList = [fifaMatch({ ...cal(), IdMatch: null, CompetitionName: null, SeasonName: tName('Kings Cup 2026'), StageName: tName('Tournament'), GroupName: tName('Semi-Final'),
    Date: '2026-11-14T12:30:00+00:00', Away: { TeamName: tName('Brunei Darussalam'), IdCountry: 'BRU' }, HomeTeamScore: 6, AwayTeamScore: 0 }), fifaMatch(cal())];
  const afcList = [afcFixture({ matchId: 'd5ny', status: 'postponed', dateVenue: '2027-01-11', timeVenueUTC: '16:30:00', stage: { name: 'GROUP STAGE' }, group: { name: 'Group F' },
    homeTeam: { id: 'q', name: 'Qatar', teamCountryCode: 'QAT' }, awayTeam: { id: 't', name: 'Thailand', teamCountryCode: 'THA' }, result: { homeGoals: 0, awayGoals: 0 }, __code: 'afc-asian-cup', __season: '2027' })];
  const all = mergeMatches(calendar, windowList, afcList);
  assert.equal(all.length, 3);
  const kings = all.find(m => m.competition === 'kings-cup-2026');
  assert.deepEqual([kings.home.code, kings.score, kings.away.code], ['THA', [6, 0], 'BRU']);
  const qat = all.find(m => m.competition === 'asian-cup-2027');
  assert.equal(qat.status, 'postponed'); assert.equal(qat.score, null);
});

test('squad totals: counted under every spelling FIFA uses; a player FIFA does not have gets none (not 0)', () => {
  const lineup = (starters, cameOn) => ({ starters: starters.map((n, i) => ({ id: `s${i}`, name: n })), cameOn: cameOn.map((n, i) => ({ id: `c${i}`, name: n })), bench: [] });
  const matches = [
    { status: 'played', home: { code: 'THA' }, away: { code: 'VIE' }, lineup: lineup(['Kakana Khamyok', 'Seksan Ratree'], ['Supachok Sarachat']),
      goals: [{ player: 'Kakana Khamyok', side: 'home', ownGoal: false }] },
    { status: 'played', home: { code: 'LAO' }, away: { code: 'THA' }, lineup: lineup(['Kakana KHAMYOK'], []), goals: [] },
  ];
  const sq = squadWithTotals({ players: [{ th: 'คคนะ คำยก', fifaNames: ['Kakana KHAMYOK'] }, { th: 'นิโคลัส มิคเกลสัน', fifaNames: [] }] }, playerTotals(matches), 2);
  assert.deepEqual([sq.players[0].apps, sq.players[0].starts, sq.players[0].goals], [2, 2, 1]);
  assert.equal(sq.players[1].apps, null);
  assert.deepEqual(sq.players[0].fifaNames, ['Kakana KHAMYOK'], 'the spellings stay, so the page can name scorers in Thai');
  // His English name counts too (28 Nov 2026: Nicholas Mickelson is listed by FIFA under that name, no other spelling).
  const by = squadWithTotals({ players: [{ en: 'Seksan Ratree', fifaNames: [] }, { en: 'Kakana Khamyok', fifaNames: ['Kakana KHAMYOK'] }] }, playerTotals(matches), 2);
  assert.equal(by.players[0].apps, 1);assert.equal(by.players[1].apps, 2, 'one name written two ways is one player, counted once');
});

test('problems: a table row that does not add up, or a match without Thailand, is refused', () => {
  const team = { matches: [{ id: 'x', date: '2026-01-01', status: 'played', score: [1, 0], home: { code: 'JPN' }, away: { code: 'KOR' } }],
    tables: [{ group: 'F', rows: [{ team: { name: 'Thailand' }, played: 1, won: 1, drawn: 0, lost: 0, points: 2 }] }] };
  const p = problems(team);
  assert.ok(p.some(s => /Thailand not in it/.test(s))); assert.ok(p.some(s => /does not add up/.test(s)));
});

const FILE = new URL('../data/public/thailand.json', import.meta.url);
test('the published file: Thailand in every match, a squad of 23, the ranking where there is one', { skip: !existsSync(FILE) }, () => {
  const d = JSON.parse(readFileSync(FILE, 'utf8'));
  const senior = d.teams.find(t => t.id === 'senior');
  assert.ok(senior, 'senior team');
  for (const t of d.teams) assert.deepEqual(problems(t), [], t.id);
  assert.equal(senior.squad.players.length, 23);
  assert.ok(senior.matches.some(m => m.competition.startsWith('kings-cup')), 'the King’s Cup is in');
  if (senior.ranking) assert.ok(senior.ranking.rank > 0 && senior.ranking.rank < 212);
  for (const p of senior.squad.players) assert.ok(p.th && p.en && ['GK', 'DF', 'MF', 'FW'].includes(p.pos) && p.club, p.en);
});
