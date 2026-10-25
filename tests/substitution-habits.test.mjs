import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source=readFileSync(new URL('../application/substitution-habits.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {substitutionHabits}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

const p=(number,position,starter=true)=>({number,name:'P'+number,nameTh:null,position,starter,captain:false});
const report=(date,coach,events,score=[1,1])=>({season:'2026/27',tournament:1,sourceMatchNumber:1,date,kickoff:null,venue:null,home:'Club A',away:'Club B',homeScore:score[0],awayScore:score[1],
 attendance:null,referee:null,formation:null,statistics:null,headCoaches:{home:coach,away:'X'},
 lineups:{home:[p(1,'GK'),p(5,'DF'),p(8,'MF'),p(9,'FW'),p(14,'FW',false),p(15,'DF',false)],away:[p(1,'GK'),p(10,'FW')]},events});

test('score state, change type and minutes come from the events in match order',()=>{
 const h=substitutionHabits('Club A',[report('2026-09-01','NEW COACH',[
  {minute:30,side:'away',type:'goal',player:10},
  {minute:46,side:'home',type:'substitution',player:14,out:8},
  {minute:70,side:'home',type:'goal',player:14},
  {minute:80,side:'home',type:'substitution',player:15,out:9},
 ])],'2026/27');
 assert.equal(h.matches.length,1);
 const [a,b]=h.matches[0].subs;
 assert.equal(a.state,'trailing');assert.equal(a.kind,'attacking');assert.equal(a.halfTime,true);
 assert.equal(b.state,'level');assert.equal(b.kind,'defensive');
 assert.equal(h.firstSub.median,46);assert.equal(h.firstSub.halfTimeMatches,1);
 assert.equal(h.subGoals.length,1);assert.equal(h.subGoals[0].cameOn,46);
 assert.equal(h.offMost.find(x=>x.number===8).of,1);
});

test('matches under a previous coach are left out',()=>{
 const h=substitutionHabits('Club A',[report('2026-08-01','OLD COACH',[]),report('2026-09-01','NEW COACH',[])],'2026/27');
 assert.equal(h.coach,'NEW COACH');assert.equal(h.matches.length,1);assert.equal(h.skippedOtherCoach,1);
});

test('reports without events are not counted',()=>{
 const r=report('2026-09-01','NEW COACH',[]);r.eventsAvailable=false;
 assert.equal(substitutionHabits('Club A',[r],'2026/27').matches.length,0);
});
