// Goal-video notes (data/goal-videos) agree with the official match report: same goals, scorers, minutes and
// score order; assists are team-mates in that match's line-up; clip times are inside the video's order.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const dir=new URL('../data/goal-videos/',import.meta.url);
const lineups=JSON.parse(readFileSync(new URL('../data/public/thaileague-226-lineups.json',import.meta.url),'utf8'));
const SITUATIONS=new Set(['open-play','corner','free-kick','penalty','throw-in','own-goal']);

for(const file of readdirSync(dir).filter(f=>f.endsWith('.json'))){
 test(`goal videos ${file} match the official report`,()=>{
  const m=JSON.parse(readFileSync(new URL(file,dir),'utf8'));
  const report=lineups[String(m.providerMatchId)];assert.ok(report,'official report for the match');
  assert.equal(`${report.homeScore}-${report.awayScore}`,m.score);assert.equal(report.home,m.home);assert.equal(report.away,m.away);
  const official=report.events.filter(e=>e.type==='goal').map(e=>`${e.side}:${e.player}:${e.minute}`).sort();
  assert.deepEqual(m.goals.map(g=>`${g.team}:${g.scorer}:${/^\d+$/.test(g.minute)?Number(g.minute):g.minute}`).sort(),official);
  let h=0,a=0,last=-1;
  for(const g of m.goals){
   g.team==='home'?h++:a++;assert.equal(g.score,`${h}-${a}`,`${g.id} score after the goal`);
   assert.ok(SITUATIONS.has(g.situation),g.id+' situation');
   assert.ok(g.how&&g.howTh&&g.pattern&&g.patternTh,g.id+' text in both languages');
   if(g.assist!==null){assert.notEqual(g.assist,g.scorer);assert.ok(report.lineups[g.team].some(p=>p.number===g.assist),`${g.id} assist #${g.assist} in the ${g.team} line-up`)}
   else assert.ok(g.assistNote&&g.assistNoteTh,g.id+' says why there is no assist');
   assert.ok(g.clip.from>last,g.id+' clips in video order');last=g.clip.from;
   for(const k of ['goal','replay'])if(g.clip[k]!=null)assert.ok(g.clip[k]>g.clip.from,`${g.id} ${k} after the start`);
  }
  assert.match(m.video.url,/^https:\/\/www\.youtube\.com\/watch\?v=/);assert.ok(m.video.url.endsWith(m.video.youtubeId));assert.ok(m.video.viewedAt);
 });
}
