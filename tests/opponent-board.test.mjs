import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const code=ts.transpileModule(readFileSync(new URL('../application/opponent-board.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {latestOpponentXI,opponentPlacement}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

const xi=(prefix,positions)=>positions.map((position,i)=>({number:i+1,name:`${prefix} ${i+1}`,position,starter:true}));
const shape=['GK','DF','DF','DF','DF','MF','MF','MF','FW','FW','FW'];
const sheet=(date,home,away,side,players)=>({date,home,away,homeScore:1,awayScore:0,lineups:{home:side==='home'?players:xi('X',shape),away:side==='away'?players:xi('Y',shape)}});

test('the latest complete official XI of the opponent, home or away, not after the cut-off date',()=>{
 const reports=[sheet('2026-10-01','RIVAL','A','home',xi('Old',shape)),sheet('2026-10-10','B','RIVAL','away',xi('New',shape)),sheet('2026-10-20','RIVAL','C','home',xi('Future',shape)),
  sheet('2026-10-12','RIVAL','D','home',xi('Short',shape).slice(0,10))];
 const result=latestOpponentXI('RIVAL',reports,'2026-10-15');
 assert.equal(result.date,'2026-10-10');assert.equal(result.players.length,11);assert.equal(result.players[0].name,'New 1');
 assert.equal(latestOpponentXI('NOBODY',reports),null);assert.equal(latestOpponentXI(null,reports),null);
});

test('placement puts one line per listed position on the right half; unknown positions go to midfield',()=>{
 const placed=opponentPlacement(xi('P',['GK','DF','DF','MF',null,'FW']).map(p=>({...p,nameTh:null})));
 const byName=Object.fromEntries(placed.map(p=>[p.name,p]));
 assert.equal(byName['P 1'].x,930);assert.equal(byName['P 2'].x,800);assert.equal(byName['P 5'].x,670);assert.equal(byName['P 6'].x,560);
 assert.ok(placed.every(p=>p.x>500&&p.y>0&&p.y<640));
 assert.deepEqual([byName['P 2'].y,byName['P 3'].y],[213,427]);
});
