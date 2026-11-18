import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const code=ts.transpileModule(readFileSync(new URL('../application/opponent-board.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {latestOpponentXI,opponentPlacement,overlaps,clearSpot}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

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

test('overlaps counts the name under a piece, on the wide pitch and on the upright phone pitch', ()=>{
 // computer: a long name runs into the player standing just below and to the side
 assert.equal(overlaps({x:500,y:300,label:'Amirhossein'},{x:540,y:340}),true);
 assert.equal(overlaps({x:500,y:300,label:'Amirhossein'},{x:700,y:300,label:'Vander'}),false);
 // phone only: 100 apart along the touchline is clear on a computer, but the upright pitch writes the name that way
 assert.equal(overlaps({x:500,y:300,label:'Amirhossein'},{x:500,y:400}),true);
 // Thai vowel and tone marks take no width: ธัญพิสิษฐ์ is six letters wide, not ten
 assert.equal(overlaps({x:500,y:300,label:'ธัญพิสิษฐ์'},{x:560,y:350}),false);
 assert.equal(overlaps({x:500,y:300,label:'ธัญพิสิษฐ์xxxx'},{x:560,y:350}),true);
});

test('clearSpot keeps a clear spot, and moves a blocked one goal-side to a spot that touches nobody', ()=>{
 const ours=[{x:800,y:256,label:'Kei'},{x:830,y:330,label:'ธัญพิสิษฐ์'}];
 assert.deepEqual(clearSpot({x:560,y:128,label:'Vander'},ours),{x:560,y:128});
 const spot=clearSpot({x:800,y:256,label:'อับดุลฮาฟิส'},ours);
 assert.ok(ours.every(o=>!overlaps({...spot,label:'อับดุลฮาฟิส'},o)));
 assert.ok(spot.x>=800,'goal-side, not back toward our goal');
});
