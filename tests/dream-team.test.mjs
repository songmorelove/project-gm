// สร้างทีมในฝัน (16 Nov 2026): formations, the link that carries a team, moving a player, and plain sums.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const js=ts.transpileModule(readFileSync(new URL('../application/dream-team.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const d={};new Function('require','exports',js)(n=>{throw Error(n)},d);

test('every formation has eleven places: one goalkeeper, then defence, midfield, attack, all on the pitch',()=>{
 assert.ok(d.FORMATION_NAMES.length>=18,'more formations (owner: "เพิ่มแผนให้มากกว่านี้")');
 assert.deepEqual([...d.FORMATION_NAMES].sort(),Object.keys(d.FORMATIONS).sort(),'every formation is in a group, once');
 for(const [name,slots] of Object.entries(d.FORMATIONS)){
  assert.equal(new Set(slots.map(x=>`${x.x},${x.y}`)).size,11,`${name}: no two places on top of each other`);
  assert.equal(slots.length,11,name);assert.equal(slots[0].role,'GK',name);
  const order={GK:0,DF:1,MF:2,FW:3};for(let i=1;i<11;i++)assert.ok(order[slots[i].role]>=order[slots[i-1].role],`${name}: places in role order`);
  const [df,mf,fw]=['DF','MF','FW'].map(r=>slots.filter(s=>s.role===r).length);
  assert.equal(name.split('-').map(Number).reduce((a,b)=>a+b,0),10,name);
  assert.equal(df,Number(name.split('-')[0]),`${name}: defenders`);assert.equal(df+mf+fw,10);
  for(const s of slots)assert.ok(s.x>=0&&s.x<=100&&s.y>=0&&s.y<=100);
 }
});

test('a team survives the link; bad parts are left out',()=>{
 const spots=Array(11).fill(null);spots[3]={x:40,y:60};
 const team={formation:'4-4-2',picks:['101',null,'202',...Array(8).fill(null)],spots,name:'  ทีมของ  ฉัน  '};
 const back=d.decodeTeam('?'+d.encodeTeam(team));
 assert.deepEqual(back,{formation:'4-4-2',picks:team.picks,spots,name:'ทีมของ ฉัน'});
 assert.deepEqual(d.decodeTeam('?xy=999.5~1.200~x~50.50').spots.slice(0,4),[null,null,null,{x:50,y:50}],'positions off the pitch are dropped');
 assert.deepEqual(d.decodeTeam('?f=4-3-3').spots,Array(11).fill(null),'an old link without positions');
 assert.equal(d.decodeTeam('?f=9-9-9').formation,d.DEFAULT_FORMATION);
 assert.deepEqual(d.decodeTeam('?f=4-3-3&p=1~1~<x>~2').picks.slice(0,4),['1',null,null,'2'],'a repeat and a bad id are dropped');
 assert.equal(d.decodeTeam('?p='+Array(20).fill('7').map((x,i)=>x+i).join('~')).picks.length,11);
 assert.equal(d.decodeTeam('?n='+encodeURIComponent('x'.repeat(80)+'<b>')).name.length,d.TEAM_NAME_MAX);
 assert.doesNotMatch(d.encodeTeam(d.emptyTeam()),/p=/,'an empty team has no players in its link');
});

test('placing a player who is already in the team moves him (the two places swap)',()=>{
 let t=d.emptyTeam();t=d.place(t,1,'a');t=d.place(t,2,'b');
 t=d.place(t,2,'a');assert.deepEqual(t.picks.slice(0,3),[null,'b','a']);
 t=d.place(t,1,null);assert.deepEqual(t.picks.slice(0,3),[null,null,'a']);
 assert.equal(d.place(t,11,'x'),t,'no twelfth place');
});

test('team numbers are plain sums; unknown ages are left out',()=>{
 const f=d.teamFacts([{id:'1',club:'A',league:'T1',nationalityThai:true,age:20,goals:3,minutes:900},{id:'2',club:'A',league:'T2',nationalityThai:false,age:null,goals:null,minutes:null},{id:'3',club:'B',league:'T1',nationalityThai:true,age:25,goals:1,minutes:10}]);
 assert.deepEqual(f,{players:3,averageAge:22.5,thai:2,foreign:1,clubs:2,goals:4,leagues:{T1:2,T2:1}});
 assert.equal(d.teamFacts([]).averageAge,null);
});

test('dragging: a place moves inside the pitch, drops onto another swap the players, a new formation resets positions',()=>{
 let t=d.place(d.place(d.emptyTeam(),1,'a'),2,'b');
 t=d.moveSpot(t,1,{x:120,y:-5});assert.deepEqual(t.spots[1],{x:97,y:3},'kept on the pitch');
 assert.deepEqual(d.placesOf(t)[1],{role:'DF',x:97,y:3});assert.deepEqual(d.placesOf(t)[2],d.FORMATIONS['4-3-3'][2]);
 t=d.swapPlayers(t,1,2);assert.deepEqual(t.picks.slice(1,3),['b','a']);assert.deepEqual(t.spots[1],{x:97,y:3},'the places stay, the players swap');
 assert.equal(d.swapPlayers(t,1,1),t);
 const places=d.placesOf(t);
 assert.equal(d.dropTarget(places,1,{x:places[2].x+2,y:places[2].y+1}),2,'dropped on a neighbour');
 assert.equal(d.dropTarget(places,1,{x:50,y:40}),null,'dropped on empty grass');
 assert.equal(d.dropTarget(places,1,{x:places[1].x,y:places[1].y}),null,'not onto itself');
 t=d.withFormation(t,'3-5-2');assert.equal(t.formation,'3-5-2');assert.deepEqual(t.spots,Array(11).fill(null));assert.deepEqual(t.picks.slice(1,3),['b','a'],'players keep their order');
 assert.equal(d.withFormation(t,'9-9-9'),t,'unknown formation: no change');
 assert.deepEqual(d.moveSpot(t,4,null).spots[4],null,'back to the formation');
});
