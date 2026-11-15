// บอล 7 สี data (16 Nov 2026): the Channel 7HD schools 7-a-side competition, downloaded read-only from the site's own
// public endpoints and published as one file. No invented rows: blanks stay blank, shoot-outs only after a draw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, homeFeatures, flightOf, API, SITE } from '../scripts/champ7-sync/sync.mjs';
import { buildPublic, gameOf, lineOf, score, scorersOf, championsOf, roundsOf, gate } from '../scripts/champ7-sync/build.mjs';

const game = (no, group, time, a, sa, b, sb, pens) => ({ nocoId: '1', matchNo: String(no), group, phase: 'รอบสอง (128 ทีม)', round: 'รอบสอง (128 ทีม)', time,
  summaryScore: null, penaltyKick: pens ? pens.join('-') : '', teamA: { school: a, team: a, score: sa }, teamB: { school: '', team: b, score: sb },
  penaltyKicks: [{ name: 'Penalty', status: !!pens, scoreA: pens ? String(pens[0]) : '', scoreB: pens ? String(pens[1]) : '' }] });
const session = (id, start, venueId, round, matches) => ({ id, roundName: round, venueId, startTime: start, status: 'SCHEDULED',
  matchDetail: { liveStream: { name: `วันที่ ${start.slice(0, 10)} ${round}`, url: `https://www.ch7.com/th/livestream/football2026/${id}/` },
    matchResult: { format: 'SCORE', phase: round, matches } } });

const SESSIONS = [
  session(10, '2026-11-12 08:30:00+07:00', 144, 'รอบสอง (128 ทีม)', [
    game(623, 'สาย 1', '08:30', 'มาบยางพรวิทยาคม', '4', 'ปากกรานพิทยา', '0'),
    game(624, 'สาย 1', '09:10', 'ชุมชนวัดหนองค้อ', '2', ' ร่มไทรวิทยา ', '2', [4, 5])]),
  session(11, '2026-11-16 08:30:00+07:00', 144, 'รอบสาม (64 ทีม)', [
    { ...game(687, 'สาย 1', '08:30', 'มาบยางพรวิทยาคม', '', 'ร่มไทรวิทยา', ''), round: 'รอบสาม (64 ทีม)', phase: 'รอบสาม (64 ทีม)' }]),
  session(12, '2026-11-13 08:30:00+07:00', 146, 'รอบสอง (128 ทีม)', [game(640, 'สาย 2', '10:30', 'หัวหิน', '0', 'สนามชัยเขต', '2')]),
];
const flight = [
  '1:["$","div",null,{"children":"x"}]\n',
  `2:${JSON.stringify({ features: [{ contentType: 'feature', contentName: 'อันดับดาวซัลโว', isVisible: true, updatedAt: '2026-09-21',
    visibilityRules: { goldenBootPlayers: [{ id: 'gb-1', playerName: 'ก ข', schoolName: 'โรงเรียน ก', goals: 5 }, { id: 'gb-2', playerName: 'ค ง', schoolName: 'โรงเรียน ข', goals: 4 },
      { id: 'gb-3', playerName: 'จ ฉ', schoolName: 'โรงเรียน ค', goals: 5 }] } }] })}\n`,
  `3:["$","$L82",null,${JSON.stringify({ title: 'ทำเนียบแชมป์', achievements: [
    { id: 1, roundTitle: '2024', year: 2024, schoolName: 'ภัทรบพิตร', highlights: [{ label: 'ดาวซัลโว', value: "ช ซ <br class='block md:hidden' /> (ภัทรบพิตร) จำนวน 9 ประตู", displayOrder: 2 }, { label: 'นักฟุตบอลยอดเยี่ยม', value: 'ฌ ญ (ภัทรบพิตร)', displayOrder: 1 }],
      actionButton: { url: 'https://champ7hd-static-prod.ch7.com/files/achievements/2024.pdf', enable: true, visible: true } },
    { id: 2, roundTitle: '2025', year: 2025, schoolName: 'องค์การบริหารส่วนจังหวัดชัยนาท', highlights: '$7d:props', actionButton: { url: 'javascript:alert(1)', enable: true } }] })}]\n`,
].join('');
const HTML = `<html><body><script>self.__next_f.push([0])</script>${flight.match(/[\s\S]{1,120}/g).map(c => `<script>self.__next_f.push(${JSON.stringify([1, c])})</script>`).join('')}</body></html>`;

function fakeSite({ matches = SESSIONS } = {}) {
  const calls = [];
  const json = body => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  const impl = async (url) => {
    calls.push(url);
    const u = new URL(url);
    if (url === `${SITE}/football2026/home`) return new Response(HTML, { status: 200 });
    if (!url.startsWith(API)) return new Response('no', { status: 404 });
    const path = u.pathname.replace('/champ7hd/api/bff', ''), page = Number(u.searchParams.get('page') ?? 1);
    if (path === '/sport-events/slug/football2026') return json({ statusCode: 200, data: { id: 4, slug: 'football2026', name: 'ฟุตบอลนักเรียน', year: 2026, themeConfig: { app: { dateText: 'เริ่มแข่งขัน วันที่\n 22 ต.ค. - 06 ธ.ค. 2569' } } } });
    if (path === '/competitions') return json({ statusCode: 200, data: [
      { id: 1, name: 'รอบสอง (128 ทีม)', competitionGroup: 'รอบคัดเลือก - รอบ 16 ทีม', startDate: '2026-11-12', displayOrder: 4 },
      { id: 2, name: 'รอบสาม (64 ทีม)', competitionGroup: 'รอบคัดเลือก - รอบ 16 ทีม', startDate: '2026-11-16', displayOrder: 5 },
      { id: 3, name: 'รอบ 8 ทีม', competitionGroup: 'รอบ 8 ทีม', startDate: null, displayOrder: 9 },
      { id: 4, name: 'รอบสี่ (32 ทีม)', competitionGroup: 'รอบคัดเลือก - รอบ 16 ทีม', startDate: null, displayOrder: 6 }], pagination: { total: 4, limit: 1000, page: 1 } });
    if (path === '/venues') return json({ statusCode: 200, data: [{ id: 144, name: 'สนามกีฬาจุฬาลงกรณ์', prefix: null }, { id: 146, name: 'สนามเทพหัสดินหรือสนามจินดารักษ์', prefix: null }, { id: 999, name: 'ไม่ได้ใช้' }] });
    // Two pages (limit 2) so paging is exercised.
    if (path === '/matches') return json({ statusCode: 200, data: matches.slice((page - 1) * 2, page * 2), pagination: { total: matches.length, limit: 2, page } });
    return new Response('no', { status: 404 });
  };
  return { impl, calls };
}

test('scores and lines are read as published; blanks stay blank', () => {
  assert.equal(score('4'), 4); assert.equal(score(' 0 '), 0); assert.equal(score(''), null); assert.equal(score(null), null); assert.equal(score('x'), null);
  assert.deepEqual(lineOf('สาย 14'), { line: 14 }); assert.deepEqual(lineOf('กลุ่ม A'), { group: 'กลุ่ม A' }); assert.deepEqual(lineOf(''), {});
  const s = { id: 1, round: 'R', venue: 2, date: '2026-11-12' };
  assert.equal(gameOf({ matchNo: '', teamA: { team: 'a' }, teamB: { team: 'b' } }, s), null, 'no number, no row');
  assert.deepEqual(gameOf(game(1, 'สาย 3', '08:30', 'ก', '1', 'ข', ''), s).sa, null, 'one side blank → both blank');
  assert.equal(gameOf(game(3, 'สาย 3', '08.55', 'ก', '1', 'ข', '0'), s).time, '08:55', 'both ways of writing the time');
  assert.equal(gameOf(game(4, 'สาย 3', '9:05 น.', 'ก', '1', 'ข', '0'), s).time, '09:05');
  assert.equal(gameOf(game(5, 'สาย 3', 'TBC', 'ก', '1', 'ข', '0'), s).time, null);
  const shootoutWithoutDraw = gameOf(game(2, 'สาย 3', '08:30', 'ก', '2', 'ข', '1', [4, 3]), s);
  assert.equal('pa' in shootoutWithoutDraw, false, 'a shoot-out is only kept after a draw');
});

test('flight data, top scorers and past champions are read from the home page', () => {
  assert.match(flightOf(HTML), /achievements/);
  const f = homeFeatures(HTML);
  assert.equal(f.goldenBoot.length, 1);
  assert.equal(f.achievements.length, 2);
  assert.deepEqual(scorersOf(f).map(r => [r.rank, r.name, r.goals]), [[1, 'ก ข', 5], [1, 'จ ฉ', 5], [2, 'ค ง', 4]]);
  const champs = championsOf(f);
  assert.deepEqual(champs.map(c => c.year), [2025, 2024]);
  assert.deepEqual(champs[1].highlights.map(h => h.label), ['นักฟุตบอลยอดเยี่ยม', 'ดาวซัลโว'], 'highlights in the site\'s order');
  assert.equal(champs[1].highlights[1].value, 'ช ซ (ภัทรบพิตร) จำนวน 9 ประตู', 'markup left by the site\'s editor is taken out');
  assert.equal(champs[0].results, null, 'only https links are kept');
  assert.deepEqual(champs[0].highlights, [], 'an unresolved reference is not shown');
});

test('rounds: dated rounds by date, later rounds in the site\'s order', () => {
  const rows = roundsOf([{ name: 'รอบ 8 ทีม', displayOrder: 9 }, { name: 'รอบสี่ (32 ทีม)', displayOrder: 6 }, { name: 'B', displayOrder: 2, startDate: '2026-11-02' },
    { name: 'A', displayOrder: 1, startDate: '2026-10-22' }], [{ round: 'A', date: '2026-10-22', sa: 1 }, { round: 'B', date: '2026-11-02', sa: null }]);
  assert.deepEqual(rows.map(r => r.name), ['A', 'B', 'รอบสี่ (32 ทีม)', 'รอบ 8 ทีม']);
  assert.deepEqual(rows.map(r => [r.matches, r.played]), [[1, 1], [1, 0], [0, 0], [0, 0]]);
});

test('sync stores the bodies with lineage, builds the public file, and a run with nothing new changes nothing', async () => {
  const root = mkdtempSync(join(tmpdir(), 'champ7-'));
  try {
    const site = fakeSite();
    const first = await run({ event: 'football2026' }, () => {}, root, site.impl);
    assert.equal(first.changed, true);
    assert.ok(site.calls.some(u => u.includes('/matches?') && u.includes('page=2')), 'second page fetched');
    const manifest = JSON.parse(readFileSync(join(root, 'data/champ7/football2026/manifest.json'), 'utf8'));
    assert.equal(manifest.files.length, 5);
    for (const f of manifest.files) { assert.match(f.url, /^https:\/\/www\.ch7\.com\/champ7hd\//); assert.match(f.sha256, /^[0-9a-f]{64}$/); assert.ok(f.retrievedAt); }
    assert.ok(manifest.files.find(f => f.file.endsWith('home-features.json')).pageSha256, 'the page hash is kept too');
    const pub = JSON.parse(readFileSync(join(root, 'data/public/champ7-football2026.json'), 'utf8'));
    assert.equal(pub.matches.length, 4);
    assert.deepEqual(pub.matches.map(m => m.no), [623, 624, 640, 687], 'by date and time');
    const m624 = pub.matches.find(m => m.no === 624);
    assert.deepEqual([m624.b, m624.sa, m624.sb, m624.pa, m624.pb, m624.line], ['ร่มไทรวิทยา', 2, 2, 4, 5, 1]);
    assert.deepEqual(Object.keys(pub.venues).sort(), ['144', '146'], 'only venues in use');
    assert.equal(pub.sessions[0].watch, 'https://www.ch7.com/th/livestream/football2026/10/');
    assert.deepEqual(pub.rounds.map(r => r.name), ['รอบสอง (128 ทีม)', 'รอบสาม (64 ทีม)', 'รอบสี่ (32 ทีม)', 'รอบ 8 ทีม']);
    assert.equal(pub.scorers.length, 3);
    assert.equal(pub.champions.length, 2);
    assert.equal(pub.event.year, 2026);
    const index = JSON.parse(readFileSync(join(root, 'data/public/champ7-index.json'), 'utf8'));
    assert.deepEqual(index.events.map(e => e.file), ['champ7-football2026.json']);
    const runs = readFileSync(join(root, 'data/champ7/runs.jsonl'), 'utf8').trim().split('\n');
    assert.equal(runs.length, 1);

    const again = await run({ event: 'football2026' }, () => {}, root, fakeSite().impl);
    assert.equal(again.changed, false, 'same bodies → no change');
    assert.equal(readFileSync(join(root, 'data/champ7/runs.jsonl'), 'utf8').trim().split('\n').length, 1, 'no run line without a change');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('publish gate: matches gone or scores taken back stop the publish', async () => {
  const prev = buildPublic({ matches: { data: SESSIONS } });
  assert.throws(() => gate(buildPublic({ matches: { data: SESSIONS.slice(1) } }), prev), /missing/);
  assert.throws(() => gate(buildPublic({ matches: { data: [] } }), prev), /No matches/);
  assert.doesNotThrow(() => gate(prev, prev));
  const root = mkdtempSync(join(tmpdir(), 'champ7-'));
  try {
    await run({ event: 'football2026' }, () => {}, root, fakeSite().impl);
    const before = readFileSync(join(root, 'data/public/champ7-football2026.json'), 'utf8');
    await assert.rejects(run({ event: 'football2026' }, () => {}, root, fakeSite({ matches: SESSIONS.slice(0, 1) }).impl), /missing/);
    assert.equal(readFileSync(join(root, 'data/public/champ7-football2026.json'), 'utf8'), before, 'the published file is kept');
    await assert.rejects(run({ event: 'football2026' }, () => {}, root, fakeSite({ matches: [] }).impl), /empty/);
    assert.ok(existsSync(join(root, 'data/public/champ7-football2026.json')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
