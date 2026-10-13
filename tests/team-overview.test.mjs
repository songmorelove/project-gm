import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {createFixtureCatalog,applyPublishedFixture} from '../application/matchday-catalog.mjs';
const root=new URL('../',import.meta.url);
const code=ts.transpileModule(readFileSync(new URL('application/team-overview.ts',root),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const linkedCode=code.replace("'./matchday-fixture-state.mjs'",JSON.stringify(new URL('../application/matchday-fixture-state.mjs',import.meta.url).href));
const {teamOverview,teamScore,isResult,matchKey}=await import('data:text/javascript;base64,'+Buffer.from(linkedCode).toString('base64'));
const snapshot=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/official-snapshot.json',root)));
const {matches}=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/matches-normalized.json',root)));
test('all 18 team models match their standings and contain only their 34 fixtures',()=>{
 for(const row of snapshot.standings){
  const model=teamOverview(row[1],snapshot.standings,matches,snapshot.observedOn);
  assert.equal(model.fixtures.length,34);
  assert.equal(new Set(model.fixtures.map(matchKey)).size,34);
  assert.equal(model.results.length,row[2]);
  const scores=model.results.map(m=>teamScore(m,row[1]));
  for(const [result,index] of [['W',3],['D',4],['L',5]]) assert.equal(scores.filter(s=>s.result===result).length,row[index]);
  assert.equal(scores.reduce((n,s)=>n+s.scored,0),row[6]);
  assert.equal(scores.reduce((n,s)=>n+s.conceded,0),row[7]);
  assert.ok(model.results.every((m,i,a)=>i===0||a[i-1].date>=m.date));
  assert.ok(model.upcoming.every((m,i,a)=>!isResult(m)&&m.date>=snapshot.observedOn&&(i===0||a[i-1].date<=m.date)));
 }
});
test('away result reverses perspective; unknown result stays null',()=>{
 const away=matches.find(m=>m.home==='Chiangmai United'&&m.away==='Khon Kaen United'&&isResult(m));
 assert.deepEqual(teamScore(away,'Khon Kaen United'),{scored:1,conceded:3,result:'L'});
 assert.equal(teamScore(matches.find(m=>!isResult(m)),'Khon Kaen United'),null);
});
test('unknown team does not silently become another team; past fixtures not next',()=>{
 assert.equal(teamOverview('unknown',snapshot.standings,matches,snapshot.observedOn),null);
 assert.equal(teamOverview('Khon Kaen United',snapshot.standings,matches,'2099-01-01').upcoming.length,0);
});

test('undated and cancelled fixtures stay in the team list but cannot become the next match',()=>{
 const name='Police Tero FC',upcoming=matches.find(m=>m.home===name&&!isResult(m));
 const cancelled={...upcoming,eventStatus:'CANCELLED'},undated={...upcoming,date:null,eventStatus:'SCHEDULED'};
 const model=teamOverview(name,snapshot.standings,[undated,cancelled],snapshot.observedOn);
 assert.equal(model.fixtures.length,2);assert.equal(model.fixtures[1],undated);assert.equal(model.results.length,0);assert.equal(model.upcoming.length,0);
});

test('returning to team fixtures uses current report facts with stable row identity and keeps standings separate',()=>{
 const report=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/round1-card-33/report.json',root)));
 const initial=createFixtureCatalog(matches,[report]);
 const before=teamOverview(report.away,snapshot.standings,initial,snapshot.observedOn);
 const previous=before.results.find(m=>m.date===report.date);
 const corrected={...report,date:'2026-09-21',awayScore:2,events:[...report.events,{minute:90,type:'goal',side:'away',player:report.events.find(e=>e.type==='goal').player}]};
 const after=teamOverview(report.away,snapshot.standings,applyPublishedFixture(initial,corrected,2),snapshot.observedOn);
 assert.equal(after.results[0].date,'2026-09-21');
 assert.equal(matchKey(after.results[0]),matchKey(previous));
 assert.equal(after.results[0].awayScore,2);assert.equal(after.fixtures.length,34);
 assert.equal(after.row,before.row,'partial report updates must not manufacture a replacement league table');
});
