import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const data = JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/official-snapshot.json', import.meta.url), 'utf8'));
const clubs = new Map(data.standings.map(row => [row[1], [0,0,0,0,0,0,0,0]]));
assert.equal(clubs.size, 18);
assert.equal(data.results.length, 36);
const seen = new Set();
const rounds = new Map();
for (const [round,date,time,home,h,a,away,venue] of data.results) {
  assert.match(date, /^2026-09-\d{2}$/);
  assert.match(time, /^\d{2}:\d{2}$/);
  assert.ok(venue && home !== away && clubs.has(home) && clubs.has(away));
  assert.ok(Number.isInteger(h) && h >= 0 && Number.isInteger(a) && a >= 0);
  const key = `${round}|${home}|${away}`;
  assert.ok(!seen.has(key), `Duplicate ${key}`);
  seen.add(key);
  const roundTeams = rounds.get(round) ?? new Set();
  assert.ok(!roundTeams.has(home) && !roundTeams.has(away), `Repeated club in round ${round}`);
  roundTeams.add(home); roundTeams.add(away); rounds.set(round, roundTeams);
  for (const [name,gf,ga] of [[home,h,a],[away,a,h]]) {
    const s = clubs.get(name);
    s[0]++; s[gf > ga ? 1 : gf === ga ? 2 : 3]++;
    s[4] += gf; s[5] += ga; s[6] += gf-ga; s[7] += gf > ga ? 3 : gf === ga ? 1 : 0;
  }
}
for (const row of data.standings) assert.deepEqual(clubs.get(row[1]), row.slice(2,10), `Standings mismatch: ${row[1]}`);
assert.equal(rounds.size,4);
for (const teams of rounds.values()) assert.equal(teams.size,18);
const upcoming = JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/upcoming.json', import.meta.url),'utf8'));
assert.equal(upcoming.rows.length,270);
const names = data.standings.map(r=>r[1]);
const normalized = data.results.map(([round,date,time,home,h,a,away,venue])=>({round,date,kickoffAsDisplayed:time,home,away,homeScore:h,awayScore:a,venue,sourceStatus:'listed_result',sourceUrl:data.resultsUrl}));
for (const line of upcoming.rows) {
  const [round,date,h,a,time,v] = line.split('|');
  assert.match(date,/^202[67]-\d{2}-\d{2}$/);
  assert.match(time,/^\d{2}:\d{2}$/);
  assert.ok(names[Number(h)] && names[Number(a)] && upcoming.venues[Number(v)]);
  normalized.push({round:Number(round),date,kickoffAsDisplayed:time,home:names[Number(h)],away:names[Number(a)],homeScore:null,awayScore:null,venue:upcoming.venues[Number(v)]==='TBC'?null:upcoming.venues[Number(v)],venueAsDisplayed:upcoming.venues[Number(v)],sourceStatus:'listed_fixture',sourceUrl:upcoming.sourceUrl});
}
const pairs = new Set();
const allRounds = new Map();
for (const m of normalized) {
  const pair = `${m.home}|${m.away}`;
  assert.ok(m.home!==m.away && !pairs.has(pair),`Duplicate pairing ${pair}`);
  pairs.add(pair);
  const participants = allRounds.get(m.round) ?? new Set();
  assert.ok(!participants.has(m.home) && !participants.has(m.away),`Repeated club round ${m.round}`);
  participants.add(m.home); participants.add(m.away); allRounds.set(m.round,participants);
}
assert.equal(allRounds.size,34);
for (const p of allRounds.values()) assert.equal(p.size,18);
for (const home of names) for (const away of names) if(home!==away) assert.ok(pairs.has(`${home}|${away}`));
let transferChecksum=2166136261;
for(const c of upcoming.rows.join('\n')) transferChecksum=Math.imul(transferChecksum^c.charCodeAt(0),16777619)>>>0;
const report={status:'PASS',clubs:clubs.size,results:seen.size,upcoming:upcoming.rows.length,totalMatches:normalized.length,rounds:allRounds.size,standingsMatched:18,goals:data.results.reduce((n,r)=>n+r[4]+r[5],0),unconfirmedVenues:normalized.filter(r=>r.venue===null).length,transferChecksum,canonicalWrites:0};
if(process.argv.includes('--export')) {
  const out=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
  writeFileSync(new URL('matches-normalized.json',out),JSON.stringify({observedOn:data.observedOn,season:data.season,tournamentSelection:data.tournamentSelection,kickoffTimezone:null,canonicalMappingStatus:'pending_review',matches:normalized},null,2)+'\n');
  writeFileSync(new URL('qc.json',out),JSON.stringify(report,null,2)+'\n');
}
console.log(JSON.stringify(report,null,2));
