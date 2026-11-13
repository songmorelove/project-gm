// FM-style playing time and the team-sheet counts it uses (13 Nov 2026). The detailed positions tried the same day
// were taken out (owner: "rollback ตำแหน่งครับ ไม่ผ่านเอาตามทางการเหมือนเดิม").
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const load=(file,deps={})=>{
 const js=ts.transpileModule(readFileSync(new URL(`../application/${file}`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={};new Function('require','exports',js)(n=>{if(n in deps)return deps[n];throw Error(n);},m);return m;
};
const involvement=load('squad-involvement.ts');
const sheets=load('team-sheets.ts',{'./squad-involvement':involvement,'./football-store':{seasonData:()=>({lineups:[]})}});
const pt=load('playing-time.ts');

const CLUB='Police Tero FC';
const report=(id,tournament,sheet,home=CLUB,away='X FC')=>[id,{tournament,home,away,lineups:{[home===CLUB?'home':'away']:sheet.map(([number,name,starter])=>({number,name,starter})),[home===CLUB?'away':'home']:[]}}];
const files=[Object.fromEntries([
 report('a',226,[[9,'PEDRO HENRIQUE',true],[30,'ISSAMA-AIN YAPRAJAN',false]]),
 report('b',226,[[9,'PEDRO HENRIQUE',true]],'Y FC',CLUB),
 report('c',230,[[9,'PEDRO HENRIQUE',false],[30,'ISSAMA-AIN YAPRAJAN',true]]),
 report('d',226,[[9,'SOMEONE ELSE',true]],'Z FC','W FC'),
])];
const players=[{rowKey:'p9',shirtNumber:9,name:'Pedro Henrique Cortes Oliveira'},{rowKey:'p30',shirtNumber:30,name:'Issama-Ain Yaprajan'},{rowKey:'p99',shirtNumber:99,name:'Nobody Here'}];

test('team-sheet counts: every sheet of the club the player is named on, starter or substitute, by competition',()=>{
 const {named}=sheets.sheetsFrom(CLUB,players,files);
 assert.deepEqual([...named.get('p9')],[[226,2],[230,1]],'home and away sheets; another club\'s match is not counted');
 assert.deepEqual([...named.get('p30')],[[226,1],[230,1]]);
 assert.equal(named.has('p99'),false);
});

const row=(rowKey,position,appearances,starts,minutes)=>({rowKey,position,stats:{appearances,starts,minutes}});
test('playing time labels follow the documented thresholds',()=>{
 const rows=[row('gk1','GK',10,10,900),row('gk2','GK',0,0,0),row('gk3','GK',0,0,0),row('gk4','GK',1,0,30),
  row('imp','MF',10,9,800),row('reg','DF',7,5,450),row('sub','FW',8,2,300),row('squad','MF',4,2,200),row('fringe','MF',1,0,10),
  row('bench','DF',0,0,0),row('none','DF',0,0,0),row('unknown','MF',null,null,null)];
 const named={gk2:10,gk3:1,bench:5,none:1};
 const out=pt.playingTimes(rows,()=>10,r=>named[r.rowKey]??0);
 const labels=Object.fromEntries([...out].map(([k,v])=>[k,v.label]));
 assert.deepEqual(labels,{gk1:'first-choice-goalkeeper',gk2:'backup',gk3:'emergency-backup',gk4:'backup',imp:'important-player',reg:'regular-starter',
  sub:'impact-sub',squad:'squad-player',fringe:'fringe-player',bench:'fringe-player',none:'emergency-backup'});
 assert.equal(out.has('unknown'),false,'unknown numbers get no label');
 assert.equal(pt.playingTimes(rows,()=>2).size,0,'too early in the season');
 assert.equal(pt.playingTimes([row('a','GK',5,5,450),row('b','GK',5,5,450)],()=>10).get('b').label,'first-choice-goalkeeper','a half-and-half split names both');
 assert.equal(pt.playingTimes([row('a','GK',4,4,360),row('b','GK',3,3,270)],()=>10).get('a').label,'backup','under half the matches is not first choice');
});
