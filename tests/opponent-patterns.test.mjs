import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../application/opponent-patterns.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { opponentPatterns, periodIndex, median } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

const xi = n => Array.from({ length: 11 }, (_, i) => ({ number: i + 1 + n, name: `P${i + 1 + n}`, position: 'MF', starter: true, captain: false }));
const report = (home, away, events, eventsAvailable) => ({ season: '2026/27', home, away, homeScore: 0, awayScore: 0, lineups: { home: xi(0), away: xi(50) }, events, eventsAvailable });

test('stoppage time stays in its half and late goals land in the last period', () => {
  assert.deepEqual([1, 15, 16, 45, '45+3', 46, 75, 90, '90+5'].map(periodIndex), [0, 0, 1, 2, 2, 3, 4, 5, 5]);
  assert.equal(median([60, 46, 70]), 60); assert.equal(median([]), null);
});

test('own goals count for the other side; cards and changes only for the club; line-up-only matches add starts only', () => {
  const p = opponentPatterns('A', [
    report('A', 'B', [
      { minute: 10, side: 'home', type: 'goal', player: 1 },
      { minute: '45+1', side: 'away', type: 'own_goal', player: 55 },
      { minute: 50, side: 'home', type: 'own_goal', player: 2 },
      { minute: 55, side: 'home', type: 'yellow', player: 3 }, { minute: 80, side: 'home', type: 'second_yellow', player: 3 },
      { minute: 60, side: 'away', type: 'red_card', player: 52 },
      { minute: 58, side: 'home', type: 'substitution', player: 20, out: 4 },
    ]),
    report('C', 'A', [{ minute: 5, side: 'home', type: 'goal', player: 1 }], false),
    report('C', 'D', [{ minute: 5, side: 'home', type: 'goal', player: 1 }]),
  ], '2026/27');
  assert.equal(p.eventMatches, 1); assert.equal(p.lineupMatches, 2);
  assert.deepEqual(p.periods.map(x => [x.scored, x.conceded]), [[1, 0], [0, 0], [1, 0], [0, 1], [0, 0], [0, 0]]);
  assert.equal(p.yellow, 1); assert.equal(p.sentOff, 1); assert.deepEqual(p.firstSubMinutes, [58]);
  assert.equal(p.usualStarters.length, 11);
});
