// Goal-replay toolkit core (scripts/video-replay/core.mjs) against synthetic cameras whose answer is known.
import test from 'node:test';
import assert from 'node:assert/strict';
import {LINES,GOAL,camera,aim,fitFrame,solveCameraPosition,solveCameraLens,kOf,trackPeople,shirtGroups,stitchTracks,smoothPoses,findFreezes,gameTime,trackCast,ballPath,ballOnFlight,G} from '../scripts/video-replay/core.mjs';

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

test('solveCameraLens: recovers barrel distortion and the camera together (4 frames, different zooms)',()=>{const k1=-0.12;
 const qs=[[97,36,2600],[92,40,1800],[99,30,3000],[88,44,1500]].map(([x,y,f])=>[...view(C_TRUE,[x,y],f),0]);
 const frames=qs.map(q=>({obs:observe(camera(C_TRUE,q,{K:kOf(k1,q[2])})),q0:[q[0]+0.01,q[1]+0.01,q[2]*0.95,0]}));
 const plain=solveCameraPosition(frames,C_TRUE.map(v=>v+2));const r=solveCameraLens(frames,C_TRUE.map(v=>v+2));
 assert.ok(Math.abs(r.k1-k1)<0.02,'k1 '+r.k1);assert.ok(Math.hypot(...r.C.map((v,i)=>v-C_TRUE[i]))<0.5,'C '+r.C);assert.ok(r.rms<plain.rms,`rms ${r.rms} vs ${plain.rms}`)});

test('trackPeople: two crossing players with different shirts keep their ids; a duplicate box and a ghost are dropped',()=>{
 const red=[200,40,40],blue=[40,60,200],dets={};
 for(let i=0;i<20;i++){const t=+(i*0.1).toFixed(1),x=80+i*0.6;dets[t]=[{P:[x,30+i*0.3],s:0.9,rgb:red},{P:[x,36-i*0.3],s:0.85,rgb:blue}];
  if(i===5)dets[t].push({P:[x+0.3,30+i*0.3],s:0.4,rgb:red});if(i===8)dets[t].push({P:[60,10],s:0.5,rgb:[0,200,0]});if(i===12)dets[t].shift()}
 const tr=trackPeople(dets);assert.equal(tr.length,2,JSON.stringify(tr.map(t=>t.n)));
 const r=tr.find(t=>t.rgb[0]>150);assert.ok(Object.entries(r.pts).every(([t,P])=>Math.abs(P[1]-(30+3*t))<0.5),'red keeps the red path through the crossing');
 const g=shirtGroups(tr,2);assert.notEqual(g.of[tr[0].id],g.of[tr[1].id])});

test('trackPeople: a far player seen only at low scores is kept when he holds together; a one-off low box is not',()=>{
 const dets={};for(let i=0;i<15;i++){const t=+(i*0.1).toFixed(1);dets[t]=[{P:[90,20+i*0.2],s:0.1+0.05*(i%3),rgb:[40,60,200]}];if(i===4)dets[t].push({P:[70,50],s:0.09,rgb:[200,40,40]})}
 const tr=trackPeople(dets);assert.equal(tr.length,1);assert.ok(tr[0].n>=14)});

test('stitchTracks: a man lost for half a second is one track again; a different shirt is not joined',()=>{
 const a={id:1,n:5,rgb:[200,40,40],pts:{0:[80,30],0.1:[80.5,30],0.2:[81,30],0.3:[81.5,30],0.4:[82,30]}},b={id:2,n:5,rgb:[205,45,40],pts:{0.9:[86.5,30],1:[87,30],1.1:[87.5,30],1.2:[88,30],1.3:[88.5,30]}},
  c={id:3,n:5,rgb:[40,60,200],pts:{0.8:[86,30.5],0.9:[86.4,30.5],1:[86.8,30.5],1.1:[87.2,30.5],1.2:[87.6,30.5]}};
 const r=stitchTracks([a,b,c]);assert.equal(r.length,2);assert.equal(Object.keys(r.find(k=>k.id===1).pts).length,10)});
test('smoothPoses: a jumpy frame is pulled back to its neighbours',()=>{const fr={};for(let i=0;i<9;i++){const t=+(i*0.1).toFixed(1);fr[t]={q:[0.5+0.01*i,0.12,2000+20*i,0],rms:3}}fr[0.4].q=[0.56,0.12,2300,0];fr[0.4].rms=8;
 const s=smoothPoses(fr);assert.ok(Math.abs(s[0.4][0]-0.54)<0.006,String(s[0.4][0]));assert.ok(Math.abs(s[0.4][2]-2080)<40,String(s[0.4][2]))});

test('findFreezes and gameTime: a 1 s freeze in a replay is found and taken out of the clock',()=>{
 const d=[];for(let i=1;i<=40;i++){const t=+(258+i*0.2).toFixed(1);d.push([t,t>261.5&&t<=262.4?0.3:12.5])}
 const f=findFreezes(d);assert.equal(f.length,1);assert.ok(Math.abs(f[0][0]-261.4)<0.25&&Math.abs(f[0][1]-262.6)<0.25,JSON.stringify(f));
 assert.ok(Math.abs(gameTime(264,f)-(264-(f[0][1]-f[0][0])))<1e-9);assert.equal(gameTime(260,f),260)});

test('tracksToRecords smooths, fills short gaps, stays inside the track span', async () => {
 const {tracksToRecords}=await import('../scripts/video-replay/core.mjs');
 const r=tracksToRecords([{id:1,pts:{0:[0,0],0.1:[1,0.1],0.2:[2,-0.1],0.5:[5,0],2:[20,0]}}],[0,0.1,0.2,0.3,0.4,0.5,1,2,2.1],{1:'Aa'});
 assert.deepEqual(Object.keys(r.Aa).map(Number).sort((a,b)=>a-b),[0,0.1,0.2,0.3,0.4,0.5,2]);assert.ok(Math.abs(r.Aa[0.3][0]-3)<0.01)});

test('viewPolygon/inPoly: the aimed-at point is in view, a far corner is not; margin widens', async () => {
 const {camera,aim,viewPolygon,inPoly}=await import('../scripts/video-replay/core.mjs');
 const C=[52.5,-30,15],v=viewPolygon(camera(C,[...aim(C,[52.5,34]),1500,0]));
 assert.ok(inPoly([52.5,34],v));assert.ok(!inPoly([0,0],v));assert.ok(inPoly([0,0],v,200))});

test('linkIds keeps two crossing men apart (cheapest assignment, not nearest first)', async () => {
 const {linkIds}=await import('../scripts/video-replay/core.mjs');
 const F={0:{players:[{side:'defend',x:15.8,y:25.3},{side:'defend',x:20,y:25.5}]},0.5:{players:[{side:'defend',x:13.8,y:24.4},{side:'defend',x:16.3,y:24.8}]}};
 linkIds(F);const a=F[0].players,b=F[0.5].players;assert.equal(b[0].id,a[0].id);assert.equal(b[1].id,a[1].id)});

test('kmeansL1 separates three colour groups; trackPeople never joins two kits', async () => {
 const {kmeansL1,trackPeople}=await import('../scripts/video-replay/core.mjs');
 const V=[[1,0,0],[0.9,0.1,0],[0,1,0],[0.1,0.9,0],[0,0,1],[0,0.1,0.9]],r=kmeansL1(V,V.map(()=>1),3);
 assert.equal(r.label[0],r.label[1]);assert.equal(r.label[2],r.label[3]);assert.equal(r.label[4],r.label[5]);assert.notEqual(r.label[0],r.label[2]);
 const dets={};for(let i=0;i<8;i++){const t=+(i*0.1).toFixed(1);dets[t]=[{P:[10+i*0.5,10],s:0.9,kit:0},{P:[14-i*0.5,10.3],s:0.9,kit:1}]}
 const T=trackPeople(dets);assert.equal(T.length,2);for(const k of T)assert.ok(Object.values(k.pts).every(p=>k.kit===0?p[0]<=13.6:p[0]>=10.4))});

test('dedupBoxes drops a second box on one man but keeps a man standing behind; mergeTwins joins a doubled track', async () => {
 const {dedupBoxes,mergeTwins}=await import('../scripts/video-replay/core.mjs');
 const a={b:[100,100,140,200],f:[120,200],s:0.9},dup={b:[102,104,141,201],f:[121,201],s:0.5},behind={b:[105,90,140,170],f:[122,170],s:0.6};
 const k=dedupBoxes([dup,a,behind]);assert.equal(k.length,2);assert.ok(k.includes(a)&&k.includes(behind));
 const p=(x)=>({0:[x,10],0.1:[x+0.5,10],0.2:[x+1,10],0.3:[x+1.5,10]});
 const M=mergeTwins([{id:1,n:4,kit:'attack',pts:p(0)},{id:2,n:3,kit:'attack',pts:{0.1:[0.7,10.3],0.2:[1.2,10.2],0.3:[1.6,10.1]}},{id:3,n:4,kit:'defend',pts:p(0.2)}]);
 assert.equal(M.length,2)});

test('linkTracklets joins the pieces of two men who part and meet again, each to his own', async () => {
 const {linkTracklets}=await import('../scripts/video-replay/core.mjs');
 const seg=(id,x0,y,vx,t0,t1,kit)=>{const pts={};for(let t=t0;t<=t1+1e-9;t+=0.1){const u=+t.toFixed(1);pts[u]=[x0+vx*(u-t0),y]}return {id,pts,n:Object.keys(pts).length,kit}};
 // A runs right along y=10, B runs left along y=12; both lose detection for 0.5 s around the crossing
 const L=[seg(1,0,10,6,0,1,'d'),seg(2,12,12,-6,0,1,'d'),seg(3,9,10,6,1.5,2.5,'d'),seg(4,3,12,-6,1.5,2.5,'d')];
 const T=linkTracklets(L);assert.equal(T.length,2);const a=T.find(k=>k.parts.includes(1));assert.deepEqual(a.parts,[1,3])});

test('ballTrack follows the moving ball through clutter and missed frames', async () => {
 const {ballTrack}=await import('../scripts/video-replay/core.mjs');
 const C={};for(let i=0;i<20;i++){const t=+(i*0.1).toFixed(1);C[t]=[[30+(i%7)*9,5],[40-i*1.0,20]];if(i%5===3)C[t]=[[30+(i%7)*9,5]]}
 const P=ballTrack(C);const ts=Object.keys(P).map(Number);assert.ok(ts.length>=15);for(const t of ts)assert.equal(P[t][1],20)});

test('absorbFragments puts a short piece back into the gap of the track it belongs to', async () => {
 const {absorbFragments}=await import('../scripts/video-replay/core.mjs');
 const A={id:1,kit:'d',n:6,pts:{0:[0,0],0.1:[1,0],0.2:[2,0],0.8:[8,0],0.9:[9,0],1:[10,0]}},B={id:2,kit:null,n:3,pts:{0.4:[4.3,0.5],0.5:[5.2,0.4],0.6:[6,0.6]}},C={id:3,kit:'d',n:3,pts:{0.4:[4,9],0.5:[5,9],0.6:[6,9]}};
 const T=absorbFragments([A,B,C]);assert.equal(T.length,2);assert.ok(T.find(k=>k.id===1).pts[0.5])});

test('applyPeopleEdits joins, cuts, names and drops tracks', async () => {
 const {applyPeopleEdits}=await import('../scripts/video-replay/core.mjs');
 const T=[{id:1,pts:{0:[0,0],1:[1,0]},n:2},{id:2,pts:{2:[2,0]},n:1},{id:3,pts:{0:[5,5],1:[6,6],2:[7,7]},n:3}];
 const R=applyPeopleEdits(T,[['join',1,2],['cut',3,1],['role',1,'defend'],['drop',3]]);
 assert.deepEqual(R.map(k=>k.id).sort((a,b)=>a-b),[1,3001]);assert.equal(R.find(k=>k.id===1).role,'defend');assert.equal(Object.keys(R.find(k=>k.id===1).pts).length,3)});

test('placeTracks moves a track to operator clicks, fades the shift and fills a missing start', async () => {
 const {placeTracks}=await import('../scripts/video-replay/core.mjs');
 const times=[0,0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9,1,1.1,1.2,1.3,1.4,1.5,1.6,1.7,1.8,1.9,2];
 const tr={};for(const t of times)if(t>=0.5)tr[t]=[10+t,20];
 const out=placeTracks({Dt1:tr,At2:{0:[50,50],0.1:[50,50]}},[
  {t:0.2,P:[9,21],who:'Dt1'},{t:0.4,P:[9.2,21],who:'Dt1'}, // the man before his track starts
  {t:1,P:[11,21],who:{t:1,P:[11,20.2]}}],times);                 // the same man by anchor: 1 m off at 1.0 s
 assert.deepEqual(out.Dt1[0.2],[9,21]);assert.deepEqual(out.Dt1[0.3],[9.1,21]);   // filled between clicks
 assert.deepEqual(out.Dt1[0],[8.8,21]);                                            // held 0.2 s at his speed
 assert.equal(out.Dt1[0.5][1],20);                                                  // no shift 0.5 s from a click
 assert.deepEqual(out.Dt1[1],[11,21]);assert.equal(out.Dt1[1.25]??null,null);
 assert.ok(Math.abs(out.Dt1[1.2][1]-20.6)<1e-6);assert.equal(out.Dt1[1.5][1],20);    // shift fades over 0.5 s
 assert.deepEqual(out.At2,{0:[50,50],0.1:[50,50]});
 const nw=placeTracks({},[{t:0,P:[1,1],who:'Dop1'},{t:0.5,P:[2,1],who:'Dop1'}],times);
 assert.equal(Object.keys(nw.Dop1).length,8);assert.deepEqual(nw.Dop1[0.3],[1.6,1]);
});
