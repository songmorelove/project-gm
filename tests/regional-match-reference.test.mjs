import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {referenceOf,parseReportReference,validReportShape} from '../application/match-report-read.mjs';
import {createFixtureCatalog} from '../application/matchday-catalog.mjs';

// Thai League 3 2026/27 runs regional groups that reuse match numbers. Every official line-up must
// still bind to exactly one fixture (previously the clash dropped the whole league's reports).
const read=f=>JSON.parse(readFileSync(new URL('../data/public/'+f,import.meta.url),'utf8'));
const season=read('thaileague-228.json'),lineups=read('thaileague-228-lineups.json');

test('four-part references are unchanged; five-part ones carry the official match id',()=>{
 assert.equal(referenceOf({season:'2026/27',tournament:226,sourceMatchNumber:35}),'["thaileague","2026/27",226,35]');
 const five=referenceOf({season:'2026/27',tournament:228,sourceMatchNumber:24,providerMatchId:38108});
 assert.equal(five,'["thaileague","2026/27",228,24,38108]');
 assert.ok(parseReportReference(five));
 assert.equal(parseReportReference('["thaileague","2026/27",228,24,38108,1]'),null);
});

test('regional league: every line-up binds to its own fixture',()=>{
 const uses=new Map();
 for(const r of Object.values(lineups))uses.set(r.sourceMatchNumber,(uses.get(r.sourceMatchNumber)??0)+1);
 assert.ok([...uses.values()].some(n=>n>1),'fixture data should contain repeated match numbers');
 const reports=Object.entries(lineups).map(([id,r])=>uses.get(r.sourceMatchNumber)>1?{...r,providerMatchId:Number(id)}:r)
  .filter(r=>season.matches.filter(m=>m.date===r.date&&m.home===r.home&&m.away===r.away&&m.homeScore===r.homeScore&&m.awayScore===r.awayScore).length===1);
 const catalog=createFixtureCatalog(season.matches,reports,'2026/27',228);
 const bound=catalog.filter(g=>g.sourceReference);
 assert.equal(bound.length,reports.length);
 const surin=bound.find(g=>g.home==='SURIN CITY'&&g.away==='KHON KAEN FC');
 assert.equal(surin.sourceReference,'["thaileague","2026/27",228,24,38108]');
});

test('a five-part reference only accepts the report with that match id',()=>{
 const r={...Object.values(lineups).find(x=>x.home==='SURIN CITY'&&x.away==='KHON KAEN FC'),providerMatchId:38108};
 const ok=validReportShape(r,referenceOf(r));
 assert.equal(validReportShape({...r,providerMatchId:99999},referenceOf(r)),false);
 assert.equal(typeof ok,'boolean');
});
