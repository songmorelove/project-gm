// Thai clubs in Asia (22 Nov 2026): the parsers for the AFC JSON and the AFF pages, on samples shaped like the real
// responses, plus checks on the published file when it exists (run by the data workflow after each download).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afcMatch, afcTables, affMatches, affTables, bangkok, competitionView, decode, listDate, problems, run, thaiClubOf, SEASON } from '../scripts/asia-sync/sync.mjs';

const afcPlayed = {
  matchId: 'd3x5', status: 'played', timeVenueUTC: '12:15:00', noTime: false, dateVenue: '2026-09-15',
  stadium: { name: 'Sultan Ibrahim Stadium' },
  homeTeam: { id: 'jdt', name: "Johor Darul Ta'zim", teamCountryCode: 'MAS' },
  awayTeam: { id: '7tsq', name: 'Buriram United', teamCountryCode: 'THA' },
  result: { homeGoals: 1, awayGoals: 1, winner: 'draw',
    goals: [{ timeMinSecAdvanced: "26'", playerName: 'Óscar Arribas', teamId: 'jdt', ownGoal: false, penaltyGoal: false },
      { timeMinSecAdvanced: "43'", playerName: 'Stefan Schimmer', teamId: '7tsq', ownGoal: false, penaltyGoal: false }],
    directRedCards: [], secondYellowCards: [],
    scoreByPeriods: { extraTime: { home: null, away: null }, penalty: { home: null, away: null } } },
  stage: { name: 'LEAGUE STAGE' }, group: { name: 'East' },
};
const afcScheduled = { ...afcPlayed, matchId: 'x9', status: 'scheduled', dateVenue: '2026-12-01', timeVenueUTC: '12:15:00',
  homeTeam: { id: '7tsq', name: 'Buriram United', teamCountryCode: 'THA' }, awayTeam: { id: 'kyo', name: 'Kyoto Sanga', teamCountryCode: 'JPN' },
  result: { homeGoals: 0, awayGoals: 0, goals: [] } };

test('AFC: a played match keeps the score and scorers, times are in Bangkok', () => {
  const m = afcMatch(afcPlayed, 'acl-elite');
  assert.deepEqual(m.score, [1, 1]);
  assert.equal(m.date, '2026-09-15'); assert.equal(m.time, '19:15');
  assert.equal(m.group, 'East'); assert.equal(m.stage, 'LEAGUE STAGE');
  assert.equal(m.away.club, 'Buriram United'); assert.equal(m.home.club, null);
  assert.deepEqual(m.goals.map(g => [g.minute, g.side]), [["26'", 'home'], ["43'", 'away']]);
  assert.equal(m.penalties, null); assert.equal(m.extraTime, null);
});

test('AFC: the source writes 0–0 into matches not played yet; we show no score', () => {
  const m = afcMatch(afcScheduled, 'acl-elite');
  assert.equal(m.status, 'scheduled'); assert.equal(m.score, null); assert.deepEqual(m.goals, []);
  assert.equal(m.time, '19:15');
});

test('AFC: tables keep the source order and our club names', () => {
  const [g] = afcTables({ data: [{ stageName: 'LEAGUE STAGE', groupName: 'East', standings: [
    { teamId: '7tsq', name: 'Buriram United', teamCountryCode: 'THA', rank: 8, played: 4, won: 1, drawn: 2, lost: 1, goalsFor: 4, goalsAgainst: 4, points: 5 },
    { teamId: 'vis', name: 'Vissel Kobe', teamCountryCode: 'JPN', rank: 1, played: 4, won: 4, drawn: 0, lost: 0, goalsFor: 8, goalsAgainst: 3, points: 12 }] }] });
  assert.deepEqual(g.rows.map(r => r.team.name), ['Vissel Kobe', 'Buriram United']);
  assert.equal(g.rows[1].team.club, 'Buriram United');
});

const affHtml = `
<div id="scroll-7" class="mn-dt-part"> <div class="hdng-div-match"> <div class="btm-div-hdngs"> <h3>Nov 18 2026</h3> <img src="x.svg"> <h3>Wednesday</h3> </div> </div>
<div class="match-card-box"> <div class="first-card-match '' "> <div class="team-flag-name-nd-score"> <div class="flag-nd-name"> <img src="https://content.aseanutdfc.com/prod/teams/50pm3chb952dxw0qgpmaw84kc-1780989208.png" alt="team flag"> <h4> Tampines Rovers </h4> </div> </div>
<div class="vs-dtl-main"> <h3> 3 </h3> <div class="other-details"> <div class="grp-dtl"> Group A </div> <div class="vs-dtl"> <h4>vs</h4> <p>full time</p> </div> <a href="https://aseanutdfc.com/asean-club-championship/match/1xwk3hoqo00zxj5u1xidacc2c/details" class="vs-dt-a stretched-link">Match details</a> </div> <h3> 2 </h3> </div>
<div class="team-flag-name-nd-score scnd-team"> <div class="flag-nd-name"> <img src="https://content.aseanutdfc.com/prod/teams/edzwqfv0kita8wxi5oyo49do4-1780995588.png" alt="team flag"> <h4> Ratchaburi </h4> </div> </div> </div> </div> </div>
<div id="scroll-9" class="mn-dt-part"> <div class="hdng-div-match"> <div class="btm-div-hdngs"> <h3>Dec 09 2026</h3> <img src="x.svg"> <h3>Wednesday</h3> </div> </div>
<div class="match-card-box"> <div class="first-card-match '' "> <div class="team-flag-name-nd-score"> <div class="flag-nd-name"> <img src="https://content.aseanutdfc.com/prod/teams/c9qu8s39g7o06ax5z88kxapk9-1780989085.png" alt="team flag"> <h4> Kuching City </h4> </div> </div>
<div class="vs-dtl-main"> <h3> - </h3> <div class="other-details"> <div class="grp-dtl"> Group A </div> <div class="vs-dtl"> <h4> <time datetime="2026-12-09T13:00:00Z" data-match-kickoff="2026-12-09T13:00:00Z" data-match-format="time">08:00 pm</time> </h4> <p><time datetime="2026-12-09T13:00:00Z">Dec 09, 2026</time></p> </div> <a href="https://aseanutdfc.com/asean-club-championship/match/3do14fqyr05jxuf8lqssm9hck/details" class="vs-dt-a stretched-link">Match details</a> </div> <h3> - </h3> </div>
<div class="team-flag-name-nd-score scnd-team"> <div class="flag-nd-name"> <img src="https://content.aseanutdfc.com/prod/teams/7tsq0z1iiv6nxgqeh16ikhk0r-1780989179.png" alt="team flag"> <h4> Buriram United </h4> </div> </div> </div> </div> </div>
<div id="scroll-4" class="mn-dt-part"> <div class="hdng-div-match"> <div class="btm-div-hdngs"> <h3>Sep 14 2026</h3> <img src="x.svg"> <h3>Monday</h3> </div> </div>
<div class="match-card-box"> <div class="first-card-match '' "> <div class="team-flag-name-nd-score"> <div class="flag-nd-name"> <img src="https://content.aseanutdfc.com/prod/teams/6lft-1.png" alt="team flag"> <h4> Shan United </h4> </div> </div>
<div class="vs-dtl-main"> <h3> 1 </h3> <div class="other-details"> <div class="grp-dtl"> 2nd Leg </div> <div class="vs-dtl"> <h4>vs</h4> <p>full time</p> <p>Penalties: 3 - 2</p> <p>Aggregate:<span> 3 - 3</span> </p> </div> <a href="https://aseanutdfc.com/asean-club-championship/match/abc123/details" class="vs-dt-a stretched-link">Match details</a> </div> <h3> 0 </h3> </div>
<div class="team-flag-name-nd-score scnd-team"> <div class="flag-nd-name"> <img src="https://content.aseanutdfc.com/prod/teams/2q15-1.png" alt="team flag"> <h4> Ezra </h4> </div> </div> </div> </div> </div>`;

test('AFF: played, scheduled and two-legged matches are read from the match list', () => {
  const [a, b, c] = affMatches(affHtml);
  assert.deepEqual([a.home.name, a.score, a.away.name, a.group, a.date, a.status], ['Tampines Rovers', [3, 2], 'Ratchaburi', 'Group A', '2026-11-18', 'played']);
  assert.equal(a.away.club, 'Ratchaburi FC');
  assert.deepEqual([b.status, b.score, b.date, b.time, b.away.club], ['scheduled', null, '2026-12-09', '20:00', 'Buriram United']);
  assert.deepEqual([c.leg, c.stage, c.score, c.penalties, c.aggregate], ['2nd Leg', 'QUALIFIER', [1, 0], [3, 2], [3, 3]]);
});

const affTable = `<table class="table trnament-cus-table"> <thead> <tr> <th scope="col">Group A</th> <th>MP</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>PTS</th> </tr> </thead> <tbody>
<tr> <th scope="row" class="flg-th"> <img src="https://content.aseanutdfc.com/prod/teams/50pm3chb952dxw0qgpmaw84kc-1.png" alt="team flag image"> Tampines Rovers </th> <td>2</td> <td>1</td> <td>1</td> <td>0</td> <td>5</td> <td>4</td> <td>+1</td> <td>4</td> </tr>
<tr> <th scope="row" class="flg-th"> <img src="https://content.aseanutdfc.com/prod/teams/edzwqfv0kita8wxi5oyo49do4-1.png" alt="team flag image"> Ratchaburi </th> <td>2</td> <td>0</td> <td>1</td> <td>1</td> <td>3</td> <td>4</td> <td>-1</td> <td>1</td> </tr>
</tbody></table>`;

test('AFF: group tables are read in the published order', () => {
  const [t] = affTables(affTable);
  assert.equal(t.group, 'Group A');
  assert.deepEqual(t.rows.map(r => [r.rank, r.team.name, r.played, r.points, r.goalsFor, r.goalsAgainst]), [[1, 'Tampines Rovers', 2, 4, 5, 4], [2, 'Ratchaburi', 2, 1, 3, 4]]);
  assert.equal(t.rows[1].team.club, 'Ratchaburi FC');
});

test('only the groups a Thai club plays in are kept, with every match of those groups', () => {
  const ms = [afcMatch(afcPlayed, 'acl-elite'), afcMatch({ ...afcPlayed, matchId: 'west1', group: { name: 'West' },
    homeTeam: { id: 'h', name: 'Al Hilal', teamCountryCode: 'KSA' }, awayTeam: { id: 'a', name: 'Al Ain', teamCountryCode: 'UAE' } }, 'acl-elite'),
    afcMatch({ ...afcPlayed, matchId: 'east2', homeTeam: { id: 'v', name: 'Vissel Kobe', teamCountryCode: 'JPN' }, awayTeam: { id: 'k', name: 'Kashima Antlers', teamCountryCode: 'JPN' } }, 'acl-elite')];
  const v = competitionView({ id: 'acl-elite', name: 'x', short: 'x', organiser: 'AFC', page: 'p' }, ms, []);
  assert.deepEqual(v.matches.map(m => m.id).sort(), ['d3x5', 'east2']);
  assert.deepEqual(v.thaiClubs, ['Buriram United']);
});

test('a table row that does not add up is caught before it replaces the last good copy', () => {
  const bad = { matches: [afcMatch(afcPlayed, 'acl-elite')], thaiClubs: ['Buriram United'], tables: [{ group: 'East', rows: [{ team: { name: 'X' }, played: 3, won: 1, drawn: 1, lost: 0, points: 4 }] }] };
  assert.ok(problems(bad).some(p => /does not add up/.test(p)));
});

test('when a source fails, that competition keeps its last good copy', async () => {
  const root = mkdtempSync(join(tmpdir(), 'asia-'));
  mkdirSync(join(root, 'data/public'), { recursive: true });
  const kept = { id: 'shopee-cup', name: 'Shopee Cup', short: 'Shopee Cup', thaiClubs: ['Port FC'], tables: [], matches: [{ id: 'old' }] };
  writeFileSync(join(root, 'data/public', `asia-${SEASON.slug}.json`), JSON.stringify({ season: SEASON.label, competitions: [kept] }));
  const fetchImpl = async url => {
    if (String(url).includes('aseanutdfc')) return { ok: false, status: 403 };
    if (String(url).includes('standings')) return { ok: true, json: async () => ({ data: [] }) };
    return { ok: true, json: async () => ({ data: [afcPlayed, afcScheduled] }) };
  };
  const r = await run({ fetchImpl, root, log: () => {}, now: new Date('2026-11-22T00:00:00Z') });
  const out = JSON.parse(readFileSync(join(root, 'data/public', `asia-${SEASON.slug}.json`), 'utf8'));
  assert.equal(r.changed, true);
  assert.ok(r.failures.some(f => f.startsWith('shopee-cup')));
  const shopee = out.competitions.find(c => c.id === 'shopee-cup');
  assert.equal(shopee.stale, true); assert.deepEqual(shopee.matches, [{ id: 'old' }]);
  assert.equal(out.competitions.find(c => c.id === 'acl-elite').matches.length, 2);
});

test('helpers: Bangkok time, list dates, entities, club names', () => {
  assert.deepEqual(bangkok('2026-12-09T13:00:00Z'), { date: '2026-12-09', time: '20:00' });
  assert.deepEqual(bangkok('2026-12-01T18:30:00Z'), { date: '2026-12-02', time: '01:30' });
  assert.equal(listDate('Nov 18 2026'), '2026-11-18');
  assert.equal(decode("Johor Darul Ta&#039;zim"), "Johor Darul Ta'zim");
  assert.equal(thaiClubOf('PORT')?.club, 'Port FC');
  assert.equal(thaiClubOf('Port Vale'), null);
});

// The published file (after a download): every played match has a score, no group table contradicts itself,
// and every Thai club in it is one of ours.
const published = join(process.cwd(), 'data/public', `asia-${SEASON.slug}.json`);
test('the published Asia file is consistent', { skip: !existsSync(published) }, () => {
  const d = JSON.parse(readFileSync(published, 'utf8'));
  assert.equal(d.season, SEASON.label);
  assert.ok(d.competitions.length >= 1);
  for (const c of d.competitions) {
    assert.deepEqual(problems(c), [], c.id);
    for (const m of c.matches) for (const t of [m.home, m.away]) if (t.country === 'THA') assert.ok(t.club, `${c.id}: Thai club without our name: ${t.name}`);
  }
});

// QC on dev (22 Nov 2026): the page could not load its file on Vercel because the build's copy step only knew the older
// file names. Both the copy step and the data route must accept the Asia files.
test('the hosted build copies the Asia files and the data route serves them', () => {
  const copy = readFileSync(new URL('../scripts/copy-public-data.mjs', import.meta.url), 'utf8');
  const route = readFileSync(new URL('../app/api/public-data/route.ts', import.meta.url), 'utf8');
  const pattern = src => new RegExp(/\/(\^\(index[^/]*\$)\//.exec(src)[1]);
  for (const f of [`asia-${SEASON.slug}.json`, 'asia-index.json']) {
    assert.ok(pattern(copy).test(f), `copy step: ${f}`);
    assert.ok(pattern(route).test(f), `data route: ${f}`);
  }
});
