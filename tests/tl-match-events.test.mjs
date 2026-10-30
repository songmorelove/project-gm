import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyIcon, buildEvents } from '../scripts/tl-sync/match-events.mjs';
import { validReportShape } from '../application/match-report-read.mjs';

const icon = (rgb, filled, size = 32) => {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let p = 0; p < size * size; p++) {
    const on = p < size * size * filled;
    data.set(on ? [...rgb, 255] : [0, 0, 0, 0], p * 4);
  }
  return { data, width: size, height: size };
};

test('event icons are classified by colour and fill, unknown icons stay unknown', () => {
  assert.equal(classifyIcon(icon([255, 224, 0], 0.69)), 'yellow');
  assert.equal(classifyIcon(icon([0, 175, 255], 0.29, 30)), 'sub_in');
  assert.equal(classifyIcon(icon([235, 13, 13], 0.30)), 'sub_out');
  assert.equal(classifyIcon(icon([228, 14, 14], 0.73, 30)), 'red');
  assert.equal(classifyIcon(icon([41, 41, 41], 0.30, 64)), 'goal');
  assert.equal(classifyIcon(icon([20, 160, 60], 0.5)), null);
  assert.equal(classifyIcon(icon([0, 0, 0], 0)), null);
});

const lineups = {
  home: [...Array.from({ length: 11 }, (_, i) => ({ number: i + 1, starter: true })), { number: 20, starter: false }],
  away: [...Array.from({ length: 11 }, (_, i) => ({ number: i + 1, starter: true })), { number: 30, starter: false }],
};

test('own goals, penalties, second yellows and substitutions reconcile with the score', () => {
  const raw = [
    { minute: 10, side: 'home', player: 4, kind: 'goal' },
    { minute: 20, side: 'home', player: 5, kind: 'yellow' },
    { minute: 46, side: 'home', player: 20, kind: 'sub_in' },
    { minute: 46, side: 'home', player: 9, kind: 'sub_out' },
    { minute: '45+2', side: 'away', player: 7, kind: 'goal' },
    { minute: 70, side: 'home', player: 5, kind: 'yellow' },
    { minute: 80, side: 'away', player: 3, kind: 'red' },
  ];
  const marks = [{ side: 'home', player: 4, minute: 10, mark: 'OG' }, { side: 'away', player: 7, minute: '45+2', mark: 'P' }];
  const { events, problem } = buildEvents({ raw, marks }, { lineups, homeScore: 0, awayScore: 2 });
  assert.equal(problem, undefined);
  assert.deepEqual(events.map(e => [e.minute, e.side, e.type, e.player, e.out]), [
    [10, 'home', 'own_goal', 4, undefined], [20, 'home', 'yellow', 5, undefined], ['45+2', 'away', 'penalty_goal', 7, undefined],
    [46, 'home', 'substitution', 20, 9], [70, 'home', 'second_yellow', 5, undefined], [80, 'away', 'red_card', 3, undefined],
  ]);
});

test('a report whose goals do not add up to the official score is held back, not published', () => {
  const raw = [1, 2, 3].map(n => ({ minute: n * 10, side: 'home', player: n, kind: 'goal' }));
  assert.match(buildEvents({ raw, marks: [] }, { lineups, homeScore: 2, awayScore: 0 }).problem, /do not match the score 2-0/);
  assert.match(buildEvents({ raw: [{ minute: 5, side: 'home', player: 99, kind: 'yellow' }], marks: [] }, { lineups, homeScore: 0, awayScore: 0 }).problem, /not in the home line-up/);
  assert.match(buildEvents({ raw: [{ minute: 5, side: 'home', player: 20, kind: 'sub_in' }], marks: [] }, { lineups, homeScore: 0, awayScore: 0 }).problem, /substitution pairs/);
});

test('a table goal the line-up block does not show is dropped only when that makes the score agree', () => {
  const raw = [{ minute: 12, side: 'home', player: 9, kind: 'goal' }, { minute: 66, side: 'away', player: 5, kind: 'goal' }];
  const blockGoals = [{ side: 'home', minute: 12 }];
  const { events } = buildEvents({ raw, marks: [], blockGoals }, { lineups, homeScore: 1, awayScore: 0 });
  assert.deepEqual(events.map(e => `${e.side}${e.minute}`), ['home12']);
  // Without the confirmation the match stays held back.
  assert.match(buildEvents({ raw, marks: [], blockGoals: [] }, { lineups, homeScore: 1, awayScore: 0 }).problem, /do not match/);
  // A report that already agrees is untouched by the block.
  assert.equal(buildEvents({ raw, marks: [], blockGoals: [] }, { lineups, homeScore: 1, awayScore: 1 }).events.length, 2);
});

test('a special-score row the official score leaves out is dropped only when the confirmed goals then agree', () => {
  // Ayutthaya PK 0-1 Chamchuri (2026/27): the table has a home "SPECIAL SCORE" at 25' and the away goal at 5'.
  const raw = [{ minute: 5, side: 'away', player: 9, kind: 'goal' }, { minute: 46, side: 'home', player: 20, kind: 'sub_in' }, { minute: 46, side: 'home', player: 4, kind: 'sub_out' }];
  const special = { home: 1, away: 0 };
  const { events, problem } = buildEvents({ raw, marks: [], special, blockGoals: [{ side: 'away', minute: 5 }] }, { lineups, homeScore: 0, awayScore: 1 });
  assert.equal(problem, undefined);
  assert.deepEqual(events.map(e => `${e.side}${e.minute}${e.type}`), ['away5goal', 'home46substitution']);
  // An awarded result that is in the official score still counts.
  assert.equal(buildEvents({ raw, marks: [], special, blockGoals: [{ side: 'away', minute: 5 }] }, { lineups, homeScore: 1, awayScore: 1 }).events.length, 2);
  // Dropping the row must make the score agree exactly; otherwise the report stays held back.
  assert.match(buildEvents({ raw, marks: [], special, blockGoals: [{ side: 'away', minute: 5 }] }, { lineups, homeScore: 0, awayScore: 2 }).problem, /do not match/);
  assert.match(buildEvents({ raw, marks: [], special, blockGoals: [] }, { lineups, homeScore: 0, awayScore: 1 }).problem, /do not match/);
});

test('a report shirt number that differs from the starting list is matched by the full name', () => {
  const named = { home: lineups.home.map(p => ({ ...p, name: p.number === 10 ? 'RAYNER MORAES COSTA' : `P${p.number}` })), away: lineups.away };
  const raw = [{ minute: 61, side: 'home', player: 100, name: 'Rayner  Moraes Costa', kind: 'goal' }];
  assert.deepEqual(buildEvents({ raw, marks: [] }, { lineups: named, homeScore: 1, awayScore: 0 }).events, [{ minute: 61, side: 'home', type: 'goal', player: 10 }]);
  assert.match(buildEvents({ raw: [{ ...raw[0], name: 'SOMEONE ELSE' }], marks: [] }, { lineups: named, homeScore: 1, awayScore: 0 }).problem, /not in the home line-up/);
});

test('published line-ups with events are valid reports; held-back matches carry no events', () => {
  const reports = JSON.parse(readFileSync(new URL('../data/public/thaileague-226-lineups.json', import.meta.url), 'utf8'));
  for (const [id, r] of Object.entries(reports)) {
    if (r.eventsAvailable) assert.ok(validReportShape(r, JSON.stringify(['thaileague', r.season, r.tournament, r.sourceMatchNumber])), id);
    if (r.eventsProblem) assert.equal(r.events.length, 0, id);
    if (r.eventsAvailable) {
      const goals = { home: 0, away: 0 };
      for (const e of r.events) {
        if (e.type === 'goal' || e.type === 'penalty_goal') goals[e.side]++;
        if (e.type === 'own_goal') goals[e.side === 'home' ? 'away' : 'home']++;
        assert.ok(r.lineups[e.side].some(p => p.number === e.player), `${id} player ${e.player}`);
      }
      assert.deepEqual([goals.home, goals.away], [r.homeScore, r.awayScore], id);
    }
  }
});
