// Goal-replay measuring toolkit v2 — written for an AI agent driving the browser pane, not for people.
// Paste into the YouTube watch page of an official highlight video. Nothing is downloaded: it reads the frames
// the player shows. Every call returns compact JSON; overlays are drawn only when asked (GK.check / GK.mark).
// Pitch coordinates: metres on 105 x 68, x = 0 / 105 goal lines, y = 0 far touchline, 68 near touchline.
//
// One match, first time:    await GK.init(); await GK.lines(t) + GK.showLines(t) -> name 4 lines -> await GK.seedLines(t,{i:'GLr',...});
//                           await GK.solveCam([t]) adds that camera's position. Repeat for each broadcast camera seen (usually 1-3).
// Every goal after that:    GK.setCameras([...]); const r = await GK.auto({from, to, step:0.4, attacks:'left'|'right', kits:{attack:'blue',defend:'red'}})
//                           -> keeps calling GK.auto() while r.done is false (each call stays under the JS time limit)
//                           -> GK.report() quality per frame, GK.tracks() players, GK.export() for build-goal.mjs
// Fixes when needed:        GK.mark(t,[['ball',u,v],['A3',u,v]]) overrides one frame; GK.check(t) draws the overlay.
(()=>{
const W=1920,HH=1080;
// internals live on _ so a single function can be replaced in the page while developing (GK._.fitQ = ...)
const _={};
// CAMS: fixed camera positions seen in this match (a broadcast usually has 2-3); frames[t] = [pan,tilt,zoom,roll], CI[t] = camera index
const S={H:{},CAMS:[],CAM:{frames:{}},CI:{},REC:{},Q:{},DET:{},TR:null,AUTO:null,D:null,T:null,M:null,MT:null,side:'left'};
const v=()=>document.querySelector('video');
// timers are throttled to one wake-up a minute once the page is hidden (the pane minimised, the screen locked);
// a MessageChannel tick is not, so every wait here spins on ticks instead of setTimeout
const tick=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>r();c.port2.postMessage(0)});
const sleep=async ms=>{const t0=performance.now();while(performance.now()-t0<ms)await tick()};
// a paused video presents the sought frame right after 'seeked'; YouTube resumes playback by itself when the page
// becomes visible again, so every seek pauses first and checks where it landed
const seek=async t=>{const el=v();if(!el.paused){el.pause();try{document.getElementById('movie_player').pauseVideo()}catch{}await _.sleep(300)}if(Math.abs(el.currentTime-t)<0.005){await _.sleep(60);return}let done=false;el.addEventListener('seeked',()=>{done=true},{once:true});el.currentTime=t;const t0=performance.now();while(!done&&performance.now()-t0<4000)await _.tick();await _.sleep(120);if(Math.abs(el.currentTime-t)>0.02)throw new Error(`seek to ${t} landed at ${el.currentTime.toFixed(2)}: is the video playing?`)};
// A hidden page (pane minimised, screen locked) still seeks but never presents a new frame: drawImage keeps
// returning the last decoded picture. That would silently measure one frame under every time stamp, so a frame
// identical to the previous one at a different time is an error, not data.
const sig=d=>{let s=0;for(let i=0;i<d.length;i+=4001)s=(s*31+d[i])>>>0;return s};
async function img(t){if(S.T===t&&S.D)return;await _.seek(t);const c=document.createElement('canvas');c.width=W;c.height=HH;const x=c.getContext('2d');x.drawImage(v(),0,0);const D=x.getImageData(0,0,W,HH).data,g=sig(D);
 if(S.D&&S.T!==null&&Math.abs(S.T-t)>=0.04&&g===S.SIG){S.STALE=(S.STALE||0)+1;if(S.STALE>=2)throw new Error(`frame at ${t} is identical to ${S.T}: the video is not presenting frames (browser pane hidden or screen locked?)`)}else S.STALE=0;
 S.D=D;S.SIG=g;S.T=t;S.M=null}
const lum=(X,Y)=>{X=Math.round(X);Y=Math.round(Y);if(X<0||Y<0||X>=W||Y>=HH)return 0;const i=(Y*W+X)*4,d=S.D;return d[i]*.3+d[i+1]*.59+d[i+2]*.11};
const grass=(X,Y)=>{if(X<0||Y<0||X>=W||Y>=HH)return false;const i=(Y*W+X)*4,d=S.D;return d[i+1]>d[i]+8&&d[i+1]>d[i+2]+4&&!(d[i]>160&&d[i+2]>160)};
// ---- white-line mask at half resolution (a pixel brighter than both sides 6 px away, next to grass)
function mask(){if(S.M&&S.MT===S.T)return S.M;const Wd=W>>1,Hd=HH>>1,m=new Uint8Array(Wd*Hd);
 for(let y=200;y<Hd-4;y++)for(let x=6;x<Wd-6;x++){const X=x*2,Y=y*2,l=lum(X,Y);if(l<110)continue;
  // a white line pixel: brighter than both sides across it, with grass on BOTH sides (boards and hedges have one side only)
  // a line is brighter than BOTH sides (a mowing-stripe edge is brighter than one side only)
  const h=l-Math.max(lum(X-7,Y),lum(X+7,Y)),vv=l-Math.max(lum(X,Y-7),lum(X,Y+7));if((h>18&&grass(X-8,Y)&&grass(X+8,Y))||(vv>18&&grass(X,Y-8)&&grass(X,Y+8)))m[y*Wd+x]=1}
 S.M=m;S.MT=S.T;return m}
const hit=(m,u,w)=>{const x=Math.round(u/2),y=Math.round(w/2),Wd=W>>1;if(x<2||y<2||x>=Wd-2||y>=(HH>>1)-2)return 0;const i=y*Wd+x;return m[i]||m[i-1]||m[i+1]||m[i-Wd]||m[i+Wd]||m[i-2]||m[i+2]||m[i-2*Wd]||m[i+2*Wd]?1:0};
// ---- maths
function solve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];
 for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c]/M[c][c];if(!isFinite(f))continue;for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}return M.map((r,i)=>r[n]/r[i])}
function lm(p,res,{iters=100,step=j=>1e-6*(Math.abs(p[j])+1)}={}){const n=p.length;let cur=res(p),E=cur.reduce((s,x)=>s+x*x,0),lam=1e-2;
 for(let it=0;it<iters;it++){const J=[];for(let j=0;j<n;j++){const d=step(j),q=p.slice();q[j]+=d;const r=res(q);J.push(r.map((x,i)=>(x-cur[i])/d))}
  const A=[...Array(n)].map((_,a)=>[...Array(n)].map((_,b)=>J[a].reduce((s,x,i)=>s+x*J[b][i],0))),g=J.map(c=>c.reduce((s,x,i)=>s+x*cur[i],0));let ok=false;
  for(let tr=0;tr<12;tr++){const B=A.map((r,i)=>r.map((x,j)=>x+(i===j?lam*(A[i][i]+1e-12):0)));const dl=solve(B,g.map(x=>-x)),q=p.map((x,i)=>x+dl[i]),r=res(q),En=r.reduce((s,x)=>s+x*x,0);
   if(En<E&&isFinite(En)){p=q;cur=r;E=En;lam/=3;ok=true;break}lam*=4}if(!ok)break}return {p,rms:Math.sqrt(E/Math.max(1,cur.length)),n:cur.length}}
function homog(pairs){const A=[],b=[];for(const [[X,Y],[u,w]] of pairs){A.push([X,Y,1,0,0,0,-u*X,-u*Y]);b.push(u);A.push([0,0,0,X,Y,1,-w*X,-w*Y]);b.push(w)}
 const AT=A[0].map((_,j)=>A.map(r=>r[j]));return [...solve(AT.map(r=>AT.map(c=>r.reduce((s,x,i)=>s+x*c[i],0))),AT.map(r=>r.reduce((s,x,i)=>s+x*b[i],0))),1]}
const fw=(H,X,Y)=>{const w=H[6]*X+H[7]*Y+1;return [(H[0]*X+H[1]*Y+H[2])/w,(H[3]*X+H[4]*Y+H[5])/w,1]};
// pinhole camera at C looking with pan/tilt, focal length f (px) and a small roll about the view axis
function cam(C,pan,tilt,f,roll=0){const F=[Math.sin(pan)*Math.cos(tilt),-Math.cos(pan)*Math.cos(tilt),-Math.sin(tilt)],R0=[Math.cos(pan),Math.sin(pan),0],U0=[F[1]*R0[2]-F[2]*R0[1],F[2]*R0[0]-F[0]*R0[2],F[0]*R0[1]-F[1]*R0[0]];
 const cr=Math.cos(roll),sr=Math.sin(roll),R=[0,1,2].map(i=>cr*R0[i]+sr*U0[i]),U=[0,1,2].map(i=>-sr*R0[i]+cr*U0[i]);
 // lens distortion (one constant per match, S.K): pixel radius grows by K*(r/1000)^2 — matters on wide shots only
 const K=S.K||0,dis=(x,y)=>{if(!K)return [x,y];const r2=(x*x+y*y)/1e6,g=1+K*r2;return [x*g,y*g]},und=(x,y)=>{if(!K)return [x,y];let a=x,b=y;for(let i=0;i<6;i++){const r2=(a*a+b*b)/1e6,g=1+K*r2;a=x/g;b=y/g}return [a,b]};
 const fwd=(X,Y,Z=0)=>{const d=[X-C[0],Y-C[1],Z-C[2]],z=d[0]*F[0]+d[1]*F[1]+d[2]*F[2];const [x,y]=dis(f*(d[0]*R[0]+d[1]*R[1]+d[2]*R[2])/z,-f*(d[0]*U[0]+d[1]*U[1]+d[2]*U[2])/z);return [960+x,540+y,z]};
 fwd.inv=(u,w,Z=0)=>{const [x,y]=und(u-960,w-540),a=x/f,b=-y/f,ray=[0,1,2].map(i=>F[i]+a*R[i]+b*U[i]),s=(Z-C[2])/ray[2];return [+(C[0]+s*ray[0]).toFixed(2),+(C[1]+s*ray[1]).toFixed(2)]};fwd.q=[pan,tilt,f,roll];fwd.C=C;return fwd}
const aim=(C,P)=>[Math.atan2(P[0]-C[0],-(P[1]-C[1])),Math.atan2(C[2],Math.hypot(P[0]-C[0],P[1]-C[1]))];
// ---- pitch lines: both halves (L = left half, mirrored for the right)
const L={GL:[[0,0],[0,68]],L18:[[16.5,13.85],[16.5,54.15]],S54:[[0,54.15],[16.5,54.15]],S14:[[0,13.85],[16.5,13.85]],L6:[[5.5,24.85],[5.5,43.15]],S43:[[0,43.15],[5.5,43.15]],S25:[[0,24.85],[5.5,24.85]],TF:[[0,0],[52.5,0]],TN:[[0,68],[52.5,68]],HW:[[52.5,0],[52.5,68]]};
const ALL={};for(const [k,[a,b]] of Object.entries(L)){ALL[k]=[a,b];if(k!=='HW')ALL[k+'r']=[[105-a[0],a[1]],[105-b[0],b[1]]]}
// curves: centre circle and the two D arcs, as point lists (pitch metres)
const CURVES={CC:[...Array(36)].map((_,i)=>{const a=i*10*Math.PI/180;return [52.5+9.15*Math.cos(a),34+9.15*Math.sin(a)]}),
 DL:[...Array(13)].map((_,i)=>{const a=(-53+i*106/12)*Math.PI/180;return [11+9.15*Math.cos(a),34+9.15*Math.sin(a)]}),
 DR:[...Array(13)].map((_,i)=>{const a=(127+i*106/12)*Math.PI/180;return [94+9.15*Math.cos(a),34+9.15*Math.sin(a)]})};
// one white-line peak search perpendicular to a direction at (u,w): returns the peak point or null
function peak(u,w,nx,ny,band){let best=0,bo=null;for(let o=-band;o<=band;o+=0.5){const X=u+nx*o,Y=w+ny*o,sc=lum(X,Y)-Math.max(lum(X+nx*5,Y+ny*5),lum(X-nx*5,Y-ny*5));if(sc>best){best=sc;bo=[X,Y]}}return best>15?bo:null}
// curve samples seen near where a projection says they are: pseudo-fits {c: detected point, dir: tangent}
function observeCurves(proj,band=24,top=440){const out=[];for(const [k,pts] of Object.entries(CURVES)){const found=[];for(let i=0;i<pts.length;i++){const [X,Y]=pts[i],[u,w,z]=proj(X,Y);if(z<=0||u<5||u>=W-5||w<top||w>=HH-5)continue;
  const [X2,Y2]=pts[(i+1)%pts.length],[u2,w2]=proj(X2,Y2),[X0,Y0]=pts[(i+pts.length-1)%pts.length],[u0,w0]=proj(X0,Y0);const tx=u2-u0,ty=w2-w0,L=Math.hypot(tx,ty)||1,dir=[tx/L,ty/L];const pk=_.peak(u,w,-dir[1],dir[0],band);if(pk)found.push([X,Y,{c:pk,dir}])}
  if(found.length>=6)out.push(...found)}return out}
// goal posts of the attacked goal (white uprights, 2.44 m high): strong anchors exactly where the finish happens
// goal posts of the attacked goal (white uprights, 2.44 m high): the strongest anchors exactly where the finish
// happens. Searched sideways up to `wide` px from where the projection puts them (a wrong fit can be 200 px off at
// the goal): the best white column with the expected slope wins. Each post found gives a line observation (its
// direction) plus a point observation of its base (where the upright meets the ground = the goal line), so the fit is
// pinned at the goal mouth. Observations: [X,Y,fit,Z]; a point fit carries dir [1,0] (vertical offset) or [0,1].
function observePosts(proj,band=20,wide=0){if(!S.attacks)return [];const gx=S.attacks==='right'?105:0,out=[];
 for(const y of [30.34,37.66]){const [u0,w0,z0]=proj(gx,y,0),[u1,w1,z1]=proj(gx,y,2.44);if(z0<=0||z1<=0||w0<200||w0>=HH-10)continue;const n=Math.hypot(u1-u0,w1-w0),slope=Math.abs((w1-w0)/n);
  let best=null;for(let o=-wide;o<=wide;o+=wide?3:1){const a=[u0+o,w0],b=[u0+o+2.2*(u1-u0),w0+2.2*(w1-w0)];if(a[0]<10||a[0]>=W-10)continue;const f=_.fitLine(a,b,band,4);if(!f||f.n<6||f.rms>2.5||Math.abs(Math.abs(f.dir[1])-slope)>0.25)continue;const score=f.n-f.rms*2-Math.abs(o)/60;if(!best||score>best.score)best={f,o,score}}
  if(!best)continue;const f=best.f;for(let k=0;k<=6;k++)out.push([gx,y,f,2.44*k/6]);
  // base of the upright: its lowest detected point, pinned as a point (both axes)
  // base and top of the upright (its lowest / highest detected points): the base pins the goal line, the top
  // (2.44 m up) pins the scale — ground lines alone cannot tell a far camera with a long lens from a near one
  const low=f.pts.reduce((m,p)=>p[1]>m[1]?p:m,f.pts[0]);out.push([gx,y,{c:low,dir:[1,0],pt:true},0],[gx,y,{c:low,dir:[0,1],pt:true},0]);
  // the top: walk up the upright from its base while the pixels stay white; the run must end somewhere between half
  // and 1.6x the predicted height (a white net stanchion in line with the post would otherwise pass as a taller post)
  const k=(u1-u0)/(w1-w0),white=(X,Y)=>{const i=(Math.round(Y)*W+Math.round(X))*4,d=S.D;return d[i]>150&&d[i+1]>150&&d[i+2]>140&&Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])<50};
  let len=0;for(let s2=0;s2<n*1.8;s2++){const Y=low[1]-s2,X=low[0]-k*s2;if(white(X,Y)||white(X+2,Y)||white(X-2,Y))len=s2;else if(s2-len>4)break}
  const pred=Math.abs(w1-w0);if(len>40&&len>0.5*pred&&len<1.6*pred)out.push([gx,y,{c:[low[0]-k*len,low[1]-len],dir:[1,0],pt:true},2.44])}
 return out}
const tls=pts=>{const mx=pts.reduce((s,p)=>s+p[0],0)/pts.length,my=pts.reduce((s,p)=>s+p[1],0)/pts.length;let a=0,b=0,c=0;for(const [x,y] of pts){a+=(x-mx)**2;b+=(y-my)**2;c+=(x-mx)*(y-my)}
 const ang=0.5*Math.atan2(2*c,a-b),dir=[Math.cos(ang),Math.sin(ang)];return {c:[mx,my],dir,res:pts.map(([x,y])=>Math.abs((x-mx)*-dir[1]+(y-my)*dir[0]))}};
function fitLine(p1,p2,band=20,step=6){const dx=p2[0]-p1[0],dy=p2[1]-p1[1],Ln=Math.hypot(dx,dy),ux=dx/Ln,uy=dy/Ln,nx=-uy,ny=ux;let pts=[];
 for(let s=0;s<=Ln;s+=step){const cx=p1[0]+ux*s,cy=p1[1]+uy*s;let best=0,bo=null;for(let o=-band;o<=band;o+=0.5){const X=cx+nx*o,Y=cy+ny*o,sc=lum(X,Y)-Math.max(lum(X+nx*5,Y+ny*5),lum(X-nx*5,Y-ny*5));if(sc>best){best=sc;bo=[X,Y]}}if(best>15)pts.push(bo)}
 if(pts.length<5)return null;for(let it=0;it<4;it++){const m=tls(pts),med=[...m.res].sort((a,b)=>a-b)[m.res.length>>1],k=pts.filter((p,i)=>m.res[i]<Math.max(2.5,med*2));if(k.length<5)break;pts=k}
 const m=tls(pts),ss=pts.map(q=>(q[0]-m.c[0])*m.dir[0]+(q[1]-m.c[1])*m.dir[1]);return {c:m.c,dir:m.dir,n:pts.length,rms:Math.sqrt(m.res.reduce((s,r)=>s+r*r,0)/m.res.length),s0:Math.min(...ss),s1:Math.max(...ss),pts}}
// lines observed near where a projection says they are
async function observe(t,proj,band=24,top=440,defs=ALL){await _.img(t);const fits={};for(const [k,[a,b]] of Object.entries(defs)){const pts=[];for(let i=0;i<=60;i++){const X=a[0]+(b[0]-a[0])*i/60,Y=a[1]+(b[1]-a[1])*i/60,[u,w,z]=proj(X,Y);if(z>0&&u>=5&&u<W-5&&w>=top&&w<HH-5)pts.push([u,w])}
 if(pts.length<8)continue;const f=_.fitLine(pts[0],pts[pts.length-1],band);if(f&&f.n>=8&&f.rms<2.5)fits[k]=f}return fits}
const samples=(fits,proj)=>{const out=[];for(const [k,f] of Object.entries(fits)){const [a,b]=ALL[k];for(let j=0;j<=30;j++){const X=a[0]+(b[0]-a[0])*j/30,Y=a[1]+(b[1]-a[1])*j/30,[u,w,z]=proj(X,Y),s=(u-f.c[0])*f.dir[0]+(w-f.c[1])*f.dir[1];if(z>0&&s>=f.s0&&s<=f.s1)out.push([X,Y,f])}}return out};
const dist=(f,u,w)=>(u-f.c[0])*-f.dir[1]+(w-f.c[1])*f.dir[0];
function refineH(H0,fits){const sm=_.samples(fits,(X,Y)=>fw(H0,X,Y));if(sm.length<8)return null;const r=lm(H0.slice(0,8),h=>{const H=[...h,1];return sm.map(([X,Y,f])=>{const [u,w]=fw(H,X,Y);return dist(f,u,w)})});return {H:[...r.p,1],rms:r.rms,lines:Object.keys(fits)}}
// fit pan/tilt/zoom of one frame with the camera position fixed, starting from q0
async function fitQ(t,q0,ci,band=24){const C=S.CAMS[ci];let q=q0.length===3?[...q0,0]:q0.slice();const opt={step:j=>j===2?1e-3:1e-6};let fits,sm,r,groups;
 for(let k=0;k<3;k++){const pr=_.cam(C,...q);fits=await _.observe(t,pr,band);const cs=_.observeCurves(pr,band),ps=_.observePosts(pr,band,k===0?200:40);
  // every observation belongs to a group: a named line, CURVE (circle / D arcs) or POST
  const g=[];sm=[];for(const x of samples(fits,pr)){sm.push(x);g.push(Object.keys(fits).find(n=>fits[n]===x[2]))}for(const x of cs){sm.push(x);g.push('CURVE')}for(const x of ps){sm.push(x);g.push('POST')}
  if(sm.length<8)return null;const resid=p=>{const P=_.cam(C,...p);return sm.map(([X,Y,f,Z])=>{const [u,w]=P(X,Y,Z||0);return dist(f,u,w)})};r=lm(q,resid,opt);
  // a group matched to the wrong white edge (net, goal frame, the halfway line that is not in shot, a neighbouring
  // line) sits far from the fit while the others agree: drop it and refit — least squares alone lets one wrong
  // group bend the whole frame
  // (reference = the three best groups, dropping the worst one per pass: half the groups can be wrong at once)
  for(let pass=0;pass<5;pass++){const res=resid(r.p),abs={};res.forEach((x,i)=>(abs[g[i]]=abs[g[i]]||[]).push(Math.abs(x)));const mean=Object.fromEntries(Object.entries(abs).map(([n,a])=>[n,a.reduce((s,x)=>s+x,0)/a.length]));
   const vals=Object.values(mean).sort((a,b)=>a-b),ref=vals.slice(0,3).reduce((s,x)=>s+x,0)/Math.min(3,vals.length),worst=Object.keys(mean).filter(n=>n!=='POST').sort((a,b)=>mean[b]-mean[a])[0],bad=new Set(worst&&mean[worst]>8&&mean[worst]>3*ref?[worst]:[]);if(!bad.size)break;
   const keep=Object.keys(mean).filter(n=>!bad.has(n)),named=keep.filter(n=>n!=='CURVE'&&n!=='POST');if(named.length+(keep.includes('POST')?1:0)<3)break;
   sm=sm.filter((x,i)=>!bad.has(g[i]));const g2=g.filter(n=>!bad.has(n));g.length=0;g.push(...g2);for(const n of bad)if(fits[n])delete fits[n];r=lm(q,resid,opt)}
  groups=[...new Set(g)];q=r.p;if(q[2]<800||q[2]>9000||q[1]<0.02||q[1]>0.6||Math.abs(q[3])>0.15)return null}
 return {q,ci,rms:r.rms,lines:[...groups.filter(n=>n!=='CURVE'&&n!=='POST'),...(groups.includes('CURVE')?['CURVE']:[]),...(groups.includes('POST')?['POST']:[])],n:sm.length}}
// coarse score of a projection against the line mask: fraction of visible pitch-line samples that land on white
function maskScore(m,pr){let vis=0,on=0;for(const [a,b] of Object.values(ALL)){for(let j=0;j<=24;j++){const X=a[0]+(b[0]-a[0])*j/24,Y=a[1]+(b[1]-a[1])*j/24,[u,w,z]=pr(X,Y);if(z<=0||u<4||u>=W-4||w<420||w>=HH-4)continue;vis++;on+=hit(m,u,w)}}
 for(const pts of Object.values(CURVES))for(const [X,Y] of pts){const [u,w,z]=pr(X,Y);if(z<=0||u<4||u>=W-4||w<420||w>=HH-4)continue;vis++;on+=hit(m,u,w)}
 return vis<40?0:on/vis}
// global search for one frame: aim points over the pitch × zoom levels, then LM on the best few
async function globalFit(t,deep=false){await _.img(t);const m=_.mask();let best=null;
 for(let ci=0;ci<S.CAMS.length;ci++){const C=S.CAMS[ci],cands=[];const fs=deep?[900,1100,1300,1500,1750,2000,2350,2700,3100,3600,4200,4800,5600,6400]:[1100,1500,2000,2700,3600,4800,6400],dx=deep?2.5:3.5,dy=deep?4:6,per=deep?10:4;
  // the coarse grid also tries a few roll angles: a 4° roll moves the lines at the frame edge by 70 px, out of the mask's reach
  for(let x=0;x<=105;x+=dx)for(let y=2;y<=66;y+=dy)for(const f of fs)for(const ro of [-0.08,-0.04,0,0.04,0.08]){const [pan,tilt]=aim(C,[x,y]),pr=_.cam(C,pan,tilt,f,ro),sc=_.maskScore(m,pr);if(sc>0.1)cands.push({q:[pan,tilt,f,ro],sc})}
  // refine the best few from EACH half of the pitch: a left-goal view and its right-goal mirror score alike coarsely
  cands.sort((a,b)=>b.sc-a.sc);const top=[],cnt={L:0,R:0};for(const c of cands){const h=c.q[0]<0?'L':'R';if(cnt[h]>=per)continue;if(top.some(o=>Math.abs(o.q[0]-c.q[0])<0.04&&Math.abs(o.q[1]-c.q[1])<0.04&&Math.abs(o.q[2]/c.q[2]-1)<0.3&&Math.abs(o.q[3]-c.q[3])<0.05))continue;top.push(c);cnt[h]++;if(top.length>=2*per)break}
  // coverage = share of the projected pitch lines that land on white pixels: a wrong fit on stripes scores low
  for(const c of top){const r=await _.fitQ(t,c.q,ci,26);if(!r||r.lines.length<3||!atGoal(r.lines))continue;const cov=_.maskScore(m,_.cam(C,...r.q)),score=r.rms-r.lines.length*1.5-cov*12;if(!best||score<best.score)best={...r,score,cov,coarse:c.sc}}}
 return best}
// straight lines in the frame (Hough on the line mask), for seeding a frame without known camera parameters
async function hough(t,top=430,n=14){await _.img(t);const m=_.mask(),Wd=W>>1,Hd=HH>>1,NT=180,R=Math.ceil(Math.hypot(Wd,Hd)),acc=new Int32Array(NT*(2*R+1)),cs=[],sn=[];
 for(let a=0;a<NT;a++){const th=a*Math.PI/NT;cs.push(Math.cos(th));sn.push(Math.sin(th))}
 for(let y=top>>1;y<Hd;y++)for(let x=0;x<Wd;x++){if(!m[y*Wd+x])continue;for(let a=0;a<NT;a++){const r=Math.round(x*cs[a]+y*sn[a])+R;acc[a*(2*R+1)+r]++}}
 const peaks=[];for(let a=0;a<NT;a++)for(let r=0;r<2*R+1;r++){const v=acc[a*(2*R+1)+r];if(v<25)continue;let ok=true;for(let da=-3;da<=3&&ok;da++)for(let dr=-6;dr<=6;dr++){const aa=(a+da+NT)%NT,rr=r+dr;if(rr<0||rr>2*R)continue;const w=acc[aa*(2*R+1)+rr];if(w>v||(w===v&&(da<0||(da===0&&dr<0)))){ok=false;break}}if(ok)peaks.push({a,r:r-R,v})}
 peaks.sort((a,b)=>b.v-a.v);const out=[];for(const p of peaks){if(out.length>=n)break;const th=p.a*Math.PI/NT,c=Math.cos(th),si=Math.sin(th);
  // extent: mask pixels within 2 px of the line, projected along it
  let s0=1e9,s1=-1e9,cnt=0;for(let y=top>>1;y<Hd;y+=1)for(let x=0;x<Wd;x+=1){if(!m[y*Wd+x])continue;if(Math.abs(x*c+y*si-p.r)>2)continue;const sPos=-x*si+y*c;s0=Math.min(s0,sPos);s1=Math.max(s1,sPos);cnt++}
  const pt=sv=>[(p.r*c-sv*si)*2,(p.r*si+sv*c)*2];out.push({i:out.length,from:pt(s0).map(Math.round),to:pt(s1).map(Math.round),angle:Math.round(th*180/Math.PI),support:cnt,len:Math.round((s1-s0)*2)})}
 S.HL=out;return out}
const xsect=(A,B)=>{const [x1,y1]=A.from,[x2,y2]=A.to,[x3,y3]=B.from,[x4,y4]=B.to,d=(x1-x2)*(y3-y4)-(y1-y2)*(x3-x4);if(Math.abs(d)<1e-9)return null;const px=((x1*y2-y1*x2)*(x3-x4)-(x1-x2)*(x3*y4-y3*x4))/d,py=((x1*y2-y1*x2)*(y3-y4)-(y1-y2)*(x3*y4-y3*x4))/d;return [px,py]};
const pxsect=(a,b)=>{const [[x1,y1],[x2,y2]]=ALL[a],[[x3,y3],[x4,y4]]=ALL[b],d=(x1-x2)*(y3-y4)-(y1-y2)*(x3-x4);if(Math.abs(d)<1e-9)return null;return [((x1*y2-y1*x2)*(x3-x4)-(x1-x2)*(x3*y4-y3*x4))/d,((x1*y2-y1*x2)*(y3-y4)-(y1-y2)*(x3*y4-y3*x4))/d]};
// a goal sequence shows the attacked goal: the fitted lines must include that end's box lines (kills the mirror solution)
const BOX=['GL','L18','S14','S54','L6','S43','S25'];const atGoal=lines=>{if(!S.attacks)return true;const want=S.attacks==='right'?k=>k==='POST'||(BOX.includes(k.slice(0,-1))&&k.endsWith('r')):k=>k==='POST'||BOX.includes(k);return lines.filter(want).length>=2};
const projOf=t=>S.CAM.frames[t]&&S.CAMS[S.CI[t]]?_.cam(S.CAMS[S.CI[t]],...S.CAM.frames[t]):S.H[t]?(X,Y)=>fw(S.H[t],X,Y):null;
// ---- players and ball
const cls=(r,g,b)=>b>r+40&&b>g+12?'blue':r>g+40&&r>b+25?'red':(r>150&&g>150&&b<95&&r-b>80)?'yellow':(r>190&&g>190&&b>190)?'white':(r<45&&g<45&&b<55)?'black':(g>r+30&&g>b+60&&g>120&&!(g>r+8&&b<r))?'green':(r>150&&g<110&&b>120)?'pink':(r>200&&g>110&&g<170&&b<80)?'orange':null;
async function detectRaw(t,top=430){await _.img(t);const pr=_.projOf(t),step=2,Wd=W/step,Hd=HH/step,lab=new Int32Array(Wd*Hd).fill(-1),c=new Array(Wd*Hd);
 for(let y=top/step|0;y<Hd;y++)for(let x=0;x<Wd;x++){const i=((y*step)*W+x*step)*4,d=S.D;c[y*Wd+x]=grass(x*step,y*step)?null:cls(d[i],d[i+1],d[i+2])}
 const out=[];let id=0;for(let s=0;s<c.length;s++){if(!c[s]||lab[s]>=0||c[s]==='white')continue;const k=c[s],st=[s];lab[s]=id;let n=0,x0=1e9,x1=0,y0=1e9,y1=0,sx=0;
  while(st.length){const p=st.pop();n++;const x=p%Wd,y=(p-x)/Wd;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);sx+=x;for(const q of [p-1,p+1,p-Wd,p+Wd,p-2*Wd,p+2*Wd])if(q>=0&&q<c.length&&lab[q]<0&&c[q]===k){lab[q]=id;st.push(q)}}id++;
  if(n<10)continue;const cx=Math.round(sx/n)*step;let fy=y1*step;for(let y=y1*step;y<Math.min(HH,y1*step+90);y++){let any=false;for(let x=cx-8;x<=cx+8;x++)if(x>=0&&x<W&&!grass(x,y)){any=true;break}if(any)fy=y;else if(y-fy>6)break}
  out.push({kit:k,px:[cx,fy],size:n,h:(fy-y0*step),P:pr?pr.inv(cx,fy):null})}
 // a blob standing on a goal post base is the post (red or white goal frames); players rarely stand exactly there
 const atPost=P=>P&&(Math.abs(P[0])<1.5||Math.abs(P[0]-105)<1.5)&&(Math.abs(P[1]-30.34)<1.2||Math.abs(P[1]-37.66)<1.2);
 const on=out.filter(o=>o.size>=20&&o.size<2500&&(o.kit!=='black'||o.size>=60)&&(!o.P||(o.P[0]>-2&&o.P[0]<107&&o.P[1]>-2&&o.P[1]<70))&&!atPost(o.P)).sort((a,b)=>b.size-a.size),kept=[];
 for(const o of on){if(kept.some(k=>k.kit===o.kit&&Math.abs(k.px[0]-o.px[0])<22&&Math.abs(k.px[1]-o.px[1])<40))continue;kept.push(o)}
 return kept.sort((a,b)=>a.px[0]-b.px[0])}
// ball: a small bright blob on grass that is not on a pitch line
async function ballFind(t,prev,debug=false,det=[]){await _.img(t);const pr=_.projOf(t);if(!pr)return null;const inPlayer=(u,w)=>det.some(o=>Math.abs(u-o.px[0])<26&&w<=o.px[1]+6&&w>=o.px[1]-o.h-10);const m=_.mask(),step=2,Wd=W/step,Hd=HH/step,seen=new Uint8Array(Wd*Hd),cands=[];
 for(let y=215;y<Hd;y++)for(let x=2;x<Wd-2;x++){const i=y*Wd+x;if(seen[i])continue;const X=x*step,Y=y*step,j=(Y*W+X)*4,d=S.D;if(!(d[j]>175&&d[j+1]>175&&d[j+2]>165))continue;
  const st=[i];seen[i]=1;let n=0,sx=0,sy=0,x0=x,x1=x,y0=y,y1=y;while(st.length){const p=st.pop();n++;const px=p%Wd,py=(p-px)/Wd;sx+=px;sy+=py;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);
   for(const q of [p-1,p+1,p-Wd,p+Wd]){if(q<0||q>=Wd*Hd||seen[q])continue;const qx=q%Wd,qy=(q-qx)/Wd,jj=(qy*step*W+qx*step)*4;if(d[jj]>175&&d[jj+1]>175&&d[jj+2]>165){seen[q]=1;st.push(q)}}
   if(n>80)break}
  if(n<2||n>60)continue;const bw=x1-x0+1,bh=y1-y0+1;if(bw>18||bh>18||bw/bh>2.5||bh/bw>2.5)continue;const cx=Math.round(sx/n)*step,cy=Math.round(sy/n)*step;
  if(hit(m,cx,cy)&&n>6)continue;// on a line
  let g=0;for(const [dx,dy] of [[-9,0],[9,0],[0,-9],[0,9],[-7,-7],[7,7],[-7,7],[7,-7]])if(grass(cx+dx,cy+dy))g++;if(g<5)continue;
  if(inPlayer(cx,cy))continue;const P=pr.inv(cx,cy+bh);if(P[0]<-1||P[0]>106||P[1]<-1||P[1]>69)continue;cands.push({px:[cx,cy+bh],P,n,g,round:Math.min(bw,bh)/Math.max(bw,bh)})}
 if(debug)return cands;const good=cands.filter(c=>c.n>=4&&c.round>0.3);if(!good.length)return null;if(prev){good.sort((a,b)=>Math.hypot(a.P[0]-prev[0],a.P[1]-prev[1])-Math.hypot(b.P[0]-prev[0],b.P[1]-prev[1]));const c=good[0];return Math.hypot(c.P[0]-prev[0],c.P[1]-prev[1])<9?c:null}
 return good.length===1?good[0]:null}
// link detections of successive frames into tracks: {name,kit,side,pos:{t:P},last}
function link(kits){const times=Object.keys(S.DET).map(Number).sort((a,b)=>a-b),tracks=[],cnt={};const sideOf=k=>k===kits.attack?'attack':k===kits.defend?'defend':'other';
 for(const t of times){const det=S.DET[t].filter(d=>d.P),used=new Set();const cand=[];for(const d of det)for(const tr of tracks){if(tr.kit!==d.kit)continue;const dt=t-tr.last;if(dt>1.2)continue;const dd=Math.hypot(tr.pos[tr.last][0]-d.P[0],tr.pos[tr.last][1]-d.P[1]);if(dd<1.5+7*dt)cand.push([dd,d,tr])}
  cand.sort((a,b)=>a[0]-b[0]);const taken=new Set();for(const [,d,tr] of cand){if(used.has(d)||taken.has(tr))continue;tr.pos[t]=d.P;tr.px[t]=d.px;tr.last=t;used.add(d);taken.add(tr)}
  for(const d of det){if(used.has(d))continue;const side=sideOf(d.kit),pre=side==='attack'?'A':side==='defend'?'D':d.kit[0].toUpperCase();cnt[pre]=(cnt[pre]||0)+1;tracks.push({name:pre+cnt[pre],kit:d.kit,side,pos:{[t]:d.P},px:{[t]:d.px},last:t})}}
 // join fragments: a track that starts where another ended a moment before (same kit)
 let merged=true;while(merged){merged=false;for(const a of tracks){if(a.dead)continue;const ta=a.last,pa=a.pos[ta];for(const b of tracks){if(b===a||b.dead||b.kit!==a.kit)continue;const tb=Math.min(...Object.keys(b.pos).map(Number));if(tb<=ta||tb-ta>1.3)continue;const pb=b.pos[tb];
  if(Math.hypot(pa[0]-pb[0],pa[1]-pb[1])<2.5+6*(tb-ta)){Object.assign(a.pos,b.pos);Object.assign(a.px,b.px);a.last=b.last;b.dead=true;merged=true;break}}if(merged)break}}
 // drop fragments and anything that sits on or behind a goal line most of the time (posts, nets, boards)
 const medX=tr=>{const xs=Object.values(tr.pos).map(p=>p[0]).sort((a,b)=>a-b);return xs[xs.length>>1]};
 const spread=tr=>{const ps=Object.values(tr.pos);return Math.max(...ps.map(p=>Math.hypot(p[0]-ps[0][0],p[1]-ps[0][1])))};
 // ... and anything that never moves (goal frame, boards, a bag on the touchline): players shift at least a little
 let kept=tracks.filter(tr=>!tr.dead&&Object.keys(tr.pos).length>=3).filter(tr=>{const x=medX(tr);return x>0.3&&x<104.7&&spread(tr)>0.8});
 // the keeper of the attacked goal: a track that stays inside that penalty area, a third kit colour first
 const gx=S.attacks==='right'?p=>p[0]>92:p=>p[0]<13;const gks=kept.filter(tr=>Object.values(tr.pos).every(p=>gx(p)&&p[1]>18&&p[1]<50)).sort((a,b)=>(b.side==='other')-(a.side==='other')||Object.keys(b.pos).length-Object.keys(a.pos).length);
 if(gks[0]){gks[0].gk=true;gks[0].side='defend';gks[0].name='gk'}
 // renumber per side in order of first appearance
 const n={};for(const tr of kept.sort((a,b)=>Math.min(...Object.keys(a.pos))-Math.min(...Object.keys(b.pos)))){if(tr.gk)continue;const pre=tr.side==='attack'?'A':tr.side==='defend'?'D':tr.kit[0].toUpperCase();n[pre]=(n[pre]||0)+1;tr.name=pre+n[pre]}
 S.TR=kept;return kept}
// ---- drawing (only on request)
async function put(c){document.querySelectorAll('#__ov').forEach(e=>e.remove());const o=document.createElement('img');o.id='__ov';
 o.style.cssText='position:fixed;left:0;top:0;width:100vw;height:100vh;object-fit:contain;object-position:top;z-index:2147483647;background:#000';
 o.src=await new Promise(r=>c.toBlob(b=>r(URL.createObjectURL(b)),'image/jpeg',0.9));document.body.appendChild(o);await Promise.race([o.decode().catch(()=>{}),_.sleep(3000)]);scrollBy(0,1);scrollBy(0,-1);await _.sleep(300)}
async function frame(t,[sx,sy,sw,sh]=[0,0,W,HH],step=100,draw){await _.img(t);const k=W/sw,c=document.createElement('canvas');c.width=W;c.height=Math.round(sh*k);const x=c.getContext('2d');
 x.drawImage(v(),sx,sy,sw,sh,0,0,c.width,c.height);x.strokeStyle='rgba(255,255,0,.4)';x.fillStyle='#ff0';x.font=`bold ${Math.round(14*Math.min(k,2.5))}px sans-serif`;
 if(step)for(let g=Math.ceil(sx/step)*step;g<sx+sw;g+=step){const X=(g-sx)*k;x.beginPath();x.moveTo(X,0);x.lineTo(X,c.height);x.stroke();x.fillText(g,X+2,16*Math.min(k,2.5))}
 if(step)for(let g=Math.ceil(sy/step)*step;g<sy+sh;g+=step){const Y=(g-sy)*k;x.beginPath();x.moveTo(0,Y);x.lineTo(c.width,Y);x.stroke();x.fillText(g,2,Y-2)}
 if(draw)draw(x,(px,py)=>[(px-sx)*k,(py-sy)*k],k);x.fillStyle='#000';x.fillRect(c.width-120,c.height-34,120,34);x.fillStyle='#ff0';x.fillText('t='+t,c.width-114,c.height-10);await _.put(c)}
function pitch(proj){return (x,P)=>{x.strokeStyle='#0ff';x.lineWidth=2;const seg=(a,b,n=40)=>{x.beginPath();let st=false;for(let i=0;i<=n;i++){const X=a[0]+(b[0]-a[0])*i/n,Y=a[1]+(b[1]-a[1])*i/n,[u,w,z]=proj(X,Y);if(z<=0)continue;const q=P(u,w);st?x.lineTo(...q):x.moveTo(...q);st=true}x.stroke()};
 for(const [a,b] of Object.values(ALL))seg(a,b);const arc=(cx,a0,a1)=>{x.beginPath();for(let a=a0;a<=a1;a+=3){const r=a*Math.PI/180,[u,w]=proj(cx+9.15*Math.cos(r),34+9.15*Math.sin(r)),q=P(u,w);a===a0?x.moveTo(...q):x.lineTo(...q)}x.stroke()};
 arc(11,-53,53);arc(94,127,233);arc(52.5,0,360);x.strokeStyle='#f0f';for(const g of [0,105])for(const y of [30.34,37.66]){const [a,b]=proj(g,y,0),[c,d]=proj(g,y,2.44);x.beginPath();x.moveTo(...P(a,b));x.lineTo(...P(c,d));x.stroke()}}}
// ---- records (what build-goal reads): per frame, named player positions + ball
function recordFrom(tracks,t){const players={};for(const tr of tracks)if(tr.pos[t])players[tr.gk?'gk':tr.name]=tr.pos[t];const old=S.REC[t]||{};S.REC[t]={players:{...players,...(old.override||{})},ball:old.ballOverride??(S.Q[t]?.ball??old.ball??null),override:old.override,ballOverride:old.ballOverride}}
// ---- public API
const GK={S,
 async init(){const p=document.getElementById('movie_player');p.pauseVideo();p.mute();try{p.setPlaybackQualityRange('hd1080','hd1080')}catch{}await _.sleep(1500);return {w:v().videoWidth,duration:v().duration,url:location.href}},
 // cameras: fixed positions [x,y,height] in pitch metres; a match usually needs 1-3 (one per broadcast camera)
 setCameras(list){S.CAMS=list.map(C=>C.slice());S.CAM.frames={};S.CI={};return S.CAMS},
 addCamera(C){S.CAMS.push(C.slice());return S.CAMS.length-1},
 cameras(){return S.CAMS.map((C,i)=>({i,C:C.map(x=>+x.toFixed(2)),frames:Object.keys(S.CI).filter(t=>S.CI[t]===i).length}))},
 side(s){S.side=s;return s},
 async show(t,crop,step=50){await _.frame(t,crop,step);return 'shown'},
 // contact sheet: up to 12 frames in a 3 x 4 grid (one screenshot shows a whole clip: where the live shot is, where the
 // broadcast cuts to replays and close-ups). crop = [x,y,w,h] of each frame, default the full picture
 async sheet(times,crop=[0,0,W,HH]){const c=document.createElement('canvas');c.width=W;c.height=HH;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,W,HH);const n=Math.min(12,times.length),cols=n<=4?2:3,rows=Math.ceil(n/cols),cw=W/cols,ch=HH/rows;
  for(let i=0;i<n;i++){await _.img(times[i]);const [sx,sy,sw,sh]=crop;const k=Math.min(cw/sw,ch/sh);x.drawImage(v(),sx,sy,sw,sh,(i%cols)*cw,Math.floor(i/cols)*ch,sw*k,sh*k);x.fillStyle='#000';x.fillRect((i%cols)*cw,Math.floor(i/cols)*ch,110,34);x.fillStyle='#ff0';x.font='bold 26px sans-serif';x.fillText('t='+times[i],(i%cols)*cw+6,Math.floor(i/cols)*ch+27)}
  await _.put(c);return 'shown'},
 // straight lines found in a frame: [{i, from, to, angle, support, len}] (image pixels); name them, then seedLines
 async lines(t){return _.hough(t)},
 // the Hough lines drawn on the frame with their numbers (to name them for seedLines)
 async showLines(t,crop=[0,300,W,780]){if(!S.HL||S.T!==t)await _.hough(t);await _.frame(t,crop,0,(x,P,k)=>{x.lineWidth=3;x.font='bold 28px sans-serif';for(const l of S.HL){x.strokeStyle='#0ff';x.beginPath();x.moveTo(...P(...l.from));x.lineTo(...P(...l.to));x.stroke();const m=P((l.from[0]+l.to[0])/2,(l.from[1]+l.to[1])/2);x.fillStyle='#000';x.fillRect(m[0]-2,m[1]-26,40,30);x.fillStyle='#ff0';x.fillText(l.i,m[0],m[1])}});return 'drawn'},
 // seed a frame from named Hough lines, e.g. GK.seedLines(t,{0:'GL',3:'L18',5:'S14',7:'S54'}): intersections of the
 // named lines give pitch points; needs 4+ intersections of line pairs that also cross on the pitch
 async seedLines(t,roles){await _.img(t);if(!S.HL||S.T!==t)await _.hough(t);const named=Object.entries(roles).map(([i,k])=>({k,L:S.HL[+i]}));const pairs=[];
  for(let a=0;a<named.length;a++)for(let b=a+1;b<named.length;b++){const P=pxsect(named[a].k,named[b].k);if(!P||P[0]<-1||P[0]>106||P[1]<-1||P[1]>69)continue;const q=xsect(named[a].L,named[b].L);if(!q||q[0]<-4000||q[0]>W+4000||q[1]<-4000||q[1]>HH+4000)continue;pairs.push([P,q])}
  if(pairs.length<4)return {error:'need 4 intersections',pairs:pairs.length};return {pairs:pairs.map(([P,q])=>`${P.map(v=>+v.toFixed(1))} <- ${q.map(Math.round)}`),...await GK.seed(t,pairs)}},
 // first calibration of a match: 4+ pitch points of one frame -> homography, refined on the lines
 async seed(t,pairs){const H=homog(pairs);await _.img(t);const fits=await _.observe(t,(X,Y)=>fw(H,X,Y),26);const r=_.refineH(H,fits);S.H[t]=r?r.H:H;return {lines:r?r.lines:[],rms:r&&+r.rms.toFixed(2)}},
 async track(times,shifts=[0,-40,40,-80,80,-130,130]){const out={};let prev=Object.keys(S.H).map(Number).sort((a,b)=>Math.abs(a-times[0])-Math.abs(b-times[0]))[0];
  for(const t of times){let best=null;for(const dx of shifts){const H0=[S.H[prev][0]+dx*S.H[prev][6],S.H[prev][1]+dx*S.H[prev][7],S.H[prev][2]+dx,S.H[prev][3],S.H[prev][4],S.H[prev][5],S.H[prev][6],S.H[prev][7],1],fits=await _.observe(t,(X,Y)=>fw(H0,X,Y),24);if(Object.keys(fits).length<3)continue;const r=_.refineH(H0,fits);if(!r)continue;
    const a=fw(r.H,11,34),b=fw(H0,11,34),score=r.rms+Math.hypot(a[0]-b[0],a[1]-b[1])/20-Object.keys(fits).length*0.3;if(!best||score<best.score)best={...r,score,dx}}
   if(!best){out[t]='lost';S.Q[t]={t,ok:false};continue}S.H[t]=best.H;prev=t;const n=best.lines.length,g=best.rms<3&&n>=4?'A':best.rms<4.5&&n>=3?'B':'C';S.Q[t]={t,ok:true,rms:+best.rms.toFixed(2),lines:n,zoom:0,grade:g,byH:true};out[t]={lines:best.lines.join(','),rms:+best.rms.toFixed(2),grade:g}}return out},
 // a camera position from one or more frames solved by GK.seed / GK.seedLines (homographies): pan/tilt/zoom/roll per
 // frame plus one C, started from several guesses; the best is added to the camera list. Frames of ONE camera only.
 async solveCam(times,C0s=[[52,80,12],[52,72,6],[70,80,13],[35,80,13],[52,95,20]]){const sm={};for(const t of times){const H=S.H[t];if(!H)continue;const pr=(X,Y)=>fw(H,X,Y);const fits=await _.observe(t,pr,14);sm[t]=[...samples(fits,pr),...observeCurves(pr,14)]}
  const ts=Object.keys(sm).map(Number);const centre=t=>lm([52,34],p=>{const [u,w]=fw(S.H[t],p[0],p[1]);return [u-960,w-540]},{iters:60,step:()=>1e-3}).p;let best=null;
  for(const C0 of C0s){const p0=[...C0];for(const t of ts){const P0=centre(t),[pan,tilt]=aim(C0,P0);const [u1,w1]=fw(S.H[t],P0[0],P0[1]),[u2,w2]=fw(S.H[t],P0[0]+1,P0[1]);const f=Math.hypot(u2-u1,w2-w1)*Math.hypot(P0[0]-C0[0],P0[1]-C0[1],C0[2]);p0.push(pan,tilt,Math.max(900,Math.min(8000,f)),0)}
   const r=lm(p0,p=>{const C=p.slice(0,3),out=[];ts.forEach((t,i)=>{const pr=_.cam(C,p[3+4*i],p[4+4*i],p[5+4*i],p[6+4*i]);for(const [X,Y,f] of sm[t]){const [u,w,z]=pr(X,Y);out.push(z<=0?500:dist(f,u,w))}});return out},{iters:300,step:j=>j<3?1e-3:(j-3)%4===2?1e-3:1e-6});
   if(!best||r.rms<best.rms)best={...r,C0}}
  if(!best)return 'no solved frames';const ci=S.CAMS.push(best.p.slice(0,3))-1;ts.forEach((t,i)=>{S.CAM.frames[t]=best.p.slice(3+4*i,7+4*i);S.CI[t]=ci;S.Q[t]={t,ok:true,rms:+best.rms.toFixed(2),lines:4,zoom:Math.round(best.p[5+4*i]),grade:best.rms<3?'A':best.rms<4.5?'B':'C',ci}});
  return {camera:ci,C:S.CAMS[ci].map(x=>+x.toFixed(2)),rms:+best.rms.toFixed(2),roll:ts.map((t,i)=>+(best.p[6+4*i]*180/Math.PI).toFixed(1)),zoom:ts.map((t,i)=>Math.round(best.p[5+4*i]))}},
 // calibrate one frame with the camera position fixed: from a nearby solved frame, else a global search
 async calib(t,{force=false}={}){if(!S.CAMS.length)return 'add a camera first (GK.setCameras / GK.solveCam)';if(S.CAM.frames[t]&&S.Q[t]&&!force)return S.Q[t];const near=Object.keys(S.CAM.frames).map(Number).filter(x=>Math.abs(x-t)<=3&&x!==t&&S.Q[x]?.ok&&S.CI[x]!==undefined).sort((a,b)=>Math.abs(a-t)-Math.abs(b-t))[0];
  await _.img(t);const m=_.mask();let best=null;if(near!==undefined){for(const [dp,df] of [[0,0],[-0.03,0],[0.03,0],[-0.03,150],[0.03,150],[0,-200],[-0.06,0],[0.06,0]]){const q=S.CAM.frames[near].slice();q[0]+=dp;q[2]+=df;const r=await _.fitQ(t,q,S.CI[near]);if(r&&r.lines.length>=3&&atGoal(r.lines)){const cov=_.maskScore(m,_.cam(S.CAMS[r.ci],...r.q)),score=r.rms-r.lines.length*1.5-cov*12;if(!best||score<best.score)best={...r,score,cov}}}}
  if(!best||best.rms>5||best.lines.length<3||best.cov<0.33){let g=await _.globalFit(t);if(!g||g.cov<0.33)g=(await _.globalFit(t,true))??g;if(g&&(!best||g.score<best.score))best={...g,global:true}}
  // a solution whose lines do not sit on white pixels is rejected whatever its rms (stripes and boards can fit a few lines)
  // 4 parameters need 3 independent lines; two lines fit anything with rms 0
  if(!best||best.cov<0.25||best.lines.length<3){S.Q[t]={t,ok:false,cov:best?+best.cov.toFixed(2):undefined};return S.Q[t]}S.CAM.frames[t]=best.q;S.CI[t]=best.ci;
  S.Q[t]={t,ok:true,rms:+best.rms.toFixed(2),lines:best.lines.length,cov:+best.cov.toFixed(2),zoom:Math.round(best.q[2]),roll:+(best.q[3]*180/Math.PI).toFixed(1),ci:best.ci,global:!!best.global,grade:best.rms<3&&best.lines.length>=4&&best.cov>=0.38?'A':best.rms<4.5&&best.lines.length>=3&&best.cov>=0.33?'B':'C'};return S.Q[t]},
 // walk the camera parameters from a solved frame to a target time in small steps (one shot pans and zooms smoothly,
 // so each step is a small refinement; a large jump between frames is what made single-frame fits unreliable)
 async walk(from,to,step=0.1,want=new Set()){let q=S.CAM.frames[from].slice(),ci=S.CI[from],t=from,lost=0;const log=[];const dir=to>from?1:-1;
  while(Math.abs(to-t)>1e-6&&lost<4){t=+(Math.abs(to-t)<=step+1e-9?to:t+dir*step).toFixed(2);const r=await _.fitQ(t,q,ci,24);if(!r||r.lines.length<3||!atGoal(r.lines)){lost++;log.push(`${t}:-`);continue}lost=0;q=r.q;
   if(want.has(t)){await _.img(t);const cov=_.maskScore(_.mask(),_.cam(S.CAMS[ci],...q));S.CAM.frames[t]=q;S.CI[t]=ci;S.Q[t]={t,ok:true,rms:+r.rms.toFixed(2),lines:r.lines.length,cov:+cov.toFixed(2),zoom:Math.round(q[2]),roll:+(q[3]*180/Math.PI).toFixed(1),ci,walked:true,grade:r.rms<3&&r.lines.length>=4&&cov>=0.38?'A':r.rms<4.5&&r.lines.length>=3&&cov>=0.33?'B':'C'};log.push(`${t}:${S.Q[t].grade}${S.Q[t].rms}/${r.lines.length}L cov${S.Q[t].cov} z${S.Q[t].zoom}`)}}
  return log},
 // the whole job for one goal, in chunks that fit the JS time limit: call until done.
 // 1) every requested frame gets its own fixed-camera fit (global search, roll included, attacked-goal check)
 // 2) a frame that failed or fitted badly is reached by walking in 0.1 s steps from the nearest good frame
 // 3) players and ball per frame  4) tracks
 async auto(opts){if(opts){const times=[];for(let t=opts.from;t<=opts.to+1e-9;t+=opts.step||0.4)times.push(+t.toFixed(2));S.AUTO={times,phase:'fit',i:0,kits:opts.kits||{attack:'blue',defend:'red'},top:opts.top||430,log:[]};S.attacks=opts.attacks||'left';S.DET={};S.REC={};S.Q={};S.CAM.frames={};S.CI={}}
  const A=S.AUTO,t0=performance.now(),left=()=>performance.now()-t0<24000;
  if(A.phase==='fit'){while(A.i<A.times.length&&left()){const t=A.times[A.i++];const q=await GK.calib(t,{force:true});A.log.push(`${t}: ${q.ok?q.grade+q.rms+'/'+q.lines+'L cov'+q.cov+' z'+q.zoom:'lost'}`)}
   if(A.i>=A.times.length){A.phase='fill';A.i=0}if(!left())return {done:false,phase:A.phase,log:A.log.slice(-4)}}
  // a walked fit replaces the old one when the old one was a zoom jump or covers fewer white pixels: a wrong fit
  // of a few lines can have a smaller rms than the right fit of many
  if(A.phase==='fill'){GK.zoomCheck(A.times);const good=t=>S.Q[t]?.ok&&S.Q[t].grade!=='C';while(A.i<A.times.length&&left()){const t=A.times[A.i++];if(good(t))continue;
    const near=A.times.filter(good).sort((a,b)=>Math.abs(a-t)-Math.abs(b-t))[0];if(near===undefined||Math.abs(near-t)>2)continue;const before=S.Q[t];
    const log=await GK.walk(near,t,0.1,new Set([t]));const w=S.Q[t];if(w?.ok&&w.walked&&(!before?.ok||before.zoomJump||w.cov>before.cov||w.rms<before.rms))A.log.push(`filled ${t} from ${near}: ${log[log.length-1]}`);else if(before)S.Q[t]=before}
   if(A.i>=A.times.length){A.phase='detect';A.i=0}if(!left())return {done:false,phase:A.phase,log:A.log.slice(-4)}}
  if(A.phase==='detect'){while(A.i<A.times.length&&left()){const t=A.times[A.i];const q=S.Q[t];if(q?.ok){S.DET[t]=await _.detectRaw(t,A.top);const prevT=A.times.slice(0,A.i).reverse().find(x=>S.Q[x]?.ball);const b=await _.ballFind(t,prevT!==undefined?S.Q[prevT].ball:null,false,S.DET[t]);q.ball=b?b.P:null;q.players=S.DET[t].length}A.i++}
   if(A.i>=A.times.length)A.phase='link';if(!left()&&A.phase!=='link')return {done:false,phase:A.phase,frames:A.i}}
  if(A.phase==='link'){const tr=_.link(A.kits);for(const t of A.times)if(S.Q[t]?.ok)_.recordFrom(tr,t);A.phase='done'}
  return {done:true,report:GK.report()}},
 // auto() looped as long as one JS call allows (~28 s); call again while done is false
 // a zoom that jumps against both neighbours (> 25 % off their median) is a wrong fit however well its few lines
 // matched: the frame is downgraded to C so the fill phase walks to it from a good neighbour
 zoomCheck(times){const ok=times.filter(t=>S.Q[t]?.ok);const out=[];for(let i=0;i<ok.length;i++){const t=ok[i],z=S.Q[t].zoom;const nb=[ok[i-2],ok[i-1],ok[i+1],ok[i+2]].filter(x=>x!==undefined&&S.Q[x]?.zoom).map(x=>S.Q[x].zoom).sort((a,b)=>a-b);if(nb.length<2)continue;const med=nb[nb.length>>1];if(Math.abs(z/med-1)>0.25){S.Q[t].grade='C';S.Q[t].zoomJump=true;out.push(`${t}: z${z} vs ${med}`)}}return out},
 async run(opts){const t0=performance.now();let r=await GK.auto(opts);while(!r.done&&performance.now()-t0<28000)r=await GK.auto();return r.done?r:{done:false,phase:S.AUTO.phase,i:S.AUTO.i}},
 // after re-calibrating a few frames: detect them again and hand the detections to the EXISTING tracks (names,
 // merges and marks survive); a detection no track claims becomes a new track
 async redo(times){const names=new Set();for(const t of times){S.DET[t]=await _.detectRaw(t,S.AUTO?.top||430);for(const tr of S.TR||[]){delete tr.pos[t];delete tr.px[t]}}
  for(const t of times){const det=S.DET[t].filter(d=>d.P),cand=[];for(const d of det)for(const tr of S.TR||[]){if(tr.kit!==d.kit)continue;const near=Object.keys(tr.pos).map(Number).filter(x=>Math.abs(x-t)<=1.2).sort((a,b)=>Math.abs(a-t)-Math.abs(b-t))[0];if(near===undefined)continue;
    const dt=Math.abs(near-t),dd=Math.hypot(tr.pos[near][0]-d.P[0],tr.pos[near][1]-d.P[1]);if(dd<1.5+7*dt)cand.push([dd,d,tr])}
   cand.sort((a,b)=>a[0]-b[0]);const used=new Set(),taken=new Set();for(const [,d,tr] of cand){if(used.has(d)||taken.has(tr))continue;tr.pos[t]=d.P;tr.px[t]=d.px;tr.last=Math.max(tr.last,t);used.add(d);taken.add(tr);names.add(tr.gk?'gk':tr.name)}
   for(const d of det){if(used.has(d))continue;const kits=S.AUTO?.kits||{};const side=d.kit===kits.attack?'attack':d.kit===kits.defend?'defend':'other',pre=side==='attack'?'A':side==='defend'?'D':d.kit[0].toUpperCase();let n=1;while((S.TR||[]).some(tr=>tr.name===pre+n))n++;(S.TR=S.TR||[]).push({name:pre+n,kit:d.kit,side,pos:{[t]:d.P},px:{[t]:d.px},last:t});names.add(pre+n)}
   const prevT=Object.keys(S.Q).map(Number).filter(x=>x<t&&S.Q[x]?.ball).sort((a,b)=>b-a)[0];const b=await _.ballFind(t,prevT!==undefined?S.Q[prevT].ball:null,false,S.DET[t]);if(S.Q[t]){S.Q[t].ball=b?b.P:null;S.Q[t].players=det.length}_.recordFrom(S.TR,t)}
  return [...names]},
 // ball track across the calibrated frames: every frame's white-blob candidates (ballFind debug list) joined into the
 // smoothest path (Viterbi: cost = ground distance per second, a miss costs 12 m/s, speeds over 38 m/s are not
 // allowed). Static blobs (the same ground point in 4+ frames: socks, bags, penalty spot) are ignored. Sets Q[t].ball.
 async ballTrack(times=S.AUTO?.times||[],{maxSpeed=38,missCost=12}={}){const ts=times.filter(t=>S.Q[t]?.ok&&_.projOf(t));const cand={};for(const t of ts){await _.img(t);const c=await _.ballFind(t,null,true,S.DET[t]||[]);cand[t]=c.filter(x=>x.n>=3&&x.round>0.35&&x.P[0]>0&&x.P[0]<105.5&&x.P[1]>0&&x.P[1]<68)}
  // drop candidates that sit still across frames (a ball in play moves)
  const still=new Set();for(const t of ts)for(const c of cand[t]){let n=0;for(const u of ts)if(u!==t&&cand[u].some(d=>Math.hypot(d.P[0]-c.P[0],d.P[1]-c.P[1])<0.6))n++;if(n>=3)still.add(c)}
  for(const t of ts)cand[t]=cand[t].filter(c=>!still.has(c));
  // a ball has a known size: 0.22 m at the candidate's distance from the camera, in half-resolution pixels
  for(const t of ts){const pr=_.projOf(t),C=pr.C,f=pr.q[2];for(const c of cand[t]){const D=Math.hypot(c.P[0]-C[0],c.P[1]-C[1],C[2]),dia=0.22*f/D/2,nExp=Math.PI/4*dia*dia;c.sizeCost=3*Math.abs(Math.log(Math.max(1,c.n)/Math.max(1,nExp)))}}
  const states=ts.map(t=>[...cand[t],null]);const cost=states.map(st=>st.map(()=>Infinity)),from=states.map(st=>st.map(()=>-1));
  states[0].forEach((c,i)=>cost[0][i]=c?c.sizeCost:missCost);
  for(let i=1;i<ts.length;i++){const dt=ts[i]-ts[i-1];states[i].forEach((c,j)=>{states[i-1].forEach((p,k)=>{let step;if(!c)step=missCost*dt;else if(!p){step=missCost*dt*0.5}else{const v=Math.hypot(c.P[0]-p.P[0],c.P[1]-p.P[1])/dt;if(v>maxSpeed)return;step=v*dt*0.3}if(c)step+=c.sizeCost;
    const total=cost[i-1][k]+step;if(total<cost[i][j]){cost[i][j]=total;from[i][j]=k}})})}
  let j=cost[ts.length-1].indexOf(Math.min(...cost[ts.length-1]));const path=[];for(let i=ts.length-1;i>=0;i--){path.unshift(states[i][j]);j=from[i][j]}
  const out=[];ts.forEach((t,i)=>{const c=path[i];S.Q[t].ball=c?c.P:null;if(c)out.push(`${t}:${c.P} px${c.px}`)});if(S.TR)for(const t of ts)_.recordFrom(S.TR,t);return out},
 // re-link tracks after a kit/role change without re-detecting
 relink(){const tr=_.link(S.AUTO.kits);for(const t of S.AUTO.times)if(S.Q[t]?.ok)_.recordFrom(tr,t);return GK.tracks(3).map(t=>`${t.name} ${t.kit} | ${t.path}`)},
 // joint solve: one camera position C + per-frame (pan,tilt,zoom,roll) over several solved frames.
 // Use it to check whether frames that got different camera positions are really one camera (apply=true rewrites them).
 // With solveK the lens distortion constant is solved too (needs a few WIDE frames with 5+ lines; narrow frames
 // cannot see it): wide shots that fit no better than 6-10 px with a fixed camera position are the symptom.
 async mergeCams(times,C0,apply=false,{solveK=false,band=14}={}){const sm={},q0={},nl={};for(const t of times){const pr=_.projOf(t);if(!pr||!S.Q[t]?.ok)continue;const fits=await _.observe(t,pr,band);const g=[],o=[];for(const x of samples(fits,pr)){o.push(x);g.push(Object.keys(fits).find(n=>fits[n]===x[2]))}for(const x of _.observeCurves(pr,band)){o.push(x);g.push('CURVE')}for(const x of _.observePosts(pr,20,40)){o.push(x);g.push('POST')}sm[t]={o,g};nl[t]=Object.keys(fits).length;q0[t]=S.CAM.frames[t].slice()}
  const ts=Object.keys(sm).map(Number);const K0=S.K||0;let p0=[...C0,K0];for(const t of ts)p0.push(...q0[t]);const withK=p=>{S.K=solveK?p[3]:K0};
  const resid=p=>{withK(p);const C=p.slice(0,3),out=[];ts.forEach((t,i)=>{const pr=_.cam(C,p[4+4*i],p[5+4*i],p[6+4*i],p[7+4*i]);for(const [X,Y,f,Z] of sm[t].o){const [u,w,z]=pr(X,Y,Z||0);out.push(z<=0?500:dist(f,u,w))}});return out};
  const opt={iters:300,step:j=>j<3?1e-3:j===3?1e-3:(j-4)%4===2?1e-3:1e-6};let r=lm(p0,resid,opt),dropped=[];
  // same rule as fitQ, per frame: a group far from the joint fit while that frame's other groups agree is a wrong match
  for(let pass=0;pass<6;pass++){const res=resid(r.p);let i=0,worst=null;for(const t of ts){const abs={};for(const gname of sm[t].g){(abs[gname]=abs[gname]||[]).push(Math.abs(res[i++]))}const mean=Object.fromEntries(Object.entries(abs).map(([n,a])=>[n,a.reduce((s,x)=>s+x,0)/a.length]));
    const vals=Object.values(mean).sort((a,b)=>a-b),ref=vals.slice(0,3).reduce((s,x)=>s+x,0)/Math.min(3,vals.length);for(const [n,m] of Object.entries(mean))if(n!=='POST'&&m>8&&m>3*ref&&vals.length>3&&(!worst||m>worst.m))worst={t,n,m}}
   if(!worst)break;const f=sm[worst.t];const keep=f.g.map(n=>n!==worst.n);f.o=f.o.filter((x,k)=>keep[k]);f.g=f.g.filter((x,k)=>keep[k]);if(f.g[0]!=='CURVE'&&f.g[0]!=='POST'&&!f.g.includes(worst.n))nl[worst.t]--;dropped.push(`${worst.t}:${worst.n}(${worst.m.toFixed(0)}px)`);r=lm(r.p,resid,opt)}
  withK(r.p);const C=r.p.slice(0,3),K=S.K,per={},qs={};ts.forEach((t,i)=>{const q=r.p.slice(4+4*i,8+4*i);qs[t]=q;const pr=_.cam(C,...q);const res=sm[t].o.map(([X,Y,f,Z])=>{const [u,w]=pr(X,Y,Z||0);return dist(f,u,w)});per[t]=+Math.sqrt(res.reduce((s,x)=>s+x*x,0)/res.length).toFixed(2)});
  if(apply){S.CAMS=[C];for(const t of ts){S.CI[t]=0;S.CAM.frames[t]=qs[t];await _.img(t);const cov=_.maskScore(_.mask(),_.cam(C,...qs[t]));S.Q[t]={...S.Q[t],ci:0,rms:per[t],lines:nl[t],cov:+cov.toFixed(2),zoom:Math.round(qs[t][2]),roll:+(qs[t][3]*180/Math.PI).toFixed(1),grade:per[t]<3&&nl[t]>=4&&cov>=0.38?'A':per[t]<4.5&&nl[t]>=3&&cov>=0.33?'B':'C'}}}else S.K=K0;
  return {C:C.map(x=>+x.toFixed(2)),K:+K.toFixed(4),rms:+r.rms.toFixed(2),per,n:ts.length,dropped}},
 // the two goal posts in a frame without any calibration: white upright columns (bright, unsaturated, 60+ px tall),
 // the pair whose heights and spacing look like a goal. Returns [{x,len,bottom},{x,len,bottom}] far post first
 // (higher base) or null.
 async findPosts(t){await _.img(t);const d=S.D;const cols=[];for(let x=20;x<W-20;x+=1){let best=0,run=0,end=0;for(let y=250;y<900;y++){const i=(y*W+x)*4;const br=d[i]>150&&d[i+1]>150&&d[i+2]>140&&Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])<50;if(br){run++;if(run>best){best=run;end=y}}else run=0}if(best>=40)cols.push({x,len:best,bottom:end})}
  const groups=[];for(const c of cols){const g=groups[groups.length-1];if(g&&c.x-g.x1<=3){g.x1=c.x;g.len=Math.max(g.len,c.len);g.bottom=Math.max(g.bottom,c.bottom)}else groups.push({x0:c.x,x1:c.x,len:c.len,bottom:c.bottom})}
  const posts=groups.filter(g=>g.x1-g.x0>=3&&g.x1-g.x0<=40).map(g=>({x:(g.x0+g.x1)/2,len:g.len,bottom:g.bottom}));let best=null;
  for(let i=0;i<posts.length;i++)for(let j=i+1;j<posts.length;j++){const a=posts[i],b=posts[j],dx=Math.abs(a.x-b.x),r=a.len/b.len;if(dx<60||dx>600||r<0.6||r>1.7)continue;const score=a.len+b.len-Math.abs(a.bottom-b.bottom)*0.5;if(!best||score>best.score)best={pair:[a,b].sort((p,q)=>p.bottom-q.bottom),score}}
  return best?best.pair:null},
 // camera position from ONE frame that shows both posts: C and pan/tilt/zoom/roll solved together from the post
 // bases, the post tops (2.44 m) and every pitch line found near the fit. Ground lines alone cannot tell a far
 // camera with a long lens from a near one with a short lens; the posts can. Adds the camera and calibrates the frame.
 async solveCamPosts(t,C0=[52,80,12],posts){posts=posts||await GK.findPosts(t);if(!posts)return 'no goal posts found in this frame';const gx=S.attacks==='right'?105:0,[far,near]=posts;
  const pts=[[gx,30.34,0,[far.x,far.bottom]],[gx,37.66,0,[near.x,near.bottom]],[gx,30.34,2.44,[far.x,far.bottom-far.len]],[gx,37.66,2.44,[near.x,near.bottom-near.len]]];await _.img(t);
  let best=null;for(const C of [C0,[88,77,7],[59,73,6],[52,80,12],[35,78,8]]){const [pan,tilt]=aim(C,[gx===105?103:2,34]);let p=[...C,pan,tilt,2500,0.05],fits={},r=null,per={};
   for(let k=0;k<6;k++){const pr=_.cam(p.slice(0,3),...p.slice(3));if(k>0)fits=await _.observe(t,pr,k>1?20:30);
    // lines matched to the wrong edge are dropped as in fitQ (mean residual > 8 px and > 3x the median line)
    const run=()=>{const sm=samples(fits,pr),g=sm.map(x=>Object.keys(fits).find(n=>fits[n]===x[2]));const res=q=>{const P=_.cam(q.slice(0,3),...q.slice(3));const o=[];for(const [X,Y,Z,px] of pts){const [u,w]=P(X,Y,Z);o.push((u-px[0])*2,(w-px[1])*2)}for(const [X,Y,f] of sm){const [u,w]=P(X,Y);o.push(dist(f,u,w))}return o};r=lm(p,res,{iters:300,step:j=>j<3?1e-3:j===5?1e-3:1e-6});
     const rr=res(r.p).slice(8);per={};rr.forEach((x,i)=>(per[g[i]]=per[g[i]]||[]).push(Math.abs(x)));for(const n in per)per[n]=per[n].reduce((s,x)=>s+x,0)/per[n].length};
    run();for(let pass=0;pass<3;pass++){const vals=Object.values(per).sort((a,b)=>a-b);if(vals.length<3)break;const med=vals[vals.length>>1],bad=Object.keys(per).filter(n=>per[n]>8&&per[n]>3*med);if(!bad.length)break;for(const n of bad)delete fits[n];run()}p=r.p}
   const n=Object.keys(fits).length;if(n<2)continue;const score=r.rms-n*1.5;if(!best||score<best.score)best={p,rms:r.rms,lines:Object.keys(fits),score}}
  if(!best)return 'no solution: fewer than two lines next to the posts';const C=best.p.slice(0,3),q=best.p.slice(3);const ci=S.CAMS.push(C)-1;S.CAM.frames[t]=q;S.CI[t]=ci;const cov=_.maskScore(_.mask(),_.cam(C,...q));
  S.Q[t]={t,ok:true,rms:+best.rms.toFixed(2),lines:best.lines.length,cov:+cov.toFixed(2),zoom:Math.round(q[2]),roll:+(q[3]*180/Math.PI).toFixed(1),ci,grade:best.rms<3&&best.lines.length>=4&&cov>=0.38?'A':best.rms<4.5&&best.lines.length>=3&&cov>=0.33?'B':'C'};
  return {camera:ci,C:C.map(x=>+x.toFixed(2)),rms:+best.rms.toFixed(2),lines:best.lines,posts,q:q.map(x=>+x.toFixed(4))}},
 setK(k){S.K=k;return S.K},
 // coarse pass over a clip range: which seconds are the fixed broadcast camera (calibrates) and where it looks
 async scan(opts){if(opts){S.attacks=opts.attacks;const times=[];for(let t=opts.from;t<=opts.to+1e-9;t+=opts.step||1)times.push(+t.toFixed(2));S.SCAN={times,i:0,out:[]}}
  const A=S.SCAN,t0=performance.now();while(A.i<A.times.length&&performance.now()-t0<24000){const t=A.times[A.i];const q=await GK.calib(t,{force:true});
   if(q.ok){const pr=_.projOf(t),c=pr.inv(960,900);A.out.push(`${t}:${q.grade}${q.rms}/${q.lines}L cov${q.cov} z${q.zoom} c${q.ci} roll${q.roll} looks@${Math.round(c[0])},${Math.round(c[1])}`)}else A.out.push(`${t}:-${q.cov!==undefined?' cov'+q.cov:''}`);A.i++}
  return {done:A.i>=A.times.length,next:A.times[A.i]??null,out:A.out}},
 report(){const qs=Object.values(S.Q);const ok=qs.filter(q=>q.ok);const med=a=>a.length?[...a].sort((x,y)=>x-y)[a.length>>1]:null;
  return {frames:qs.length,ok:ok.length,rmsMedian:med(ok.map(q=>q.rms)),linesMedian:med(ok.map(q=>q.lines)),grades:ok.map(q=>q.grade).join(''),ballFrames:ok.filter(q=>q.ball).length,
   perFrame:qs.sort((a,b)=>a.t-b.t).map(q=>q.ok?`${q.t}:${q.grade}${q.rms}/${q.lines}L cov${q.cov} z${q.zoom}${q.ci!==undefined?' c'+q.ci:' H'}${q.global?'*':''} p${q.players}${q.ball?' b':''}`:`${q.t}:lost${q.cov!==undefined?' cov'+q.cov:''}`)}},
 // tracks summary: name, kit, side, frames seen, path
 tracks(min=2){return (S.TR||[]).filter(tr=>Object.keys(tr.pos).length>=min).map(tr=>({name:tr.gk?'gk':tr.name,kit:tr.kit,side:tr.side,n:Object.keys(tr.pos).length,from:+Math.min(...Object.keys(tr.pos)),to:+Math.max(...Object.keys(tr.pos)),path:Object.entries(tr.pos).map(([t,p])=>`${t}:${p[0]},${p[1]}`).join(' ')}))},
 // rename / merge tracks (e.g. GK.rename({A3:'A1'}) joins A3 into A1); drop(['D7'])
 rename(map){for(const tr of S.TR){if(map[tr.name]){const target=S.TR.find(o=>o.name===map[tr.name]);if(target&&target!==tr){Object.assign(target.pos,tr.pos);Object.assign(target.px,tr.px);target.last=Math.max(target.last,tr.last);tr.dead=true}else tr.name=map[tr.name]}}S.TR=S.TR.filter(tr=>!tr.dead);for(const t of Object.keys(S.REC))_.recordFrom(S.TR,+t);return GK.tracks(1).map(t=>t.name)},
 drop(names){S.TR=S.TR.filter(tr=>!names.includes(tr.name));for(const t of Object.keys(S.REC))_.recordFrom(S.TR,+t);return 'ok'},
 // override positions in one frame from pixel coordinates (feet / ball), kept through re-linking
 async mark(t,items,draw=false){const pr=_.projOf(t);if(!pr||!pr.inv)return 'calibrate this frame first';await _.img(t);const rec=S.REC[t]||(S.REC[t]={players:{},ball:null});rec.override=rec.override||{};
  const res=items.map(([name,u,w])=>({name,px:[u,w],P:pr.inv(u,w)}));for(const r of res){if(r.name==='ball')rec.ballOverride=r.P;else rec.override[r.name]=r.P}_.recordFrom(S.TR||[],t);
  if(draw)await _.frame(t,[0,380,W,600],0,(x,P,k)=>{pitch(pr)(x,P);x.font=`bold ${Math.round(8*k)}px sans-serif`;for(const r of res){const [a,b]=P(...r.px);x.strokeStyle='#ff0';x.lineWidth=2;x.beginPath();x.arc(a,b,3*k,0,7);x.stroke();x.fillStyle='rgba(0,0,0,.75)';x.fillRect(a+3*k,b-11*k,92*k,10*k);x.fillStyle='#ff0';x.fillText(r.name+' '+r.P.join(','),a+4*k,b-3*k)}});
  return res.map(r=>r.name+' '+r.P.join(','))},
 // overlay: solved pitch (cyan), detected players (kit colour) and ball (yellow) on the frame
 async check(t,crop=[0,380,W,600]){const pr=_.projOf(t);if(!pr)return 'not calibrated';await _.frame(t,crop,0,(x,P,k)=>{pitch(pr)(x,P);x.font=`bold ${Math.round(8*k)}px sans-serif`;
  for(const tr of (S.TR||[])){const px=tr.px[t];if(!px)continue;const [a,b]=P(...px);x.strokeStyle=tr.kit==='red'?'#f44':tr.kit==='blue'?'#48f':'#fff';x.lineWidth=2;x.beginPath();x.arc(a,b,3*k,0,7);x.stroke();x.fillStyle='rgba(0,0,0,.7)';x.fillRect(a+3*k,b-11*k,34*k,10*k);x.fillStyle='#fff';x.fillText(tr.gk?'gk':tr.name,a+4*k,b-3*k)}
  const b=S.REC[t]?.ball;if(b){const [u,w]=pr(b[0],b[1]),[a,c]=P(u,w);x.strokeStyle='#ff0';x.beginPath();x.arc(a,c,4*k,0,7);x.stroke()}});return 'drawn'},
 async detect(t){const d=await _.detectRaw(t);return d.map(o=>`${o.kit} px ${o.px.join(',')} -> ${o.P?o.P.join(','):'?'}`)},
 clear(){document.querySelectorAll('#__ov').forEach(e=>e.remove());return 'cleared'},
 export(){const records={};for(const [t,r] of Object.entries(S.REC))records[t]={players:r.players,ball:r.ball};const quality={};for(const [t,q] of Object.entries(S.Q))if(q.ok)quality[t]={rms:q.rms,lines:q.lines,grade:q.grade};
  return JSON.stringify({camera:{cameras:S.CAMS,K:S.K||0,frames:Object.fromEntries(Object.entries(S.CAM.frames).filter(([t])=>S.Q[t]?.ok).map(([t,q])=>[t,{ci:S.CI[t],q}])),homographies:Object.fromEntries(Object.entries(S.H).filter(([t])=>S.Q[t]?.ok&&S.Q[t].byH))},records,quality,tracks:(S.TR||[]).map(tr=>({name:tr.gk?'gk':tr.name,kit:tr.kit,side:tr.side,gk:!!tr.gk})),video:location.href})},
 _};
Object.assign(_,{img,frame,sleep,seek,put,tick,observe,observeCurves,observePosts,CURVES,ALL,fitLine,samples,refineH,cam,homog,fw,lm,pitch,projOf,dist,grass,mask,maskScore,globalFit,fitQ,detectRaw,ballFind,link,hough,aim,peak,recordFrom,atGoal,S});
window.GK=GK;return 'GK toolkit v2 ready'})();
