// Playing time from the official match reports (13 Nov 2026): plain descriptions, not Football Manager's words, and no
// "สำรอง" (owner). The detailed positions tried the same day were taken out ("rollback ตำแหน่งครับ").
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const js=ts.transpileModule(readFileSync(new URL('../application/playing-time.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const pt={};new Function('require','exports',js)(n=>{throw Error(n)},pt);

const row=(rowKey,position,appearances,starts,minutes)=>({rowKey,position,stats:{appearances,starts,minutes}});
test('playing time labels follow the documented thresholds',()=>{
 const rows=[row('gk1','GK',10,10,900),row('gk2','GK',0,0,0),row('gk3','GK',2,1,120),
  row('every','MF',10,9,800),row('most','DF',7,5,450),row('sub','FW',8,2,300),row('some','MF',4,2,200),row('few','MF',1,0,10),
  row('none','DF',0,0,0),row('unknown','MF',null,null,null)];
 const out=pt.playingTimes(rows,()=>10);
 const labels=Object.fromEntries([...out].map(([k,v])=>[k,v.label]));
 assert.deepEqual(labels,{gk1:'first-choice-keeper',gk2:'not-played',gk3:'few-minutes',every:'almost-every-match',most:'most-matches',
  sub:'mostly-sub',some:'some-matches',few:'few-minutes',none:'not-played'});
 assert.equal(out.has('unknown'),false,'unknown numbers get no label');
 assert.equal(pt.playingTimes(rows,()=>2).size,0,'too early in the season');
 assert.equal(pt.playingTimes([row('a','GK',5,5,450),row('b','GK',5,5,450)],()=>10).get('b').label,'first-choice-keeper','a half-and-half split names both');
 assert.equal(pt.playingTimes([row('a','GK',4,4,360),row('b','GK',3,3,270)],()=>10).get('a').label,'some-matches','under half the matches is not first choice');
 assert.equal(pt.playingTimes([row('a','MF',9,8,500)],()=>10).get('a').label,'most-matches','starts without the minutes are not "almost every match"');
});

test('labels are plain words: no "substitute/backup" word for someone who has not played, every label sorted',()=>{
 assert.deepEqual([...pt.PLAYING_TIME_ORDER].sort(),Object.keys(pt.PLAYING_TIME_LABEL).sort());
 for(const label of Object.values(pt.PLAYING_TIME_LABEL))assert.doesNotMatch(label,/backup|emergency|impact|fringe/i);
 const th=readFileSync(new URL('../app/i18n-th.ts',import.meta.url),'utf8');
 for(const label of Object.values(pt.PLAYING_TIME_LABEL)){
  const m=th.match(new RegExp(`'${label}':'([^']+)'`));assert.ok(m,`Thai for ${label}`);assert.doesNotMatch(m[1],/สำรอง/,label);
 }
});
