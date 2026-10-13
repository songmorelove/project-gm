import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { readStartingList, validateStartingList } from '../scripts/tl-sync/starting-list.mjs';

const base = new URL('../data-staging/thai-league-2/2026-27/', import.meta.url);
const reviewed = readdirSync(base).filter(d => existsSync(new URL(`${d}/starting-list-en.pdf`, base)) && existsSync(new URL(`${d}/report.json`, base)));

test('parser agrees with every human-reviewed 2026/27 line-up (starters, substitutes)', async () => {
  assert.ok(reviewed.length >= 30);
  let captainsAgree = 0, sides = 0;
  for (const dir of reviewed) {
    const sheet = await readStartingList(readFileSync(new URL(`${dir}/starting-list-en.pdf`, base)));
    const report = JSON.parse(readFileSync(new URL(`${dir}/report.json`, base), 'utf8'));
    assert.equal(sheet.date, report.date, dir);
    for (const [i, side] of [[0, 'home'], [1, 'away']]) {
      const nums = list => list.map(p => p.number).sort((a, b) => a - b);
      assert.deepEqual(nums(sheet.teams[i].starters), nums(report.lineups[side].filter(p => p.starter)), `${dir} ${side} starters`);
      assert.deepEqual(nums(sheet.teams[i].substitutes), nums(report.lineups[side].filter(p => !p.starter)), `${dir} ${side} subs`);
      const mine = [...sheet.teams[i].starters, ...sheet.teams[i].substitutes].find(p => p.captain)?.number ?? null;
      const theirs = report.lineups[side].find(p => p.captain)?.number ?? null;
      sides++; if (mine === theirs) captainsAgree++;
      else assert.equal(mine, null, `${dir} ${side}: a captain may be missing from the sheet but never different`);
    }
  }
  assert.ok(captainsAgree >= sides - 2, `${captainsAgree}/${sides} captains`);
});

test('validation rejects sheets that are not an official team sheet', () => {
  const p = n => ({ number: n, name: `P${n}`, position: n === 1 ? 'GK' : 'DF', captain: false });
  const team = (name, count) => ({ name, starters: Array.from({ length: count }, (_, i) => p(i + 1)), substitutes: [] });
  assert.throws(() => validateStartingList({ teams: [team('A', 11)] }), /2 teams/);
  assert.throws(() => validateStartingList({ teams: [team('A', 11), team('B', 10)] }), /10 starters/);
  const dup = team('B', 11); dup.substitutes = [p(5)];
  assert.throws(() => validateStartingList({ teams: [team('A', 11), dup] }), /duplicate/);
  assert.doesNotThrow(() => validateStartingList({ teams: [team('A', 11), team('B', 11)] }));
});
