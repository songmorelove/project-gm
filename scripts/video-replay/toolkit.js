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
// CAMS: fixed camera positions seen in this match (a broadcast usually has 2-3); frames[t] = [pan,tilt,zoom,roll], CI[t] = camera index
const S={H:{},CAMS:[],CAM:{frames:{}},CI:{},REC:{},Q:{},DET:{},TR:null,AUTO:null,D:null,T:null,M:null,MT:null,side:'left'};
const v=()=>document.querySelector('video');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const seek=t=>new Promise(r=>{const el=v();if(Math.abs(el.currentTime-t)<0.005){setTimeout(r,80);return}let done=false;const fin=()=>{if(!done){done=true;setTimeout(r,120)}};
 el.addEventListener('seeked',()=>{el.requestVideoFrameCallback?(el.requestVideoFrameCallback(fin),setTimeout(fin,1500)):setTimeout(fin,600)},{once:true});el.currentTime=t});
async function img(t){if(S.T===t&&S.D)return;await seek(t);const c=document.createElement('canvas');c.width=W;c.height=HH;const x=c.getContext('2d');x.drawImage(v(),0,0);S.D=x.getImageData(0,0,W,HH).data;S.T=t;S.M=null}
const lum=(X,Y)=>{X=Math.round(X);Y=Math.round(Y);if(X<0||Y<0||X>=W||Y>=HH)return 0;const i=(Y*W+X)*4,d=S.D;return d[i]*.3+d[i+1]*.59+d[i+2]*.11};
const grass=(X,Y)=>{if(X<0||Y<0||X>=W||Y>=HH)return false;const i=(Y*W+X)*4,d=S.D;return d[i+1]>d[i]+8&&d[i+1]>d[i+2]+4&&!(d[i]>160&&d[i+2]>160)};
// ---- white-line mask at half resolution (a pixel brighter than both sides 6 px away, next to grass)
function mask(){if(S.M&&S.MT===S.T)return S.M;const Wd=W>>1,Hd=HH>>1,m=new Uint8Array(Wd*Hd);
 for(let y=200;y<Hd-4;y++)for(let x=6;x<Wd-6;x++){const X=x*2,Y=y*2,l=lum(X,Y);if(l<110)continue;
  // a white line pixel: brighter than both sides across it, with grass on BOTH sides (boards and hedges have one side only)
  // a line is brighter than BOTH sides (a mowing-stripe edge is brighter than one side only)
  const h=l-Math.max(lum(X-7,Y),lum(X+7,Y)),vv=l-Math.max(lum(X,Y-7),lum(X,Y+7));if((h>18&&grass(X-8,Y)&&grass(X+8,Y))||(vv>18&&grass(X,Y-8)&&grass(X,Y+8)))m[y*Wd+x]=1}
 S.M=m;S.MT=S.T;return m}
const hit=(m,u,w)=>{const x=Math.round(u/2),y=Math.round(w/2),Wd=W>>1;if(x<1||y<1||x>=Wd-1||y>=(HH>>1)-1)return 0;const i=y*Wd+x;return m[i]||m[i-1]||m[i+1]||m[i-Wd]||m[i+Wd]?1:0};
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
 const fwd=(X,Y,Z=0)=>{const d=[X-C[0],Y-C[1],Z-C[2]],z=d[0]*F[0]+d[1]*F[1]+d[2]*F[2];return [960+f*(d[0]*R[0]+d[1]*R[1]+d[2]*R[2])/z,540-f*(d[0]*U[0]+d[1]*U[1]+d[2]*U[2])/z,z]};
 fwd.inv=(u,w,Z=0)=>{const a=(u-960)/f,b=-(w-540)/f,ray=[0,1,2].map(i=>F[i]+a*R[i]+b*U[i]),s=(Z-C[2])/ray[2];return [+(C[0]+s*ray[0]).toFixed(2),+(C[1]+s*ray[1]).toFixed(2)]};fwd.q=[pan,tilt,f,roll];fwd.C=C;return fwd}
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
  const [X2,Y2]=pts[(i+1)%pts.length],[u2,w2]=proj(X2,Y2),[X0,Y0]=pts[(i+pts.length-1)%pts.length],[u0,w0]=proj(X0,Y0);const tx=u2-u0,ty=w2-w0,L=Math.hypot(tx,ty)||1,dir=[tx/L,ty/L];const pk=peak(u,w,-dir[1],dir[0],band);if(pk)found.push([X,Y,{c:pk,dir}])}
  if(found.length>=6)out.push(...found)}return out}
const tls=pts=>{const mx=pts.reduce((s,p)=>s+p[0],0)/pts.length,my=pts.reduce((s,p)=>s+p[1],0)/pts.length;let a=0,b=0,c=0;for(const [x,y] of pts){a+=(x-mx)**2;b+=(y-my)**2;c+=(x-mx)*(y-my)}
 const ang=0.5*Math.atan2(2*c,a-b),dir=[Math.cos(ang),Math.sin(ang)];return {c:[mx,my],dir,res:pts.map(([x,y])=>Math.abs((x-mx)*-dir[1]+(y-my)*dir[0]))}};
function fitLine(p1,p2,band=20,step=6){const dx=p2[0]-p1[0],dy=p2[1]-p1[1],Ln=Math.hypot(dx,dy),ux=dx/Ln,uy=dy/Ln,nx=-uy,ny=ux;let pts=[];
 for(let s=0;s<=Ln;s+=step){const cx=p1[0]+ux*s,cy=p1[1]+uy*s;let best=0,bo=null;for(let o=-band;o<=band;o+=0.5){const X=cx+nx*o,Y=cy+ny*o,sc=lum(X,Y)-Math.max(lum(X+nx*5,Y+ny*5),lum(X-nx*5,Y-ny*5));if(sc>best){best=sc;bo=[X,Y]}}if(best>15)pts.push(bo)}
 if(pts.length<5)return null;for(let it=0;it<4;it++){const m=tls(pts),med=[...m.res].sort((a,b)=>a-b)[m.res.length>>1],k=pts.filter((p,i)=>m.res[i]<Math.max(2.5,med*2));if(k.length<5)break;pts=k}
 const m=tls(pts),ss=pts.map(q=>(q[0]-m.c[0])*m.dir[0]+(q[1]-m.c[1])*m.dir[1]);return {c:m.c,dir:m.dir,n:pts.length,rms:Math.sqrt(m.res.reduce((s,r)=>s+r*r,0)/m.res.length),s0:Math.min(...ss),s1:Math.max(...ss),pts}}
// lines observed near where a projection says they are
async function observe(t,proj,band=24,top=440,defs=ALL){await img(t);const fits={};for(const [k,[a,b]] of Object.entries(defs)){const pts=[];for(let i=0;i<=60;i++){const X=a[0]+(b[0]-a[0])*i/60,Y=a[1]+(b[1]-a[1])*i/60,[u,w,z]=proj(X,Y);if(z>0&&u>=5&&u<W-5&&w>=top&&w<HH-5)pts.push([u,w])}
 if(pts.length<8)continue;const f=fitLine(pts[0],pts[pts.length-1],band);if(f&&f.n>=8&&f.rms<2.5)fits[k]=f}return fits}
const samples=(fits,proj)=>{const out=[];for(const [k,f] of Object.entries(fits)){const [a,b]=ALL[k];for(let j=0;j<=30;j++){const X=a[0]+(b[0]-a[0])*j/30,Y=a[1]+(b[1]-a[1])*j/30,[u,w,z]=proj(X,Y),s=(u-f.c[0])*f.dir[0]+(w-f.c[1])*f.dir[1];if(z>0&&s>=f.s0&&s<=f.s1)out.push([X,Y,f])}}return out};
const dist=(f,u,w)=>(u-f.c[0])*-f.dir[1]+(w-f.c[1])*f.dir[0];
function refineH(H0,fits){const sm=samples(fits,(X,Y)=>fw(H0,X,Y));if(sm.length<8)return null;const r=lm(H0.slice(0,8),h=>{const H=[...h,1];return sm.map(([X,Y,f])=>{const [u,w]=fw(H,X,Y);return dist(f,u,w)})});return {H:[...r.p,1],rms:r.rms,lines:Object.keys(fits)}}
// fit pan/tilt/zoom of one frame with the camera position fixed, starting from q0
async function fitQ(t,q0,ci,band=24){const C=S.CAMS[ci];let q=q0.length===3?[...q0,0]:q0.slice(),fits=null,sm=null,nc=0;for(let k=0;k<3;k++){const pr=cam(C,...q);fits=await observe(t,pr,band);const cs=observeCurves(pr,band);nc=cs.length;sm=[...samples(fits,pr),...cs];if(sm.length<8)return null;
 const r=lm(q,p=>{const P=cam(C,...p);return sm.map(([X,Y,f])=>{const [u,w]=P(X,Y);return dist(f,u,w)})},{step:j=>j===2?1e-3:1e-6});q=r.p;if(q[2]<800||q[2]>9000||q[1]<0.02||q[1]>0.6||Math.abs(q[3])>0.15)return null;if(k===2)return {q,ci,rms:r.rms,lines:[...Object.keys(fits),...(nc>=12?['CURVE']:[])],n:sm.length}}}
// coarse score of a projection against the line mask: fraction of visible pitch-line samples that land on white
function maskScore(m,pr){let vis=0,on=0;for(const [a,b] of Object.values(ALL)){for(let j=0;j<=24;j++){const X=a[0]+(b[0]-a[0])*j/24,Y=a[1]+(b[1]-a[1])*j/24,[u,w,z]=pr(X,Y);if(z<=0||u<4||u>=W-4||w<420||w>=HH-4)continue;vis++;on+=hit(m,u,w)}}
 for(const pts of Object.values(CURVES))for(const [X,Y] of pts){const [u,w,z]=pr(X,Y);if(z<=0||u<4||u>=W-4||w<420||w>=HH-4)continue;vis++;on+=hit(m,u,w)}
 return vis<30?0:on/vis*Math.min(1,vis/120)}
// global search for one frame: aim points over the pitch × zoom levels, then LM on the best few
async function globalFit(t){await img(t);const m=mask();let best=null;
 for(let ci=0;ci<S.CAMS.length;ci++){const C=S.CAMS[ci],cands=[];
  for(let x=0;x<=105;x+=3.5)for(let y=4;y<=64;y+=6)for(const f of [1100,1500,2000,2700,3600,4800,6400]){const [pan,tilt]=aim(C,[x,y]),pr=cam(C,pan,tilt,f),sc=maskScore(m,pr);if(sc>0.08)cands.push({q:[pan,tilt,f,0],sc})}
  // refine the best few from EACH half of the pitch: a left-goal view and its right-goal mirror score alike coarsely
  cands.sort((a,b)=>b.sc-a.sc);const top=[],cnt={L:0,R:0};for(const c of cands){const h=c.q[0]<0?'L':'R';if(cnt[h]>=4)continue;if(top.some(o=>Math.abs(o.q[0]-c.q[0])<0.04&&Math.abs(o.q[1]-c.q[1])<0.04&&Math.abs(o.q[2]/c.q[2]-1)<0.3))continue;top.push(c);cnt[h]++;if(top.length>=8)break}
  // coverage = share of the projected pitch lines that land on white pixels: a wrong fit on stripes scores low
  for(const c of top){const r=await fitQ(t,c.q,ci,26);if(!r||r.lines.length<2)continue;const cov=maskScore(m,cam(C,...r.q)),score=r.rms-r.lines.length*1.5-cov*12;if(!best||score<best.score)best={...r,score,cov,coarse:c.sc}}}
 return best}
// straight lines in the frame (Hough on the line mask), for seeding a frame without known camera parameters
async function hough(t,top=430,n=14){await img(t);const m=mask(),Wd=W>>1,Hd=HH>>1,NT=180,R=Math.ceil(Math.hypot(Wd,Hd)),acc=new Int32Array(NT*(2*R+1)),cs=[],sn=[];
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
const projOf=t=>S.CAM.frames[t]&&S.CAMS[S.CI[t]]?cam(S.CAMS[S.CI[t]],...S.CAM.frames[t]):S.H[t]?(X,Y)=>fw(S.H[t],X,Y):null;
// ---- players and ball
const cls=(r,g,b)=>b>r+40&&b>g+12?'blue':r>g+40&&r>b+25?'red':(r>150&&g>150&&b<95&&r-b>80)?'yellow':(r>190&&g>190&&b>190)?'white':(r<45&&g<45&&b<55)?'black':(g>r+30&&g>b+60&&g>120&&!(g>r+8&&b<r))?'green':(r>150&&g<110&&b>120)?'pink':(r>200&&g>110&&g<170&&b<80)?'orange':null;
async function detectRaw(t,top=430){await img(t);const pr=projOf(t),step=2,Wd=W/step,Hd=HH/step,lab=new Int32Array(Wd*Hd).fill(-1),c=new Array(Wd*Hd);
 for(let y=top/step|0;y<Hd;y++)for(let x=0;x<Wd;x++){const i=((y*step)*W+x*step)*4,d=S.D;c[y*Wd+x]=grass(x*step,y*step)?null:cls(d[i],d[i+1],d[i+2])}
 const out=[];let id=0;for(let s=0;s<c.length;s++){if(!c[s]||lab[s]>=0||c[s]==='white')continue;const k=c[s],st=[s];lab[s]=id;let n=0,x0=1e9,x1=0,y0=1e9,y1=0,sx=0;
  while(st.length){const p=st.pop();n++;const x=p%Wd,y=(p-x)/Wd;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);sx+=x;for(const q of [p-1,p+1,p-Wd,p+Wd,p-2*Wd,p+2*Wd])if(q>=0&&q<c.length&&lab[q]<0&&c[q]===k){lab[q]=id;st.push(q)}}id++;
  if(n<10)continue;const cx=Math.round(sx/n)*step;let fy=y1*step;for(let y=y1*step;y<Math.min(HH,y1*step+90);y++){let any=false;for(let x=cx-8;x<=cx+8;x++)if(x>=0&&x<W&&!grass(x,y)){any=true;break}if(any)fy=y;else if(y-fy>6)break}
  out.push({kit:k,px:[cx,fy],size:n,h:(fy-y0*step),P:pr?pr.inv(cx,fy):null})}
 const on=out.filter(o=>o.size>=20&&o.size<2500&&(o.kit!=='black'||o.size>=60)&&(!o.P||(o.P[0]>-2&&o.P[0]<107&&o.P[1]>-2&&o.P[1]<70))).sort((a,b)=>b.size-a.size),kept=[];
 for(const o of on){if(kept.some(k=>k.kit===o.kit&&Math.abs(k.px[0]-o.px[0])<22&&Math.abs(k.px[1]-o.px[1])<40))continue;kept.push(o)}
 return kept.sort((a,b)=>a.px[0]-b.px[0])}
// ball: a small bright blob on grass that is not on a pitch line
async function ballFind(t,prev,debug=false,det=[]){await img(t);const pr=projOf(t);if(!pr)return null;const inPlayer=(u,w)=>det.some(o=>Math.abs(u-o.px[0])<26&&w<=o.px[1]+6&&w>=o.px[1]-o.h-10);const m=mask(),step=2,Wd=W/step,Hd=HH/step,seen=new Uint8Array(Wd*Hd),cands=[];
 for(let y=215;y<Hd;y++)for(let x=2;x<Wd-2;x++){const i=y*Wd+x;if(seen[i])continue;const X=x*step,Y=y*step,j=(Y*W+X)*4,d=S.D;if(!(d[j]>175&&d[j+1]>175&&d[j+2]>165))continue;
  const st=[i];seen[i]=1;let n=0,sx=0,sy=0,x0=x,x1=x,y0=y,y1=y;while(st.length){const p=st.pop();n++;const px=p%Wd,py=(p-px)/Wd;sx+=px;sy+=py;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);
   for(const q of [p-1,p+1,p-Wd,p+Wd]){if(q<0||q>=Wd*Hd||seen[q])continue;const qx=q%Wd,qy=(q-qx)/Wd,jj=(qy*step*W+qx*step)*4;if(d[jj]>175&&d[jj+1]>175&&d[jj+2]>165){seen[q]=1;st.push(q)}}
   if(n>80)break}
  if(n<2||n>60)continue;const bw=x1-x0+1,bh=y1-y0+1;if(bw>12||bh>12||bw/bh>2.5||bh/bw>2.5)continue;const cx=Math.round(sx/n)*step,cy=Math.round(sy/n)*step;
  if(hit(m,cx,cy)&&n>6)continue;// on a line
  let g=0;for(const [dx,dy] of [[-9,0],[9,0],[0,-9],[0,9],[-7,-7],[7,7],[-7,7],[7,-7]])if(grass(cx+dx,cy+dy))g++;if(g<5)continue;
  if(inPlayer(cx,cy))continue;const P=pr.inv(cx,cy+bh);if(P[0]<-1||P[0]>106||P[1]<-1||P[1]>69)continue;cands.push({px:[cx,cy+bh],P,n,g,round:Math.min(bw,bh)/Math.max(bw,bh)})}
 if(debug)return cands;const good=cands.filter(c=>c.n>=4&&c.round>0.3);if(!good.length)return null;if(prev){good.sort((a,b)=>Math.hypot(a.P[0]-prev[0],a.P[1]-prev[1])-Math.hypot(b.P[0]-prev[0],b.P[1]-prev[1]));const c=good[0];return Math.hypot(c.P[0]-prev[0],c.P[1]-prev[1])<9?c:null}
 return good.length===1?good[0]:null}
// link detections of successive frames into tracks: {name,kit,side,pos:{t:P},last}
function link(kits){const times=Object.keys(S.DET).map(Number).sort((a,b)=>a-b),tracks=[],cnt={};const sideOf=k=>k===kits.attack?'attack':k===kits.defend?'defend':'other';
 for(const t of times){const det=S.DET[t].filter(d=>d.P),used=new Set();const cand=[];for(const d of det)for(const tr of tracks){if(tr.kit!==d.kit)continue;const dt=t-tr.last;if(dt>2.5)continue;const dd=Math.hypot(tr.pos[tr.last][0]-d.P[0],tr.pos[tr.last][1]-d.P[1]);if(dd<2+7*dt)cand.push([dd,d,tr])}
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
 if(gks[0]){gks[0].gk=true;gks[0].side='defend'}
 // renumber per side in order of first appearance
 const n={};for(const tr of kept.sort((a,b)=>Math.min(...Object.keys(a.pos))-Math.min(...Object.keys(b.pos)))){if(tr.gk)continue;const pre=tr.side==='attack'?'A':tr.side==='defend'?'D':tr.kit[0].toUpperCase();n[pre]=(n[pre]||0)+1;tr.name=pre+n[pre]}
 S.TR=kept;return kept}
// ---- drawing (only on request)
async function put(c){document.querySelectorAll('#__ov').forEach(e=>e.remove());const o=document.createElement('img');o.id='__ov';
 o.style.cssText='position:fixed;left:0;top:0;width:100vw;height:100vh;object-fit:contain;object-position:top;z-index:2147483647;background:#000';
 o.src=await new Promise(r=>c.toBlob(b=>r(URL.createObjectURL(b)),'image/jpeg',0.9));document.body.appendChild(o);await Promise.race([o.decode().catch(()=>{}),sleep(3000)]);scrollBy(0,1);scrollBy(0,-1);await sleep(300)}
async function frame(t,[sx,sy,sw,sh]=[0,0,W,HH],step=100,draw){await img(t);const k=W/sw,c=document.createElement('canvas');c.width=W;c.height=Math.round(sh*k);const x=c.getContext('2d');
 x.drawImage(v(),sx,sy,sw,sh,0,0,c.width,c.height);x.strokeStyle='rgba(255,255,0,.4)';x.fillStyle='#ff0';x.font=`bold ${Math.round(14*Math.min(k,2.5))}px sans-serif`;
 if(step)for(let g=Math.ceil(sx/step)*step;g<sx+sw;g+=step){const X=(g-sx)*k;x.beginPath();x.moveTo(X,0);x.lineTo(X,c.height);x.stroke();x.fillText(g,X+2,16*Math.min(k,2.5))}
 if(step)for(let g=Math.ceil(sy/step)*step;g<sy+sh;g+=step){const Y=(g-sy)*k;x.beginPath();x.moveTo(0,Y);x.lineTo(c.width,Y);x.stroke();x.fillText(g,2,Y-2)}
 if(draw)draw(x,(px,py)=>[(px-sx)*k,(py-sy)*k],k);x.fillStyle='#000';x.fillRect(c.width-120,c.height-34,120,34);x.fillStyle='#ff0';x.fillText('t='+t,c.width-114,c.height-10);await put(c)}
function pitch(proj){return (x,P)=>{x.strokeStyle='#0ff';x.lineWidth=2;const seg=(a,b,n=40)=>{x.beginPath();let st=false;for(let i=0;i<=n;i++){const X=a[0]+(b[0]-a[0])*i/n,Y=a[1]+(b[1]-a[1])*i/n,[u,w,z]=proj(X,Y);if(z<=0)continue;const q=P(u,w);st?x.lineTo(...q):x.moveTo(...q);st=true}x.stroke()};
 for(const [a,b] of Object.values(ALL))seg(a,b);const arc=(cx,a0,a1)=>{x.beginPath();for(let a=a0;a<=a1;a+=3){const r=a*Math.PI/180,[u,w]=proj(cx+9.15*Math.cos(r),34+9.15*Math.sin(r)),q=P(u,w);a===a0?x.moveTo(...q):x.lineTo(...q)}x.stroke()};
 arc(11,-53,53);arc(94,127,233);arc(52.5,0,360);x.strokeStyle='#f0f';for(const g of [0,105])for(const y of [30.34,37.66]){const [a,b]=proj(g,y,0),[c,d]=proj(g,y,2.44);x.beginPath();x.moveTo(...P(a,b));x.lineTo(...P(c,d));x.stroke()}}}
// ---- records (what build-goal reads): per frame, named player positions + ball
function recordFrom(tracks,t){const players={};for(const tr of tracks)if(tr.pos[t])players[tr.gk?'gk':tr.name]=tr.pos[t];const old=S.REC[t]||{};S.REC[t]={players:{...players,...(old.override||{})},ball:old.ballOverride??(S.Q[t]?.ball??old.ball??null),override:old.override,ballOverride:old.ballOverride}}
// ---- public API
const GK={S,
 async init(){const p=document.getElementById('movie_player');p.pauseVideo();p.mute();try{p.setPlaybackQualityRange('hd1080','hd1080')}catch{}await sleep(1500);return {w:v().videoWidth,duration:v().duration,url:location.href}},
 // cameras: fixed positions [x,y,height] in pitch metres; a match usually needs 1-3 (one per broadcast camera)
 setCameras(list){S.CAMS=list.map(C=>C.slice());S.CAM.frames={};S.CI={};return S.CAMS},
 addCamera(C){S.CAMS.push(C.slice());return S.CAMS.length-1},
 cameras(){return S.CAMS.map((C,i)=>({i,C:C.map(x=>+x.toFixed(2)),frames:Object.keys(S.CI).filter(t=>S.CI[t]===i).length}))},
 side(s){S.side=s;return s},
 async show(t,crop,step=50){await frame(t,crop,step);return 'shown'},
 // straight lines found in a frame: [{i, from, to, angle, support, len}] (image pixels); name them, then seedLines
 async lines(t){return hough(t)},
 // the Hough lines drawn on the frame with their numbers (to name them for seedLines)
 async showLines(t,crop=[0,300,W,780]){if(!S.HL||S.T!==t)await hough(t);await frame(t,crop,0,(x,P,k)=>{x.lineWidth=3;x.font='bold 28px sans-serif';for(const l of S.HL){x.strokeStyle='#0ff';x.beginPath();x.moveTo(...P(...l.from));x.lineTo(...P(...l.to));x.stroke();const m=P((l.from[0]+l.to[0])/2,(l.from[1]+l.to[1])/2);x.fillStyle='#000';x.fillRect(m[0]-2,m[1]-26,40,30);x.fillStyle='#ff0';x.fillText(l.i,m[0],m[1])}});return 'drawn'},
 // seed a frame from named Hough lines, e.g. GK.seedLines(t,{0:'GL',3:'L18',5:'S14',7:'S54'}): intersections of the
 // named lines give pitch points; needs 4+ intersections of line pairs that also cross on the pitch
 async seedLines(t,roles){await img(t);if(!S.HL||S.T!==t)await hough(t);const named=Object.entries(roles).map(([i,k])=>({k,L:S.HL[+i]}));const pairs=[];
  for(let a=0;a<named.length;a++)for(let b=a+1;b<named.length;b++){const P=pxsect(named[a].k,named[b].k);if(!P||P[0]<-1||P[0]>106||P[1]<-1||P[1]>69)continue;const q=xsect(named[a].L,named[b].L);if(!q||q[0]<-4000||q[0]>W+4000||q[1]<-4000||q[1]>HH+4000)continue;pairs.push([P,q])}
  if(pairs.length<4)return {error:'need 4 intersections',pairs:pairs.length};return {pairs:pairs.map(([P,q])=>`${P.map(v=>+v.toFixed(1))} <- ${q.map(Math.round)}`),...await GK.seed(t,pairs)}},
 // first calibration of a match: 4+ pitch points of one frame -> homography, refined on the lines
 async seed(t,pairs){const H=homog(pairs);await img(t);const fits=await observe(t,(X,Y)=>fw(H,X,Y),26);const r=refineH(H,fits);S.H[t]=r?r.H:H;return {lines:r?r.lines:[],rms:r&&+r.rms.toFixed(2)}},
 async track(times,shifts=[0,-40,40,-80,80,-130,130]){const out={};let prev=Object.keys(S.H).map(Number).sort((a,b)=>Math.abs(a-times[0])-Math.abs(b-times[0]))[0];
  for(const t of times){let best=null;for(const dx of shifts){const H0=[S.H[prev][0]+dx*S.H[prev][6],S.H[prev][1]+dx*S.H[prev][7],S.H[prev][2]+dx,S.H[prev][3],S.H[prev][4],S.H[prev][5],S.H[prev][6],S.H[prev][7],1],fits=await observe(t,(X,Y)=>fw(H0,X,Y),24);if(Object.keys(fits).length<3)continue;const r=refineH(H0,fits);if(!r)continue;
    const a=fw(r.H,11,34),b=fw(H0,11,34),score=r.rms+Math.hypot(a[0]-b[0],a[1]-b[1])/20-Object.keys(fits).length*0.3;if(!best||score<best.score)best={...r,score,dx}}
   if(!best){out[t]='lost';S.Q[t]={t,ok:false};continue}S.H[t]=best.H;prev=t;const n=best.lines.length,g=best.rms<3&&n>=4?'A':best.rms<4.5&&n>=3?'B':'C';S.Q[t]={t,ok:true,rms:+best.rms.toFixed(2),lines:n,zoom:0,grade:g,byH:true};out[t]={lines:best.lines.join(','),rms:+best.rms.toFixed(2),grade:g}}return out},
 // a camera position from one or more frames solved by GK.seed / GK.seedLines (homographies): pan/tilt/zoom/roll per
 // frame plus one C, started from several guesses; the best is added to the camera list. Frames of ONE camera only.
 async solveCam(times,C0s=[[52,80,12],[52,72,6],[70,80,13],[35,80,13],[52,95,20]]){const sm={};for(const t of times){const H=S.H[t];if(!H)continue;const pr=(X,Y)=>fw(H,X,Y);const fits=await observe(t,pr,14);sm[t]=[...samples(fits,pr),...observeCurves(pr,14)]}
  const ts=Object.keys(sm).map(Number);const centre=t=>lm([52,34],p=>{const [u,w]=fw(S.H[t],p[0],p[1]);return [u-960,w-540]},{iters:60,step:()=>1e-3}).p;let best=null;
  for(const C0 of C0s){const p0=[...C0];for(const t of ts){const P0=centre(t),[pan,tilt]=aim(C0,P0);const [u1,w1]=fw(S.H[t],P0[0],P0[1]),[u2,w2]=fw(S.H[t],P0[0]+1,P0[1]);const f=Math.hypot(u2-u1,w2-w1)*Math.hypot(P0[0]-C0[0],P0[1]-C0[1],C0[2]);p0.push(pan,tilt,Math.max(900,Math.min(8000,f)),0)}
   const r=lm(p0,p=>{const C=p.slice(0,3),out=[];ts.forEach((t,i)=>{const pr=cam(C,p[3+4*i],p[4+4*i],p[5+4*i],p[6+4*i]);for(const [X,Y,f] of sm[t]){const [u,w,z]=pr(X,Y);out.push(z<=0?500:dist(f,u,w))}});return out},{iters:300,step:j=>j<3?1e-3:(j-3)%4===2?1e-3:1e-6});
   if(!best||r.rms<best.rms)best={...r,C0}}
  if(!best)return 'no solved frames';const ci=S.CAMS.push(best.p.slice(0,3))-1;ts.forEach((t,i)=>{S.CAM.frames[t]=best.p.slice(3+4*i,7+4*i);S.CI[t]=ci;S.Q[t]={t,ok:true,rms:+best.rms.toFixed(2),lines:4,zoom:Math.round(best.p[5+4*i]),grade:best.rms<3?'A':best.rms<4.5?'B':'C',ci}});
  return {camera:ci,C:S.CAMS[ci].map(x=>+x.toFixed(2)),rms:+best.rms.toFixed(2),roll:ts.map((t,i)=>+(best.p[6+4*i]*180/Math.PI).toFixed(1)),zoom:ts.map((t,i)=>Math.round(best.p[5+4*i]))}},
 // calibrate one frame with the camera position fixed: from a nearby solved frame, else a global search
 async calib(t,{force=false}={}){if(!S.CAMS.length)return 'add a camera first (GK.setCameras / GK.solveCam)';if(S.CAM.frames[t]&&S.Q[t]&&!force)return S.Q[t];const near=Object.keys(S.CAM.frames).map(Number).filter(x=>Math.abs(x-t)<=3&&x!==t&&S.Q[x]?.ok&&S.CI[x]!==undefined).sort((a,b)=>Math.abs(a-t)-Math.abs(b-t))[0];
  await img(t);const m=mask();let best=null;if(near!==undefined){for(const [dp,df] of [[0,0],[-0.03,0],[0.03,0],[-0.03,150],[0.03,150],[0,-200],[-0.06,0],[0.06,0]]){const q=S.CAM.frames[near].slice();q[0]+=dp;q[2]+=df;const r=await fitQ(t,q,S.CI[near]);if(r&&r.lines.length>=2){const cov=maskScore(m,cam(S.CAMS[r.ci],...r.q)),score=r.rms-r.lines.length*1.5-cov*12;if(!best||score<best.score)best={...r,score,cov}}}}
  if(!best||best.rms>5||best.lines.length<3||best.cov<0.33){const g=await globalFit(t);if(g&&(!best||g.score<best.score))best={...g,global:true}}
  // a solution whose lines do not sit on white pixels is rejected whatever its rms (stripes and boards can fit a few lines)
  if(!best||best.cov<0.25){S.Q[t]={t,ok:false,cov:best?+best.cov.toFixed(2):undefined};return S.Q[t]}S.CAM.frames[t]=best.q;S.CI[t]=best.ci;
  S.Q[t]={t,ok:true,rms:+best.rms.toFixed(2),lines:best.lines.length,cov:+best.cov.toFixed(2),zoom:Math.round(best.q[2]),roll:+(best.q[3]*180/Math.PI).toFixed(1),ci:best.ci,global:!!best.global,grade:best.rms<3&&best.lines.length>=4&&best.cov>=0.38?'A':best.rms<4.5&&best.lines.length>=3&&best.cov>=0.33?'B':'C'};return S.Q[t]},
 // the whole job for one goal, in chunks that fit the JS time limit: call until done
 async auto(opts){if(opts){const times=[];for(let t=opts.from;t<=opts.to+1e-9;t+=opts.step||0.4)times.push(+t.toFixed(2));S.AUTO={times,i:0,kits:opts.kits||{attack:'blue',defend:'red'},top:opts.top||430};S.attacks=opts.attacks||'left';S.DET={};S.REC={};for(const t of Object.keys(S.Q))if(!S.Q[t].byH)delete S.Q[t]}
  const A=S.AUTO,t0=performance.now();while(A.i<A.times.length&&performance.now()-t0<24000){const t=A.times[A.i];
   // a frame already solved by GK.seed/GK.track (homography) is used as it is; otherwise the fixed-camera calibration
   const q=S.H[t]&&S.Q[t]?.ok?S.Q[t]:S.H[t]?(S.Q[t]={t,ok:true,rms:0,lines:0,zoom:0,grade:'B',byH:true}):await GK.calib(t);
   if(q.ok){S.DET[t]=await detectRaw(t,A.top);const prevT=A.times.slice(0,A.i).reverse().find(x=>S.Q[x]?.ball);const b=await ballFind(t,prevT!==undefined?S.Q[prevT].ball:null,false,S.DET[t]);q.ball=b?b.P:null;q.players=S.DET[t].length}A.i++}
  const done=A.i>=A.times.length;if(done){const tr=link(A.kits);for(const t of A.times)if(S.Q[t]?.ok)recordFrom(tr,t)}return {done,next:done?null:A.times[A.i],frames:A.i,report:done?GK.report():undefined}},
 // coarse pass over a clip range: which seconds are the fixed broadcast camera (calibrates) and where it looks
 async scan(opts){if(opts){const times=[];for(let t=opts.from;t<=opts.to+1e-9;t+=opts.step||1)times.push(+t.toFixed(2));S.SCAN={times,i:0,out:[]}}
  const A=S.SCAN,t0=performance.now();while(A.i<A.times.length&&performance.now()-t0<24000){const t=A.times[A.i];const q=await GK.calib(t,{force:true});
   if(q.ok){const pr=projOf(t),c=pr.inv(960,900);A.out.push(`${t}:${q.grade}${q.rms}/${q.lines}L cov${q.cov} z${q.zoom} c${q.ci} roll${q.roll} looks@${Math.round(c[0])},${Math.round(c[1])}`)}else A.out.push(`${t}:-${q.cov!==undefined?' cov'+q.cov:''}`);A.i++}
  return {done:A.i>=A.times.length,next:A.times[A.i]??null,out:A.out}},
 report(){const qs=Object.values(S.Q);const ok=qs.filter(q=>q.ok);const med=a=>a.length?[...a].sort((x,y)=>x-y)[a.length>>1]:null;
  return {frames:qs.length,ok:ok.length,rmsMedian:med(ok.map(q=>q.rms)),linesMedian:med(ok.map(q=>q.lines)),grades:ok.map(q=>q.grade).join(''),ballFrames:ok.filter(q=>q.ball).length,
   perFrame:qs.sort((a,b)=>a.t-b.t).map(q=>q.ok?`${q.t}:${q.grade}${q.rms}/${q.lines}L cov${q.cov} z${q.zoom}${q.ci!==undefined?' c'+q.ci:' H'}${q.global?'*':''} p${q.players}${q.ball?' b':''}`:`${q.t}:lost${q.cov!==undefined?' cov'+q.cov:''}`)}},
 // tracks summary: name, kit, side, frames seen, path
 tracks(min=2){return (S.TR||[]).filter(tr=>Object.keys(tr.pos).length>=min).map(tr=>({name:tr.gk?'gk':tr.name,kit:tr.kit,side:tr.side,n:Object.keys(tr.pos).length,from:+Math.min(...Object.keys(tr.pos)),to:+Math.max(...Object.keys(tr.pos)),path:Object.entries(tr.pos).map(([t,p])=>`${t}:${p[0]},${p[1]}`).join(' ')}))},
 // rename / merge tracks (e.g. GK.rename({A3:'A1'}) joins A3 into A1); drop(['D7'])
 rename(map){for(const tr of S.TR){if(map[tr.name]){const target=S.TR.find(o=>o.name===map[tr.name]);if(target&&target!==tr){Object.assign(target.pos,tr.pos);Object.assign(target.px,tr.px);target.last=Math.max(target.last,tr.last);tr.dead=true}else tr.name=map[tr.name]}}S.TR=S.TR.filter(tr=>!tr.dead);for(const t of Object.keys(S.REC))recordFrom(S.TR,+t);return GK.tracks(1).map(t=>t.name)},
 drop(names){S.TR=S.TR.filter(tr=>!names.includes(tr.name));for(const t of Object.keys(S.REC))recordFrom(S.TR,+t);return 'ok'},
 // override positions in one frame from pixel coordinates (feet / ball), kept through re-linking
 async mark(t,items,draw=false){const pr=projOf(t);if(!pr||!pr.inv)return 'calibrate this frame first';await img(t);const rec=S.REC[t]||(S.REC[t]={players:{},ball:null});rec.override=rec.override||{};
  const res=items.map(([name,u,w])=>({name,px:[u,w],P:pr.inv(u,w)}));for(const r of res){if(r.name==='ball')rec.ballOverride=r.P;else rec.override[r.name]=r.P}recordFrom(S.TR||[],t);
  if(draw)await frame(t,[0,380,W,600],0,(x,P,k)=>{pitch(pr)(x,P);x.font=`bold ${Math.round(8*k)}px sans-serif`;for(const r of res){const [a,b]=P(...r.px);x.strokeStyle='#ff0';x.lineWidth=2;x.beginPath();x.arc(a,b,3*k,0,7);x.stroke();x.fillStyle='rgba(0,0,0,.75)';x.fillRect(a+3*k,b-11*k,92*k,10*k);x.fillStyle='#ff0';x.fillText(r.name+' '+r.P.join(','),a+4*k,b-3*k)}});
  return res.map(r=>r.name+' '+r.P.join(','))},
 // overlay: solved pitch (cyan), detected players (kit colour) and ball (yellow) on the frame
 async check(t,crop=[0,380,W,600]){const pr=projOf(t);if(!pr)return 'not calibrated';await frame(t,crop,0,(x,P,k)=>{pitch(pr)(x,P);x.font=`bold ${Math.round(8*k)}px sans-serif`;
  for(const tr of (S.TR||[])){const px=tr.px[t];if(!px)continue;const [a,b]=P(...px);x.strokeStyle=tr.kit==='red'?'#f44':tr.kit==='blue'?'#48f':'#fff';x.lineWidth=2;x.beginPath();x.arc(a,b,3*k,0,7);x.stroke();x.fillStyle='rgba(0,0,0,.7)';x.fillRect(a+3*k,b-11*k,34*k,10*k);x.fillStyle='#fff';x.fillText(tr.gk?'gk':tr.name,a+4*k,b-3*k)}
  const b=S.REC[t]?.ball;if(b){const [u,w]=pr(b[0],b[1]),[a,c]=P(u,w);x.strokeStyle='#ff0';x.beginPath();x.arc(a,c,4*k,0,7);x.stroke()}});return 'drawn'},
 async detect(t){const d=await detectRaw(t);return d.map(o=>`${o.kit} px ${o.px.join(',')} -> ${o.P?o.P.join(','):'?'}`)},
 clear(){document.querySelectorAll('#__ov').forEach(e=>e.remove());return 'cleared'},
 export(){const records={};for(const [t,r] of Object.entries(S.REC))records[t]={players:r.players,ball:r.ball};const quality={};for(const [t,q] of Object.entries(S.Q))if(q.ok)quality[t]={rms:q.rms,lines:q.lines,grade:q.grade};
  return JSON.stringify({camera:{cameras:S.CAMS,frames:Object.fromEntries(Object.entries(S.CAM.frames).filter(([t])=>S.Q[t]?.ok).map(([t,q])=>[t,{ci:S.CI[t],q}])),homographies:Object.fromEntries(Object.entries(S.H).filter(([t])=>S.Q[t]?.ok&&S.Q[t].byH))},records,quality,tracks:(S.TR||[]).map(tr=>({name:tr.gk?'gk':tr.name,kit:tr.kit,side:tr.side,gk:!!tr.gk})),video:location.href})},
 _:{img,frame,observe,observeCurves,CURVES,fitLine,samples,refineH,cam,homog,fw,lm,pitch,projOf,dist,grass,mask,maskScore,globalFit,fitQ,detectRaw,ballFind,link,hough,aim}};
window.GK=GK;return 'GK toolkit v2 ready'})();
