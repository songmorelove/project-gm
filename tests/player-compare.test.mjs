import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// Player comparison (5 Nov 2026): ids in the address, the best value of a row, honest assists, where a player started.
const code=ts.transpileModule(readFileSync(new URL('../application/player-compare.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const C=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

const row=(id,rowKey,minutes)=>({player:{providerPersonId:id,rowKey},minutes});

test('the address keeps two or three players and nothing else', ()=>{
 assert.deepEqual(C.readCompare('?compare=101,202,101,<x>,303,404'),['101','202','303']);
 assert.deepEqual(C.readCompare('?mainClub=7'),[]);
 assert.equal(C.withCompare('/?mainClub=7#players',['101','202']),'/?mainClub=7&compare=101,202#players');
 assert.equal(C.withCompare('/?mainClub=7&compare=101#players',[]),'/?mainClub=7#players');
 assert.deepEqual(C.togglePick(['1','2','3'],'4'),['1','2','3'],'no fourth player');
 assert.deepEqual(C.togglePick(['1','2'],'1'),['2']);
 assert.equal(C.compareId(row(55,'tl-person-55',0)),'55');
 assert.equal(C.compareId(row(null,'tl-lineup-9-7-Somchai',0)),'tl-lineup-9-7-Somchai');
 const rows=[row(55,'tl-person-55',300),row(55,'tl-person-55',900),row(66,'tl-person-66',10)];
 assert.deepEqual(C.resolveRows(rows,['55','77']).map(r=>r?.minutes??null),[900,null]);
});

test('best of a row: known values only; ties at the top are all marked; no mark when all equal', ()=>{
 assert.deepEqual(C.bestOf([900,null,450],'high'),[true,false,false]);
 assert.deepEqual(C.bestOf([3,3,1],'high'),[true,true,false]);
 assert.deepEqual(C.bestOf([2,2],'low'),[false,false]);
 assert.deepEqual(C.bestOf([null,5],'high'),[false,false],'one known value is no comparison');
 assert.deepEqual(C.bestOf([4,1,2],'low'),[false,true,false]);
});

test('assists: official when recorded, else the complete video reading, else unknown', ()=>{
 assert.deepEqual(C.assistValue(4,null,'k'),{value:4,source:'official'});
 assert.deepEqual(C.assistValue(null,{counts:new Map([['k',2]])},'k'),{value:2,source:'video'});
 assert.deepEqual(C.assistValue(null,{counts:new Map()},'k'),{value:0,source:'video'});
 assert.deepEqual(C.assistValue(null,null,'k'),{value:null,source:null});
});

test('where he started: team-sheet positions and the roles read from the video', ()=>{
 const lineup=(n,pos,id)=>({number:n,name:'SOMCHAI JAIDEE',position:pos,starter:true,captain:false,providerPersonId:id});
 const rs=[
  {season:'2026/27',date:'2026-09-01',home:'A FC',away:'B FC',lineups:{home:[lineup(5,'DF',55)],away:[]}},
  {season:'2026/27',date:'2026-09-08',home:'C FC',away:'A FC',lineups:{home:[],away:[lineup(5,'DF',55)]}},
  {season:'2026/27',date:'2026-09-15',home:'A FC',away:'D FC',lineups:{home:[{...lineup(5,'DF',55),starter:false}],away:[]}},
  {season:'2025/26',date:'2026-03-01',home:'A FC',away:'B FC',lineups:{home:[lineup(5,'MF',55)],away:[]}},
 ];
 const h=C.roleHistory({providerPersonId:55,name:'Somchai Jaidee',shirtNumber:5},'A FC',rs,'2026/27',(r)=>r.date==='2026-09-01'?'Centre-back':null);
 assert.deepEqual(h,{starts:2,drawn:1,roles:[['Centre-back',1]],listed:[['DF',2]]});
 // Without an official id the shirt number and a shared name word must both match.
 const byName=C.roleHistory({providerPersonId:null,name:'Somchai Jaidee',shirtNumber:5},'A FC',rs.map(r=>({...r,lineups:{home:r.lineups.home.map(p=>({...p,providerPersonId:undefined})),away:r.lineups.away.map(p=>({...p,providerPersonId:undefined}))}})),'2026/27',()=>null);
 assert.equal(byName.starts,2);
 assert.equal(C.roleHistory({providerPersonId:null,name:'Other Man',shirtNumber:5},'A FC',rs,'2026/27',()=>null).starts,0);
});
