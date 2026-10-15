import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const code=ts.transpileModule(readFileSync(new URL('../application/squad-involvement.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {recentInvolvement,sheetRow}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

const sheet=(...rows)=>rows.map(([number,name,starter])=>({number,name,starter}));
const report=(date,home,away,lineups,events)=>({tournament:1,date,home,away,homeScore:1,awayScore:0,lineups,events:events??[],eventsAvailable:!!events});
const players=[{rowKey:'a',shirtNumber:9,name:'Somchai Jaidee'},{rowKey:'b',shirtNumber:14,name:'John SMITH'},{rowKey:'c',shirtNumber:5,name:'Alan Ray'}];

test('roles come from the club sheet: started, came on, unused, bench (events unread) and not in the squad',()=>{
 const files=[{
  m1:report('2026-09-01','TERO','X',{home:sheet([9,'SOMCHAI JAIDEE',true],[14,'JOHN SMITH',false]),away:[]},[{side:'home',type:'substitution',player:14,out:9,minute:60}]),
  m2:report('2026-09-08','Y','Tero',{home:[],away:sheet([9,'SOMCHAI JAIDEE',false],[14,'JOHN SMITH',true])},[]),
  m3:report('2026-09-15','TERO','Z',{home:sheet([9,'SOMCHAI JAIDEE',false]),away:[]},null),
  m4:report('2026-09-20','TERO','Q',{home:[],away:[]},[]),
 }];
 const r=recentInvolvement('Tero',players,files,5);
 assert.deepEqual(r.matches.map(m=>m.id),['m1','m2','m3'],'oldest first; a match without this club\'s sheet is left out');
 assert.deepEqual(r.roles.a,['started','unused','bench']);
 assert.deepEqual(r.roles.b,['sub','started','out']);
 assert.deepEqual(r.roles.c,['out','out','out']);
 assert.equal(r.matches[1].venue,'away');assert.equal(r.matches[1].goalsFor,0);
});

test('only the latest matches are kept and a changed shirt number still matches by full name',()=>{
 const files=[Object.fromEntries(Array.from({length:7},(_,i)=>[`m${i}`,report(`2026-09-1${i}`,'TERO','X',{home:sheet([i===6?22:9,'Jaidee Somchai',true])},[])]))];
 const r=recentInvolvement('TERO',players,files,5);
 assert.deepEqual(r.matches.map(m=>m.id),['m2','m3','m4','m5','m6']);
 assert.deepEqual(r.roles.a,['started','started','started','started','started']);
 assert.equal(sheetRow(sheet([9,'SOMEONE ELSE',true]),players[0]),null,'same number with a different name is not the player');
});
