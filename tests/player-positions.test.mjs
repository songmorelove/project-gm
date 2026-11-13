// Detailed positions from the highlights' line-up graphics and FM-style playing time (13 Nov 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const load=(file,deps={})=>{
 const js=ts.transpileModule(readFileSync(new URL(`../application/${file}`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={};new Function('require','exports',js)(n=>{if(n in deps)return deps[n];throw Error(n);},m);return m;
};
const slots=load('formation-slots.ts');
const involvement=load('squad-involvement.ts');
const posMod=load('player-positions.ts',{'./squad-involvement':involvement,'./formation-slots':slots,'./formations':{matchFormation:()=>null},'./football-store':{seasonData:()=>({lineups:[]})}});
const pt=load('playing-time.ts');

// Lines as the formation files store them: keeper first, each line from the team's own left to its right.
const shape=(label)=>[[1],...label.split('-').map((n,li)=>Array.from({length:Number(n)},(_,i)=>(li+2)*10+i))];
const codes=(label)=>{const l=shape(label);return l.map((line,li)=>line.map((_,i)=>slots.slotPosition(l,li,i)).join(' ')).join(' | ');};

test('slot codes follow the shape of the drawn line-up',()=>{
 assert.equal(codes('4-2-3-1'),'GK | LB CB CB RB | DM DM | LW AM RW | ST');
 assert.equal(codes('4-3-3'),'GK | LB CB CB RB | CM CM CM | LW ST RW');
 assert.equal(codes('4-4-2'),'GK | LB CB CB RB | LM CM CM RM | ST ST');
 assert.equal(codes('3-5-2'),'GK | CB CB CB | LWB CM CM CM RWB | ST ST');
 assert.equal(codes('3-4-3'),'GK | CB CB CB | LWB CM CM RWB | LW ST RW');
 assert.equal(codes('5-3-2'),'GK | LWB CB CB CB RWB | CM CM CM | ST ST');
 assert.equal(codes('4-1-4-1'),'GK | LB CB CB RB | DM | LM CM CM RM | ST');
 assert.equal(codes('3-4-2-1'),'GK | CB CB CB | LWB CM CM RWB | AM AM | ST');
 assert.equal(codes('4-1-2-1-2'),'GK | LB CB CB RB | DM | CM CM | AM | ST ST');
 assert.equal(codes('4-3-1-2'),'GK | LB CB CB RB | CM CM CM | AM | ST ST');
 assert.equal(codes('5-4-1'),'GK | LWB CB CB CB RWB | LM CM CM RM | ST');
 assert.deepEqual(['ST','LW','CB','DM','LWB','GK'].map(slots.positionGroup),['FW','FW','DF','MF','DF','GK']);
});

const CLUB='Police Tero FC';
const report=(id,date,tournament,sheet)=>[id,{tournament,date,home:CLUB,away:'X FC',lineups:{home:sheet.map(([number,name,starter])=>({number,name,starter})),away:[]}}];
const files=[Object.fromEntries([
 report('a','2026-09-01',226,[[9,'PEDRO HENRIQUE',true],[11,'KEI SANO',true],[18,'ANIPONG KIJKAM',true],[30,'ISSAMA-AIN YAPRAJAN',false]]),
 report('b','2026-09-08',226,[[9,'PEDRO HENRIQUE',true],[11,'KEI SANO',true],[18,'ANIPONG KIJKAM',true]]),
 report('c','2026-09-15',226,[[9,'PEDRO HENRIQUE',true],[11,'KEI SANO',false],[18,'ANIPONG KIJKAM',true]]),
 report('d','2026-09-22',226,[[9,'PEDRO HENRIQUE',true],[18,'ANIPONG KIJKAM',true]]),
 report('e','2026-09-25',230,[[9,'PEDRO HENRIQUE',false],[30,'ISSAMA-AIN YAPRAJAN',true]]),
])];
// a: 4-3-3 with #9 up front and #11 on the left; b: #9 on the left, #11's slot unreadable; c: #9 up front; d: no graphic.
const graphics={a:[[18],[2,3,4,5],[6,7,8],[11,9,10]],b:[[18],[2,3,4,5],[6,7,8],[9,null,10]],c:[[18],[2,3,4,5],[6,7,8],[11,9,10]]};
const players=[{rowKey:'p9',shirtNumber:9,name:'Pedro Henrique Cortes Oliveira'},{rowKey:'p11',shirtNumber:11,name:'Kei Sano'},
 {rowKey:'p18',shirtNumber:18,name:'Anipong Kijkam'},{rowKey:'p30',shirtNumber:30,name:'Issama-Ain Yaprajan'},{rowKey:'p99',shirtNumber:99,name:'Nobody Here'}];
const linesOf=(r)=>graphics[Object.entries(files[0]).find(([,v])=>v===r)[0]]??null;

test('a player\'s main position is the slot he was drawn in most; unread slots and matches without a graphic do not count',()=>{
 const {positions,named}=posMod.sheetsFrom(CLUB,players,files,linesOf);
 const p9=positions.get('p9');
 assert.equal(p9.main,'ST');assert.deepEqual(p9.others,['LW']);
 assert.deepEqual(p9.counts,[{code:'ST',n:2},{code:'LW',n:1}]);
 assert.equal(p9.read,3,'match d has no graphic');assert.equal(p9.starts,4,'the cup match was off the bench');
 const p11=positions.get('p11');
 assert.equal(p11.main,'LW');assert.equal(p11.read,1,'match b: the graphic left his slot unreadable');
 assert.equal(positions.get('p18').main,'GK');
 assert.equal(positions.has('p30'),false,'started only a match without a graphic');
 assert.equal(positions.has('p99'),false);
 assert.deepEqual([...named.get('p9')],[[226,4],[230,1]]);
 assert.deepEqual([...named.get('p30')],[[226,1],[230,1]]);
 assert.equal(named.has('p99'),false);
});

test('a tie goes to the position of the latest match',()=>{
 const f=[Object.fromEntries([report('a','2026-09-01',226,[[9,'PEDRO HENRIQUE',true]]),report('c','2026-09-15',226,[[9,'PEDRO HENRIQUE',true]])])];
 const lines={a:[[18],[2,3,4,5],[6,7,8],[11,9,10]],c:[[18],[2,3,4,5],[6,7,8],[9,11,10]]};
 const {positions:p}=posMod.sheetsFrom(CLUB,players,f,(r)=>lines[Object.entries(f[0]).find(([,v])=>v===r)[0]]);
 assert.equal(p.get('p9').main,'LW');assert.deepEqual(p.get('p9').others,['ST']);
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
