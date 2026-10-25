import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../application/position-history.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {positionHistory,movement}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const m=(round,home,away,hs,as,eventStatus='FINISHED')=>({round,home,away,homeScore:hs,awayScore:as,eventStatus});
test('rank after each round by points, goal difference, goals; the last point follows the official rank',()=>{
 const teams=['A','B','C','D'];
 const games=[m(1,'A','B',2,0),m(1,'C','D',1,1),m(2,'B','C',3,0),m(2,'D','A',1,0),m(3,'A','C',0,0,'SCHEDULED')];
 const h=positionHistory(games,teams);
 assert.deepEqual(h.get('A').map(p=>p.rank),[1,3]);
 assert.equal(h.get('D').at(-1).rank,1);
 assert.deepEqual(h.get('B').map(p=>[p.rank,p.points]),[[4,0],[2,3]]);
 assert.equal(movement(h.get('B')),2);
 const o=positionHistory(games,teams,new Map([['A',4]]));
 assert.equal(o.get('A').at(-1).rank,4);
});
