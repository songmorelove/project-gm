import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPeople, nameKey, seasonTotals, sameSpelling } from '../scripts/tl-sync/people.mjs';
import { personShard } from '../application/person-shard.mjs';

const stats = (apps, minutes) => ({ appearances: apps, starts: apps, minutes, goals: 0, assists: 0, yellowCards: 0, redCards: 0 });
const row = (o) => ({ providerPersonId: null, teamId: 1, team: 'CLUB A', shirtNumber: 9, name: 'X', nameTh: null, dateOfBirth: null, stats: stats(1, 90), ...o });
const ds = (tournament, kind, seasonLabel, rows) => ({ tournament, competition: { kind, seasonLabel, name: `C${tournament}` }, squads: { 1: rows } });

test('official person ids join a player across competitions and seasons', () => {
  const a = row({ providerPersonId: 7, name: 'Anan Yodsangwal', team: 'Buriram United', stats: stats(5, 450) });
  const cup = row({ providerPersonId: 7, name: 'Anan Yodsangwal', team: 'BURIRAM UNITED', stats: stats(1, 120) });
  const old = row({ providerPersonId: 7, name: 'Anan Yodsangwal', team: 'Lamphun Warriors', stats: stats(20, 1700) });
  const people = buildPeople([ds(1, 'T1', '2026/27', [a]), ds(2, 'cup', '2026/27', [cup]), ds(3, 'T1', '2025/26', [old])]);
  assert.equal(people.length, 1);
  assert.deepEqual(people[0].entries.map(e => [e.seasonLabel, e.kind, e.team]),
    [['2026/27', 'T1', 'Buriram United'], ['2026/27', 'cup', 'BURIRAM UNITED'], ['2025/26', 'T1', 'Lamphun Warriors']]);
  // Squad rows carry the season for that club in every competition.
  assert.equal(a.personKey, 'p7');
  assert.equal(a.seasonTotals.minutes, 570);
  assert.deepEqual(a.seasonCompetitions, [1, 2]);
  assert.equal(old.seasonTotals.minutes, 1700);
});

test('a player rebuilt from starting lists joins an official person only on clear evidence', () => {
  const now = row({ providerPersonId: 42, name: 'Krittapak Seangsawat', team: 'BG Pathum United', dateOfBirth: '2005-04-08' });
  const sameName = row({ name: 'KRITTAPAK SEANGSAWAT', team: 'Muangthong United' });
  const otherBirth = row({ name: 'KRITTAPAK SEANGSAWAT', team: 'Other FC', dateOfBirth: '1999-01-01' });
  const birthAndWord = row({ name: 'KRITTAPAK S.', team: 'Third FC', dateOfBirth: '2005-04-08' });
  const stranger = row({ name: 'SOMEONE NEW', team: 'Muangthong United', shirtNumber: 4 });
  const people = buildPeople([ds(1, 'T1', '2026/27', [now]), ds(2, 'T1', '2025/26', [sameName, otherBirth, birthAndWord, stranger])]);
  assert.equal(sameName.personKey, 'p42');
  assert.equal(birthAndWord.personKey, 'p42');
  assert.notEqual(otherBirth.personKey, 'p42');
  assert.match(stranger.personKey, /^l:/);
  assert.equal(people.find(p => p.key === 'p42').name, 'Krittapak Seangsawat');
});

test('a birth date links another spelling of the same name, never a different name', () => {
  assert.equal(sameSpelling('Ciaudio Rafael Do Nascimento Santos', 'Claudio Rafael Do Nascimento Santos'), true);
  assert.equal(sameSpelling('Athit Berg', 'Athitstephen Berg'), true);
  assert.equal(sameSpelling('Leandro Assumpcao Da Silva', 'Thiago Rodrigues Da Silva'), false);
  assert.equal(sameSpelling('Napat Phaosiri', 'Napat Suemanotham'), false);
  const official = row({ providerPersonId: 9, name: 'Thiago Rodrigues Da Silva', dateOfBirth: '1996-01-06' });
  const other = row({ name: 'LEANDRO ASSUMPCAO DA SILVA', team: 'X FC', dateOfBirth: '1996-01-06' });
  buildPeople([ds(1, 'T1', '2026/27', [official]), ds(2, 'T1', '2025/26', [other])]);
  assert.match(other.personKey, /^l:/);
});

test('unknown figures stay unknown in season totals; names compare by words', () => {
  assert.equal(seasonTotals([{ stats: stats(1, 90) }, { stats: { ...stats(1, 90), minutes: null } }]).minutes, null);
  assert.equal(seasonTotals([{ stats: stats(1, 90) }, { stats: stats(2, 100) }]).appearances, 3);
  assert.equal(nameKey('ANAN  YODSANGWAL'), nameKey('Yodsangwal Anan'));
  assert.equal(personShard('p7'), personShard('p7'));
  assert.match(personShard('l:ANAN|2001-07-09'), /^people-\d{2}\.json$/);
});
