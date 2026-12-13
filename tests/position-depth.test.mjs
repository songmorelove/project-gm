// ความลึกตำแหน่ง (12 Dec 2026): areas of a drawn line-up, starts per area, and the plain signals.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const js=ts.transpileModule(readFileSync(new URL('../application/position-depth.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const d={};new Function('require','exports',js)(n=>{throw Error(n)},d);
const areas=lines=>d.slotAreas(lines).map(l=>l.map(s=>s.area).join(' ')).join(' | ');

test('areas follow where the graphic draws each slot',()=>{
 assert.equal(areas([[1],[2,3,4,5],[6,7,8],[9,10,11]]),'GK | LB CB CB RB | CM CM CM | LW ST RW','4-3-3');
 assert.equal(areas([[1],[2,3,4,5],[6,7],[8,9,10],[11]]),'GK | LB CB CB RB | DM DM | LW AM RW | ST','4-2-3-1: two holding, one behind the striker');
 assert.equal(areas([[1],[2,3,4,5],[6,7,8,9],[10,11]]),'GK | LB CB CB RB | LW CM CM RW | ST ST','4-4-2');
 assert.equal(areas([[1],[2,3,4],[5,6,7,8,9],[10,11]]),'GK | CB CB CB | LB CM CM CM RB | ST ST','3-5-2: wing-backs');
 assert.equal(areas([[1],[2,3,4],[5,6,7,8],[9,10,11]]),'GK | CB CB CB | LB CM CM RB | LW ST RW','3-4-3: wing-backs');
 assert.equal(areas([[1],[2,3,4,5,6],[7,8,9],[10,11]]),'GK | LB CB CB CB RB | CM CM CM | ST ST','5-3-2');
 assert.equal(areas([[1],[2,3,4,5],[6],[7,8,9,10],[11]]),'GK | LB CB CB RB | DM | LW AM AM RW | ST','4-1-4-1');
});

const lineup=(nums,pos)=>nums.map((n,i)=>({number:n,name:`PLAYER N${n}`,position:pos[i],starter:true,providerPersonId:n}));
const POS=['GK','DF','DF','DF','DF','MF','MF','MF','FW','FW','FW'];
const squad=[...Array(40)].map((_,i)=>({providerPersonId:i+1,shirtNumber:i+1,name:`PLAYER N${i+1}`,nameTh:null,position:i===0?'GK':i<15?'DF':i<25?'MF':'FW',dateOfBirth:i===1?'1990-01-01':'2000-01-01',countryCode:'TH',rowKey:`k${i+1}`}));

test('signals: one player, unsettled, players from another position; too few matches say nothing',()=>{
 const reports=[],lines=[];
 for(let m=0;m<8;m++){
  // Left back: #2 in 7 of 8. Striker: four different players. Right back: a forward (#30) in 5 of 8.
  const lb=m<7?2:3,st=26+(m%4),rb=m<5?30:5;
  const nums=[1,lb,4,6,rb,16,17,18,31,st,32];
  reports.push({home:'A',away:'B',date:`2026-09-0${m+1}`,lineups:{home:lineup(nums,POS),away:[]}});
  lines.push([[1],[lb,4,6,rb],[16,17,18],[31,st,32]]);
 }
 const r=d.clubPositionDepth('A',reports,squad,(rep)=>({formation:'4-3-3',lines:lines[reports.indexOf(rep)]}),'2026-12-12');
 assert.equal(r.matches,8);assert.equal(r.read,8);
 assert.deepEqual(r.shape,{lines:[1,4,3,3],count:8},'most used shape for the depth chart');
 const area=a=>r.areas.find(x=>x.area===a);
 assert.deepEqual(area('LB').signals.map(s=>s.kind),['one-player','older'],'#2 is 36 and #3 26: the area averages 34.75');
 assert.equal(area('LB').signals[0].player.number,2);
 assert.ok(area('ST').signals.some(s=>s.kind==='unsettled'));
 assert.ok(area('RB').signals.some(s=>s.kind==='other-position'));
 assert.equal(area('CB').perMatch,2);
 assert.deepEqual(area('CB').signals.map(s=>s.kind),['same-players']);
 const few=d.clubPositionDepth('A',reports.slice(0,3),squad,(rep)=>({formation:'4-3-3',lines:lines[reports.indexOf(rep)]}),'2026-12-12');
 assert.ok(few.areas.every(a=>a.signals.length===0),'fewer than four read matches: no signal');
 const unread=d.clubPositionDepth('A',reports,squad,()=>null,'2026-12-12');
 assert.equal(unread.read,0);assert.equal(unread.matches,8);
});
