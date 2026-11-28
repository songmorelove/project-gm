// Transfers (28 Nov 2026): the departures the official list leaves out, and last season's club for a player who had two.
import assert from 'node:assert/strict';
import test from 'node:test';
import { addDepartures, originOf, previousClubs } from '../scripts/tl-sync/transfers.mjs';

const entry = (seasonLabel, kind, team, teamId) => ({ seasonLabel, kind, team, teamId });
const person = (key, personId, name, entries, extra = {}) => ({ key, personId, name, nameTh: null, dateOfBirth: '1996-01-15', position: 'MF', nationalityCode: null, entries, ...extra });

test('last season’s club is the one he played for last', () => {
  const p = person('p1', 1, 'A', [entry('2025/26', 'T2', 'POLICE TERO FC', 10), entry('2025/26', 'T2', 'TRAT FC', 11)]);
  const seen = new Map([['p1', new Map([['POLICE TERO FC', '2025-09-01'], ['TRAT FC', '2026-03-01']])]]);
  const { byId } = previousClubs([p], '2025/26', '2026/27', seen);
  assert.deepEqual(byId.get(1).teams, ['TRAT FC', 'POLICE TERO FC']);
  assert.deepEqual(originOf(byId.get(1), 'Police Tero FC', 'Transfer'), { kind: 'inferred', team: 'TRAT FC' });
  assert.deepEqual(originOf(byId.get(1), 'Trat FC', 'Transfer'), { kind: 'stayed' });
  // No line-ups to tell: any of last season's clubs counts as staying, as before.
  const undated = previousClubs([p], '2025/26', '2026/27').byId.get(1);
  assert.deepEqual(originOf(undated, 'Trat FC', 'Transfer'), { kind: 'stayed' });
  assert.deepEqual(originOf(undefined, 'Trat FC', 'Import'), { kind: 'abroad' });
});

test('departures: moved within the Thai League, left it, stayed, and a renamed club', () => {
  const team = (teamId, name, inn = [], out = []) => ({ teamId, name, nameTh: null, logo: null, in: inn, out });
  const arrival = (playerId, from = null, origin = null) => ({ dir: 'in', type: 'Transfer', playerId, name: 'P' + playerId, nameTh: null, pos: 'DF', age: 25, nat: 'TH', shirt: 5, contractStart: '2026-08-25', contractEnd: null, from, to: null, origin });
  const leagues = [{ tournament: 226, kind: 'T2', teams: [
    team(100, 'Police Tero FC', [], [{ dir: 'out', type: 'Transfer', playerId: 4, name: 'P4', origin: null }]),
    team(101, 'MAHASARAKHAM CC FC', [arrival(2, null, { kind: 'inferred', team: 'POLICE TERO FC' })]),
    team(102, 'Kasetsart FC', [arrival(5, { name: 'POLICE TERO FC' })]),
  ] }];
  const people = [
    person('p2', 2, 'Moved', [entry('2025/26', 'T2', 'POLICE TERO FC', 10), entry('2026/27', 'T2', 'MAHASARAKHAM CC FC', 101)]),
    person('l:GONE|1990-01-01', null, 'Gone', [entry('2025/26', 'T2', 'POLICE TERO FC', 10)], { dateOfBirth: '1990-01-01' }),
    person('p3', 3, 'Stayed', [entry('2025/26', 'T2', 'POLICE TERO FC', 10), entry('2026/27', 'T2', 'Police Tero FC', 100)]),
    person('p4', 4, 'Official', [entry('2025/26', 'T2', 'POLICE TERO FC', 10), entry('2026/27', 'T2', 'Kasetsart FC', 102)]),
    person('p5', 5, 'Named', [entry('2025/26', 'T2', 'POLICE TERO FC', 10), entry('2026/27', 'T2', 'Kasetsart FC', 102)]),
    person('p6', 6, 'Renamed club', [entry('2025/26', 'T2', 'MAHASARAKHAM SBT FC', 12)]),
    person('p7', 7, 'Youth only', [entry('2025/26', 'U21', 'POLICE TERO FC', 13)]),
  ];
  const clubIds = { previous: new Map([['POLICE TERO FC', 1], ['MAHASARAKHAM SBT FC', 63]]), current: new Map([[100, 1], [101, 63], [102, 7]]) };
  addDepartures(leagues, previousClubs(people, '2025/26', '2026/27'), clubIds, '2026-11-28T00:00:00Z');
  const out = Object.fromEntries(leagues[0].teams.map(t => [t.name, t.out.map(o => [o.name, o.origin?.kind ?? 'official', o.to?.name ?? null])]));
  assert.deepEqual(out['Police Tero FC'].map(([n, k]) => [n, k]), [['P4', 'official'], ['P2', 'inferred'], ['Gone', 'left'], ['P5', 'arrival']]);
  assert.equal(out['Police Tero FC'].find(x => x[0] === 'P2')[2], 'MAHASARAKHAM CC FC');
  assert.equal(out['Police Tero FC'].find(x => x[0] === 'P5')[2], 'Kasetsart FC');
  assert.deepEqual(out['MAHASARAKHAM CC FC'], [['Renamed club', 'left', null]]);
  const gone = leagues[0].teams[0].out.find(o => o.name === 'Gone');
  assert.equal(gone.type, 'Left');
  assert.equal(gone.age, 36);
  // Running it again does not add the same players twice.
  addDepartures(leagues, previousClubs(people, '2025/26', '2026/27'), clubIds, '2026-11-28T00:00:00Z');
  assert.equal(leagues[0].teams[0].out.length, 4);
});
