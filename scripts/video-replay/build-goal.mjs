#!/usr/bin/env node
// Turn a toolkit export (GK.export()) + a small description of the goal into a goal in data/video-reconstructions.
//   node scripts/video-replay/build-goal.mjs <goal-spec.json>
// The spec (examples: scripts/video-replay/examples/*.json):
//   file          data/video-reconstructions/<file>.json (must already hold the match header)
//   goalId        id of the goal in that file (e.g. "g11"); replaced if present, appended otherwise
//   minute, team ('home'|'away' = scoring side), scorer, score
//   attacksTowards  'left' if the scoring side attacks the goal on the left of the broadcast picture (x = 0), else 'right'
//   roles         { "<track name>": { "side": "attack"|"defend", "no": 14 | null, "gk": true? } } — optional per track:
//                 the side and keeper flag default to what the toolkit recorded (export.tracks), the number to null
//   drop          track names to leave out (referee, a mis-detection), optional
//   export        the JSON string/object from GK.export()
//   goalLine      [x, y] where the ball crosses the line (video coordinates), optional; goalLineAt = its video time,
//                 goalLineZ = its height in metres (a shot into the roof of the net)
//   pass          { "from": t, "to": t } video times of the final pass (ball positions), optional
//   shotAt        video time of the shot (ball position), optional
//   videoFrom, videoTo, summary, summaryTh, tags
//   dropPoints    [[track, videoTime, reason]] single impossible measurements to remove, optional
//   stillUntil    video time until which the ball may stand still (a set piece before the kick), optional
//   freezes       [[a,b]] video times where the picture stands still (a replay's freeze frame): frames inside are
//                 dropped and every frame gets time = video time minus the frozen time before it (the viewer plays by it)
//   status        "draft" (+ draftReason, draftReasonTh) to publish a goal that fails the quality gates (gates.mjs)
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gateFailures} from './gates.mjs';
import {gameTime} from './core.mjs';

const spec=JSON.parse(readFileSync(process.argv[2],'utf8'));
const exp=typeof spec.export==='string'?JSON.parse(spec.export):spec.export;
const file=resolve('data/video-reconstructions',spec.file);
const data=JSON.parse(readFileSync(file,'utf8'));
const drop=new Set(spec.drop??[]);
// dropPoints: [[track, videoTime, reason], …] single measurements removed as impossible (a mislabelled player); the
// reason stays in the spec as the record of what was removed and why
for(const [n,t] of spec.dropPoints??[])delete exp.records[t]?.players?.[n];
// frames that recorded nothing (camera solved, nobody on the pitch yet) carry no information
const FZ=spec.freezes??[],frozen=t=>FZ.some(([a,b])=>t>a+1e-6&&t<b-1e-6);
const times=Object.keys(exp.records).map(Number).filter(t=>{const r=exp.records[t];return (Object.keys(r.players).length||r.ball)&&!frozen(t)}).sort((a,b)=>a-b);
if(times.length<2)throw new Error('Need at least two measured frames');
// Scoring side always attacks x = 105 in the stored data: rotate 180° when the video goal was on the left.
// A follow-through carries a player a metre or two past the byline (the 26′ cut-back, the slide at the post); the
// stored positions stay on the 105 x 68 pitch, so those are clamped to the line.
const clamp=([x,y])=>[+Math.min(105,Math.max(0,x)).toFixed(1),+Math.min(68,Math.max(0,y)).toFixed(1)];
const M=spec.attacksTowards==='left'?p=>clamp([105-p[0],68-p[1]]):p=>clamp(p);
// roles: toolkit tracks (side, keeper) completed by the spec (shirt numbers, corrections)
const fromTracks={};for(const tr of exp.tracks??[]){if(tr.name==='gk'||tr.gk)fromTracks.gk={side:'defend',no:null,gk:true};else if(tr.side==='attack'||tr.side==='defend')fromTracks[tr.name]={side:tr.side,no:null}}
const roles={};const allNames=new Set([...Object.keys(fromTracks),...Object.keys(spec.roles??{}),...times.flatMap(t=>Object.keys(exp.records[t].players))]);
for(const n of allNames){if(drop.has(n))continue;const r={...(fromTracks[n]??{}),...((spec.roles??{})[n]??{})};if(n==='gk'){r.gk=true;r.side=r.side??'defend'}if(!r.side){console.warn(`skipping ${n}: no side (not attack/defend); add it to roles or drop`);continue}roles[n]={no:null,...r}}
const names=Object.keys(roles);
// A frame where a player was not measured: straight line between the measured frames either side (by video time);
// before the first / after the last measurement the nearest measured position is kept. (Holding the nearest position
// made a player jump 11 m in one step when he was measured again.)
const at=(name,i)=>{const r=exp.records[times[i]];if(r?.players[name])return r.players[name];
 let a=null,b=null;for(let j=i-1;j>=0;j--)if(exp.records[times[j]].players[name]){a=j;break}
 for(let j=i+1;j<times.length;j++)if(exp.records[times[j]].players[name]){b=j;break}
 if(a!==null&&b!==null){const P=exp.records[times[a]].players[name],Q=exp.records[times[b]].players[name],k=(times[i]-times[a])/(times[b]-times[a]);return [P[0]+(Q[0]-P[0])*k,P[1]+(Q[1]-P[1])*k]}
 const j=a??b;return j===null?null:exp.records[times[j]].players[name]};
const id=(name,role)=>(role.side==='attack'?'a':'d')+(role.gk?'gk':role.no??name);
const frames=times.map((t,i)=>{const r=exp.records[t];const fr={t:i,video:t,...(FZ.length?{time:+gameTime(t,FZ).toFixed(2)}:{}),ball:r.ball?M(r.ball):null,...(r.ballZ>0.05?{ballZ:+r.ballZ.toFixed(2)}:{}),attack:[],defend:[]};
 for(const n of names){const role=roles[n],p=at(n,i);if(!p)continue;const [x,y]=M(p);fr[role.side].push({id:id(n,role),no:role.no??null,x,y,...(role.gk?{gk:true}:{})})}return fr});
// Ball: fill missing frames by interpolation between measured ones.
frames.forEach((f,i)=>{if(f.ball)return;const a=frames.slice(0,i).reverse().find(x=>x.ball),b=frames.slice(i+1).find(x=>x.ball);
 f.ball=a&&b?[+(a.ball[0]+(b.ball[0]-a.ball[0])*(f.video-a.video)/(b.video-a.video)).toFixed(1),+(a.ball[1]+(b.ball[1]-a.ball[1])*(f.video-a.video)/(b.video-a.video)).toFixed(1)]:(a??b)?.ball??null});
if(frames.some(f=>!f.ball))throw new Error('No ball position in any frame: mark the ball (GK.mark) in at least one frame');
// The goal-line crossing ends the move: it is inserted in time order (copying the players of the frame before it)
// and every later frame (celebration, follow-through) is dropped, so the replay never jumps back in time.
if(spec.goalLine){const tg=spec.goalLineAt??+(frames[frames.length-1].video+0.3).toFixed(1);
 const keep=frames.filter(f=>f.video<tg);if(!keep.length)throw new Error('goalLineAt is before the first frame');
 const prev=keep[keep.length-1];const {ballZ:_z,...prevNoZ}=JSON.parse(JSON.stringify(prev));keep.push({...prevNoZ,video:tg,...(FZ.length?{time:+gameTime(tg,FZ).toFixed(2)}:{}),ball:M(spec.goalLine),...(spec.goalLineZ>0.05?{ballZ:spec.goalLineZ}:{}),shot:true});
 keep.forEach((f,i)=>f.t=i);frames.length=0;frames.push(...keep)}
else frames[frames.length-1].shot=true;
// Every frame must list the same players (the viewer interpolates by id).
const ids=new Set(frames.flatMap(f=>[...f.attack,...f.defend].map(p=>p.id)));
for(const f of frames)for(const side of ['attack','defend'])if(f[side].length!==frames[0][side].length)throw new Error(`Player missing from a frame: ${[...ids].join(',')}`);
const ballAt=t=>{const r=exp.records[t];if(!r?.ball)throw new Error(`No ball measured at ${t}`);return M(r.ball)};
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const measurements={};
if(spec.pass)measurements.passDistanceM=Math.round(d(ballAt(spec.pass.from),ballAt(spec.pass.to)));
if(spec.shotAt){const s=ballAt(spec.shotAt);measurements.shotDistanceM=Math.round(d(s,[105,34]));measurements.shotFrom=s;
 const fr=frames.find(f=>f.video===spec.shotAt);let n=0;for(const p of fr.defend){if(p.x<=s[0])continue;const k=(p.x-s[0])/(105-s[0]),lo=s[1]+(30.34-s[1])*k,hi=s[1]+(37.66-s[1])*k;if(p.y>=lo-0.5&&p.y<=hi+0.5)n++}
 measurements.defendersBetweenBallAndGoalAtShot=n}
if(spec.goalLine)measurements.goalLineY=M(spec.goalLine)[1];
// quality: the toolkit's per-frame calibration grades (A < 3 px with 4+ lines, B < 4.5 px, C worse) over the frames used
const q=times.map(t=>exp.quality?.[t]).filter(Boolean);const med=a=>a.length?[...a].sort((x,y)=>x-y)[a.length>>1]:null;
const grades=q.map(x=>x.grade),gradeMedian=med(grades.map(g=>g.charCodeAt(0)));
// spec.confidence overrides (an older export without per-frame grades: the v1 kit reported one rms for the sequence)
const confidence=spec.confidence??(q.length>=4&&gradeMedian!==null&&gradeMedian<='B'.charCodeAt(0)?'high':'low');
measurements.quality={frames:times.length,calibrated:q.length,grades:grades.join(''),rmsMedianPx:spec.rmsPx??med(q.map(x=>x.rms)),confidence};
measurements.accuracy=confidence==='high'
 ?'About ±1 m for players inside the penalty area, ±2 m further out (pitch lines fitted to every frame; fixed camera positions solved for the match).'
 :'Low confidence: few pitch lines were visible in several frames, so positions may be off by several metres. Treat as a sketch.';
const cams=exp.camera?.cameras??(exp.camera?.C?[exp.camera.C]:[]);
measurements.camera={positions:cams.map(C=>C.map(v=>+v.toFixed(2))),frames:Object.keys(exp.camera?.frames??{}).length};
// key moments (video times) kept on the goal so the gates can be re-run by the tests
const keys={...(spec.pass?{pass:spec.pass}:{}),...(spec.shotAt!=null?{shotAt:spec.shotAt}:{}),...(spec.stillUntil!=null?{stillUntil:spec.stillUntil}:{})};
const goal={id:spec.goalId,minute:spec.minute,team:spec.team,scorer:spec.scorer,score:spec.score,videoFrom:spec.videoFrom,videoTo:spec.videoTo,method:'measured',confidence,
 ...(spec.status==='draft'?{status:'draft',draftReason:spec.draftReason,draftReasonTh:spec.draftReasonTh}:{}),
 summary:spec.summary,summaryTh:spec.summaryTh,tags:spec.tags,keys,measurements,frames};
const fails=gateFailures(goal,keys);
if(fails.length){console.error(`${spec.goalId}: ${fails.length} quality gate(s) failed:\n - `+fails.join('\n - '));
 if(goal.status!=='draft'){console.error('Not written. Fix the measurement, or set "status":"draft" with draftReason/draftReasonTh in the spec.');process.exit(1)}
 if(!goal.draftReason||!goal.draftReasonTh){console.error('A draft needs draftReason and draftReasonTh.');process.exit(1)}}
const i=data.goals.findIndex(g=>g.id===spec.goalId);if(i>=0)data.goals[i]=goal;else data.goals.push(goal);
writeFileSync(file,JSON.stringify(data,null,1)+'\n');
console.log(`${spec.goalId}: ${frames.length} frames, ${ids.size} players, confidence ${confidence}${goal.status?', DRAFT':''}, gates ${fails.length?fails.length+' failed':'passed'}`);
