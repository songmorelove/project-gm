// Goal-replay toolkit core (scripts/video-replay/core.mjs) against synthetic cameras whose answer is known.
import test from 'node:test';
import assert from 'node:assert/strict';
import {LINES,GOAL,camera,aim,fitFrame,solveCameraPosition,trackCast,ballPath,ballOnFlight,G} from '../scripts/video-replay/core.mjs';

// deterministic noise
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648-0.5};
const C_TRUE=[88.7,76.5,6.7];
const view=(C,P,f,roll=0.004)=>{const [pan,tilt]=aim(C,P);return [pan,tilt,f,roll]};
/** what the page would report for a frame: samples of every visible line (+ the two posts of the right goal) */
function observe(proj,{noise=0.6,posts=true,wrong=null}={}){const obs=[];
 for(const [g,[a,b]] of Object.entries(LINES)){const pts=[];
  for(let j=0;j<=30;j++){const X=a[0]+(b[0]-a[0])*j/30,Y=a[1]+(b[1]-a[1])*j/30,[u,w,z]=proj(X,Y);if(z>0&&u>=0&&u<1920&&w>=300&&w<1080)pts.push({X,Y,u,w})}
  if(pts.length<6)continue;const p0=pts[0],p1=pts.at(-1),L=Math.hypot(p1.u-p0.u,p1.w-p0.w),dir=[(p1.u-p0.u)/L,(p1.w-p0.w)/L];
  const off=g===wrong?40:0;
  for(const p of pts)obs.push({g,X:p.X,Y:p.Y,Z:0,c:[p.u-dir[1]*(off+noise*rnd()),p.w+dir[0]*(off+noise*rnd())],dir})}
 if(posts)for(const y of GOAL.postY)for(const Z of [0,GOAL.height]){const [u,w,z]=proj(105,y,Z);if(z<=0)continue;
  obs.push({g:'POST',X:105,Y:y,Z,c:[u,w+noise*rnd()],dir:[1,0]},{g:'POST',X:105,Y:y,Z,c:[u+noise*rnd(),w],dir:[0,1]})}
 return obs}

test('camera: a ground point projects and comes back',()=>{const pr=camera(C_TRUE,view(C_TRUE,[95,40],2600));
 for(const P of [[95,40],[100,30],[88,50]]){const [u,w]=pr(...P);const Q=pr.inv(u,w);assert.ok(Math.hypot(Q[0]-P[0],Q[1]-P[1])<1e-6)}
 const [u,w]=pr(105,30.34,2.44);const Q=pr.inv(u,w,2.44);assert.ok(Math.abs(Q[0]-105)<1e-6&&Math.abs(Q[1]-30.34)<1e-6)});

test('fitFrame: recovers pan/tilt/zoom/roll from a rough start',()=>{const q=view(C_TRUE,[96,38],2500),obs=observe(camera(C_TRUE,q));
 const r=fitFrame(obs,C_TRUE,[q[0]+0.04,q[1]+0.015,q[2]*1.15,0]);assert.ok(r,'fitted');
 assert.ok(Math.abs(r.q[0]-q[0])<2e-3&&Math.abs(r.q[1]-q[1])<2e-3&&Math.abs(r.q[2]/q[2]-1)<0.01,JSON.stringify(r.q));assert.ok(r.rms<1.5)});

test('fitFrame: a line matched to the wrong white edge is dropped',()=>{const q=view(C_TRUE,[96,38],2500),obs=observe(camera(C_TRUE,q),{wrong:'L6r'});
 const r=fitFrame(obs,C_TRUE,[q[0]+0.02,q[1]+0.01,q[2]*1.1,0]);assert.ok(r);assert.deepEqual(r.dropped,['L6r']);
 assert.ok(Math.abs(r.q[2]/q[2]-1)<0.01&&r.rms<1.5)});

test('solveCameraPosition: finds the camera from a start 25 m away (posts + lines, 3 frames)',()=>{
 const qs=[[97,36,2600],[92,40,2200],[99,30,3000]].map(([x,y,f])=>view(C_TRUE,[x,y],f));
 const frames=qs.map(q=>({obs:observe(camera(C_TRUE,q)),q0:[q[0]+0.03,q[1]+0.03,q[2]*0.8,0]}));
 const r=solveCameraPosition(frames,[70,85,12]);const e=Math.hypot(...r.C.map((v,i)=>v-C_TRUE[i]));assert.ok(e<1,`camera ${r.C.map(v=>v.toFixed(2))} off by ${e.toFixed(2)} m`)});

test('trackCast: two players crossing keep their names; a missed frame is bridged',()=>{
 const times=[0,0.3,0.6,0.9,1.2,1.5],A=t=>[90+5*t,30+4*t],B=t=>[90+5*t,36-4*t],det={};
 for(const t of times){det[t]=[{P:A(t).map(v=>v+0.4*rnd()),kit:'red'},{P:B(t).map(v=>v+0.4*rnd()),kit:'red'},{P:[80,20],kit:'blue'}];if(t===0.9)det[t].shift()}
 const tr=trackCast({a:{t:0,P:A(0),kit:'red'},b:{t:0,P:B(0),kit:'red'}},det,times);
 for(const t of times){if(t===0.9){assert.equal(tr.a[t],null);continue}assert.ok(Math.hypot(tr.a[t][0]-A(t)[0],tr.a[t][1]-A(t)[1])<1,`a at ${t}`);assert.ok(Math.hypot(tr.b[t][0]-B(t)[0],tr.b[t][1]-B(t)[1])<1,`b at ${t}`)}
 assert.equal(tr.misses.a,1)});

test('trackCast: seeded mid-clip runs backward too, and ignores the other kit',()=>{
 const times=[0,0.3,0.6,0.9],A=t=>[50+6*t,20],det={};for(const t of times)det[t]=[{P:A(t),kit:'red'},{P:[A(t)[0]+0.5,20.5],kit:'blue'}];
 const tr=trackCast({a:{t:0.6,P:A(0.6),kit:'red'}},det,times);for(const t of times)assert.deepEqual(tr.a[t],A(t))});

test('ballPath: at the feet on touches, a lofted pass flies with a ballistic height',()=>{
 const times=[0,0.3,0.6,0.9,1.2,1.5],path=ballPath(times,[{t:0,P:[80,10],air:true},{t:1.2,P:[95,34],z:1.8},{t:1.5,P:[105,35]}]);
 assert.deepEqual(path[0].P,[80,10]);assert.equal(path[0].src,'touch');assert.equal(path[1.2].z,1.8);
 assert.equal(path[0.6].src,'air');assert.ok(Math.abs(path[0.6].z-(0.9+G*1.2*1.2/8))<1e-9);
 assert.equal(path[1.5].src,'touch')});

test('ballPath: a rolling ball goes through its ground sightings',()=>{const p=ballPath([0,0.3,0.6,0.9],[{t:0,P:[60,30]},{t:0.9,P:[70,30]}],{0.3:[63,31]});
 assert.deepEqual(p[0.3].P,[63,31]);assert.equal(p[0.6].src,'line');assert.ok(Math.abs(p[0.6].P[0]-(63+7*(0.3/0.6)))<1e-9)});

test('ballOnFlight: the ray through the ball meets the flight plane at the right height',()=>{
 const pr=camera(C_TRUE,view(C_TRUE,[90,30],2400)),a=[80,10],b=[95,34],s=0.4,P=[a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s],z=3.1;
 const [u,w]=pr(P[0],P[1],z),r=ballOnFlight(pr,u,w,a,b);assert.ok(Math.abs(r.z-z)<1e-6&&Math.abs(r.s-s)<1e-9)});

test('trackCast: a man named on two frames is re-anchored at the second (a wrong pick before it is not carried on)',()=>{
 // a runs right; around 0.6–0.9 he is hidden and a team-mate c stands where a's straight-line prediction goes
 const times=[0,0.3,0.6,0.9,1.2,1.5],A=t=>[60+6*t,30+3*t],det={};
 for(const t of times){det[t]=[{P:[66,31],kit:'red'}];if(t<0.5||t>1)det[t].push({P:A(t),kit:'red'})}
 const one=trackCast({a:{t:0,P:A(0),kit:'red'}},det,times);
 const two=trackCast({a:{keys:[{t:0,P:A(0)},{t:1.5,P:A(1.5)}],kit:'red'}},det,times);
 assert.deepEqual(two.a[1.5],A(1.5));assert.deepEqual(two.a[1.2],A(1.2));
 assert.ok(Math.hypot(...two.a[1.2].map((v,i)=>v-A(1.2)[i]))<=Math.hypot(...(one.a[1.2]||[0,0]).map((v,i)=>v-A(1.2)[i])))});
