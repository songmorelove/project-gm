// Goal-replay measuring toolkit. Paste into the YouTube watch page (browser console / agent JS tool) of an
// official highlight video. It never downloads the video: it reads the frames the player is showing.
// All pitch coordinates are metres on a 105 x 68 pitch, x = 0 / 105 goal lines, y = 0 far touchline, 68 near.
// Workflow (see README.md):
//   GK.init()                                  pause, mute, 1080p
//   GK.show(t,crop)                            frame with a pixel grid (read pixel positions)
//   GK.seed(t,[[[X,Y],[u,v]],...])             4+ pitch points of one frame -> first homography
//   GK.track([t...])                           follow the camera to other frames (line fitting)
//   GK.solveCamera([t...])                     one camera position + pan/tilt/zoom per frame
//   GK.extend([t...])                          more frames with the camera position fixed
//   GK.check(t,crop)                           draw the solved pitch over the frame (must match the white lines)
//   GK.detect(t,{kits})                        candidate players (kit colour) and their pitch positions
//   GK.mark(t,[[name,u,v],...],crop)           measure named feet / 'ball' and keep them
//   GK.export()                                JSON for scripts/video-replay/build-goal.mjs
(()=>{
const W=1920,HH=1080,S={H:{},CAM:{C:null,frames:{}},REC:{},D:null,T:null};
const v=()=>document.querySelector('video');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const seek=t=>new Promise(r=>{const el=v();if(Math.abs(el.currentTime-t)<0.005){setTimeout(r,80);return}let done=false;const fin=()=>{if(!done){done=true;setTimeout(r,120)}};
 el.addEventListener('seeked',()=>{el.requestVideoFrameCallback?(el.requestVideoFrameCallback(fin),setTimeout(fin,1500)):setTimeout(fin,600)},{once:true});el.currentTime=t});
async function img(t){await seek(t);const c=document.createElement('canvas');c.width=W;c.height=HH;const x=c.getContext('2d');x.drawImage(v(),0,0);S.D=x.getImageData(0,0,W,HH).data;S.T=t}
const lum=(X,Y)=>{X=Math.round(X);Y=Math.round(Y);if(X<0||Y<0||X>=W||Y>=HH)return 0;const i=(Y*W+X)*4,d=S.D;return d[i]*.3+d[i+1]*.59+d[i+2]*.11};
const grass=(X,Y)=>{const i=(Y*W+X)*4,d=S.D;return d[i+1]>d[i]+8&&d[i+1]>d[i+2]+4&&!(d[i]>160&&d[i+2]>160)};
async function put(c){document.querySelectorAll('#__ov').forEach(e=>e.remove());const o=document.createElement('img');o.id='__ov';
 o.style.cssText='position:fixed;left:0;top:0;width:100vw;height:100vh;object-fit:contain;object-position:top;z-index:2147483647;background:#000';
 o.src=await new Promise(r=>c.toBlob(b=>r(URL.createObjectURL(b)),'image/jpeg',0.9));document.body.appendChild(o);
 await Promise.race([o.decode().catch(()=>{}),sleep(3000)]);scrollBy(0,1);scrollBy(0,-1);await sleep(300)}
async function frame(t,[sx,sy,sw,sh]=[0,0,W,HH],step=100,draw){await seek(t);const k=W/sw,c=document.createElement('canvas');c.width=W;c.height=Math.round(sh*k);const x=c.getContext('2d');
 x.drawImage(v(),sx,sy,sw,sh,0,0,c.width,c.height);x.strokeStyle='rgba(255,255,0,.4)';x.fillStyle='#ff0';x.font=`bold ${Math.round(14*Math.min(k,2.5))}px sans-serif`;
 if(step)for(let g=Math.ceil(sx/step)*step;g<sx+sw;g+=step){const X=(g-sx)*k;x.beginPath();x.moveTo(X,0);x.lineTo(X,c.height);x.stroke();x.fillText(g,X+2,16*Math.min(k,2.5))}
 if(step)for(let g=Math.ceil(sy/step)*step;g<sy+sh;g+=step){const Y=(g-sy)*k;x.beginPath();x.moveTo(0,Y);x.lineTo(c.width,Y);x.stroke();x.fillText(g,2,Y-2)}
 if(draw)draw(x,(px,py)=>[(px-sx)*k,(py-sy)*k],k);x.fillStyle='#000';x.fillRect(c.width-120,c.height-34,120,34);x.fillStyle='#ff0';x.fillText('t='+t,c.width-114,c.height-10);await put(c)}
// ---- maths
function solve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];
 for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c]/M[c][c];for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}return M.map((r,i)=>r[n]/r[i])}
function lm(p,res,{iters=100,step=j=>1e-6*(Math.abs(p[j])+1)}={}){const n=p.length;let cur=res(p),E=cur.reduce((s,x)=>s+x*x,0),lam=1e-2;
 for(let it=0;it<iters;it++){const J=[];for(let j=0;j<n;j++){const d=step(j),q=p.slice();q[j]+=d;const r=res(q);J.push(r.map((x,i)=>(x-cur[i])/d))}
  const A=[...Array(n)].map((_,a)=>[...Array(n)].map((_,b)=>J[a].reduce((s,x,i)=>s+x*J[b][i],0))),g=J.map(c=>c.reduce((s,x,i)=>s+x*cur[i],0));let ok=false;
  for(let tr=0;tr<12;tr++){const B=A.map((r,i)=>r.map((x,j)=>x+(i===j?lam*(A[i][i]+1e-12):0)));const dl=solve(B,g.map(x=>-x)),q=p.map((x,i)=>x+dl[i]),r=res(q),En=r.reduce((s,x)=>s+x*x,0);
   if(En<E){p=q;cur=r;E=En;lam/=3;ok=true;break}lam*=4}if(!ok)break}return {p,rms:Math.sqrt(E/Math.max(1,cur.length)),n:cur.length}}
function homog(pairs){const A=[],b=[];for(const [[X,Y],[u,w]] of pairs){A.push([X,Y,1,0,0,0,-u*X,-u*Y]);b.push(u);A.push([0,0,0,X,Y,1,-w*X,-w*Y]);b.push(w)}
 const AT=A[0].map((_,j)=>A.map(r=>r[j]));return [...solve(AT.map(r=>AT.map(c=>r.reduce((s,x,i)=>s+x*c[i],0))),AT.map(r=>r.reduce((s,x,i)=>s+x*b[i],0))),1]}
const fw=(H,X,Y)=>{const w=H[6]*X+H[7]*Y+1;return [(H[0]*X+H[1]*Y+H[2])/w,(H[3]*X+H[4]*Y+H[5])/w,1]};
const shiftH=(H,dx,dy)=>[H[0]+dx*H[6],H[1]+dx*H[7],H[2]+dx,H[3]+dy*H[6],H[4]+dy*H[7],H[5]+dy,H[6],H[7],1];
function cam(C,pan,tilt,f){const F=[Math.sin(pan)*Math.cos(tilt),-Math.cos(pan)*Math.cos(tilt),-Math.sin(tilt)],R=[Math.cos(pan),Math.sin(pan),0],U=[F[1]*R[2]-F[2]*R[1],F[2]*R[0]-F[0]*R[2],F[0]*R[1]-F[1]*R[0]];
 const fwd=(X,Y,Z=0)=>{const d=[X-C[0],Y-C[1],Z-C[2]],z=d[0]*F[0]+d[1]*F[1]+d[2]*F[2];return [960+f*(d[0]*R[0]+d[1]*R[1]+d[2]*R[2])/z,540-f*(d[0]*U[0]+d[1]*U[1]+d[2]*U[2])/z,z]};
 fwd.inv=(u,w,Z=0)=>{const a=(u-960)/f,b=-(w-540)/f,ray=[0,1,2].map(i=>F[i]+a*R[i]+b*U[i]),s=(Z-C[2])/ray[2];return [+(C[0]+s*ray[0]).toFixed(2),+(C[1]+s*ray[1]).toFixed(2)]};return fwd}
const aim=(C,P)=>[Math.atan2(P[0]-C[0],-(P[1]-C[1])),Math.atan2(C[2],Math.hypot(P[0]-C[0],P[1]-C[1]))];
// ---- pitch lines (only the left half is listed; mirrored for the right goal)
const L={GL:[[0,0],[0,68]],L18:[[16.5,13.85],[16.5,54.15]],S54:[[0,54.15],[16.5,54.15]],S14:[[0,13.85],[16.5,13.85]],L6:[[5.5,24.85],[5.5,43.15]],S43:[[0,43.15],[5.5,43.15]],S25:[[0,24.85],[5.5,24.85]],TF:[[0,0],[52.5,0]],TN:[[0,68],[52.5,68]],HW:[[52.5,0],[52.5,68]]};
let DEFS={};const setSide=side=>{S.side=side;DEFS={};for(const [k,[a,b]] of Object.entries(L)){DEFS[k]=side==='right'?[[105-a[0],a[1]],[105-b[0],b[1]]]:[a,b]}};setSide('left');
const tls=pts=>{const mx=pts.reduce((s,p)=>s+p[0],0)/pts.length,my=pts.reduce((s,p)=>s+p[1],0)/pts.length;let a=0,b=0,c=0;for(const [x,y] of pts){a+=(x-mx)**2;b+=(y-my)**2;c+=(x-mx)*(y-my)}
 const ang=0.5*Math.atan2(2*c,a-b),dir=[Math.cos(ang),Math.sin(ang)];return {c:[mx,my],dir,res:pts.map(([x,y])=>Math.abs((x-mx)*-dir[1]+(y-my)*dir[0]))}};
function fitLine(p1,p2,band=20,step=6){const dx=p2[0]-p1[0],dy=p2[1]-p1[1],Ln=Math.hypot(dx,dy),ux=dx/Ln,uy=dy/Ln,nx=-uy,ny=ux;let pts=[];
 for(let s=0;s<=Ln;s+=step){const cx=p1[0]+ux*s,cy=p1[1]+uy*s;let best=0,bo=null;for(let o=-band;o<=band;o+=0.5){const X=cx+nx*o,Y=cy+ny*o,sc=lum(X,Y)-(lum(X+nx*4,Y+ny*4)+lum(X-nx*4,Y-ny*4))/2;if(sc>best){best=sc;bo=[X,Y]}}if(best>18)pts.push(bo)}
 if(pts.length<5)return null;for(let it=0;it<4;it++){const m=tls(pts),med=[...m.res].sort((a,b)=>a-b)[m.res.length>>1],k=pts.filter((p,i)=>m.res[i]<Math.max(2.5,med*2));if(k.length<5)break;pts=k}
 const m=tls(pts),ss=pts.map(q=>(q[0]-m.c[0])*m.dir[0]+(q[1]-m.c[1])*m.dir[1]);return {c:m.c,dir:m.dir,n:pts.length,rms:Math.sqrt(m.res.reduce((s,r)=>s+r*r,0)/m.res.length),s0:Math.min(...ss),s1:Math.max(...ss),pts}}
// observe the lines near where a projection says they are
async function observe(t,proj,band=24,top=440){await img(t);const fits={};for(const [k,[a,b]] of Object.entries(DEFS)){const pts=[];for(let i=0;i<=60;i++){const X=a[0]+(b[0]-a[0])*i/60,Y=a[1]+(b[1]-a[1])*i/60,[u,w,z]=proj(X,Y);if(z>0&&u>=5&&u<W-5&&w>=top&&w<HH-5)pts.push([u,w])}
 if(pts.length<8)continue;const f=fitLine(pts[0],pts[pts.length-1],band);if(f&&f.n>=8&&f.rms<2.5)fits[k]=f}return fits}
const samples=(fits,proj)=>{const out=[];for(const [k,f] of Object.entries(fits)){const [a,b]=DEFS[k];for(let j=0;j<=30;j++){const X=a[0]+(b[0]-a[0])*j/30,Y=a[1]+(b[1]-a[1])*j/30,[u,w,z]=proj(X,Y),s=(u-f.c[0])*f.dir[0]+(w-f.c[1])*f.dir[1];if(z>0&&s>=f.s0&&s<=f.s1)out.push([X,Y,f])}}return out};
const dist=(f,u,w)=>(u-f.c[0])*-f.dir[1]+(w-f.c[1])*f.dir[0];
function refineH(H0,fits){const sm=samples(fits,(X,Y)=>fw(H0,X,Y));if(sm.length<8)return null;const r=lm(H0.slice(0,8),h=>{const H=[...h,1];return sm.map(([X,Y,f])=>{const [u,w]=fw(H,X,Y);return dist(f,u,w)})});return {H:[...r.p,1],rms:r.rms,lines:Object.keys(fits)}}
// ---- drawing
function pitch(proj){return (x,P)=>{x.strokeStyle='#0ff';x.lineWidth=2;const seg=(a,b,n=40)=>{x.beginPath();let st=false;for(let i=0;i<=n;i++){const X=a[0]+(b[0]-a[0])*i/n,Y=a[1]+(b[1]-a[1])*i/n,[u,w,z]=proj(X,Y);if(z<=0)continue;const q=P(u,w);st?x.lineTo(...q):x.moveTo(...q);st=true}x.stroke()};
 for(const [a,b] of Object.values(L)){seg(a,b);seg([105-a[0],a[1]],[105-b[0],b[1]])}const arc=(cx,a0,a1)=>{x.beginPath();for(let a=a0;a<=a1;a+=3){const r=a*Math.PI/180,[u,w]=proj(cx+9.15*Math.cos(r),34+9.15*Math.sin(r)),q=P(u,w);a===a0?x.moveTo(...q):x.lineTo(...q)}x.stroke()};
 arc(11,-53,53);arc(94,127,233);arc(52.5,0,360);x.strokeStyle='#f0f';for(const g of [0,105])for(const y of [30.34,37.66]){const [a,b]=proj(g,y,0),[c,d]=proj(g,y,2.44);x.beginPath();x.moveTo(...P(a,b));x.lineTo(...P(c,d));x.stroke()}}}
const projOf=t=>S.CAM.frames[t]?cam(S.CAM.C,...S.CAM.frames[t]):S.H[t]?(X,Y)=>fw(S.H[t],X,Y):null;
// ---- public API
const GK={S,
 async init(){const p=document.getElementById('movie_player');p.pauseVideo();p.mute();try{p.setPlaybackQualityRange('hd1080','hd1080')}catch{}await sleep(1500);return {w:v().videoWidth,duration:v().duration}},
 async show(t,crop,step=50){await frame(t,crop,step);return 'shown'},
 side(s){setSide(s);return s},
 async seed(t,pairs){const H=homog(pairs);await img(t);const fits=await observe(t,(X,Y)=>fw(H,X,Y),26);const r=refineH(H,fits);S.H[t]=r?r.H:H;return {lines:r?r.lines:[],rms:r&&+r.rms.toFixed(2)}},
 async track(times,shifts=[0,-40,40,-80,80,-130,130]){const out={};let prev=Object.keys(S.H).map(Number).sort((a,b)=>Math.abs(a-times[0])-Math.abs(b-times[0]))[0];
  for(const t of times){let best=null;for(const dx of shifts){const H0=shiftH(S.H[prev],dx,0),fits=await observe(t,(X,Y)=>fw(H0,X,Y),24);if(Object.keys(fits).length<3)continue;const r=refineH(H0,fits);if(!r)continue;
    const a=fw(r.H,11,34),b=fw(H0,11,34),score=r.rms+Math.hypot(a[0]-b[0],a[1]-b[1])/20-Object.keys(fits).length*0.3;if(!best||score<best.score)best={...r,score,dx}}
   if(!best){out[t]='lost';continue}S.H[t]=best.H;prev=t;out[t]={lines:best.lines.join(','),rms:+best.rms.toFixed(2)}}return out},
 async solveCamera(times,C0=[52,100,15]){const obs={};for(const t of times){obs[t]=await observe(t,(X,Y)=>fw(S.H[t],X,Y),14)}
  const sm={};for(const t of times)sm[t]=samples(obs[t],(X,Y)=>fw(S.H[t],X,Y));
  const p0=[...C0];for(const t of times){const H=S.H[t],a=fw(H,11,34);p0.push(...aim(C0,[11,34]),2500)}
  const r=lm(p0,p=>{const C=p.slice(0,3),out=[];times.forEach((t,i)=>{const pr=cam(C,p[3+3*i],p[4+3*i],p[5+3*i]);for(const [X,Y,f] of sm[t]){const [u,w,z]=pr(X,Y);out.push(z<=0?500:dist(f,u,w))}});return out},{iters:300});
  S.CAM.C=r.p.slice(0,3);times.forEach((t,i)=>S.CAM.frames[t]=r.p.slice(3+3*i,6+3*i));return {C:S.CAM.C.map(x=>+x.toFixed(2)),rms:+r.rms.toFixed(2),zoom:times.map((t,i)=>Math.round(r.p[5+3*i]))}},
 async extend(times){const out={};for(const t of times){const near=Object.keys(S.CAM.frames).map(Number).sort((a,b)=>Math.abs(a-t)-Math.abs(b-t))[0];let best=null;
  for(const [dp,df] of [[0,0],[-0.03,0],[0.03,0],[-0.03,100],[0.03,100],[-0.06,150],[0.06,150],[0,-100]]){let q=S.CAM.frames[near].slice();q[0]+=dp;q[2]+=df;for(let k=0;k<2;k++){const pr=cam(S.CAM.C,...q),fits=await observe(t,pr,24),sm=samples(fits,pr);if(sm.length<8)break;
     const r=lm(q,p=>{const P=cam(S.CAM.C,...p);return sm.map(([X,Y,f])=>{const [u,w]=P(X,Y);return dist(f,u,w)})},{step:j=>j<2?1e-6:1e-3});q=r.p;const nl=Object.keys(fits).length;if(k===1&&nl>=2&&(!best||r.rms-nl*1.5<best.score))best={q,rms:r.rms,lines:Object.keys(fits),score:r.rms-nl*1.5}}}
  if(!best){out[t]='lost';continue}S.CAM.frames[t]=best.q;out[t]={lines:best.lines.join(','),rms:+best.rms.toFixed(2)}}return out},
 async check(t,crop=[0,380,W,600]){const pr=projOf(t);if(!pr)return 'not calibrated';await frame(t,crop,0,pitch(pr));return 'drawn'},
 // candidate players by kit colour: kits = {home:'red'|'blue'|'white'|..., away:...}; returns foot pixels and pitch positions
 async detect(t,top=430){await img(t);const pr=projOf(t);const cls=(r,g,b)=>b>r+40&&b>g+12?'blue':r>g+40&&r>b+25?'red':(r>150&&g>150&&b<95&&r-b>80)?'yellow':(r>190&&g>190&&b>190)?'white':(r<45&&g<45&&b<55)?'black':null;
  const step=2,Wd=W/step,Hd=HH/step,lab=new Int32Array(Wd*Hd).fill(-1),c=new Array(Wd*Hd);for(let y=top/step|0;y<Hd;y++)for(let x=0;x<Wd;x++){const i=((y*step)*W+x*step)*4,d=S.D;c[y*Wd+x]=grass(x*step,y*step)?null:cls(d[i],d[i+1],d[i+2])}
  const out=[];let id=0;for(let s=0;s<c.length;s++){if(!c[s]||lab[s]>=0||c[s]==='white')continue;const k=c[s],st=[s];lab[s]=id;let n=0,x0=1e9,x1=0,y0=1e9,y1=0,sx=0;
   while(st.length){const p=st.pop();n++;const x=p%Wd,y=(p-x)/Wd;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);sx+=x;for(const q of [p-1,p+1,p-Wd,p+Wd,p-2*Wd,p+2*Wd])if(q>=0&&q<c.length&&lab[q]<0&&c[q]===k){lab[q]=id;st.push(q)}}id++;
   if(n<10)continue;// feet: lowest non-grass pixel below the shirt blob, within 40 px
   const cx=Math.round(sx/n)*step;let fy=y1*step;for(let y=y1*step;y<Math.min(HH,y1*step+90);y++){let any=false;for(let x=cx-8;x<=cx+8;x++)if(x>=0&&x<W&&!grass(x,y)){any=true;break}if(any)fy=y;else if(y-fy>6)break}
   out.push({kit:k,px:[cx,fy],size:n,P:pr?(pr.inv?pr.inv(cx,fy):null):null})}
  // keep shirt-sized blobs standing on the pitch; merge a shirt with its shorts/socks of the same kit
  const on=out.filter(o=>o.size>=20&&o.size<2500&&(o.kit!=='black'||o.size>=60)&&(!o.P||(o.P[0]>-1&&o.P[0]<106&&o.P[1]>-1&&o.P[1]<69))).sort((a,b)=>b.size-a.size),kept=[];
  for(const o of on){if(kept.some(k=>k.kit===o.kit&&Math.abs(k.px[0]-o.px[0])<22&&Math.abs(k.px[1]-o.px[1])<40))continue;kept.push(o)}
  return kept.sort((a,b)=>a.px[0]-b.px[0]).map(o=>`${o.kit} px ${o.px.join(',')} -> ${o.P?o.P.join(','):'?'}`)},
 async mark(t,items,crop=[0,380,W,600]){const pr=projOf(t);if(!pr||!pr.inv)return 'solve the camera for this frame first';await img(t);
  const res=items.map(([name,u,w])=>({name,px:[u,w],P:pr.inv(u,w)}));S.REC[t]={players:Object.fromEntries(res.filter(r=>r.name!=='ball').map(r=>[r.name,r.P])),ball:res.find(r=>r.name==='ball')?.P??null};
  await frame(t,crop,0,(x,P,k)=>{pitch(pr)(x,P);x.font=`bold ${Math.round(8*k)}px sans-serif`;for(const r of res){const [a,b]=P(...r.px);x.strokeStyle='#ff0';x.lineWidth=2;x.beginPath();x.arc(a,b,3*k,0,7);x.stroke();
   x.fillStyle='rgba(0,0,0,.75)';x.fillRect(a+3*k,b-11*k,92*k,10*k);x.fillStyle='#ff0';x.fillText(r.name+' '+r.P.map(v=>v.toFixed(1)).join(','),a+4*k,b-3*k)}});return res.map(r=>r.name+' '+r.P.join(','))},
 clear(){document.querySelectorAll('#__ov').forEach(e=>e.remove());return 'cleared'},
 export(){return JSON.stringify({camera:S.CAM,records:S.REC,video:location.href})},
 // internals, so a session can patch one function without re-pasting the toolkit
 _:{img,frame,observe,fitLine,samples,refineH,cam,homog,fw,lm,pitch,projOf,setSide,dist,grass}};
window.GK=GK;return 'GK toolkit ready'})();
