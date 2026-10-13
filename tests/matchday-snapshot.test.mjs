import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=name=>JSON.parse(readFileSync(new URL(`../data-staging/thai-league-2/2026-27/${name}`,import.meta.url),'utf8'));
const {matches}=load('matches-normalized.json');
const snapshot=load('official-snapshot.json');
test('Matchday snapshot has 306 unique fixtures and every club has 34 matches',()=>{
 assert.equal(matches.length,306);
 assert.equal(new Set(matches.map(m=>`${m.home}|${m.away}`)).size,306);
 for(const r of snapshot.standings)assert.equal(matches.filter(m=>m.home===r[1]||m.away===r[1]).length,34);
});
test('Future results remain null and the score report contains 36 observed results',()=>{
 const results=matches.filter(m=>m.sourceStatus==='listed_result');
 assert.equal(results.length,36);
 for(const m of matches.filter(m=>m.sourceStatus==='listed_fixture')){assert.equal(m.homeScore,null);assert.equal(m.awayScore,null)}
 assert.equal(results.reduce((n,m)=>n+m.homeScore+m.awayScore,0),91);
});
test('Source provenance and calendar dates remain intact',()=>{
 assert.equal(matches.find(m=>m.round===5&&m.home==='Police Tero FC').date,'2026-10-10');
 assert.equal(matches.filter(m=>m.venue===null).length,20);
 assert.ok(matches.every(m=>m.sourceUrl.startsWith('https://thaileague.co.th/')));
 assert.equal(load('matches-normalized.json').kickoffTimezone,null);
});
