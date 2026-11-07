import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, parseArgs, API } from '../scripts/tl-sync/sync.mjs';

const json = body => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
const match = (id, status, date, approve = true) => ({ id, match_status: status, start_date: date, is_cancel: false, is_ca_approve: approve,
  home_team: 1, away_team: 2, home_goal_count: status === 2 ? 1 : null, away_goal_count: status === 2 ? 0 : null });

function fakeApi() {
  const calls = [];
  const routes = [
    [/tournament-public\//, () => json({ results: [
      { id: 226, name_en: 'BYD SEAL 5 LEAGUE II 2026/27', season: 33 },
      { id: 229, name_en: 'PEA U-21 YOUNGSTER LEAGUE 2026/27', season: 33 },
      { id: 199, name_en: 'CHANG FA CUP 2024/25', season: 31 }] })],
    [/match-day-match-public\/.*page=1/, () => json({ next: `${API}match-day-match-public/?tournament=226&page=2`,
      results: [match(1, 2, '2026-10-10'), match(2, 2, '2026-10-13', false)] })],
    [/match-day-match-public\/.*page=2/, () => json({ next: null, results: [match(3, 0, '2026-10-17')] })],
    [/tournament-team-dropdown-public/, () => json([{ id: 7141, name_en: 'Police Tero FC' }, { id: 7131, name_en: 'Kasetsart FC' }])],
    [/stage-standing-public/, () => json([{ tournament_team: 7141, point: 9 }])],
    [/top_scorers/, () => json({ result: [{ person_id: 1, goal_for: 5 }] })],
    [/all_players_search.*7141/, () => json({ next: null, results: [{ id: 10, match_count: 6 }] })],
    [/all_players_search.*7131/, () => json({ next: null, results: [{ id: 11 }, { id: 12 }] })],
    [/exports-competition-match/, () => json({ pdf_url: 'https://competition.tl.prod.c0d1um.io/media/tmp/x.pdf' })],
    [/media\/tmp\/x\.pdf/, () => new Response(Buffer.from('%PDF-1.4 test'), { status: 200 })],
  ];
  const fetchStub = async url => {
    calls.push(String(url));
    const route = routes.find(([re]) => re.test(String(url)));
    if (!route) return new Response('nope', { status: 404 });
    return route[1]();
  };
  return { fetchStub, calls };
}

test('parseArgs reads tournament lists and the no-pdfs switch', () => {
  assert.deepEqual(parseArgs(['--tournaments=224,226', '--rosters=226', '--no-pdfs']),
    { tournaments: [224, 226], seasons: 2, rosters: [226], pdfs: 'all', withPdfs: false });
  assert.deepEqual(parseArgs([]), { tournaments: null, seasons: 2, rosters: 'all', pdfs: 'all', withPdfs: true });
  assert.equal(parseArgs(['--seasons=1']).seasons, 1);
});

test('sync stores verbatim API data with lineage and logs the run', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tl-sync-'));
  const { fetchStub, calls } = fakeApi();
  const realFetch = globalThis.fetch;
  globalThis.fetch = fetchStub;
  try {
    const record = await run(parseArgs([]), () => {}, root);
    // The senior-men main competitions and, since 7 Nov 2026, the U-21 Youngster League are picked by default.
    // Default is the latest two seasons that have a main competition (here 33 and 31).
    assert.deepEqual(record.seasons, [33, 31]);
    assert.deepEqual(Object.keys(record.summary).sort(), ['199', '226', '229']);
    const s = record.summary[226];
    assert.equal(s.matches, 3);
    assert.equal(s.finished, 2);
    assert.equal(s.latestResult, '2026-10-13');
    assert.equal(s.players, 3);
    // Two finished matches, but only the CA-approved one gets PDFs (English starting list + match report).
    assert.deepEqual(s.pdfs, { downloaded: 2, cached: 0, failed: 0 });

    const dir = join(root, 'data', 'thaileague', '33', '226');
    const matches = JSON.parse(readFileSync(join(dir, 'matches.json'), 'utf8'));
    assert.deepEqual(matches.map(m => m.id), [1, 2, 3]);
    assert.ok(existsSync(join(root, 'data-raw', 'thaileague', 'pdf', '226', '1-starting-list-en.pdf')));
    assert.ok(existsSync(join(root, 'data-raw', 'thaileague', 'pdf', '226', '1-match-report-en.pdf')));

    const manifest = JSON.parse(readFileSync(join(root, 'data', 'thaileague', '33', 'manifest.json'), 'utf8'));
    for (const f of manifest.files) {
      assert.match(f.url, /^https:\/\/competition\.tl\.prod\.c0d1um\.io\//);
      assert.match(f.sha256, /^[0-9a-f]{64}$/);
      assert.ok(f.retrievedAt);
    }
    assert.equal(readFileSync(join(root, 'data', 'thaileague', 'runs.jsonl'), 'utf8').trim().split('\n').length, 1);
    assert.ok(calls.every(u => !/\/api\/.*(post|delete|write)/i.test(u)), 'read-only GETs only');

    // Second run re-uses cached PDFs instead of downloading again.
    const again = await run(parseArgs([]), () => {}, root);
    assert.deepEqual(again.summary[226].pdfs, { downloaded: 0, cached: 2, failed: 0 });
  } finally {
    globalThis.fetch = realFetch;
    rmSync(root, { recursive: true, force: true });
  }
});
