// สร้างทีมในฝัน (16 Nov 2026): formations, the link that carries a team, moving a player, and plain sums.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const js=ts.transpileModule(readFileSync(new URL('../application/dream-team.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const d={};new Function('require','exports',js)(n=>{throw Error(n)},d);

test('every formation has eleven places: one goalkeeper, then defence, midfield, attack, all on the pitch',()=>{
 for(const [name,slots] of Object.entries(d.FORMATIONS)){
  assert.equal(slots.length,11,name);assert.equal(slots[0].role,'GK',name);
  const order={GK:0,DF:1,MF:2,FW:3};for(let i=1;i<11;i++)assert.ok(order[slots[i].role]>=order[slots[i-1].role],`${name}: places in role order`);
  const [df,mf,fw]=['DF','MF','FW'].map(r=>slots.filter(s=>s.role===r).length);
  assert.equal(name.split('-').map(Number).reduce((a,b)=>a+b,0),10,name);
  assert.equal(df,Number(name.split('-')[0]),`${name}: defenders`);assert.equal(df+mf+fw,10);
  for(const s of slots)assert.ok(s.x>=0&&s.x<=100&&s.y>=0&&s.y<=100);
 }
});

test('a team survives the link; bad parts are left out',()=>{
 const team={formation:'4-4-2',picks:['101',null,'202',...Array(8).fill(null)],name:'  ทีมของ  ฉัน  '};
 const back=d.decodeTeam('?'+d.encodeTeam(team));
 assert.deepEqual(back,{formation:'4-4-2',picks:team.picks,name:'ทีมของ ฉัน'});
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
