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
   if(g.assist!==null){assert.notEqual(g.assist,g.scorer);assert.ok(report.lineups[g.team].some(p=>p.number===g.assist),`${g.id} assist #${g.assist} in the ${g.team} line-up`)}
   else assert.ok(g.assistNote&&g.assistNoteTh,g.id+' says why there is no assist');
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
