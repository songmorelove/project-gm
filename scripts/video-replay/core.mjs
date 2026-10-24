// Goal-replay toolkit v3 — core: the maths, with no browser in it. Runs in Node (tests/video-core.test.mjs) and is
// bundled into the page toolkit (bundle.mjs strips the `export` keywords), so what the tests check is what runs.
// Pitch: metres on 105 x 68, x = 0 / 105 goal lines, y = 0 far touchline, 68 near touchline, z up.
// Image: pixels, origin top-left, W x H of the video (1920 x 1080 unless the video says otherwise).

// ---- pitch model ----------------------------------------------------------------------------------------------
const HALF={GL:[[0,0],[0,68]],L18:[[16.5,13.85],[16.5,54.15]],S54:[[0,54.15],[16.5,54.15]],S14:[[0,13.85],[16.5,13.85]],
 L6:[[5.5,24.85],[5.5,43.15]],S43:[[0,43.15],[5.5,43.15]],S25:[[0,24.85],[5.5,24.85]],TF:[[0,0],[52.5,0]],TN:[[0,68],[52.5,68]]};
/** straight pitch lines; names ending in r are the right half (x mirrored) */
export const LINES={HW:[[52.5,0],[52.5,68]]};
for(const [k,[a,b]] of Object.entries(HALF)){LINES[k]=[a,b];LINES[k+'r']=[[105-a[0],a[1]],[105-b[0],b[1]]]}
const arc=(cx,cy,a0,a1,n)=>[...Array(n)].map((_,i)=>{const a=(a0+(a1-a0)*i/(n-1))*Math.PI/180;return [cx+9.15*Math.cos(a),cy+9.15*Math.sin(a)]});
/** curves as point lists: centre circle, the two D arcs */
export const CURVES={CC:arc(52.5,34,0,350,36),DL:arc(11,34,-53,53,13),DR:arc(94,34,127,233,13)};
export const GOAL={postY:[30.34,37.66],height:2.44};

// ---- small linear algebra and Levenberg–Marquardt --------------------------------------------------------------
export function solve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
 for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];
  for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c]/M[c][c];if(!isFinite(f))continue;for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}
 return M.map((r,i)=>r[n]/r[i])}
/** minimise sum(res(p)^2); step(j) = finite-difference step of parameter j */
export function lm(p,res,{iters=100,step=j=>1e-6*(Math.abs(p[j])+1)}={}){const n=p.length;let cur=res(p),E=cur.reduce((s,x)=>s+x*x,0),lam=1e-2;
 for(let it=0;it<iters;it++){const J=[];for(let j=0;j<n;j++){const d=step(j),q=p.slice();q[j]+=d;const r=res(q);J.push(r.map((x,i)=>(x-cur[i])/d))}
  const A=[...Array(n)].map((_,a)=>[...Array(n)].map((_,b)=>J[a].reduce((s,x,i)=>s+x*J[b][i],0))),g=J.map(c=>c.reduce((s,x,i)=>s+x*cur[i],0));let ok=false;
  for(let tr=0;tr<12;tr++){const B=A.map((r,i)=>r.map((x,j)=>x+(i===j?lam*(A[i][i]+1e-12):0)));const dl=solve(B,g.map(x=>-x)),q=p.map((x,i)=>x+dl[i]),r=res(q),En=r.reduce((s,x)=>s+x*x,0);
   if(En<E&&isFinite(En)){const gain=E-En;p=q;cur=r;E=En;lam/=3;ok=true;if(gain<1e-10*E)it=iters;break}lam*=4}
  if(!ok)break}
 return {p,rms:Math.sqrt(E/Math.max(1,cur.length)),n:cur.length}}

// ---- camera -----------------------------------------------------------------------------------------------------
/** Pinhole camera at C=[x,y,z] with q=[pan,tilt,focal px,roll]; K = radial distortion (pixel radius × (1+K(r/1000)²)).
 *  Returns proj(X,Y,Z=0) -> [u,w,depth] with proj.inv(u,w,Z=0) -> [X,Y] (the ground point, or the point at height Z). */
export function camera(C,q,{W=1920,H=1080,K=0}={}){const [pan,tilt,f,roll=0]=q,cx=W/2,cy=H/2;
 const F=[Math.sin(pan)*Math.cos(tilt),-Math.cos(pan)*Math.cos(tilt),-Math.sin(tilt)],R0=[Math.cos(pan),Math.sin(pan),0];
 const U0=[F[1]*R0[2]-F[2]*R0[1],F[2]*R0[0]-F[0]*R0[2],F[0]*R0[1]-F[1]*R0[0]];
 const cr=Math.cos(roll),sr=Math.sin(roll),R=[0,1,2].map(i=>cr*R0[i]+sr*U0[i]),U=[0,1,2].map(i=>-sr*R0[i]+cr*U0[i]);
 const dis=(x,y)=>{if(!K)return [x,y];const g=1+K*(x*x+y*y)/1e6;return [x*g,y*g]};
 const und=(x,y)=>{if(!K)return [x,y];let a=x,b=y;for(let i=0;i<8;i++){const g=1+K*(a*a+b*b)/1e6;a=x/g;b=y/g}return [a,b]};
 const proj=(X,Y,Z=0)=>{const d=[X-C[0],Y-C[1],Z-C[2]],z=d[0]*F[0]+d[1]*F[1]+d[2]*F[2];
  const [x,y]=dis(f*(d[0]*R[0]+d[1]*R[1]+d[2]*R[2])/z,-f*(d[0]*U[0]+d[1]*U[1]+d[2]*U[2])/z);return [cx+x,cy+y,z]};
 proj.inv=(u,w,Z=0)=>{const [x,y]=und(u-cx,w-cy),a=x/f,b=-y/f,ray=[0,1,2].map(i=>F[i]+a*R[i]+b*U[i]),s=(Z-C[2])/ray[2];return [C[0]+s*ray[0],C[1]+s*ray[1]]};
 /** the camera ray through pixel (u,w): origin C, unit direction */
 proj.ray=(u,w)=>{const [x,y]=und(u-cx,w-cy),a=x/f,b=-y/f,d=[0,1,2].map(i=>F[i]+a*R[i]+b*U[i]),n=Math.hypot(...d);return {o:C,d:d.map(v=>v/n)}};
 proj.C=C;proj.q=[pan,tilt,f,roll];proj.W=W;proj.H=H;return proj}
/** pan/tilt that look from C at pitch point P (on the ground) */
export const aim=(C,P)=>[Math.atan2(P[0]-C[0],-(P[1]-C[1])),Math.atan2(C[2],Math.hypot(P[0]-C[0],P[1]-C[1]))];

// ---- fitting a frame to what was seen ----------------------------------------------------------------------------
// An observation says: pitch point (X,Y,Z) lies on the image line through c with direction dir.
//   {g:'L18r', X, Y, Z:0, c:[u,w], dir:[dx,dy]}       g = its group (a line name, 'CURVE', 'POST')
// A point observation (a post base or top) is two of these with dir [1,0] (vertical offset) and [0,1] (horizontal).
/** signed perpendicular pixel distance of (u,w) from the observed line */
export const dist=(o,u,w)=>(u-o.c[0])*-o.dir[1]+(w-o.c[1])*o.dir[0];
const residuals=(obs,proj)=>obs.map(o=>{const [u,w]=proj(o.X,o.Y,o.Z||0);return dist(o,u,w)});
const groupMeans=(obs,res)=>{const m={};res.forEach((x,i)=>{(m[obs[i].g]=m[obs[i].g]||[]).push(Math.abs(x))});
 return Object.fromEntries(Object.entries(m).map(([k,a])=>[k,a.reduce((s,x)=>s+x,0)/a.length]))};
export const FIT={maxGroupPx:8,groupRatio:3,minGroups:3,zoom:[600,12000],tilt:[0.01,0.8],roll:0.15};
/** Fit pan/tilt/zoom/roll of one frame, camera position C fixed. A group matched to the wrong white edge (net, goal
 *  frame, a line not in shot) sits far from the fit while the rest agree: the worst group is dropped while its mean
 *  error is over 8 px and 3x the mean of the best three (posts are never dropped — they are the anchors).
 *  @returns {q,rms,groups,dropped,n} or null when fewer than 3 groups are left / the result is not a broadcast camera */
export function fitFrame(obs,C,q0,{W=1920,H=1080,K=0,fixRoll=false}={}){let o=obs.slice(),q=q0.length===3?[...q0,0]:q0.slice();const dropped=[];
 const step=j=>j===2?1e-3:1e-6;
 const run=()=>{const r=lm(fixRoll?q.slice(0,3):q,p=>residuals(o,camera(C,fixRoll?[...p,q[3]]:p,{W,H,K})),{step});return {p:fixRoll?[...r.p,q[3]]:r.p,rms:r.rms}};
 let r=run();
 for(let pass=0;pass<6;pass++){const mean=groupMeans(o,residuals(o,camera(C,r.p,{W,H,K})));const vals=Object.values(mean).sort((a,b)=>a-b);
  const ref=vals.slice(0,3).reduce((s,x)=>s+x,0)/Math.min(3,vals.length);
  const worst=Object.keys(mean).filter(g=>g!=='POST').sort((a,b)=>mean[b]-mean[a])[0];
  if(!worst||!(mean[worst]>FIT.maxGroupPx&&mean[worst]>FIT.groupRatio*ref))break;
  const left=Object.keys(mean).filter(g=>g!==worst);if(left.length<FIT.minGroups)break;
  dropped.push(worst);o=o.filter(x=>x.g!==worst);r=run()}
 const groups=[...new Set(o.map(x=>x.g))];q=r.p;
 if(groups.length<FIT.minGroups||q[2]<FIT.zoom[0]||q[2]>FIT.zoom[1]||q[1]<FIT.tilt[0]||q[1]>FIT.tilt[1]||Math.abs(q[3])>FIT.roll)return null;
 return {q,rms:r.rms,groups,dropped,n:o.length}}
/** Solve the camera POSITION from several frames of the same camera at once (each with its own pan/tilt/zoom/roll).
 *  With clean matches, lines alone pin it (synthetic tests: 0.1–0.3 m from one frame with five lines and 1–2 px
 *  noise). It goes wrong when a line is matched to the wrong white edge or few lines are seen (the first 26′ solve
 *  was 25 m off): the goal posts (bases + 2.44 m tops) are then the anchor, so give it frames with both posts.
 *  frames: [{obs, q0}] · @returns {C, qs, rms} */
export function solveCameraPosition(frames,C0,{W=1920,H=1080,K=0}={}){const n=frames.length;
 const p0=[...C0,...frames.flatMap(f=>f.q0.length===3?[...f.q0,0]:f.q0)];
 const res=p=>{const C=p.slice(0,3),out=[];for(let i=0;i<n;i++){const pr=camera(C,p.slice(3+4*i,7+4*i),{W,H,K});for(const x of residuals(frames[i].obs,pr))out.push(x)}return out};
 const r=lm(p0,res,{iters:200,step:j=>j<3?1e-4:(j-3)%4===2?1e-3:1e-6});
 return {C:r.p.slice(0,3),qs:frames.map((_,i)=>r.p.slice(3+4*i,7+4*i)),rms:r.rms}}
/** Lens distortion that scales with the zoom: k1 is the radial term in units of the focal length (r/f)², so one value
 *  serves every zoom of a broadcast lens; camera() takes K in (r/1000)² → K = k1·10⁶/f². */
export const kOf=(k1,f)=>k1?k1*1e6/(f*f):0;
/** solveCameraPosition with the lens: camera position, one k1 for the shot and every frame's pose, solved together.
 *  A camera position that is right but a lens left at k1 = 0 bends the lines at the picture's edges by several pixels
 *  (the v3 rms of 5–9 px on wide frames). @returns {C, k1, qs, rms} */
export function solveCameraLens(frames,C0,{W=1920,H=1080,k1=0}={}){const n=frames.length;
 const p0=[...C0,k1,...frames.flatMap(f=>f.q0.length===3?[...f.q0,0]:f.q0)];
 const res=p=>{const C=p.slice(0,3),k=p[3],out=[];for(let i=0;i<n;i++){const q=p.slice(4+4*i,8+4*i),pr=camera(C,q,{W,H,K:kOf(k,q[2])});for(const x of residuals(frames[i].obs,pr))out.push(x)}return out};
 const r=lm(p0,res,{iters:300,step:j=>j<3?1e-4:j===3?1e-5:(j-4)%4===2?1e-3:1e-6});
 return {C:r.p.slice(0,3),k1:r.p[3],qs:frames.map((_,i)=>r.p.slice(4+4*i,8+4*i)),rms:r.rms}}
/** a camera whose recorded pose gives a sane picture: the pitch is in front of it and below the horizon */
export const plausible=q=>q[2]>FIT.zoom[0]&&q[2]<FIT.zoom[1]&&q[1]>FIT.tilt[0]&&q[1]<FIT.tilt[1]&&Math.abs(q[3])<FIT.roll;

// ---- tracking the chosen players ---------------------------------------------------------------------------------
export const TRACK={maxSpeed:9.5,noise:0.8,missWiden:1.5,unknownKit:1,unknownGate:2,look:1.5,lookMax:1.6,lookAfterMiss:1.3};
const histL1=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-(b[i]||0)),0);
// each man is also matched on his own look: his shirt histogram (the nearest of those seen at his keys) against the shape's, 1.5 m of cost per unit of
// difference (0 same … 2 nothing in common), so a red defender beside a blue forward does not take his track;
// a shape that looks clearly unlike him is never his, and after a miss (where the search widens) only a close look
// a man whose shirt reads as neither team (in front of a hoarding of his own colour…) is matched only close to
// where his track is heading, at a 1 m cost against one that reads as his team
/** Follow the chosen players (the cast) through the frames, in pitch metres — so a cut between two cameras does not
 *  matter: the man standing in the same place is the same man. Each cast member is seeded in one frame; from there
 *  the track runs forward and backward, each step taking the nearest detection of the same kit inside the distance he
 *  can have covered (top speed × time + noise, wider after missed frames). Assignment is global per frame (the
 *  closest pair first), so two players crossing do not both take the same detection.
 *  cast: {name:{t, P:[x,y], kit}}  det: {t:[{P:[x,y], kit, px?}]}  times: sorted
 *  @returns {name:{t:[x,y]|null}} plus .misses {name:count} */
export function trackCast(cast,det,times){const names=Object.keys(cast),near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 // a man may be named on several frames (keys): each sweep restarts from every key it passes, and between two keys
 // the sweep that left the nearer key wins
 const keys=Object.fromEntries(names.map(n=>[n,(cast[n].keys||[{t:cast[n].t,P:cast[n].P}]).slice().sort((a,b)=>a.t-b.t)]));
 const keyAt=(n,t)=>keys[n].find(k=>Math.abs(k.t-t)<1e-6);
 const sweep=dir=>{const res={},st={};for(const n of names)res[n]={};
  for(const t of dir>0?times:[...times].reverse()){
   for(const n of names){const k=keyAt(n,t);if(k){st[n]={P:k.P,t,v:[0,0],miss:0};res[n][t]=k.P}}
   const live=names.filter(n=>st[n]&&st[n].t!==t&&!keyAt(n,t));if(!live.length)continue;
   const D=(det[t]||[]).map((d,i)=>({...d,i})),pairs=[];
   for(const n of live){const s=st[n],dt=Math.abs(t-s.t),pred=[s.P[0]+s.v[0]*(t-s.t),s.P[1]+s.v[1]*(t-s.t)];
    const gate=TRACK.maxSpeed*dt+2*TRACK.noise+s.miss*TRACK.missWiden;
    for(const d of D){if(cast[n].kit&&d.kit&&d.kit!==cast[n].kit)continue;const e=near(pred,d.P);if(e<=gate&&near(s.P,d.P)<=gate&&(d.kit||e<=TRACK.unknownGate)){const looks=[cast[n].f,...(cast[n].keys||[]).map(k=>k.f)].filter(Boolean),lk=d.f&&looks.length?Math.min(...looks.map(f=>histL1(f,d.f))):0;if(lk>(s.miss?TRACK.lookAfterMiss:TRACK.lookMax))continue;
     pairs.push({n,d,e:e+(d.kit?0:TRACK.unknownKit)+TRACK.look*lk})}}}
   pairs.sort((a,b)=>a.e-b.e);const usedN=new Set(),usedD=new Set();
   for(const {n,d} of pairs){if(usedN.has(n)||usedD.has(d.i))continue;usedN.add(n);usedD.add(d.i);const s=st[n],dt=t-s.t;
    const v=[(d.P[0]-s.P[0])/dt,(d.P[1]-s.P[1])/dt],sp=Math.hypot(...v),k=sp>TRACK.maxSpeed?TRACK.maxSpeed/sp:1;
    s.v=[0.5*s.v[0]+0.5*v[0]*k,0.5*s.v[1]+0.5*v[1]*k];s.P=d.P;s.t=t;s.miss=0;res[n][t]=d.P}
   for(const n of live)if(!usedN.has(n)){st[n].miss++;res[n][t]=null}}
  return res};
 const F=sweep(1),B=sweep(-1),out={},misses={};
 for(const n of names){out[n]={};misses[n]=0;for(const t of times){const k=keyAt(n,t);if(k){out[n][t]=k.P;continue}
  const before=keys[n].filter(k=>k.t<t).at(-1),after=keys[n].find(k=>k.t>t);const f=F[n][t],b=B[n][t];
  const [p,q]=before&&(!after||t-before.t<=after.t-t)?[f,b]:[b,f],v=p||q||(p===null||q===null?null:undefined);
  if(v===undefined)continue;out[n][t]=v;if(v===null)misses[n]++}}
 out.misses=misses;return out}

// ---- the ball ----------------------------------------------------------------------------------------------------
export const G=9.81;
/** Ball path from what is known for sure: who touched it where and when (the ball is at his feet — or head — then),
 *  and the ball seen on the ground in between. A pass in the air is NOT projected to the ground (a ball 3 m up seen
 *  from a 6 m camera lands metres away on the grass): between the kick and the next touch it flies a straight line
 *  in plan view with a ballistic height, apex g·T²/8 for a flight of T seconds.
 *  touches: [{t, P:[x,y], z?:0|1.8 (head), air?:true (the kick goes up)}] sorted; ground: {t:[x,y]} ball seen rolling
 *  @returns {t:{P:[x,y], z, src:'touch'|'ground'|'air'|'line'}} for every t in times */
export function ballPath(times,touches,ground={}){const out={},T=[...touches].sort((a,b)=>a.t-b.t);
 const gt=Object.keys(ground).map(Number).sort((a,b)=>a-b);
 for(const t of times){const tc=T.find(x=>Math.abs(x.t-t)<1e-6);if(tc){out[t]={P:tc.P,z:tc.z||0,src:'touch'};continue}
  const a=[...T].reverse().find(x=>x.t<t),b=T.find(x=>x.t>t);
  if(a&&b&&a.air){const s=(t-a.t)/(b.t-a.t),Tf=b.t-a.t,za=a.z||0,zb=b.z||0;
   out[t]={P:[a.P[0]+(b.P[0]-a.P[0])*s,a.P[1]+(b.P[1]-a.P[1])*s],z:za+(zb-za)*s+4*(G*Tf*Tf/8)*s*(1-s),src:'air'};continue}
  if(ground[t]){out[t]={P:ground[t],z:0,src:'ground'};continue}
  // between known ground positions (touches and ground sightings) of a ball on the ground: a straight roll
  const keys=[...T.map(x=>({t:x.t,P:x.P})),...gt.map(x=>({t:x,P:ground[x]}))].sort((x,y)=>x.t-y.t);
  const k0=[...keys].reverse().find(x=>x.t<t),k1=keys.find(x=>x.t>t);
  if(k0&&k1){const s=(t-k0.t)/(k1.t-k0.t);out[t]={P:[k0.P[0]+(k1.P[0]-k0.P[0])*s,k0.P[1]+(k1.P[1]-k0.P[1])*s],z:0,src:'line'}}
  else if(k0||k1)out[t]={P:(k0||k1).P,z:0,src:'line'};else out[t]=null}
 return out}
/** A ball seen in the air between two touches: the camera ray through it meets the vertical plane of the flight
 *  (straight in plan view from a to b) — that gives where along the flight it is and how high.
 *  @returns {P:[x,y], z, s} (s = 0..1 along a→b) or null when the ray runs along the plane */
export function ballOnFlight(proj,u,w,a,b){const {o,d}=proj.ray(u,w),e=[b[0]-a[0],b[1]-a[1]],nx=-e[1],ny=e[0];
 const den=d[0]*nx+d[1]*ny;if(Math.abs(den)<1e-6)return null;const k=((a[0]-o[0])*nx+(a[1]-o[1])*ny)/den;if(k<=0)return null;
 const P=[o[0]+k*d[0],o[1]+k*d[1]],z=o[2]+k*d[2],L2=e[0]*e[0]+e[1]*e[1],s=((P[0]-a[0])*e[0]+(P[1]-a[1])*e[1])/L2;return {P,z,s}}

// ---- v4: people tracker over detector output ------------------------------------------------------------------
/** Tracks people through frames from the pose detector's feet points (pitch metres) and shirt colours.
 *  dets: { t: [{P:[x,y], s: score 0-1, rgb:[r,g,b]}] } · returns [{id, pts:{t:[x,y]}, rgb, s, n}]
 *  Batch, both directions not needed at 10 frames/s: each frame is matched to the tracks' predicted positions
 *  (constant velocity) by cost = metres + colour distance/60, nearest first, within a gate that widens with each
 *  missed frame. Same-frame duplicates (two boxes on one man, ≤ 0.9 m, similar shirt) are merged first.
 *  Low-score boxes (a far player at night scores 0.05–0.2) only continue tracks, as in ByteTrack; a run of them
 *  becomes a track of its own when it holds together for tentLen frames with a median score ≥ tentScore. */
export const PEOPLE={gate:2.2,speed:9.5,vGain:0.2,vMax:9,colour:60,newScore:0.45,lowScore:0.05,keepMiss:10,minLen:4,minScore:0.4,dup:0.9,tentLen:6,tentScore:0.12};
// shirt colours compared by chromaticity (r and g shares of r+g+b, ×300) plus a little brightness: floodlights and
// shadow change brightness far more than hue, and red and blue shirts differ mostly in hue
const chroma=c=>{const s=c[0]+c[1]+c[2]||1;return [300*c[0]/s,300*c[1]/s,0.25*s/3]};
const cdist=(a,b)=>{if(!a||!b)return 60;if(a.length>3)return 100*a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0);/* shirt histograms (shirtHist, sums to 1): L1 ×100 */
 const p=chroma(a),q=chroma(b);return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])};
export function trackPeople(dets,opt={}){const o={...PEOPLE,...opt},ts=Object.keys(dets).map(Number).sort((a,b)=>a-b),tracks=[];let next=1;
 for(const t of ts){let D=[...dets[t]].filter(d=>d.P).sort((a,b)=>b.s-a.s);
  D=D.map(d=>({...d,c:d.hist||d.rgb}));D=D.filter((d,i)=>!D.some((e,j)=>j<i&&Math.hypot(d.P[0]-e.P[0],d.P[1]-e.P[1])<o.dup&&(d.kit!=null&&e.kit!=null?d.kit===e.kit:cdist(d.c,e.c)<o.colour)));
  const live=tracks.filter(k=>k.miss<=o.keepMiss),cand=[];
  for(const k of live){const dt=t-k.t,pred=[k.P[0]+k.v[0]*dt,k.P[1]+k.v[1]*dt],gate=o.gate+o.speed*dt*(k.miss?1:0.25)+0.3*k.miss;
   D.forEach((d,j)=>{if(d.kit!=null&&k.kit!=null&&d.kit!==k.kit)return;const e=Math.hypot(d.P[0]-pred[0],d.P[1]-pred[1]);if(e<=gate)cand.push({k,j,c:e+cdist(d.c,k.c)/o.colour})})}
  cand.sort((a,b)=>a.c-b.c);const usedK=new Set(),usedD=new Set();
  for(const {k,j} of cand){if(usedK.has(k)||usedD.has(j))continue;usedK.add(k);usedD.add(j);const d=D[j],dt=t-k.t;
   const v=[(d.P[0]-k.P[0])/dt,(d.P[1]-k.P[1])/dt],g=o.vGain;k.v=[(1-g)*k.v[0]+g*v[0],(1-g)*k.v[1]+g*v[1]];const sp=Math.hypot(...k.v);if(sp>o.vMax)k.v=k.v.map(c=>c*o.vMax/sp);k.P=d.P;k.t=t;k.miss=0;k.pts[t]=d.P;k.ss.push(d.s);
   if(d.kit!=null){k.kits.push(d.kit);if(k.kit==null)k.kit=d.kit}if(d.rgb)k.rgbs.push(d.rgb);if(d.c){k.cs.push(d.c);k.c=k.c?k.c.map((c,i)=>0.8*c+0.2*d.c[i]):d.c}}
  for(const k of live)if(!usedK.has(k))k.miss++;
  D.forEach((d,j)=>{if(usedD.has(j)||d.s<o.lowScore)return;tracks.push({id:next++,P:d.P,v:[0,0],t,miss:0,pts:{[t]:d.P},ss:[d.s],rgbs:d.rgb?[d.rgb]:[],cs:d.c?[d.c]:[],c:d.c,kit:d.kit??null,kits:d.kit!=null?[d.kit]:[],tent:d.s<o.newScore})})}
 const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]};
 return tracks.filter(k=>k.tent?k.ss.length>=o.tentLen&&med(k.ss)>=o.tentScore:k.ss.length>=o.minLen&&(med(k.ss)>=o.minScore||Math.max(...k.ss)>=o.newScore)).map(k=>({id:k.id,pts:k.pts,n:k.ss.length,s:+med(k.ss).toFixed(2),
  rgb:k.rgbs.length?[0,1,2].map(i=>Math.round(med(k.rgbs.map(c=>c[i])))):null,
  shirt:k.cs.length?k.cs[0].map((_,i)=>+med(k.cs.map(c=>c[i])).toFixed(3)):null,
  kit:k.kits.length?[...k.kits.reduce((m,v)=>m.set(v,(m.get(v)||0)+1),new Map())].sort((a,b)=>b[1]-a[1])[0][0]:null}))}
/** Groups tracks by shirt colour (k-means on the tracks' median colours, k groups, deterministic start from the
 *  most different colours). Returns group index per track id and the group colours, for one look by the operator. */
export function shirtGroups(tracks,k=3){const T=tracks.filter(t=>t.shirt||t.rgb).map(t=>({...t,col:t.shirt||t.rgb}));if(!T.length)return {of:{},centres:[]};
 const cs=[[...T].sort((a,b)=>b.n-a.n)[0].col];while(cs.length<k&&cs.length<T.length){let best=null,bd=-1;for(const t of T){const d=Math.min(...cs.map(c=>cdist(c,t.col)));if(d>bd){bd=d;best=t.col}}cs.push(best)}
 let of={};for(let it=0;it<20;it++){of={};for(const t of T){let bi=0,bd=1e9;cs.forEach((c,i)=>{const d=cdist(c,t.col);if(d<bd){bd=d;bi=i}});of[t.id]=bi}
  cs.forEach((c,i)=>{const m=T.filter(t=>of[t.id]===i);if(m.length)cs[i]=c.map((_,j)=>m.reduce((s,t)=>s+t.col[j]*t.n,0)/m.reduce((s,t)=>s+t.n,0))})}
 return {of,centres:cs.map(c=>c.map(v=>+v.toFixed(2)))}}

/** Joins track pieces of one man: piece B starts after piece A ends (gap ≤ maxGap s), close enough for the gap at
 *  running speed (≤ speed·gap + 1.5 m) and with a similar shirt; nearest joins first. The tracker splits a man when the
 *  detector loses him for more than keepMiss frames (behind another player, at the picture edge). */
export function stitchTracks(tracks,{maxGap=1.2,speed=8,colour=70}={}){const T=tracks.map(k=>{const ts=Object.keys(k.pts).map(Number).sort((a,b)=>a-b);return {...k,pts:{...k.pts},t0:ts[0],t1:ts.at(-1)}});
 for(;;){let best=null;for(const a of T)for(const b of T){if(a===b||b.t0<=a.t1)continue;const gap=b.t0-a.t1;if(gap>maxGap)continue;
   const e=Math.hypot(b.pts[b.t0][0]-a.pts[a.t1][0],b.pts[b.t0][1]-a.pts[a.t1][1]);if(e>speed*gap+1.5)continue;if(a.kit!=null&&b.kit!=null&&a.kit!==b.kit)continue;const c=a.kit!=null&&b.kit!=null?0:cdist(a.shirt||a.rgb,b.shirt||b.rgb);if(c>colour)continue;
   const cost=e/(speed*gap+1.5)+c/colour+gap;if(!best||cost<best.cost)best={a,b,cost}}
  if(!best)break;const {a,b}=best;Object.assign(a.pts,b.pts);a.t1=b.t1;a.n+=b.n;a.rgb=a.rgb&&b.rgb?a.rgb.map((v,i)=>Math.round((v*a.n+b.rgb[i]*b.n)/(a.n+b.n))):a.rgb||b.rgb;T.splice(T.indexOf(b),1)}
 return T.map(({t0,t1,...k})=>k)}
/** Smooths a camera's per-frame pose over time: a broadcast camera pans and zooms smoothly, so each frame's
 *  pan/tilt/zoom/roll is replaced by a weighted local line fit over ±half frames (weights 1/rms², a frame that jumps
 *  against its neighbours loses). frames: {t:{q,rms}} → {t:q} */
export function smoothPoses(frames,{half=3}={}){const ts=Object.keys(frames).map(Number).sort((a,b)=>a-b),out={};
 ts.forEach((t,i)=>{const nb=ts.slice(Math.max(0,i-half),i+half+1);const q=[0,1,2,3].map(j=>{let sw=0,st=0,sv=0,stt=0,stv=0;
  for(const u of nb){const w=1/Math.max(1,frames[u].rms)**2,v=j===2?Math.log(frames[u].q[2]):frames[u].q[j]??0,x=u-t;sw+=w;st+=w*x;sv+=w*v;stt+=w*x*x;stv+=w*x*v}
  const den=sw*stt-st*st,b=den>1e-12?(sw*stv-st*sv)/den:0,a=(sv-b*st)/sw;return j===2?Math.exp(a):a});out[t]=q});
 return out}

/** Freeze frames in a broadcast replay: the editor stops the picture (1 s at 4:21.5 in the 90+5′ replay) and the
 *  game clock does not run. diffs: [[t, mean frame-to-frame change]] at a fixed step; a run of changes below
 *  `still` (with the normal change of the shot above it) is a freeze. Returns [[a,b]] video times. */
export function findFreezes(diffs,{still=1.5,minLen=0.3}={}){const out=[];let a=null,last=null;
 for(const [t,d] of diffs){if(d<still){if(a===null)a=last??t}else if(a!==null){if(t-a>=minLen)out.push([a,t]);a=null}last=t}
 if(a!==null&&last-a>=minLen)out.push([a,last]);return out}
/** Game time of a video time, the freezes taken out: gameTime(t) = t − (frozen time before t). */
export const gameTime=(t,freezes=[])=>t-freezes.reduce((s,[a,b])=>s+Math.max(0,Math.min(t,b)-a),0);

/** People tracks → named positions per frame for the goal spec (v4). Each track keeps its own span: inside it a
 *  missing frame is filled linearly when the gap is ≤ maxGap s, and every point is a local straight-line fit over
 *  ±half s of its own detections (feet keypoints jitter ~0.3 m; a straight line over 0.4 s keeps turns). Outside its
 *  span a track gives nothing (build-goal holds players out of shot). tracks [{id,pts:{t:[x,y]}}], names {id:name}. */
export function tracksToRecords(tracks,times,names,{maxGap=1.0,half=0.2,robust=0}={}){const out={};
 for(const k of tracks){const name=names[k.id];if(!name)continue;const ts=Object.keys(k.pts).map(Number).sort((a,b)=>a-b);if(!ts.length)continue;
  const line=(W,t)=>{const n=W.length,mt=W.reduce((s,u)=>s+u,0)/n;
   return [0,1].map(i=>{const m=W.reduce((s,u)=>s+k.pts[u][i],0)/n,stt=W.reduce((s,u)=>s+(u-mt)**2,0),sty=W.reduce((s,u)=>s+(u-mt)*(k.pts[u][i]-m),0);return m+(stt>1e-9?sty/stt:0)*(t-mt)})};
  // robust > 0: points further than `robust` m from the first line (a feet point off by a stride or a wrong box) are
  // left out and the line fitted again
  const fit=t=>{let W=ts.filter(u=>Math.abs(u-t)<=half+1e-6);if(W.length<3)return null;if(robust>0){const W2=W.filter(u=>{const p=line(W,u);return Math.hypot(p[0]-k.pts[u][0],p[1]-k.pts[u][1])<=robust});if(W2.length>=3)W=W2}return line(W,t)};
  const rec={};for(const t of times){if(t<ts[0]-1e-6||t>ts.at(-1)+1e-6)continue;let P=null;
   if(k.pts[t])P=fit(t)??k.pts[t];else{const a=[...ts].reverse().find(u=>u<t),b=ts.find(u=>u>t);if(a!=null&&b!=null&&b-a<=maxGap+1e-6){const f=(t-a)/(b-a);P=fit(t)??[k.pts[a][0]+(k.pts[b][0]-k.pts[a][0])*f,k.pts[a][1]+(k.pts[b][1]-k.pts[a][1])*f]}}
   if(P)rec[t]=P.map(v=>Math.round(v*100)/100)}
  out[name]=rec}
 return out}

/** Ground area seen by a camera: the picture's border projected to the pitch (points above the horizon cut at
 *  maxDist m from the camera), as a polygon [[x,y]…] for "is this player in shot". */
export function viewPolygon(proj,{W=1920,H=1080,top=0,step=60,maxDist=150}={}){const pts=[],edge=[];
 for(let u=0;u<=W;u+=step)edge.push([u,H]);for(let w=H;w>=top;w-=step)edge.push([W,w]);for(let u=W;u>=0;u-=step)edge.push([u,top]);for(let w=top;w<=H;w+=step)edge.push([0,w]);
 for(const [u,w] of edge){const r=proj.ray(u,w);if(r.d[2]>=-1e-6){const h=Math.hypot(r.d[0],r.d[1])||1;pts.push([r.o[0]+r.d[0]/h*maxDist,r.o[1]+r.d[1]/h*maxDist]);continue}
  const s=-r.o[2]/r.d[2],P=[r.o[0]+s*r.d[0],r.o[1]+s*r.d[1]],dd=Math.hypot(P[0]-r.o[0],P[1]-r.o[1]);pts.push(dd>maxDist?[r.o[0]+(P[0]-r.o[0])*maxDist/dd,r.o[1]+(P[1]-r.o[1])*maxDist/dd]:P)}
 return pts.map(p=>p.map(v=>Math.round(v*10)/10))}
export function inPoly([x,y],poly,margin=0){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside}
 if(inside||!margin)return inside;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [ax,ay]=poly[j],[bx,by]=poly[i],dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy,f=L?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L)):0;if(Math.hypot(x-ax-f*dx,y-ay-f*dy)<=margin)return true}return false}

/** Links truth players frame to frame (same side) by the cheapest assignment, not nearest-first: a pair costs its
 *  distance, leaving a player unlinked costs the step's reach (speed·dt + slack). Two men crossing paths then keep
 *  their own ids. frames {t:{players:[{side,x,y}]}} → ids written in place ('p1'…), returns the frames. */
export function linkIds(frames,{speed=9,slack=1}={}){const ts=Object.keys(frames).map(Number).sort((a,b)=>a-b);let next=1,prev=[],tPrev=null;
 for(const t of ts){const cur=frames[t].players;for(const c of cur)delete c.id;const reach=tPrev==null?0:speed*(t-tPrev)+slack;
  for(const side of ['attack','defend']){const A=prev.filter(p=>p.side===side),B=cur.filter(p=>p.side===side);
   const n=Math.max(A.length,B.length);if(!A.length||!B.length)continue;
   // square cost matrix with dummy rows/columns at cost reach (a dummy pairing = unlinked)
   const C=[...Array(n)].map((_,i)=>[...Array(n)].map((_,j)=>{if(i>=A.length||j>=B.length)return reach;const d=Math.hypot(A[i].x-B[j].x,A[i].y-B[j].y);return d<=reach?d:1e6}));
   const as=hungarian(C);as.forEach((j,i)=>{if(i<A.length&&j<B.length&&C[i][j]<1e6)B[j].id=A[i].id})}
  for(const c of cur)if(!c.id)c.id='p'+next++;prev=cur;tPrev=t}
 return frames}
/** Minimum-cost assignment for a square matrix (Hungarian / Kuhn–Munkres, O(n³)); returns column per row. */
export function hungarian(C){const n=C.length,u=Array(n+1).fill(0),v=Array(n+1).fill(0),p=Array(n+1).fill(0),way=Array(n+1).fill(0);
 for(let i=1;i<=n;i++){p[0]=i;let j0=0;const minv=Array(n+1).fill(Infinity),used=Array(n+1).fill(false);
  do{used[j0]=true;const i0=p[j0];let d=Infinity,j1=0;for(let j=1;j<=n;j++)if(!used[j]){const cur=C[i0-1][j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0}if(minv[j]<d){d=minv[j];j1=j}}
   for(let j=0;j<=n;j++)if(used[j]){u[p[j]]+=d;v[j]-=d}else minv[j]-=d;j0=j1}while(p[j0]!==0);
  do{const j1=way[j0];p[j0]=p[j1];j0=j1}while(j0)}
 const as=Array(n);for(let j=1;j<=n;j++)if(p[j])as[p[j]-1]=j-1;return as}

// ---- accuracy score against hand-clicked truth (score.mjs is the command line; GK.score4 runs it in the page) ----
export const SCORE={VIEW:1.5,MATCH:3,TOL_BOX:1.0,TOL:1.5,MOVE:1.0,MOVE_OUT:1.5,BALL:1.0,BALL_Z:0.5};
export const d2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const inBox=([x,y])=>(x>=88.5||x<=16.5)&&y>=13.84&&y<=54.16;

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
 let tp=0,nT=0,nR=0,posOk=0,posN=0,ballOk=0,ballN=0,moveOk=0,moveN=0,moveStrict=0;const perFrame=[],prev={};
 // identity: a truth id keeps the replay id it matched most often (a swap then counts against movement)
 const votes={};
 const viewOf=f=>f.view??(f.cam?viewPolygon(camera(f.cam.C,f.cam.q),{top:150}).map(([x,y])=>truth.attacks==='left'?[105-x,68-y]:[x,y]):null);
 const rows=ts.map(t=>{const T=truth.frames[t].players,v=viewOf(truth.frames[t]),R0=replayAt(goal,t),R=R0&&v?{...R0,players:R0.players.filter(p=>inPoly([p.x,p.y],v,SCORE.VIEW))}:R0;return {t,T,R,pairs:R?matchFrame(T,R.players):[]}});
 for(const r of rows)for(const p of r.pairs){(votes[p.T.id]??={})[p.R.id]=(votes[p.T.id]?.[p.R.id]??0)+1}
 const owner=Object.fromEntries(Object.entries(votes).map(([k,v])=>[k,Object.entries(v).sort((a,b)=>b[1]-a[1])[0][0]]));
 for(const {t,T,R,pairs} of rows){nT+=T.length;nR+=R?R.players.length:0;tp+=pairs.length;
  let ok=0;for(const P of T){posN++;const m=pairs.find(p=>p.T.id===P.id);const tol=inBox([P.x,P.y])?SCORE.TOL_BOX:SCORE.TOL;if(m&&m.e<=tol){posOk++;ok++}}
  const B=truth.frames[t].ball;if(B){ballN++;if(R&&d2(B,R.ball)<=SCORE.BALL&&Math.abs((B[2]??0)-R.ball[2])<=SCORE.BALL_Z)ballOk++}
  // movement: same truth id in the previous truth frame, replay id fixed by owner
  if(R)for(const P of T){const q=prev[P.id],rid=owner[P.id];if(!q||!rid)continue;const r1=R.players.find(o=>o.id===rid),r0=q.R?.players.find(o=>o.id===rid);moveN++;
   if(r1&&r0){const dT=[P.x-q.x,P.y-q.y],dR=[r1.x-r0.x,r1.y-r0.y];const e=Math.hypot(dT[0]-dR[0],dT[1]-dR[1]);if(e<=(inBox([P.x,P.y])?SCORE.MOVE:SCORE.MOVE_OUT))moveOk++;if(e<=SCORE.MOVE)moveStrict++}}
  for(const P of T)prev[P.id]={x:P.x,y:P.y,R};
  perFrame.push({t,truth:T.length,replay:R?R.players.length:0,matched:pairs.length,within:ok})}
 const pct=(a,b)=>b?Math.round(1000*a/b)/10:null;
 const span=ts[ts.length-1]-ts[0],covered=ts.filter(t=>replayAt(goal,t)).length;
 const count=nT+nR?pct(2*tp,nT+nR):null;
 const card={goal:goal.id,frames:ts.length,count,position:pct(posOk,posN),movement:pct(moveOk,moveN),movementStrict:pct(moveStrict,moveN),ball:pct(ballOk,ballN),start:pct(covered,ts.length),spanS:+span.toFixed(1),perFrame};
 const parts=[card.count,card.position,card.movement,card.ball,card.start].filter(v=>v!==null);
 card.overall=parts.length?Math.round(10*Math.min(...parts))/10:null; // the weakest part is the score: 95 means every part ≥ 95
 return card}


/** k-means with L1 distance on short vectors (shirt colour descriptors), deterministic: first centre = heaviest
 *  point's vector, then farthest-first. vecs [[…]], w [weight]. Returns {centres, label[]}. */
export function kmeansL1(vecs,w,k,{iters=25}={}){const n=vecs.length;if(!n)return {centres:[],label:[]};const L1=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0);
 let i0=0;for(let i=1;i<n;i++)if(w[i]>w[i0])i0=i;const C=[vecs[i0].slice()];
 while(C.length<k&&C.length<n){let bi=-1,bd=-1;for(let i=0;i<n;i++){const d=Math.min(...C.map(c=>L1(c,vecs[i])))*Math.sqrt(w[i]);if(d>bd){bd=d;bi=i}}C.push(vecs[bi].slice())}
 let label=Array(n).fill(0);for(let it=0;it<iters;it++){let moved=false;for(let i=0;i<n;i++){let b=0,bd=Infinity;C.forEach((c,j)=>{const d=L1(c,vecs[i]);if(d<bd){bd=d;b=j}});if(label[i]!==b){label[i]=b;moved=true}}
  // L1 centre = weighted median per component
  C.forEach((c,j)=>{const idx=[...Array(n).keys()].filter(i=>label[i]===j);if(!idx.length)return;for(let d=0;d<c.length;d++){const s=idx.map(i=>[vecs[i][d],w[i]]).sort((a,b)=>a[0]-b[0]),half=s.reduce((a,b)=>a+b[1],0)/2;let acc=0;for(const [v,ww] of s){acc+=ww;if(acc>=half){c[d]=v;break}}}});
  if(!moved&&it)break}
 return {centres:C,label}}

/** Drops second detections of one person: boxes [x0,y0,x1,y1] that overlap a better one by > iom of the smaller box
 *  with feet closer than feet × box height (two men one behind the other have their feet apart). dets sorted any way. */
export function dedupBoxes(dets,{iom=0.6,feet=0.25}={}){const D=[...dets].sort((a,b)=>b.s-a.s),keep=[];
 const io=(a,b)=>{const w=Math.min(a[2],b[2])-Math.max(a[0],b[0]),h=Math.min(a[3],b[3])-Math.max(a[1],b[1]);if(w<=0||h<=0)return 0;return w*h/Math.min((a[2]-a[0])*(a[3]-a[1]),(b[2]-b[0])*(b[3]-b[1]))};
 // two boxes of different shirt kits are two men however much they overlap (one running just behind the other)
 for(const d of D){if(keep.some(k=>!(k.kit!=null&&d.kit!=null&&k.kit!==d.kit)&&io(k.b,d.b)>iom&&Math.hypot(k.f[0]-d.f[0],k.f[1]-d.f[1])<feet*Math.max(k.b[3]-k.b[1],d.b[3]-d.b[1])))continue;keep.push(d)}return keep}
/** Merges tracks that are the same man seen twice: alive together, within near m in ≥ share of their common frames
 *  (and not of two different kits). Points of the longer track win where both exist. */
export function mergeTwins(tracks,{near=1.2,share=0.8,min=3}={}){const T=tracks.map(k=>({...k,pts:{...k.pts}}));
 for(let changed=true;changed;){changed=false;
  outer:for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const a=T[i],b=T[j];if(a.kit!=null&&b.kit!=null&&a.kit!==b.kit)continue;
   const com=Object.keys(a.pts).filter(t=>b.pts[t]);if(com.length<min)continue;const ok=com.filter(t=>Math.hypot(a.pts[t][0]-b.pts[t][0],a.pts[t][1]-b.pts[t][1])<=near).length;
   if(ok<share*com.length)continue;const [L,S]=a.n>=b.n?[a,b]:[b,a];for(const [t,p] of Object.entries(S.pts))if(!L.pts[t])L.pts[t]=p;L.n=Object.keys(L.pts).length;if(L.kit==null)L.kit=S.kit;T.splice(T.indexOf(S),1);changed=true;break outer}}
 return T}

/** People tracks, second version: per frame the cheapest assignment (Hungarian) instead of nearest-first, in two
 *  stages (sure detections first, then faint ones for tracks still open), constant-velocity prediction, kits as a hard
 *  wall when both are known, a small price for an unknown kit. Same input and output as trackPeople. */
export const PEOPLE2={gate:2.2,speed:7,vGain:0.3,vMax:9,newScore:0.45,lowScore:0.05,keepMiss:10,minLen:4,minScore:0.4,tentLen:6,tentScore:0.12,unknownKit:0.3,dup:0.9};
export function trackPeople2(dets,opt={}){const o={...PEOPLE2,...opt},ts=Object.keys(dets).map(Number).sort((a,b)=>a-b),tracks=[];let next=1;
 for(const t of ts){let D=[...dets[t]].filter(d=>d.P).sort((a,b)=>b.s-a.s);
  D=D.filter((d,i)=>!D.some((e,j)=>j<i&&Math.hypot(d.P[0]-e.P[0],d.P[1]-e.P[1])<o.dup&&(d.kit==null||e.kit==null||d.kit===e.kit)));
  const live=tracks.filter(k=>k.miss<=o.keepMiss),usedD=new Set(),usedK=new Set();
  const stage=(dIdx)=>{const K=live.filter(k=>!usedK.has(k));if(!K.length||!dIdx.length)return;const n=Math.max(K.length,dIdx.length);
   const C=[...Array(n)].map((_,i)=>[...Array(n)].map((_,j)=>{if(i>=K.length||j>=dIdx.length)return 1e3;const k=K[i],d=D[dIdx[j]];
    if(d.kit!=null&&k.kit!=null&&d.kit!==k.kit)return 1e6;const dt=t-k.t,pred=[k.P[0]+k.v[0]*dt,k.P[1]+k.v[1]*dt],gate=o.gate+o.speed*Math.max(0,dt-0.1);
    const e=Math.hypot(d.P[0]-pred[0],d.P[1]-pred[1]);if(e>gate)return 1e6;return e/gate+(d.kit==null?o.unknownKit:0)}));
   hungarian(C).forEach((j,i)=>{if(i>=K.length||j>=dIdx.length||C[i][j]>=1e3)return;const k=K[i],d=D[dIdx[j]],dt=t-k.t;usedK.add(k);usedD.add(dIdx[j]);
    const v=[(d.P[0]-k.P[0])/dt,(d.P[1]-k.P[1])/dt],g=o.vGain;k.v=[(1-g)*k.v[0]+g*v[0],(1-g)*k.v[1]+g*v[1]];const sp=Math.hypot(...k.v);if(sp>o.vMax)k.v=k.v.map(c=>c*o.vMax/sp);
    k.P=d.P;k.t=t;k.miss=0;k.pts[t]=d.P;k.ss.push(d.s);if(d.kit!=null){k.kits.push(d.kit);if(k.kit==null)k.kit=d.kit}})};
  stage(D.map((d,i)=>i).filter(i=>D[i].s>=o.newScore));stage(D.map((d,i)=>i).filter(i=>!usedD.has(i)&&D[i].s>=o.lowScore));
  for(const k of live)if(!usedK.has(k))k.miss++;
  D.forEach((d,j)=>{if(usedD.has(j)||d.s<o.lowScore)return;tracks.push({id:next++,P:d.P,v:[0,0],t,miss:0,pts:{[t]:d.P},ss:[d.s],kit:d.kit??null,kits:d.kit!=null?[d.kit]:[],tent:d.s<o.newScore})})}
 const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]};
 return tracks.filter(k=>k.tent?k.ss.length>=o.tentLen&&med(k.ss)>=o.tentScore:k.ss.length>=o.minLen&&(med(k.ss)>=o.minScore||Math.max(...k.ss)>=o.newScore)).map(k=>({id:k.id,pts:k.pts,n:k.ss.length,s:+med(k.ss).toFixed(2),rgb:null,shirt:null,
  kit:k.kits.length?[...k.kits.reduce((m,v)=>m.set(v,(m.get(v)||0)+1),new Map())].sort((a,b)=>b[1]-a[1])[0][0]:null}))}

/** Joins short sure tracklets into tracks in one go: each tracklet end may continue into one later tracklet start
 *  (gap ≤ maxGap s, start within reach of the end carried on at its last speed, kits not different); the cheapest
 *  one-to-one set of joins is taken (Hungarian), so chains form without a greedy first choice stealing a man.
 *  Tracklets [{id,pts,n,kit}] → tracks (same shape, the first tracklet's id). */
export function linkTracklets(tracklets,{maxGap=1.5,reach=1.2,speed=8,vWin=0.35,noLink=1,overlap=0.4,kitCost=null}={}){
 const T=tracklets.map(k=>{const ts=Object.keys(k.pts).map(Number).sort((a,b)=>a-b);const fitV=(sel)=>{if(sel.length<2)return [0,0];const a=sel[0],b=sel[sel.length-1];return [(k.pts[b][0]-k.pts[a][0])/(b-a),(k.pts[b][1]-k.pts[a][1])/(b-a)]};
  return {...k,ts,t0:ts[0],t1:ts.at(-1),fitV,v1:fitV(ts.filter(t=>t>=ts.at(-1)-vWin)),v0:fitV(ts.filter(t=>t<=ts[0]+vWin))}});
 // a may overlap b's start by up to `overlap` s: a's tail from b's start on is taken as doubtful (often the other man's
 // box after an occlusion) and cut if the join is made
 const endOf=(a,t0)=>{if(a.t1<t0)return {t1:a.t1,v1:a.v1};const keep=a.ts.filter(t=>t<t0-1e-6);if(!keep.length||a.t1-t0>overlap+1e-6)return null;const t1=keep.at(-1);return {t1,v1:a.fitV(keep.filter(t=>t>=t1-vWin))}};
 const n=T.length;if(!n)return [];
 const cost=(a,b)=>{if(a===b||b.t0<=a.t0)return null;const E=endOf(a,b.t0);if(!E)return null;const g=b.t0-E.t1;if(g<=0||g>maxGap)return null;const kitClash=a.kit!=null&&b.kit!=null&&a.kit!==b.kit;if(kitClash&&kitCost==null)return null;
  const cap=v=>{const s=Math.hypot(...v);return s>speed?v.map(c=>c*speed/s):v};const va=cap(E.v1),vb=cap(b.v0);
  // meet in the middle: a carried forward half the gap, b carried back half the gap
  const pa=[a.pts[E.t1][0]+va[0]*g/2,a.pts[E.t1][1]+va[1]*g/2],pb=[b.pts[b.t0][0]-vb[0]*g/2,b.pts[b.t0][1]-vb[1]*g/2];
  const e=Math.hypot(pa[0]-pb[0],pa[1]-pb[1]),lim=reach+0.5*speed*g*0.5;if(e>lim)return null;return e/lim+0.2*g+(kitClash?kitCost:0)};
 const C=[...Array(n)].map((_,i)=>[...Array(n)].map((_,j)=>{const c=cost(T[i],T[j]);return c==null?1e6:c}));
 // square matrix with "no join" columns/rows: rows = ends, columns = starts; a row taking its own dummy = ends here
 const N=2*n,M=[...Array(N)].map((_,i)=>[...Array(N)].map((_,j)=>i<n&&j<n?C[i][j]:(i<n&&j>=n?(j-n===i?noLink:1e6):(i>=n&&j<n?(i-n===j?noLink:1e6):0))));
 const as=hungarian(M),nextOf={},hasPrev=new Set();as.forEach((j,i)=>{if(i<n&&j<n&&C[i][j]<1e6){nextOf[i]=j;hasPrev.add(j)}});
 const out=[];for(let i=0;i<n;i++){if(hasPrev.has(i))continue;const chain=[];for(let c=i;c!=null;c=nextOf[c])chain.push(T[c]);
  const pts={},kits=[];let nn=0;chain.forEach((k,ci)=>{const cut=chain[ci+1]?.t0??Infinity;for(const t of k.ts)if(t<cut-1e-6)pts[t]=k.pts[t];nn+=k.n;if(k.kit!=null)kits.push([k.kit,k.n])});
  const kit=kits.length?[...kits.reduce((m,[v,w])=>m.set(v,(m.get(v)||0)+w),new Map())].sort((a,b)=>b[1]-a[1])[0][0]:null;
  out.push({id:chain[0].id,pts,n:nn,s:chain[0].s,kit,parts:chain.map(k=>k.id)})}
 return out}

/** The ball's path through per-frame candidates (white blobs of the right size on the ground): the cheapest path where
 *  every candidate taken earns `node` (negative cost), a jump costs its speed / vmax, and frames without a candidate on
 *  the path cost `skip` each (up to maxSkip in a row). cands {t:[[x,y,q]]} (q ≥ 0 a quality penalty, 0 = best).
 *  Returns {t:[x,y]} for the frames the path uses. */
export function ballTrack(cands,{vmax=35,skip=0.3,maxSkip=8,node=-1,qw=0.5,still=0.6,stillShare=0.4,segments=0,minGain=2,score=false}={}){const ts=Object.keys(cands).map(Number).sort((a,b)=>a-b),N=[];
 // something white that stays put through much of the clip (a spare ball, a sign, a line mark) is not the match ball
 const isStill=(c)=>ts.filter(t=>(cands[t]||[]).some(o=>Math.hypot(o[0]-c[0],o[1]-c[1])<still)).length>=stillShare*ts.length;
 ts.forEach((t,i)=>(cands[t]||[]).forEach(c=>{if(!isStill(c))N.push({t,i,x:c[0],y:c[1],q:c[2]||0})}));
 const best=N.map(n=>({c:node+qw*n.q,prev:-1}));
 for(let a=0;a<N.length;a++)for(let b=0;b<a;b++){const A=N[a],B=N[b];const di=A.i-B.i;if(di<=0||di>maxSkip+1)continue;const dt=A.t-B.t,v=Math.hypot(A.x-B.x,A.y-B.y)/dt;if(v>vmax)continue;
  const c=best[b].c+v/vmax+skip*(di-1)+node+qw*A.q;if(c<best[a].c){best[a].c=c;best[a].prev=b}}
 let end=-1;best.forEach((b,i)=>{if(end<0||b.c<best[end].c)end=i});const out={};for(let i=end;i>=0;i=best[i].prev)out[N[i].t]=[N[i].x,N[i].y];
 // more pieces: the times the path leaves out (before or after it, or a long gap inside) get their own cheapest path
 // when it is worth at least minGain (about three sure sightings)
 if(segments>0){const got=Object.keys(out).map(Number).sort((a,b)=>a-b);if(!got.length)return out;const rest={};
  for(const t of ts){const near=got.some(u=>Math.abs(u-t)<0.55);if(!near)rest[t]=cands[t]}
  if(Object.keys(rest).length>=3){const more=ballTrack(rest,{vmax,skip,maxSkip,node,qw,still,stillShare:stillShare*ts.length/Object.keys(rest).length,segments:segments-1,minGain,score:true});
   if(more.__cost<=-minGain){delete more.__cost;Object.assign(out,more)}}}
 if(score)out.__cost=end>=0?best[end].c:0;return out}

/** A short track living inside a longer one's gaps, close to where the longer one would be, is the same man (the
 *  longer track lost him, the short one picked him up): its points fill the longer track's gaps. Kits must not differ. */
export function absorbFragments(tracks,{near=1.8,inside=0.8,clash=0.3}={}){const T=tracks.map(k=>({...k,pts:{...k.pts}}));
 const at=(k,t)=>{if(k.pts[t])return k.pts[t];const ts=Object.keys(k.pts).map(Number).sort((a,b)=>a-b),a=ts.filter(u=>u<t).at(-1),b=ts.find(u=>u>t);if(a==null||b==null)return null;const f=(t-a)/(b-a);return [k.pts[a][0]+(k.pts[b][0]-k.pts[a][0])*f,k.pts[a][1]+(k.pts[b][1]-k.pts[a][1])*f]};
 for(let changed=true;changed;){changed=false;const order=[...T].sort((a,b)=>Object.keys(b.pts).length-Object.keys(a.pts).length);
  outer:for(const A of order)for(const B of order){if(A===B||Object.keys(B.pts).length>Object.keys(A.pts).length)continue;if(A.kit!=null&&B.kit!=null&&A.kit!==B.kit)continue;
   const bt=Object.keys(B.pts).map(Number);let inn=0,cl=0;const d=[];for(const t of bt){const p=at(A,t);if(!p)continue;inn++;if(A.pts[t])cl++;d.push(Math.hypot(p[0]-B.pts[t][0],p[1]-B.pts[t][1]))}
   if(inn<inside*bt.length||cl>clash*bt.length||!d.length)continue;d.sort((a,b)=>a-b);if(d[d.length>>1]>near)continue;
   for(const t of bt)if(!A.pts[t])A.pts[t]=B.pts[t];A.n=Object.keys(A.pts).length;if(A.kit==null)A.kit=B.kit;T.splice(T.indexOf(B),1);changed=true;break outer}}
 return T}

/** Operator corrections to people tracks, replayed after every rebuild (track ids are stable for the same input):
 *  ['join',a,b] b's points into a (a wins where both), ['cut',a,t] a's points from t on become a new track a*1000+1,
 *  ['role',a,r] fixes a's role (r: attack|defend|gk|ref|drop), ['drop',a]. */
export function applyPeopleEdits(tracks,edits=[]){const T=tracks.map(k=>({...k,pts:{...k.pts}}));
 // a track is named by id or, robust to rebuilds that renumber, by an anchor {t,P}: the track with a point within 1.5 m
 const by=id=>{if(id&&typeof id==='object'){let b=null;for(const k of T){const p=k.pts[id.t];if(!p)continue;const e=Math.hypot(p[0]-id.P[0],p[1]-id.P[1]);if(e<1.5&&(!b||e<b.e))b={k,e}}return b?.k}return T.find(k=>k.id===id)};
 for(const [op,a,b] of edits){const A=by(a);if(!A)continue;
  if(op==='join'){const B=by(b);if(!B||B===A)continue;for(const [t,p] of Object.entries(B.pts))if(!A.pts[t])A.pts[t]=p;A.n=Object.keys(A.pts).length;T.splice(T.indexOf(B),1)}
  else if(op==='cut'){const nb={...A,id:A.id*1000+1,pts:{}};for(const t of Object.keys(A.pts))if(+t>=b-1e-6){nb.pts[t]=A.pts[t];delete A.pts[t]}A.n=Object.keys(A.pts).length;nb.n=Object.keys(nb.pts).length;if(nb.n)T.push(nb)}
  else if(op==='role')A.role=b;else if(op==='drop')T.splice(T.indexOf(A),1)}
 return T}

/** Operator feet clicks on published tracks ({name:{t:[x,y]}}, times on the frame grid). places [{t,P,who}]: who is a
 *  track name, or an anchor {t,P} (the track with a point within 1.5 m there, robust to renaming), or a new name.
 *  A click moves its track there; the shift fades along the track (straight between two clicks up to `link` s apart,
 *  else to nothing over `fade` s). Frames with no track point between clicks / track points (gap ≤ maxGap) are filled
 *  in a straight line, and up to `hold` s before the first / after the last point at its speed. Returns new tracks. */
export function placeTracks(tracks,places=[],times=[],{fade=0.5,link=2,maxGap=1,hold=0.2}={}){
 const T=Object.fromEntries(Object.entries(tracks).map(([n,tr])=>[n,{...tr}])),eps=1e-6;
 const by=w=>{if(w&&typeof w==='object'){let b=null;for(const [n,tr] of Object.entries(T)){const p=tr[w.t];if(!p)continue;const e=Math.hypot(p[0]-w.P[0],p[1]-w.P[1]);if(e<1.5&&(!b||e<b.e))b={n,e}}return b?.n}return w};
 const groups={};for(const p of places){const n=by(p.who);if(n==null)continue;(groups[n]??=[]).push(p)}
 for(const [n,G] of Object.entries(groups)){const tr=T[n]??{},ps=[...G].sort((a,b)=>a.t-b.t);
  const O=ps.filter(p=>tr[p.t]).map(p=>[p.t,[p.P[0]-tr[p.t][0],p.P[1]-tr[p.t][1]]]);
  const off=u=>{if(!O.length)return [0,0];const a=O.filter(o=>o[0]<=u+eps).at(-1),b=O.find(o=>o[0]>=u-eps);
   if(a&&b&&a!==b&&b[0]-a[0]<=link){const f=(u-a[0])/(b[0]-a[0]);return [a[1][0]+(b[1][0]-a[1][0])*f,a[1][1]+(b[1][1]-a[1][1])*f]}
   const c=[a,b].filter(Boolean).sort((x,y)=>Math.abs(x[0]-u)-Math.abs(y[0]-u))[0];const w=Math.max(0,1-Math.abs(c[0]-u)/fade);return [c[1][0]*w,c[1][1]*w]};
  const out={};for(const [t,p] of Object.entries(tr)){const o=off(+t);out[t]=[+(p[0]+o[0]).toFixed(2),+(p[1]+o[1]).toFixed(2)]}
  for(const p of ps)out[p.t]=[+p.P[0].toFixed(2),+p.P[1].toFixed(2)];
  const ks=()=>Object.keys(out).map(Number).sort((a,b)=>a-b);const K=ks();
  for(const u of times){if(out[u])continue;const a=K.filter(k=>k<u).at(-1),b=K.find(k=>k>u);
   if(a!=null&&b!=null&&b-a<=maxGap+eps){const f=(u-a)/(b-a);out[u]=[+(out[a][0]+(out[b][0]-out[a][0])*f).toFixed(2),+(out[a][1]+(out[b][1]-out[a][1])*f).toFixed(2)];continue}
   for(const [e,i] of [[a,-1],[b,1]]){if(e==null||Math.abs(u-e)>hold+eps||(i<0?b!=null:a!=null))continue;const j=K.indexOf(e),q=K[j+i];if(q==null)continue;
    const v=[(out[e][0]-out[q][0])/(e-q),(out[e][1]-out[q][1])/(e-q)];out[u]=[+(out[e][0]+v[0]*(u-e)).toFixed(2),+(out[e][1]+v[1]*(u-e)).toFixed(2)]}}
  T[n]=Object.fromEntries(Object.keys(out).map(Number).sort((a,b)=>a-b).map(t=>[t,out[t]]))}
 return T}
