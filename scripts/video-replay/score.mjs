// Accuracy score of a published goal replay against hand-checked ground truth (toolkit v4 benchmark).
//   node scripts/video-replay/score.mjs <truth.json> [<reconstruction file>]      prints the score card (JSON)
// Truth (scripts/video-replay/truth/<match>-<goal>.json), written from the RAW video frames, never from the
// toolkit's overlay, in stored pitch coordinates (scoring side attacks x = 105):
//   { file, goalId, from,               from = first live, full-speed frame after the cut (the score counts from it)
//     frames: { "<video t>": { players: [{ id, side: "attack"|"defend", x, y, gk? }], ball: [x, y, z] | null } } }
// Every player visible in a truth frame is listed; ids are stable across frames (any string).
// The five numbers, each 0–100, target ≥ 95 each:
//   count     people: F1 of replay players vs truth players per frame (same side, within MATCH m), over all frames
//   position  truth players whose replay counterpart is within TOL m (1.0 inside the penalty area, 1.5 elsewhere)
//   movement  per player and step between truth frames: displacement error ≤ MOVE m
//   ball      truth frames with a ball: replay ball within 1.0 m on the ground and 0.5 m in height
//   start     share of the truth time span the replay covers (a replay that starts late loses the missing part)
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

export const SCORE={MATCH:3,TOL_BOX:1.0,TOL:1.5,MOVE:1.0,BALL:1.0,BALL_Z:0.5};
const d2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const inBox=([x,y])=>(x>=88.5||x<=16.5)&&y>=13.84&&y<=54.16;

// replay players at video time t: linear between the stored frames (as the viewer shows them); null outside the replay
export function replayAt(goal,t){const F=goal.frames;if(!F.length||t<F[0].video-0.05||t>F[F.length-1].video+0.05)return null;
 let i=F.findIndex(f=>f.video>=t);if(i<0)i=F.length-1;const b=F[i],a=F[Math.max(0,i-1)],k=b.video===a.video?1:(t-a.video)/(b.video-a.video);
 const lerp=(p,q)=>[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k];
 const players=[];for(const side of ['attack','defend'])for(const q of b[side]){const p=a[side].find(o=>o.id===q.id)??q;players.push({id:q.id,side,x:lerp([p.x,p.y],[q.x,q.y])[0],y:lerp([p.x,p.y],[q.x,q.y])[1]})}
 const ball=lerp(a.ball,b.ball),z=(a.ballZ??0)+((b.ballZ??0)-(a.ballZ??0))*k;return {players,ball:[...ball,z]}}

// greedy nearest matching per side within MATCH m
export function matchFrame(truth,replay){const pairs=[],usedR=new Set();
 const cand=[];for(const T of truth)for(const R of replay)if(T.side===R.side){const e=d2([T.x,T.y],[R.x,R.y]);if(e<=SCORE.MATCH)cand.push({T,R,e})}
 cand.sort((a,b)=>a.e-b.e);const usedT=new Set();for(const c of cand){if(usedT.has(c.T.id)||usedR.has(c.R.id))continue;usedT.add(c.T.id);usedR.add(c.R.id);pairs.push(c)}
 return pairs}

export function scoreGoal(goal,truth){const ts=Object.keys(truth.frames).map(Number).sort((a,b)=>a-b);
 let tp=0,nT=0,nR=0,posOk=0,posN=0,ballOk=0,ballN=0,moveOk=0,moveN=0;const perFrame=[],prev={};
 // identity: a truth id keeps the replay id it matched most often (a swap then counts against movement)
 const votes={};
 const rows=ts.map(t=>{const T=truth.frames[t].players,R=replayAt(goal,t);return {t,T,R,pairs:R?matchFrame(T,R.players):[]}});
 for(const r of rows)for(const p of r.pairs){(votes[p.T.id]??={})[p.R.id]=(votes[p.T.id]?.[p.R.id]??0)+1}
 const owner=Object.fromEntries(Object.entries(votes).map(([k,v])=>[k,Object.entries(v).sort((a,b)=>b[1]-a[1])[0][0]]));
 for(const {t,T,R,pairs} of rows){nT+=T.length;nR+=R?R.players.length:0;tp+=pairs.length;
  let ok=0;for(const P of T){posN++;const m=pairs.find(p=>p.T.id===P.id);const tol=inBox([P.x,P.y])?SCORE.TOL_BOX:SCORE.TOL;if(m&&m.e<=tol){posOk++;ok++}}
  const B=truth.frames[t].ball;if(B){ballN++;if(R&&d2(B,R.ball)<=SCORE.BALL&&Math.abs((B[2]??0)-R.ball[2])<=SCORE.BALL_Z)ballOk++}
  // movement: same truth id in the previous truth frame, replay id fixed by owner
  if(R)for(const P of T){const q=prev[P.id],rid=owner[P.id];if(!q||!rid)continue;const r1=R.players.find(o=>o.id===rid),r0=q.R?.players.find(o=>o.id===rid);moveN++;
   if(r1&&r0){const dT=[P.x-q.x,P.y-q.y],dR=[r1.x-r0.x,r1.y-r0.y];if(Math.hypot(dT[0]-dR[0],dT[1]-dR[1])<=SCORE.MOVE)moveOk++}}
  for(const P of T)prev[P.id]={x:P.x,y:P.y,R};
  perFrame.push({t,truth:T.length,replay:R?R.players.length:0,matched:pairs.length,within:ok})}
 const pct=(a,b)=>b?Math.round(1000*a/b)/10:null;
 const span=ts[ts.length-1]-ts[0],covered=ts.filter(t=>replayAt(goal,t)).length;
 const count=nT+nR?pct(2*tp,nT+nR):null;
 const card={goal:goal.id,frames:ts.length,count,position:pct(posOk,posN),movement:pct(moveOk,moveN),ball:pct(ballOk,ballN),start:pct(covered,ts.length),spanS:+span.toFixed(1),perFrame};
 const parts=[card.count,card.position,card.movement,card.ball,card.start].filter(v=>v!==null);
 card.overall=parts.length?Math.round(10*Math.min(...parts))/10:null; // the weakest part is the score: 95 means every part ≥ 95
 return card}

if(import.meta.url===`file://${process.argv[1]}`){
 const truth=JSON.parse(readFileSync(process.argv[2],'utf8'));
 const data=JSON.parse(readFileSync(process.argv[3]??resolve('data/video-reconstructions',truth.file),'utf8'));
 const goal=data.goals.find(g=>g.id===truth.goalId);if(!goal)throw new Error('goal not found: '+truth.goalId);
 const {perFrame,...card}=scoreGoal(goal,truth);console.log(JSON.stringify(card));if(process.argv.includes('--frames'))console.log(JSON.stringify(perFrame))}
