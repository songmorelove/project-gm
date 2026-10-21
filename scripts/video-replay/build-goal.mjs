#!/usr/bin/env node
// Turn a toolkit export (GK.export()) + a small description of the goal into a goal in data/video-reconstructions.
//   node scripts/video-replay/build-goal.mjs <goal-spec.json>
// The spec (example: scripts/video-replay/examples/g11.json):
//   file          data/video-reconstructions/<file>.json (must already hold the match header)
//   goalId        id of the goal in that file (e.g. "g11"); replaced if present, appended otherwise
//   minute, team ('home'|'away' = scoring side), scorer, score
//   attacksTowards  'left' if the scoring side attacks the goal on the left of the broadcast picture (x = 0), else 'right'
//   roles         { "<name used in GK.mark>": { "side": "attack"|"defend", "no": 14 | null, "gk": true? } }
//   export        the JSON string/object from GK.export()
//   goalLine      [x, y] where the ball crosses the line (video coordinates), optional
//   pass          { "from": t, "to": t } video times of the final pass (ball positions), optional
//   shotAt        video time of the shot (ball position), optional
//   videoFrom, videoTo, summary, summaryTh, tags
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const spec=JSON.parse(readFileSync(process.argv[2],'utf8'));
const exp=typeof spec.export==='string'?JSON.parse(spec.export):spec.export;
const file=resolve('data/video-reconstructions',spec.file);
const data=JSON.parse(readFileSync(file,'utf8'));
const times=Object.keys(exp.records).map(Number).sort((a,b)=>a-b);
if(times.length<2)throw new Error('Need at least two measured frames');
// Scoring side always attacks x = 105 in the stored data: rotate 180° when the video goal was on the left.
const M=spec.attacksTowards==='left'?p=>[+(105-p[0]).toFixed(1),+(68-p[1]).toFixed(1)]:p=>[+p[0].toFixed(1),+p[1].toFixed(1)];
const names=Object.keys(spec.roles);
// A player out of shot keeps the nearest measured position (earlier first).
const at=(name,i)=>{for(let d=0;d<times.length;d++)for(const j of [i-d,i+d]){const r=exp.records[times[j]];if(r&&r.players[name])return r.players[name]}return null};
const id=(name,role)=>(role.side==='attack'?'a':'d')+(role.gk?'gk':role.no??name);
const frames=times.map((t,i)=>{const r=exp.records[t];const fr={t:i,video:t,ball:r.ball?M(r.ball):null,attack:[],defend:[]};
 for(const n of names){const role=spec.roles[n],p=at(n,i);if(!p)continue;const [x,y]=M(p);fr[role.side].push({id:id(n,role),no:role.no??null,x,y,...(role.gk?{gk:true}:{})})}return fr});
// Ball: fill missing frames by interpolation between measured ones.
frames.forEach((f,i)=>{if(f.ball)return;const a=frames.slice(0,i).reverse().find(x=>x.ball),b=frames.slice(i+1).find(x=>x.ball);
 f.ball=a&&b?[+(a.ball[0]+(b.ball[0]-a.ball[0])*(f.video-a.video)/(b.video-a.video)).toFixed(1),+(a.ball[1]+(b.ball[1]-a.ball[1])*(f.video-a.video)/(b.video-a.video)).toFixed(1)]:(a??b).ball});
if(spec.goalLine){const last=frames[frames.length-1];frames.push({...JSON.parse(JSON.stringify(last)),t:frames.length,video:spec.goalLineAt??+(last.video+0.3).toFixed(1),ball:M(spec.goalLine),shot:true})}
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
measurements.accuracy='About ±1 m for players inside the penalty area, ±2 m further out (pitch lines fitted to every frame; camera position solved once for the sequence).';
measurements.camera={position:exp.camera.C.map(v=>+v.toFixed(2)),frames:Object.keys(exp.camera.frames).length};
const goal={id:spec.goalId,minute:spec.minute,team:spec.team,scorer:spec.scorer,score:spec.score,videoFrom:spec.videoFrom,videoTo:spec.videoTo,method:'measured',
 summary:spec.summary,summaryTh:spec.summaryTh,tags:spec.tags,measurements,frames};
const i=data.goals.findIndex(g=>g.id===spec.goalId);if(i>=0)data.goals[i]=goal;else data.goals.push(goal);
writeFileSync(file,JSON.stringify(data,null,1)+'\n');
console.log(`${spec.goalId}: ${frames.length} frames, ${ids.size} players`,measurements);
