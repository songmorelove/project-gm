// Quality gates for a measured goal replay (data/video-reconstructions/*.json, one entry of goals[]).
// A goal that fails any gate is not published as measured: build-goal.mjs refuses it unless the spec marks it
// status 'draft' (shown with a draft badge), and tests/goal-replays.test.mjs checks every non-draft measured goal.
// Each gate exists because a published goal once broke it (26′/45′/81′, 24 Oct 2026).
export const LIMITS={
 players:13,          // more than this is detection noise, not the people in the move
 playerSpeed:9.5,     // m/s sprint top speed; plus noise: each position is good to about ±noise m
 noise:0.6,           // m measurement noise per position (2 positions per speed)
 ballSpeed:40,        // m/s between key frames (a hard shot ~30)
 ballStill:0.6,       // s the ball may sit still before the shot (a held position, not a measurement)
 ballStillMove:0.3,   // m: less than this between frames counts as still
 touch:2.5,           // m between ball and the nearest attacker at the pass and the shot (ball is in front of the foot)
};
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
/** @returns {string[]} one line per failed gate (empty = passes) */
export function gateFailures(goal,{pass,shotAt,stillUntil}={}){
 const F=goal.frames,out=[];
 if(F.length<2)return ['fewer than two frames'];
 const v=F.map(f=>f.video);
 if(v.some(x=>typeof x!=='number'))out.push('a frame has no video time');
 for(let i=1;i<F.length;i++)if(!(v[i]>v[i-1])){out.push(`frames out of time order at ${v[i-1]} → ${v[i]}`);break}
 const n=F[0].attack.length+F[0].defend.length;
 if(n>LIMITS.players)out.push(`${n} players (max ${LIMITS.players}: keep the people in the move)`);
 if(!F.at(-1).shot)out.push('last frame is not the shot / goal-line crossing');
 // speeds by game time when a replay's freezes were taken out (frame.time), else by video time
 const g=F.map((f,i)=>f.time??v[i]);
 for(let i=1;i<F.length;i++){const dt=g[i]-g[i-1];if(!(dt>0))continue;
  const bs=d(F[i].ball,F[i-1].ball)/dt;if(bs>LIMITS.ballSpeed)out.push(`ball ${bs.toFixed(0)} m/s between ${v[i-1]} and ${v[i]}`);
  for(const side of ['attack','defend'])for(const p of F[i][side]){const q=F[i-1][side].find(x=>x.id===p.id);if(!q)continue;
   const s=d([p.x,p.y],[q.x,q.y])/dt;if(s>LIMITS.playerSpeed+2*LIMITS.noise/dt)out.push(`${p.id} ${s.toFixed(1)} m/s between ${v[i-1]} and ${v[i]}`)}}
 // ball held still: a run of frames where it does not move, longer than allowed, before the shot
 const end=shotAt??v.at(-1);let runStart=null;
 for(let i=1;i<F.length&&v[i]<=end;i++){const still=d(F[i].ball,F[i-1].ball)<LIMITS.ballStillMove;
  if(still){runStart??=v[i-1];if(v[i]-runStart>LIMITS.ballStill&&!(stillUntil!=null&&v[i]<=stillUntil)){out.push(`ball still from ${runStart} to ${v[i]}+ (measure it in every frame)`);while(i+1<F.length&&d(F[i+1].ball,F[i].ball)<LIMITS.ballStillMove)i++;runStart=null}}
  else runStart=null}
 const near=t=>{const f=F.find(x=>Math.abs(x.video-t)<0.051);if(!f)return `no frame at ${t}`;
  const m=Math.min(...f.attack.map(p=>d([p.x,p.y],f.ball)));return m>LIMITS.touch?`ball ${m.toFixed(1)} m from the nearest attacker at ${t}`:null};
 for(const t of [pass?.from,pass?.to,shotAt].filter(x=>x!=null)){const e=near(t);if(e)out.push(e)}
 return out;
}
