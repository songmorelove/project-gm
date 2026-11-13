// Playing time from the official match reports (13 Nov 2026): plain descriptions, not Football Manager's words, and no
// "สำรอง" (owner). The detailed positions tried the same day were taken out ("rollback ตำแหน่งครับ").
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const js=ts.transpileModule(readFileSync(new URL('../application/playing-time.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const pt={};new Function('require','exports',js)(n=>{throw Error(n)},pt);

const row=(rowKey,position,appearances,starts,minutes)=>({rowKey,position,stats:{appearances,starts,minutes}});
test('playing time labels follow the documented thresholds (share of the club\'s minutes)',()=>{
 const rows=[row('gk1','GK',10,10,900),row('gk2','GK',0,0,0),row('gk3','GK',2,1,120),
  row('every','MF',10,9,800),row('most','DF',7,5,450),row('some','MF',4,2,225),row('subs','FW',8,0,200),row('few','MF',1,0,10),
  row('none','DF',0,0,0),row('unknown','MF',null,null,null),row('nominutes','MF',3,1,null)];
 const out=pt.playingTimes(rows,()=>10);
 const labels=Object.fromEntries([...out].map(([k,v])=>[k,v.label]));
 assert.deepEqual(labels,{gk1:'first-choice-keeper',gk2:'not-played',gk3:'few-minutes',every:'almost-every-match',most:'most-matches',
  some:'some-matches',subs:'few-minutes',few:'few-minutes',none:'not-played'});
 assert.equal(out.has('unknown'),false,'unknown numbers get no label');
 assert.equal(out.has('nominutes'),false,'minutes unknown: no label');
 assert.equal(pt.playingTimes(rows,()=>2).size,0,'too early in the season');
 assert.equal(pt.playingTimes([row('a','GK',5,5,450),row('b','GK',5,5,450)],()=>10).get('b').label,'first-choice-keeper','a half-and-half split names both');
 assert.equal(pt.playingTimes([row('a','GK',4,4,360),row('b','GK',3,3,270)],()=>10).get('a').label,'some-matches','under half the minutes is not first choice');
 assert.equal(pt.playingTimes([row('a','MF',9,8,600)],()=>10).get('a').label,'most-matches','8 starts but 67% of the minutes');
 assert.deepEqual(Object.keys(pt.PLAYING_TIME_LABEL),['first-choice-keeper','almost-every-match','most-matches','some-matches','few-minutes','not-played'],
  'the owner\'s labels (13 Nov 23:41): มือหนึ่ง, ตัวจริงเกือบทุกนัด, ตัวจริงเป็นส่วนใหญ่, ได้ลงบางนัด, ได้ลงน้อย (+ not played yet); no sub label');
});

test('labels agree with the row: sorted by minutes a lower label never sits above a higher one (owner 13 Nov 23:34: "ยังไม่สอดคล้อง")',()=>{
 // Police Tero, league, 10 matches (live squad table, 13 Nov): number, appearances, starts, minutes.
 const tero=[[2,6,6,445],[3,10,10,900],[4,3,0,33],[5,5,0,159],[6,10,8,706],[7,9,7,705],[8,7,6,452],[9,4,4,305],[10,3,0,61],
  [11,8,6,572],[13,8,4,344],[14,1,0,17],[17,9,6,507],[19,6,4,329],[20,2,0,35],[21,10,9,731],[23,8,7,620],[24,5,4,348],[27,1,0,44],
  [30,4,0,71],[31,6,3,267],[47,3,2,156],[55,5,4,338],[66,3,2,154],[70,5,4,369],[77,6,4,332]].map(([n,a,s,m])=>row(String(n),'MF',a,s,m));
 const out=pt.playingTimes(tero,()=>10),l=k=>out.get(k).label;
 assert.equal(l('13'),l('70'),'4 starts + 4 sub appearances (344′) vs 4 starts + 1 (369′)');
 assert.equal(l('13'),'some-matches');
 assert.equal(l('4'),l('20'),'33′ in 3 sub appearances vs 35′ in 2');
 assert.equal(l('4'),'few-minutes');
 assert.equal(l('7'),l('6'),'705′ and 706′');
 const rank=k=>pt.PLAYING_TIME_ORDER.indexOf(l(k));
 const byMinutes=[...tero].sort((x,y)=>y.stats.minutes-x.stats.minutes);
 for(let i=1;i<byMinutes.length;i++)assert.ok(rank(byMinutes[i].rowKey)>=rank(byMinutes[i-1].rowKey),
  `#${byMinutes[i-1].rowKey} ${l(byMinutes[i-1].rowKey)} then #${byMinutes[i].rowKey} ${l(byMinutes[i].rowKey)}`);
 // Any squad: more minutes never gives a lower label.
 const rand=[...Array(400)].map((_,i)=>{const a=i%12,m=a?Math.round((i*37)%(a*90)):0;return row('r'+i,'MF',a,Math.min(a,i%5),m);});
 const r2=pt.playingTimes(rand,()=>12),rk=k=>pt.PLAYING_TIME_ORDER.indexOf(r2.get(k).label);
 for(const x of rand)for(const y of rand)if(x.stats.minutes>y.stats.minutes&&y.stats.appearances>0)assert.ok(rk(x.rowKey)<=rk(y.rowKey),`${x.rowKey} vs ${y.rowKey}`);
});

test('labels are plain words: no "substitute/backup" word for someone who has not played, every label sorted',()=>{
 assert.deepEqual([...pt.PLAYING_TIME_ORDER].sort(),Object.keys(pt.PLAYING_TIME_LABEL).sort());
 for(const label of Object.values(pt.PLAYING_TIME_LABEL))assert.doesNotMatch(label,/backup|emergency|impact|fringe/i);
 const th=readFileSync(new URL('../app/i18n-th.ts',import.meta.url),'utf8');
 for(const label of Object.values(pt.PLAYING_TIME_LABEL)){
  const m=th.match(new RegExp(`'${label}':'([^']+)'`));assert.ok(m,`Thai for ${label}`);assert.doesNotMatch(m[1],/สำรอง/,label);
 }
});
