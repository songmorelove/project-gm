import test from 'node:test';
import {i18nStub} from './helpers/ui-stubs.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,base)));
const folders=['match-29','match-36',...Array.from({length:7},(_,i)=>'round4-card-'+(i+1)),...[10,11,12,13,14,15,16,17].map(i=>'round3-card-'+i),...Array.from({length:18},(_,i)=>'round'+(i<9?2:1)+'-card-'+(i+18))];
const reports=folders.map(f=>read(f+'/report.json'));
const schedule=read('matches-normalized.json').matches;
const expected={19:[12,9,17],20:[12,8,15],21:[12,6,16],22:[12,11,19],23:[12,9,14],25:[10,9,20],26:[12,11,17],28:[12,10,12],29:[12,10,18],30:[12,11,18],31:[12,11,19],32:[12,9,21],33:[12,12,12],34:[12,7,14],35:[12,11,17],36:[12,11,23]};
expected[24]=[12,11,18];
Object.assign(expected,{"1":[12,5,10],"2":[9,9,13],"3":[12,11,13],"4":[12,11,18],"5":[12,9,20],"6":[12,10,12],"7":[12,12,17],"8":[12,9,15],"9":[12,10,23],"10":[12,12,17],"11":[12,11,17],"12":[12,9,14],"13":[12,12,19],"14":[6,11,14],"15":[11,12,14],"16":[12,11,16],"17":[12,9,14],"18":[12,8,12]});
test('lookup rejects a wrong date, team, score or season',async()=>{
 const file=new URL('../application/match-report.ts',import.meta.url);
 const source=readFileSync(file,'utf8').replace(/import (\w+) from '([^']+\.json)';/g,(_,name,path)=>
  'const '+name+'='+readFileSync(new URL(path,file),'utf8')+';');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
 const {getMatchReport}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
 for(const r of reports){
  assert.equal(getMatchReport(r).sourceMatchNumber,r.sourceMatchNumber);
  assert.equal(getMatchReport({...r,date:'2099-01-01'}),null);
  assert.equal(getMatchReport({...r,home:r.away,away:r.home}),null);
  assert.equal(getMatchReport({...r,homeScore:r.homeScore+1}),null);
  assert.equal(getMatchReport(r,'2025/26'),null);
 }
 // Card 9 was never human-reviewed: its events table lists a 45+2' goal the official 2-0 score and the report's
 // own line-up block do not have. It may resolve to the line-up only, or to the two confirmed goals, never the extra one.
 const card9=getMatchReport(read('round3-card-9/candidate.json'));
 const goals=card9?.events.filter(e=>/goal/.test(e.type)).map(e=>`${e.minute}/${e.side}/${e.player}`)??[];
 assert.ok(card9===null||card9.eventsAvailable===false||JSON.stringify(goals)===JSON.stringify(['53/home/7','85/home/48']),goals.join(' '));
 const resolved=getMatchReport(read('round3-card-12/candidate.json'));
 assert.equal(resolved.events.find(e=>e.minute===40).type,'second_yellow');
});
test('published batches cover thirty-five distinct games and all eighteen clubs',()=>{
 assert.equal(reports.length,35);
 assert.equal(new Set(reports.map(r=>r.sourceMatchNumber)).size,35);
 assert.equal(new Set(reports.flatMap(r=>[r.home,r.away])).size,18);
 const registry=readFileSync(new URL('../application/match-report.ts',import.meta.url),'utf8');
 for(const folder of folders) assert.ok(registry.includes(folder+'/report.json'));
});
for(const [i,r] of reports.entries()) test('match '+r.sourceMatchNumber+': identity, selections, event integrity and archived evidence',()=>{
 const fixture=schedule.find(m=>m.date===r.date&&m.home===r.home&&m.away===r.away);
 assert.ok(fixture);
 for(const key of ['homeScore','awayScore','venue']) assert.equal(r[key],fixture[key]);
 assert.equal(r.kickoff,fixture.kickoffAsDisplayed);
 assert.equal(r.season,'2026/27');assert.equal(r.tournament,226);
 assert.equal(r.formation,null);assert.equal(r.statistics,null);
 assert.equal(r.events.length,expected[r.sourceMatchNumber][2]);
 const clock=e=>{const [minute,added=0]=String(e.minute).split('+').map(Number);return minute*100+added;};
 for(let n=1;n<r.events.length;n++)assert.ok(clock(r.events[n-1])<=clock(r.events[n]),'event chronology');
 for(const [s,side] of ['home','away'].entries()){
  const players=r.lineups[side], active=new Set(players.filter(p=>p.starter).map(p=>p.number));
  const bench=new Set(players.filter(p=>!p.starter).map(p=>p.number));
  assert.equal(active.size,11);assert.equal(bench.size,expected[r.sourceMatchNumber][s]);
  assert.equal(new Set(players.map(p=>p.number)).size,players.length);
  assert.equal(players.filter(p=>p.captain).length,r.sourceMatchNumber===13&&side==='home'?0:1);
  for(const p of players){assert.ok(p.name.trim());assert.ok(['GK','DF','MF','FW'].includes(p.position));assert.doesNotMatch(p.name,/\s(?:U21|U23|GK|F|A|S|\(C\))$/);}
  for(const e of r.events.filter(e=>e.side===side)){
   assert.ok(['goal','penalty_goal','own_goal','yellow','second_yellow','substitution'].includes(e.type));
   assert.match(String(e.minute),/^\d+(?:\+\d+)?$/);
   assert.ok(players.some(p=>p.number===e.player));
   if(e.type==='substitution'){assert.ok(active.delete(e.out));assert.ok(bench.delete(e.player));active.add(e.player);}
   if(['goal','penalty_goal','own_goal'].includes(e.type)) assert.ok(active.has(e.player));
   if(e.type==='second_yellow'){
    assert.ok(r.events.some(prior=>prior.side===side&&prior.player===e.player&&prior.type==='yellow'&&clock(prior)<clock(e)));
    assert.ok(active.delete(e.player));
   }
   // A booked player may be on the bench (match 28, away 42 at 87).
  }
  assert.equal(active.size,(r.sourceMatchNumber===5&&side==='home')||(r.sourceMatchNumber===24&&side==='away')?10:11);
  assert.equal(r.events.filter(e=>['goal','penalty_goal','own_goal'].includes(e.type)&&(e.type==='own_goal'?e.side!==side:e.side===side)).length,r[side+'Score']);
 }
 for(const doc of r.lineage.documents){
  if(typeof doc==='string')continue;
  const bytes=readFileSync(new URL(folders[i]+'/'+doc.filename,base));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),doc.sha256);
  if(doc.url===null){
   assert.ok(r.sourceMatchNumber===29||(r.sourceMatchNumber===36&&doc.filename==='match-report-en.pdf'));
   assert.equal(doc.urlStatus,'LEGACY_DIRECT_URL_NOT_RECORDED');
   assert.equal(r.lineage.integrityBaselineOn,'2026-09-29');
  }else assert.ok(doc.url.startsWith('https://competition.tl.prod.c0d1um.io/'));
 }
});
test('edge cases preserve scoreless games, first-half stoppage time and a substituted-player booking',()=>{
 const corroboration=read('report-corroboration.json');
 assert.deepEqual(corroboration.reviews.map(r=>[r.sourceMatchNumber,r.status]),[[24,'RESOLVED_PUBLISHED_LOCAL'],[27,'HELD']]);
 for(const review of corroboration.reviews)for(const doc of review.files){
  assert.equal(createHash('sha256').update(readFileSync(new URL(doc.filename,base))).digest('hex'),doc.sha256);
 }
 const scoreless=reports.find(r=>r.sourceMatchNumber===33);
 assert.equal(scoreless.events.filter(e=>e.type==='goal').length,0);
 const korat=reports.find(r=>r.sourceMatchNumber===31);
 assert.ok(korat.events.findIndex(e=>e.minute==='45+2')<korat.events.findIndex(e=>e.minute===46));
 const kan=reports.find(r=>r.sourceMatchNumber===28);
 assert.ok(kan.events.some(e=>e.side==='away'&&e.type==='substitution'&&e.out===42&&e.minute===86));
 assert.ok(kan.events.some(e=>e.side==='away'&&e.type==='yellow'&&e.player===42&&e.minute===87));
});
test('special scoring events retain player identity, correct score credit and unambiguous UI labels',async()=>{
 const file=new URL('../application/match-report.ts',import.meta.url);
 const source=readFileSync(file,'utf8').replace(/import (\w+) from '([^']+\.json)';/g,(_,name,path)=>
  'const '+name+'='+readFileSync(new URL(path,file),'utf8')+';');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
 const api=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
 const cases=[[17,'home',47,35,'away'],[12,'away',7,12,'home'],[5,'home',3,74,'away']];
 for(const [match,side,player,minute,beneficiary] of cases){
  const report=reports.find(r=>r.sourceMatchNumber===match);
  const event=report.events.find(e=>e.type==='own_goal');
  assert.deepEqual(event,{minute,side,type:'own_goal',player});
  assert.equal(api.scoringSide(event),beneficiary);
  assert.ok(api.isScoringEvent(event));
 }
 for(const [match,player,minute] of [[16,41,'90+4'],[7,19,'45+1']]){
  const event=reports.find(r=>r.sourceMatchNumber===match).events.find(e=>e.type==='penalty_goal');
  assert.deepEqual(event,{minute,side:'home',type:'penalty_goal',player});
  assert.equal(api.scoringSide(event),'home');
 }
 assert.equal(api.scoringSide({type:'yellow',side:'home'}),null);
 assert.equal(api.matchEventLabel('second_yellow'),'Second yellow · Sent off');
 assert.equal(api.matchEventLabel('future_event'),'Event');
 const component=readFileSync(new URL('../app/actual-match-report.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(component,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const exports={};
 new Function('require','exports',compiled)(id=>id==='../application/match-report'?api:id==='./club-crest'?{ClubCrest:()=>null}:id==='./i18n'?i18nStub:id==='../application/display-locale.mjs'?{displayLocale:()=>'en-GB'}:id==='../application/goal-videos'?{goalVideosForMatch:()=>[],videoGoalForEvents:()=>new Map()}:id==='./goal-videos'?{SituationChip:()=>null,WatchGoal:()=>null}:require(id),exports);
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
 for(const number of [5,7,12,16,17]){
  const report=reports.find(r=>r.sourceMatchNumber===number);
  const html=renderToStaticMarkup(React.createElement(exports.ActualMatchReport,{report}));
  const event=report.events.find(e=>['own_goal','penalty_goal'].includes(e.type));
  assert.ok(html.includes(api.matchEventLabel(event.type)));
  assert.ok(html.includes(event.type==='own_goal'?'(OG)':'(P)'));
  assert.ok(html.includes(report[api.scoringSide(event)]));
  assert.ok(!html.includes('No goals scored.'));
 }
 const sentOff=reports.find(r=>r.sourceMatchNumber===5).events.at(-1);
 assert.deepEqual(sentOff,{minute:'90+4',side:'home',type:'second_yellow',player:24});
 const allEvents=reports.flatMap(r=>r.events);
 assert.equal(allEvents.filter(e=>e.type==='own_goal').length,3);
 assert.equal(allEvents.filter(e=>e.type==='penalty_goal').length,2);
});
