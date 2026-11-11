import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// Matchday mode (5 Nov 2026): the next match, its kick-off countdown in Thailand time, and both teams' last XI.
// The module's one import (application/formation-slots.ts, no imports of its own) is handed in as a data URL.
const esm=path=>ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const slotsUrl='data:text/javascript;base64,'+Buffer.from(esm('../application/formation-slots.ts')).toString('base64');
const code=esm('../application/matchday-mode.ts').replace(/(['"])\.\/formation-slots\1/,JSON.stringify(slotsUrl));
const M=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

test('next match: from today on, not played or cancelled, earliest first (then kick-off time)', ()=>{
 const ms=[
  {date:'2026-11-01',home:'A FC',away:'B FC',homeScore:1,awayScore:0,eventStatus:'FINISHED'},
  {date:'2026-11-07',home:'C FC',away:'A FC',homeScore:null,awayScore:null,kickoffAsDisplayed:'18:30'},
  {date:'2026-11-07',home:'A FC',away:'D FC',homeScore:null,awayScore:null,eventStatus:'CANCELLED'},
  {date:'2026-11-05',home:'A FC',away:'E FC',homeScore:null,awayScore:null,kickoffAsDisplayed:'To be confirmed'},
  {date:'2026-11-04',home:'A FC',away:'F FC',homeScore:null,awayScore:null},
 ];
 assert.equal(M.nextMatchOf('A FC',ms,'2026-11-05').away,'E FC');
 assert.equal(M.nextMatchOf('a fc',ms,'2026-11-06').home,'C FC');
 assert.equal(M.nextMatchOf('A FC',ms,'2026-12-01'),null);
});

test('kick-off is Thailand time; an unconfirmed time gives no countdown', ()=>{
 assert.equal(M.kickoffAt('2026-11-07','18:30'),Date.parse('2026-11-07T11:30:00Z'));
 assert.equal(M.kickoffAt('2026-11-07','TBC'),null);
 assert.equal(M.kickoffAt(null,'18:30'),null);
 const k=Date.parse('2026-11-07T11:30:00Z');
 assert.deepEqual(M.countdown(k,k-((2*86400+3*3600+4*60+5)*1000)),{state:'before',days:2,hours:3,minutes:4,seconds:5});
 assert.equal(M.countdown(k,k+60000).state,'started');
 assert.equal(M.countdown(k,k+3*3600000).state,'over');
});

const report=(date,home,away,side,starters,extra={})=>({season:'2026/27',tournament:226,date,home,away,homeScore:1,awayScore:1,
 lineups:{home:side==='home'?starters:[],away:side==='away'?starters:[]},events:[],...extra});
const xi=(n0=1)=>[['GK',1],['DF',2],['DF',3],['DF',4],['DF',5],['MF',6],['MF',8],['MF',10],['FW',7],['FW',9],['FW',11]].map(([position,number])=>({number:number+n0-1,name:'P'+number,position,starter:true,captain:number===10}));

test('last XI: the most recent official starting list before the match, ordered GK to FW', ()=>{
 const rs=[report('2026-10-20','A FC','B FC','home',xi()),report('2026-10-27','C FC','A FC','away',xi()),report('2026-11-07','A FC','D FC','home',xi()),
  report('2026-11-01','A FC','E FC','home',xi().slice(0,3))]; // a partial sheet is skipped
 const x=M.lastXI('A FC',rs,'2026/27','2026-11-07');
 assert.equal(x.date,'2026-10-27');assert.equal(x.side,'away');assert.equal(x.opponent,'C FC');
 assert.deepEqual(x.starters.map(s=>s.position),['GK','DF','DF','DF','DF','MF','MF','MF','FW','FW','FW']);
 assert.equal(M.lastXI('Z FC',rs,'2026/27','2026-11-07'),null);
});

test('XI rows follow the formation read from the video; nobody is dropped', ()=>{
 const s=M.lastXI('A FC',[report('2026-10-20','A FC','B FC','home',xi())],'2026/27','2026-11-01').starters;
 // A slot the graphic filled wrongly keeps its place and takes the starter the drawing left out (11 Nov 2026: a 4-3-3
 // showed as 3-3-3-1-1 when those were stacked in an extra row).
 const rows=M.xiRows(s,[[1],[5,4,3,2],[8,6,10],[11,9,null]]);
 assert.deepEqual(rows.map(r=>r.map(p=>p.number)),[[1],[5,4,3,2],[8,6,10],[11,9,7]]);
 assert.deepEqual(rows.flat().filter(p=>p.fromSheet).map(p=>p.number),[7]);
 assert.deepEqual(M.xiRows(s,null).map(r=>r.length),[1,4,3,3]);
});

test('wrong slots are filled by sheet position first; a goalkeeper slot only by a goalkeeper', ()=>{
 const s=M.lastXI('A FC',[report('2026-10-20','A FC','B FC','home',xi())],'2026/27','2026-11-01').starters;
 const pos=Object.fromEntries(s.map(p=>[p.number,p.position]));
 // Two wrong slots in different lines: the left-out defender goes to the back line, the forward up front.
 const left=s.filter(p=>p.position==='DF')[0].number,fw=s.filter(p=>p.position==='FW')[0].number;
 const plan=[[1],[null,...s.filter(p=>p.position==='DF').slice(1).map(p=>p.number)],s.filter(p=>p.position==='MF').map(p=>p.number),[...s.filter(p=>p.position==='FW').slice(1).map(p=>p.number),null]];
 const rows=M.xiRows(s,plan);
 assert.deepEqual(rows.map(r=>r.length),[1,4,3,3]);
 assert.equal(rows[1][0].number,left);assert.equal(rows[3][2].number,fw);assert.equal(pos[rows[3][2].number],'FW');
 // The graphic's goalkeeper is not in the XI and no listed goalkeeper is left: the slot stays empty, nobody is lost.
 const noKeeper=M.xiRows(s.filter(p=>p.position!=='GK'),[[null],s.filter(p=>p.position==='DF').map(p=>p.number),[...s.filter(p=>p.position==='MF').map(p=>p.number)],s.filter(p=>p.position==='FW').map(p=>p.number)]);
 assert.deepEqual(noKeeper.map(r=>r.length),[4,3,3]);
});
