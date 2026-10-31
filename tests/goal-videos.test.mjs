// Goal-video notes (data/goal-videos) agree with the official match report: same goals, scorers, minutes and
// score order; assists are team-mates in that match's line-up; clip times are inside the video's order.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const dir=new URL('../data/goal-videos/',import.meta.url);
// Official line-ups and events per tournament (T1 224, T2 226, T3 228, FA Cup 230, League Cup 231).
const lineupCache=new Map();
const lineupsFor=t=>{if(!lineupCache.has(t))lineupCache.set(t,JSON.parse(readFileSync(new URL(`../data/public/thaileague-${t}-lineups.json`,import.meta.url),'utf8')));return lineupCache.get(t)};
const SITUATIONS=new Set(['open-play','corner','free-kick','penalty','throw-in','own-goal',null]);
const ORIGINS=new Set(['high-regain','counter','build-up','long-ball','set-piece','kick-off',null]);
const FINALS=new Set(['cross','cut-back','through-ball','short-pass','solo','long-shot','rebound','scramble','set-piece-delivery','direct-free-kick','penalty','own-goal',null]);
const FLANKS=new Set(['left','centre','right',null]),ZONES=new Set(['six-yard','box','outside',null]),BODY=new Set(['foot','head','other',null]);

const minuteValue=m=>{const [a,b]=String(m).split('+');return Number(a)+(b?Number(b)/100:0)};
// Ratchaburi–Chonburi 24 Oct: #8 Yotsakon's through ball at 60:23 on the broadcast clock (commentary names him); VAR
// confirmed the goal, logged at 62', after #8 went off at 61'.
const ON_PITCH_VAR=new Set(['37456/g62']);
for(const file of readdirSync(dir).filter(f=>/^thaileague-\d+-\d+\.json$/.test(f))){
 test(`goal videos ${file} match the official report`,()=>{
  const m=JSON.parse(readFileSync(new URL(file,dir),'utf8'));
  assert.equal(file,`thaileague-${m.tournament}-${m.providerMatchId}.json`,'file named by tournament and match');
  const report=lineupsFor(m.tournament)[String(m.providerMatchId)];assert.ok(report,'official report for the match');
  assert.equal(`${report.homeScore}-${report.awayScore}`,m.score);assert.equal(report.home,m.home);assert.equal(report.away,m.away);
  // every scoring event: goal, penalty, own goal (an own goal counts for the other side)
  const official=report.events.filter(e=>['goal','penalty_goal','own_goal'].includes(e.type)).map(e=>`${e.type==='own_goal'?(e.side==='home'?'away':'home'):e.side}:${e.side}:${e.player}:${e.minute}:${e.type}`).sort();
  assert.deepEqual(m.goals.map(g=>`${g.team}:${g.playerSide??g.team}:${g.scorer}:${/^\d+$/.test(g.minute)?Number(g.minute):g.minute}:${g.situation==='own-goal'?'own_goal':g.situation==='penalty'?'penalty_goal':'goal'}`).sort(),official);
  let h=0,a=0,last=-1;
  for(const g of m.goals){
   g.team==='home'?h++:a++;assert.equal(g.score,`${h}-${a}`,`${g.id} score after the goal`);
   assert.ok('situation' in g&&SITUATIONS.has(g.situation),g.id+' situation');
   for(const [k,set] of [['origin',ORIGINS],['flank',FLANKS],['finalAction',FINALS],['shotZone',ZONES],['bodyPart',BODY]])assert.ok(k in g&&set.has(g[k]),`${g.id} ${k}: ${g[k]}`);
   if(g.situation==='penalty')assert.equal(g.finalAction,'penalty');
   if(['corner','free-kick','throw-in'].includes(g.situation))assert.equal(g.origin,'set-piece',g.id+' a set-piece goal starts from the set piece');
   assert.ok(g.how&&g.howTh&&g.pattern&&g.patternTh,g.id+' text in both languages');
   if(g.assist!==null){assert.notEqual(g.assist,g.scorer);assert.ok(report.lineups[g.team].some(p=>p.number===g.assist),`${g.id} assist #${g.assist} in the ${g.team} line-up`);assert.equal(g.assistStatus,undefined,g.id+' no assist status beside an assist');
    assert.notEqual(g.situation,'own-goal',g.id+' no assist on an own goal');
    // The passer was on the pitch: a substitute had come on, a starter had not gone off or been sent off. A goal checked by VAR
    // can be logged a minute after the change that followed it; those are listed in ON_PITCH_VAR after checking the broadcast clock.
    const subs=report.events.filter(e=>e.side===g.team&&e.type==='substitution'),on=subs.find(e=>e.player===g.assist),off=subs.find(e=>e.out===g.assist);
    const sent=report.events.find(e=>e.side===g.team&&e.player===g.assist&&(e.type==='red_card'||e.type==='second_yellow'));
    const p=report.lineups[g.team].find(x=>x.number===g.assist),at=minuteValue(g.minute);
    assert.ok(p.starter||on,`${g.id} assist #${g.assist} did not play`);
    if(!ON_PITCH_VAR.has(`${m.providerMatchId}/${g.id}`)){
     if(on)assert.ok(minuteValue(on.minute)<=at,`${g.id} assist #${g.assist} came on at ${on.minute}'`);
     if(off)assert.ok(minuteValue(off.minute)>=at,`${g.id} assist #${g.assist} went off at ${off.minute}'`);
     if(sent)assert.ok(minuteValue(sent.minute)>=at,`${g.id} assist #${g.assist} sent off at ${sent.minute}'`);
    }}
   else{assert.ok(g.assistNote&&g.assistNoteTh,g.id+' says why there is no assist');
    assert.ok(['none','unknown'].includes(g.assistStatus),g.id+' assistStatus none or unknown');
    if(g.situation==='penalty'||g.situation==='own-goal'||['penalty','own-goal','direct-free-kick'].includes(g.finalAction))assert.equal(g.assistStatus,'none',g.id+' none by its nature');}
   assert.ok(g.clip.from>last,g.id+' clips in video order');last=g.clip.from;
   for(const k of ['goal','replay'])if(g.clip[k]!=null)assert.ok(g.clip[k]>g.clip.from,`${g.id} ${k} after the start`);
  }
  assert.match(m.video.url,/^https:\/\/www\.youtube\.com\/watch\?v=/);assert.ok(m.video.url.endsWith(m.video.youtubeId));assert.ok(m.video.viewedAt);
 });
}

test('every goal-video file is listed for the app (node scripts/goal-videos-index.mjs)',()=>{
 const listed=readFileSync(new URL('../application/goal-video-files.ts',import.meta.url),'utf8');
 for(const f of readdirSync(dir).filter(f=>/^thaileague-\d+-\d+\.json$/.test(f)))assert.ok(listed.includes(`/${f}'`),f+' missing from application/goal-video-files.ts');
});
