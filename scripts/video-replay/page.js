// Goal-replay toolkit v3 — page part: the YouTube watch page, the video frames, the image work and the commands.
// bundle.mjs puts core.mjs (the maths) in front of this file -> dist/gk3.js. Paste that once per version into the
// watch page; it stores itself, so after a reload one line brings it back:  eval(localStorage.gk3)
// Written for the AI agent driving the browser pane: every command returns a few lines of JSON, pictures only when
// a command says it draws one (then take ONE screenshot of the pane).
//
// A goal, start to end (README.md has the why):
//   GK.goal({id:'g81', from:146, to:153, attacks:'left'})   new or resume; cameras of this video are kept
//   await GK.shots()          cuts + shot types over from..to, draws a sheet (S1, S2 … with times)
//   await GK.cam('S2')        camera of a live wide shot: position (posts + lines) and every 0.3 s frame; call again while done:false
//   await GK.cast(t)          draws frame t with every blob numbered -> GK.cast(t,{3:'A9',7:'gk',…}) names the people in the move
//   await GK.track()          follows the named people through the shot(s); call again while done:false
//   await GK.ball()           draws the ball sheet (candidates numbered per frame) -> GK.ball({147.3:2, 147.6:[u,v], 148:'-'})
//   GK.touch(t,'A9',{air,head}) who touched the ball when (the ball is at his feet then; air = the kick goes up)
//   await GK.check(page,n)    draws names + ball back onto the video frames, n per sheet (gate 2)
//   await GK.roster(page,rows) one crop per named man per frame, columns = names: a swapped man shows at once
//   GK.swap(a,b,from,to) · GK.drop(name,from,to)   fix what the roster shows (kept across GK.track)
//   GK.at(x,y) → frame + pixel of a screenshot point on the last sheet · GK.place(t,name,u,w) a man nobody detected
//   GK.spec({...})            the spec for build-goal.mjs (one copy out of the page)
//   GK.state()                where the goal stands and what to do next
(()=>{
const W=1920,HH=1080,VERSION='4.0.0-a';
const _={};                      // internals, replaceable one at a time while developing: GK._.fitShot = …
const vid=()=>document.querySelector('video'),videoId=()=>new URLSearchParams(location.search).get('v')||location.pathname;
const tick=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>r();c.port2.postMessage(0)});
const sleep=async ms=>{const t0=performance.now();while(performance.now()-t0<ms)await tick()};
const budget=(ms=25000)=>{const t0=performance.now();return ()=>performance.now()-t0<ms};
const r2=x=>Math.round(x*100)/100,r1=x=>Math.round(x*10)/10;
// ---- state: one goal at a time, saved to localStorage after every command -----------------------------------
let S=null;const LIB=()=>{try{return JSON.parse(localStorage.getItem('gk3:cams:'+videoId())||'[]')}catch{return []}};
const saveLib=l=>localStorage.setItem('gk3:cams:'+videoId(),JSON.stringify(l));
const save=()=>{if(S)try{localStorage.setItem('gk3:goal:'+videoId()+':'+S.id,JSON.stringify(S));localStorage.setItem('gk3:last',S.id)}catch(e){S.warn='not saved: '+e.message}};
// ---- video frames ----------------------------------------------------------------------------------------------
// a paused video presents the sought frame after 'seeked'; YouTube resumes playback when the page becomes visible
// again, so every seek pauses first and checks where it landed; the decoder may first show an in-between frame, so
// it waits until two grabs 80 ms apart agree. A hidden page (pane minimised, screen locked) seeks but presents no
// new frame: a frame identical to one at another time is an error, never data. GK.pip() keeps frames coming.
let D=null,T=null,SIG=null,STALE=0,MASK=null,MASKT=null;
const cv=document.createElement('canvas');cv.width=W;cv.height=HH;const cx=cv.getContext('2d',{willReadFrequently:true});
const sig=d=>{let s=0;for(let i=0;i<d.length;i+=4001)s=(s*31+d[i])>>>0;return s};
const grab=()=>{cx.drawImage(vid(),0,0,W,HH);return cx.getImageData(0,0,W,HH).data};
async function seek(t){const el=vid();if(!el.paused){el.pause();try{document.getElementById('movie_player').pauseVideo()}catch{}await sleep(300)}
 if(Math.abs(el.currentTime-t)>0.005){let done=false;el.addEventListener('seeked',()=>{done=true},{once:true});el.currentTime=t;const t0=performance.now();while(!done&&performance.now()-t0<5000)await tick()}
 if(Math.abs(el.currentTime-t)>0.03)throw new Error(`seek to ${t} landed at ${el.currentTime.toFixed(2)}`);
 let a=sig(grab());for(let k=0;k<10;k++){await sleep(80);const b=sig(grab());if(b===a)break;a=b}}
async function img(t){if(T===t&&D)return;await seek(t);const d=grab(),g=sig(d);
 if(D&&T!==null&&Math.abs(T-t)>=0.04&&g===SIG){if(++STALE>=(Math.abs(T-t)>=0.1?1:2))throw new Error(`frame at ${t} is identical to ${T}: the video is not presenting frames (pane hidden? run GK.pip())`)}else STALE=0;
 D=d;SIG=g;T=t;MASK=null}
let lum=(X,Y)=>{X=Math.round(X);Y=Math.round(Y);if(X<0||Y<0||X>=W||Y>=HH)return 0;const i=(Y*W+X)*4;return D[i]*.3+D[i+1]*.59+D[i+2]*.11};
let grass=(X,Y)=>{X=Math.round(X);Y=Math.round(Y);if(X<0||Y<0||X>=W||Y>=HH)return false;const i=(Y*W+X)*4;return D[i+1]>D[i]+8&&D[i+1]>D[i+2]+4&&D[i+1]>45&&!(D[i]>160&&D[i+2]>160)};// very dark green is hair or a shirt in shadow, not grass
// ---- pitch lines in the picture --------------------------------------------------------------------------------
function mask(){if(MASK&&MASKT===T)return MASK;const Wd=W>>1,Hd=HH>>1,m=new Uint8Array(Wd*Hd);
 for(let y=150;y<Hd-4;y++)for(let x=6;x<Wd-6;x++){const X=x*2,Y=y*2,l=lum(X,Y);if(l<110)continue;
  const h=l-Math.max(lum(X-7,Y),lum(X+7,Y)),v=l-Math.max(lum(X,Y-7),lum(X,Y+7));if((h>18&&grass(X-8,Y)&&grass(X+8,Y))||(v>18&&grass(X,Y-8)&&grass(X,Y+8)))m[y*Wd+x]=1}
 MASK=m;MASKT=T;return m}
const hit=(m,u,w)=>{const x=Math.round(u/2),y=Math.round(w/2),Wd=W>>1;if(x<2||y<2||x>=Wd-2||y>=(HH>>1)-2)return 0;const i=y*Wd+x;return m[i]||m[i-1]||m[i+1]||m[i-Wd]||m[i+Wd]||m[i-2]||m[i+2]||m[i-2*Wd]||m[i+2*Wd]?1:0};
function peak(u,w,nx,ny,band){let best=0,bo=null;for(let o=-band;o<=band;o+=0.5){const X=u+nx*o,Y=w+ny*o,sc=lum(X,Y)-Math.max(lum(X+nx*5,Y+ny*5),lum(X-nx*5,Y-ny*5));if(sc>best){best=sc;bo=[X,Y]}}return best>15?bo:null}
const tls=pts=>{const mx=pts.reduce((s,p)=>s+p[0],0)/pts.length,my=pts.reduce((s,p)=>s+p[1],0)/pts.length;let a=0,b=0,c=0;for(const [x,y] of pts){a+=(x-mx)**2;b+=(y-my)**2;c+=(x-mx)*(y-my)}
 const ang=0.5*Math.atan2(2*c,a-b),dir=[Math.cos(ang),Math.sin(ang)];return {c:[mx,my],dir,res:pts.map(([x,y])=>Math.abs((x-mx)*-dir[1]+(y-my)*dir[0]))}};
function fitLine(p1,p2,band=20,step=6){const dx=p2[0]-p1[0],dy=p2[1]-p1[1],Ln=Math.hypot(dx,dy);if(Ln<20)return null;const ux=dx/Ln,uy=dy/Ln,nx=-uy,ny=ux;let pts=[];
 for(let s=0;s<=Ln;s+=step){const p=peak(p1[0]+ux*s,p1[1]+uy*s,nx,ny,band);if(p)pts.push(p)}
 if(pts.length<5)return null;for(let it=0;it<4;it++){const m=tls(pts),med=[...m.res].sort((a,b)=>a-b)[m.res.length>>1],k=pts.filter((p,i)=>m.res[i]<Math.max(2.5,med*2));if(k.length<5)break;pts=k}
 const m=tls(pts),ss=pts.map(q=>(q[0]-m.c[0])*m.dir[0]+(q[1]-m.c[1])*m.dir[1]);return {c:m.c,dir:m.dir,n:pts.length,rms:Math.sqrt(m.res.reduce((s,r)=>s+r*r,0)/m.res.length),s0:Math.min(...ss),s1:Math.max(...ss),pts}}
/** observations (core format) of the current frame near where proj says the pitch is */
function observeAll(proj,{band=24,top=300,posts=true,wide=0}={}){const obs=[];
 for(const [g,[a,b]] of Object.entries(LINES)){const pts=[];for(let i=0;i<=60;i++){const X=a[0]+(b[0]-a[0])*i/60,Y=a[1]+(b[1]-a[1])*i/60,[u,w,z]=proj(X,Y);if(z>0&&u>=5&&u<W-5&&w>=top&&w<HH-5)pts.push([u,w,X,Y])}
  if(pts.length<8)continue;const f=fitLine(pts[0],pts.at(-1),band);if(!f||f.n<8||f.rms>2.5)continue;
  for(const [u,w,X,Y] of pts.filter((_,i)=>i%2===0)){const s=(u-f.c[0])*f.dir[0]+(w-f.c[1])*f.dir[1];if(s>=f.s0&&s<=f.s1)obs.push({g,X,Y,Z:0,c:f.c,dir:f.dir})}}
 for(const [k,pts] of Object.entries(CURVES)){const found=[];for(let i=0;i<pts.length;i++){const [X,Y]=pts[i],[u,w,z]=proj(X,Y);if(z<=0||u<5||u>=W-5||w<top||w>=HH-5)continue;
  const [u2,w2]=proj(...pts[(i+1)%pts.length]),[u0,w0]=proj(...pts[(i+pts.length-1)%pts.length]),L=Math.hypot(u2-u0,w2-w0)||1,dir=[(u2-u0)/L,(w2-w0)/L],p=peak(u,w,-dir[1],dir[0],band);if(p)found.push({g:'CURVE',X,Y,Z:0,c:p,dir})}
  if(found.length>=6)obs.push(...found)}
 if(posts&&S?.attacks)obs.push(...observePosts(proj,20,wide));return obs}
// goal posts of the attacked goal: the white upright near where the projection puts it (searched sideways up to
// `wide` px), its direction, its base pinned as a point (the goal line) and its top (2.44 m) when the white run ends
// between half and 1.6x the predicted height (a net stanchion in line would otherwise pass as a taller post)
function observePosts(proj,band=20,wide=0){const gx=S.attacks==='right'?105:0,out=[];
 for(const y of GOAL.postY){const [u0,w0,z0]=proj(gx,y,0),[u1,w1,z1]=proj(gx,y,GOAL.height);if(z0<=0||z1<=0||w0<150||w0>=HH-10)continue;
  const n=Math.hypot(u1-u0,w1-w0),slope=Math.abs((w1-w0)/n);let best=null;
  for(let o=-wide;o<=wide;o+=wide?3:1){const a=[u0+o,w0],b=[u0+o+2.2*(u1-u0),w0+2.2*(w1-w0)];if(a[0]<10||a[0]>=W-10)continue;const f=fitLine(a,b,band,4);
   if(!f||f.n<6||f.rms>2.5||Math.abs(Math.abs(f.dir[1])-slope)>0.25)continue;const score=f.n-f.rms*2-Math.abs(o)/60;if(!best||score>best.score)best={f,score}}
  if(!best)continue;const f=best.f;for(let k=0;k<=6;k++)out.push({g:'POST',X:gx,Y:y,Z:GOAL.height*k/6,c:f.c,dir:f.dir});
  const low=f.pts.reduce((m,p)=>p[1]>m[1]?p:m,f.pts[0]);out.push({g:'POST',X:gx,Y:y,Z:0,c:low,dir:[1,0]},{g:'POST',X:gx,Y:y,Z:0,c:low,dir:[0,1]});
  const k=(u1-u0)/(w1-w0),white=(X,Y)=>{const i=(Math.round(Y)*W+Math.round(X))*4;return D[i]>150&&D[i+1]>150&&D[i+2]>140&&Math.max(D[i],D[i+1],D[i+2])-Math.min(D[i],D[i+1],D[i+2])<50};
  let len=0;for(let s=0;s<n*1.8;s++){const Y=low[1]-s,X=low[0]-k*s;if(white(X,Y)||white(X+2,Y)||white(X-2,Y))len=s;else if(s-len>4)break}
  const pred=Math.abs(w1-w0);if(len>40&&len>0.5*pred&&len<1.6*pred)out.push({g:'POST',X:gx,Y:y,Z:GOAL.height,c:[low[0]-k*len,low[1]-len],dir:[1,0]})}
 return out}
/** share of the visible pitch lines that land on white pixels: a fit on mowing stripes scores low */
function coverage(proj){const m=_.mask();let vis=0,on=0;
 for(const [a,b] of Object.values(LINES))for(let j=0;j<=24;j++){const X=a[0]+(b[0]-a[0])*j/24,Y=a[1]+(b[1]-a[1])*j/24,[u,w,z]=proj(X,Y);if(z<=0||u<4||u>=W-4||w<320||w>=HH-4)continue;vis++;on+=hit(m,u,w)}
 for(const pts of Object.values(CURVES))for(const [X,Y] of pts){const [u,w,z]=proj(X,Y);if(z<=0||u<4||u>=W-4||w<320||w>=HH-4)continue;vis++;on+=hit(m,u,w)}
 return vis<40?0:on/vis}
/** both white uprights of a goal in the frame (columns of white pixels of similar length), far post first */
function findPosts(){const cols=[];for(let x=20;x<W-20;x++){let best=0,run=0,end=0;for(let y=200;y<950;y++){const i=(y*W+x)*4;
  const br=D[i]>150&&D[i+1]>150&&D[i+2]>140&&Math.max(D[i],D[i+1],D[i+2])-Math.min(D[i],D[i+1],D[i+2])<50;if(br){if(++run>best){best=run;end=y}}else run=0}if(best>=40)cols.push({x,len:best,bottom:end})}
 const groups=[];for(const c of cols){const g=groups.at(-1);if(g&&c.x-g.x1<=3){g.x1=c.x;g.len=Math.max(g.len,c.len);g.bottom=Math.max(g.bottom,c.bottom)}else groups.push({x0:c.x,x1:c.x,len:c.len,bottom:c.bottom})}
 const posts=groups.filter(g=>g.x1-g.x0>=3&&g.x1-g.x0<=40).map(g=>({x:(g.x0+g.x1)/2,len:g.len,bottom:g.bottom}));let best=null;
 for(let i=0;i<posts.length;i++)for(let j=i+1;j<posts.length;j++){const a=posts[i],b=posts[j],dx=Math.abs(a.x-b.x),r=a.len/b.len;if(dx<60||dx>700||r<0.6||r>1.7)continue;
  const score=a.len+b.len-Math.abs(a.bottom-b.bottom)*0.5;if(!best||score>best.score)best={pair:[a,b].sort((p,q)=>p.bottom-q.bottom),score}}
 return best?best.pair:null}
// ---- players and ball candidates ---------------------------------------------------------------------------------
// A player is anything that is not grass, stands inside the pitch (boards, benches and the stand are outside it) and
// is about as tall as a person at that spot (white lines are flat, goal posts are too tall and thin). No shirt-colour
// classes: striped, white or dark kits all count; the team of a blob is decided later from the colours of the people
// named in GK.cast (teamOf). Without a camera the old size rules apply.
/** [{px:[u,w] feet, h, wd, size, rgb (shirt), hm (height in person heights)}]
 *  Every non-grass, non-line pixel below a band over the far touchline counts (white inside the picture of a goal —
 *  posts, bar, net — does not: it would join the keeper and the men around him). Shapes are split where the lowest
 *  pixel of the columns (the feet) jumps; a part is a man when its feet stand inside the pitch and it is about a man's
 *  height there. Height runs from the feet up through the shape, capped at 1.25 men (a head against the boards). */
function blobs(pr=null,top=150){const step=2,Wd=W/step,Hd=HH/step,lab=new Int32Array(Wd*Hd).fill(-1),fg=new Uint8Array(Wd*Hd),lim=new Int16Array(Wd).fill(top/step|0);
 let goalWhite=()=>false;
 if(pr){// per column: the highest row that still looks at the pitch (+2 m), minus 1.4 men for the heads; above
  // that is stand, boards and sky — at the far touchline and behind either goal alike
  const onPitch=(u,w)=>{const {o,d}=pr.ray(u,w);if(!(d[2]<0))return false;const k=-o[2]/d[2],X=o[0]+k*d[0],Y=o[1]+k*d[1];return X>-2&&X<107&&Y>-2&&Y<70};
  for(let x=0;x<Wd;x++){const u=x*step;if(!onPitch(u,(Hd-1)*step)){lim[x]=Hd;continue}let lo=top/step|0,hi=Hd-1;if(onPitch(u,lo*step)){lim[x]=lo;continue}
   while(hi-lo>1){const m=(lo+hi)>>1;if(onPitch(u,m*step))hi=m;else lo=m}const P=pr.inv(u,hi*step),e=Math.abs(hi*step-pr(P[0],P[1],1.8)[1])/step;lim[x]=Math.max(top/step|0,Math.floor(hi-1.4*e))}
  const boxes=[0,105].map(gx=>{const P=[];for(const X of [gx,gx+(gx?2:-2)])for(const Y of GOAL.postY)for(const Z of [0,GOAL.height+0.2])P.push(pr(X,Y,Z));return P.every(p=>p[2]>0)?[Math.min(...P.map(p=>p[0]))-6,Math.max(...P.map(p=>p[0]))+6,Math.min(...P.map(p=>p[1]))-6,Math.max(...P.map(p=>p[1]))+6]:null}).filter(Boolean);
  goalWhite=(u,w)=>{if(!boxes.some(b=>u>=b[0]&&u<=b[1]&&w>=b[2]&&w<=b[3]))return false;const i=(Math.round(w)*W+Math.round(u))*4;return D[i]>140&&D[i+1]>140&&D[i+2]>140&&Math.max(D[i],D[i+1],D[i+2])-Math.min(D[i],D[i+1],D[i+2])<45}}
 // pitch-line pixels (the line mask, same half-resolution grid) are not players: a man standing on a line would
 // otherwise join it into one long shape
 // ...but the line mask also marks the middle of a narrow player (bright, grass 8 px away on both sides): a marked
 // cell is only dropped when its column of non-grass is short (a line), never inside a man-high run
 const lm=_.mask(),ng=new Uint8Array(Wd*Hd);for(let x=0;x<Wd;x++)for(let y=lim[x];y<Hd;y++){const X=x*step,Y=y*step;if(!grass(X,Y)&&!goalWhite(X,Y))ng[y*Wd+x]=1}
 for(let x=0;x<Wd;x++){let y=0;while(y<Hd){if(!ng[y*Wd+x]){y++;continue}let e=y;while(e<Hd&&ng[e*Wd+x])e++;for(let k=y;k<e;k++){const i=k*Wd+x;if(e-y>=6||!(lm[i]||lm[i-1]||lm[i+1]))fg[i]=1}y=e}}
 // players are upright: keep a cell only inside a vertical run of 3+ cells and a horizontal run of 2+ — faint pitch
 // lines the mask missed are 1–2 px thin and would otherwise bridge neighbouring players into one shape. A far
 // player's shin is one cell wide: a one-cell gap in a column is closed first, and a vertical run of 4+ stays
 for(let x=0;x<Wd;x++)for(let y=1;y<Hd-1;y++){const i=y*Wd+x;if(!fg[i]&&fg[i-Wd]&&fg[i+Wd])fg[i]=1}
 {const vr=new Uint8Array(fg.length),hr=new Uint8Array(fg.length);
  for(let x=0;x<Wd;x++){let y=0;while(y<Hd){if(!fg[y*Wd+x]){y++;continue}let e=y;while(e<Hd&&fg[e*Wd+x])e++;for(let k=y;k<e;k++)vr[k*Wd+x]=Math.min(255,e-y);y=e}}
  for(let y=0;y<Hd;y++){let x=0;while(x<Wd){if(!fg[y*Wd+x]){x++;continue}let e=x;while(e<Wd&&fg[y*Wd+e])e++;for(let k=x;k<e;k++)hr[y*Wd+k]=Math.min(255,e-x);x=e}}
  for(let i=0;i<fg.length;i++)if(fg[i]&&(vr[i]<3||hr[i]<2&&vr[i]<4))fg[i]=0}
 const eAt=(x,y)=>{if(!pr)return 40/step;const P=pr.inv(x*step,(y+1)*step);return Math.abs((y+1)*step-pr(P[0],P[1],1.8)[1])/step};
 const out=[];let id=0;
 for(let s0=0;s0<fg.length;s0++){if(!fg[s0]||lab[s0]>=0)continue;const st=[s0],px=[];lab[s0]=id;
  while(st.length){const p=st.pop();px.push(p);const x=p%Wd;for(const q of [p-1,p+1,p-Wd,p+Wd,p-Wd-1,p-Wd+1,p+Wd-1,p+Wd+1]){if(q<0||q>=fg.length||!fg[q]||lab[q]>=0)continue;if(Math.abs(q%Wd-x)>1)continue;lab[q]=id;st.push(q)}}id++;
  if(px.length<12)continue;
  // per column: the lowest run of the shape (feet up), not whatever hangs above it
  const cols=new Map();for(const p of px){const x=p%Wd,y=(p-x)/Wd;(cols.get(x)||cols.set(x,[]).get(x)).push(y)}
  const col=new Map();for(const [x,ys] of cols){ys.sort((a,b)=>b-a);let bot=ys[0],topy=bot;for(const y of ys){if(topy-y<=2)topy=y;else break}col.set(x,{bot,top:topy})}
  const xs=[...col.keys()].sort((a,b)=>a-b),parts=[];let cur=null;
  // a running man's legs are apart: the columns between them end at the shorts. The lowest bottom within a fifth of a
  // man either side is the feet, so the gap between the legs neither splits him nor lifts his feet to his knees
  const sb=new Map();for(const x of xs){const c=col.get(x),r=Math.max(1,Math.round(0.2*eAt(x,c.bot)));let b=c.bot;for(let k=x-r;k<=x+r;k++){const o=col.get(k);if(o&&o.bot>b)b=o.bot}sb.set(x,b)}
  for(const x of xs){const c={...col.get(x),bot:sb.get(x)},e=eAt(x,c.bot);
   if(cur&&x-cur.x1<=1&&Math.abs(c.bot-cur.bot)<0.25*e){cur.x1=x;cur.bot=Math.max(cur.bot,c.bot);cur.top=Math.min(cur.top,c.top)}else{cur={x0:x,x1:x,bot:c.bot,top:c.top};parts.push(cur)}}
  // a part wider than 2.5 men at one depth is not people (the stand behind a goal line, a hoarding): skipped
  const pieces=[];for(const pt of parts){const e=eAt((pt.x0+pt.x1)/2,pt.bot),w=pt.x1-pt.x0+1;if(pr&&w>2.5*e)continue;const k=pr&&w>0.6*e?Math.max(1,Math.round(w/(0.35*e))):1;
   for(let j=0;j<k;j++){const a=pt.x0+Math.floor(j*w/k),b=pt.x0+Math.floor((j+1)*w/k)-1;let tp=1e9,bt=0;for(let x=a;x<=b;x++){const c=col.get(x);if(c){tp=Math.min(tp,c.top);bt=Math.max(bt,c.bot)}}pieces.push({x0:a,x1:b,top:tp,bot:bt})}}
  for(const pc of pieces){const e=eAt((pc.x0+pc.x1)/2,pc.bot);pc.top=Math.max(pc.top,Math.round(pc.bot-1.25*e));
   const h=(pc.bot-pc.top+1)*step,wd=(pc.x1-pc.x0+1)*step,feet=[Math.round((pc.x0+pc.x1)/2)*step,(pc.bot+1)*step];let hm=null;
   if(pr){const P=pr.inv(...feet);if(!(P[0]>-0.5&&P[0]<105.5&&P[1]>-0.5&&P[1]<68.5))continue;/* boards stand right behind the lines in some grounds */hm=h/(e*step);
    if(hm<0.45||hm>1.7||wd/(e*step)>1.5||wd/(e*step)<0.12){_.rej?.push({feet,h,wd,e:r1(e*step)});continue}}// a goal post is person-tall but a sixth as wide
   else if(h<16||wd>h*1.5)continue;
   // the shirt is 1.0–1.7 m above the feet (by the camera, not by the shape's top)
   const s0=Math.max(pc.top,Math.round(pc.bot-0.94*e)),s1=Math.max(s0,Math.round(pc.bot-0.55*e));let R=0,G2=0,B=0,c=0;const hist=new Array(10).fill(0);
   for(let y=s0;y<=s1;y++)for(let x=pc.x0;x<=pc.x1;x++){if(!fg[y*Wd+x])continue;const i=(y*step*W+x*step)*4;R+=D[i];G2+=D[i+1];B+=D[i+2];c++;hist[shirtBin(D[i],D[i+1],D[i+2])]++}
   if(!c)continue;out.push({px:feet,h,wd,size:px.length,rgb:[R/c|0,G2/c|0,B/c|0],f:shirtHist(hist,c),hm:hm&&r2(hm),wr:pr?r2(wd/(e*step)):null})}}
 return out.sort((a,b)=>a.px[0]-b.px[0])}
const rgbDist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
/** shirt colour as a 10-bin histogram: 8 hues (45° each) of the coloured pixels, then light and dark without colour. Floodlights wash a
 *  blue shirt to grey-white and darken a red one, but the hue of what colour is left stays: so the hues share the
 *  histogram in proportion (in full once 30% of the shirt is coloured) and the rest is split light / dark — a white kit
 *  lands in the light bin, a referee's black in the dark one, a red-and-white striped one in bin 0 */
const shirtBin=(r,g,b)=>{const mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(mx<40||(mx-mn)/mx<0.2)return mx<110?9:8;
 let h=mx===r?((g-b)/(mx-mn))%6:mx===g?(b-r)/(mx-mn)+2:(r-g)/(mx-mn)+4;h=(h*60+360)%360;return Math.floor(((h+22.5)%360)/45)};
const shirtHist=(bins,c)=>{const hues=bins.slice(0,8),n=hues.reduce((s,v)=>s+v,0),k=n?Math.min(1,n/c/0.3)/n:0,f=hues.map(v=>v*k),rest=1-f.reduce((s,v)=>s+v,0),l=bins[8]+bins[9];
 return [...f,l?rest*bins[8]/l:rest,l?rest*bins[9]/l:0].map(r2)};
const histDist=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0);
/** team of a detection: the group (attack / defend / gk) whose average shirt histogram (of the named people) is
 *  clearly nearest; null when it is unclear (two about as near, a shirt against a hoarding); 'other' when it is
 *  far from every group (the referee in black, a ball boy) — never matched to anyone */
let teamOf=f=>{if(!f)return null;const groups={};for(const c of Object.values(S.cast)){if(!c.f)continue;const g=c.gk?'gk':c.side;(groups[g]=groups[g]||[]).push(c.f)}
 const d=Object.entries(groups).map(([g,fs])=>[g,histDist(f,fs[0].map((_,i)=>fs.reduce((s,x)=>s+x[i],0)/fs.length))]).sort((a,b)=>a[1]-b[1]);
 if(!d.length)return null;if(d[0][1]>1.6)return 'other';if(d[0][1]>0.9)return null;return d.length===1||d[1][1]-d[0][1]>0.15?d[0][0]:null};
/** small bright round blobs, not on a pitch line, not inside a player: ball candidates [{px:[u,w] bottom, n}]. With
 *  the frame's camera the blob must also have about the size a 22 cm ball has at that spot (specks on thin far
 *  lines and big white patches drop out); best match first. */
function ballCands(players=[],pr=null){const m=_.mask(),step=2,Wd=W/step,Hd=HH/step,seen=new Uint8Array(Wd*Hd),out=[];
 // white: bright, any tint (under floodlights the ball's edge pixels mix with the grass: green-yellow, B well below G)
 const white=j=>D[j]+D[j+1]+D[j+2]>510&&Math.min(D[j],D[j+1],D[j+2])>120;
 // a pitch line runs on past the blob on both sides; a ball (which the line mask also marks: bright with grass left
 // and right) does not
 const lineThrough=(m,u,w)=>[[1,0],[0,1],[1,1],[1,-1]].some(([a,b])=>hit(m,u+a*14,w+b*14)&&hit(m,u-a*14,w-b*14));
 const inPlayer=(u,w)=>players.some(o=>Math.abs(u-o.px[0])<22&&w<=o.px[1]-8&&w>=o.px[1]-o.h-10);
 for(let y=150;y<Hd;y++)for(let x=2;x<Wd-2;x++){const i=y*Wd+x;if(seen[i])continue;const j=(y*step*W+x*step)*4;if(!white(j))continue;
  const st=[i];seen[i]=1;let n=0,sx=0,sy=0,x0=x,x1=x,y0=y,y1=y;while(st.length){const p=st.pop();n++;const px=p%Wd,py=(p-px)/Wd;sx+=px;sy+=py;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);
   for(const q of [p-1,p+1,p-Wd,p+Wd]){if(q<0||q>=Wd*Hd||seen[q])continue;const qx=q%Wd,qy=(q-qx)/Wd,jj=(qy*step*W+qx*step)*4;if(white(jj)){seen[q]=1;st.push(q)}}if(n>80)break}
  if(n<2||n>60)continue;const bw=x1-x0+1,bh=y1-y0+1;if(bw>18||bh>18||bw/bh>2.5||bh/bw>2.5)continue;const u=Math.round(sx/n)*step,w=Math.round(sy/n)*step;
  if(n>6&&lineThrough(m,u,w))continue;if(inPlayer(u,w))continue;let fit=1;
  if(pr){const P=pr.inv(u,w+bh);/* a ball below the stand's edge but not over the pitch is a light in the stand, a sign */if(!(P[0]>-3&&P[0]<108&&P[1]>-3&&P[1]<71))continue;const [,,z]=pr(P[0],P[1],0.11);if(z>0){const r=0.11*pr.q[2]/z,exp=Math.max(1,Math.PI*r*r/4);fit=n/exp;if(fit<0.1||fit>4)continue}}
  out.push({px:[u,w+bh],n,fit:r2(fit)})}
 return out.sort((a,b)=>Math.abs(Math.log(a.fit))-Math.abs(Math.log(b.fit)))}
// ---- drawing: one picture fills the page (screenshot it), cleared by GK.clear() ------------------------------------
async function put(c){document.querySelectorAll('#__ov').forEach(e=>e.remove());const o=document.createElement('img');o.id='__ov';
 o.style.cssText='position:fixed;left:0;top:0;width:100vw;height:100vh;object-fit:contain;object-position:top;z-index:2147483647;background:#000';
 o.src=await new Promise(r=>c.toBlob(b=>r(URL.createObjectURL(b)),'image/jpeg',0.88));document.body.appendChild(o);await Promise.race([o.decode().catch(()=>{}),sleep(3000)]);scrollBy(0,1);scrollBy(0,-1);await sleep(200)}
/** tiles: [{t, crop:[x,y,w,h], draw(ctx, P) — P maps frame pixels to tile pixels, k = scale}], up to 12 */
let LAST=[];/* the tiles of the last sheet drawn, for GK.at */
async function sheet(tiles,title=''){LAST=[];const n=Math.min(12,tiles.length),cols=n<=3?1:n<=4?2:3,/* up to 3 stacked: wide crops stay readable */rows=Math.ceil(n/cols),c=document.createElement('canvas');c.width=W;c.height=HH;const x=c.getContext('2d');
 x.fillStyle='#000';x.fillRect(0,0,W,HH);const cw=W/cols,ch=(HH-40)/rows;x.fillStyle='#fff';x.font='bold 28px sans-serif';x.fillText(title,8,30);
 for(let i=0;i<n;i++){const tl=tiles[i];await _.img(tl.t);const [sx,sy,sw,sh]=tl.crop||[0,0,W,HH],k=Math.min(cw/sw,ch/sh),ox=(i%cols)*cw,oy=40+Math.floor(i/cols)*ch;
  LAST.push({t:tl.t,ox,oy,k,sx,sy,w:cw-4,h:ch-4});x.save();x.beginPath();x.rect(ox,oy,cw-4,ch-4);x.clip();x.drawImage(cv,sx,sy,sw,sh,ox,oy,sw*k,sh*k);const P=(u,w)=>[ox+(u-sx)*k,oy+(w-sy)*k];tl.draw?.(x,P,k);x.restore();
  x.fillStyle='rgba(0,0,0,.75)';x.fillRect(ox,oy,150,34);x.fillStyle='#ff0';x.font='bold 24px sans-serif';x.fillText(tl.label??('t='+tl.t),ox+6,oy+26)}
 await put(c)}
const tag=(x,[a,b],text,col='#ff0',size=22)=>{x.font=`bold ${size}px sans-serif`;const w=x.measureText(text).width;x.fillStyle='rgba(0,0,0,.8)';x.fillRect(a-w/2-4,b-size-6,w+8,size+6);x.fillStyle=col;x.fillText(text,a-w/2,b-8)};
const ring=(x,[a,b],r,col)=>{x.strokeStyle=col;x.lineWidth=3;x.beginPath();x.arc(a,b,r,0,7);x.stroke()};
const drawPitch=(x,P,pr)=>{x.strokeStyle='rgba(0,255,255,.8)';x.lineWidth=2;for(const [a,b] of Object.values(LINES)){x.beginPath();let on=false;
 for(let j=0;j<=40;j++){const X=a[0]+(b[0]-a[0])*j/40,Y=a[1]+(b[1]-a[1])*j/40,[u,w,z]=pr(X,Y);if(z<=0){on=false;continue}const [p,q]=P(u,w);on?x.lineTo(p,q):x.moveTo(p,q);on=true}x.stroke()}};
// ---- shots: cuts, wide or close ---------------------------------------------------------------------------------
// The video plays (muted) from..to and every presented frame is reduced to 32x18 colour cells: a jump between
// consecutive frames far above the shot's normal frame-to-frame change is a cut. Per shot: grass share (wide shots
// are mostly grass). Replays are not guessed — they show on the sheet. Falls back to seeking every 0.1 s when the
// browser has no requestVideoFrameCallback.
async function scanShots(from,to){const el=vid(),sm=document.createElement('canvas');sm.width=32;sm.height=18;const s=sm.getContext('2d',{willReadFrequently:true});const F=[];
 const take=t=>{s.drawImage(el,0,0,32,18);const d=s.getImageData(0,0,32,18).data,g=[];let gr=0;for(let i=0;i<d.length;i+=4){g.push(d[i],d[i+1],d[i+2]);if(d[i+1]>d[i]+8&&d[i+1]>d[i+2]+4)gr++}F.push({t,g,grass:gr/(d.length/4)})};
 if(el.requestVideoFrameCallback){await seek(from);take(from);el.muted=true;await new Promise((res,rej)=>{const cb=(now,md)=>{take(md.mediaTime);if(md.mediaTime>=to||el.ended){el.pause();res()}else el.requestVideoFrameCallback(cb)};el.requestVideoFrameCallback(cb);el.play().catch(rej);setTimeout(()=>{el.pause();res()},(to-from)*1000+8000)})}
 else for(let t=from;t<=to+1e-9;t+=0.1){await seek(+t.toFixed(2));take(+t.toFixed(2))}
 const diff=(a,b)=>a.g.reduce((s,v,i)=>s+Math.abs(v-b.g[i]),0)/a.g.length;for(let i=1;i<F.length;i++)F[i].d=diff(F[i],F[i-1]);
 const shots=[];let cur={a:F[0].t,f:[F[0]]};
 for(let i=1;i<F.length;i++){const prev=cur.f.slice(-10).map(f=>f.d||0).sort((x,y)=>x-y),base=prev.length?prev[prev.length>>1]:2;
  if(F[i].d>Math.max(12,6*base)){cur.b=F[i-1].t;shots.push(cur);cur={a:F[i].t,f:[F[i]]}}else cur.f.push(F[i])}
 cur.b=F.at(-1).t;shots.push(cur);
 return shots.filter(s=>s.b-s.a>=0.25).map((s,i)=>{const grassShare=s.f.reduce((x,f)=>x+f.grass,0)/s.f.length;
  return {id:'S'+(i+1),a:r2(s.a),b:r2(s.b),grass:r2(grassShare),type:grassShare>0.4?'wide':grassShare>0.2?'mid':'close'}})}
// ---- camera per shot ----------------------------------------------------------------------------------------------
const BOX=['GL','L18','S14','S54','L6','S43','S25'];
const atGoal=groups=>{const want=S.attacks==='right'?g=>g==='POST'||(BOX.includes(g.slice(0,-1))&&g.endsWith('r')):g=>g==='POST'||BOX.includes(g);return groups.filter(want).length>=2};
const grade=(r,cov)=>r.rms<3&&r.groups.length>=4&&cov>=0.38?'A':r.rms<4.5&&r.groups.length>=3&&cov>=0.33?'B':'C';
/** fit the current frame from a start pose (3 rounds: observe near the projection, fit, observe again closer) */
function fitHere(C,q0,{band=24,wide=0}={}){let q=q0,r=null;for(let k=0;k<3;k++){const obs=_.observeAll(camera(C,q),{band:k?Math.min(band,20):band,wide:k?Math.min(wide,40):wide});if(obs.length<10)return null;
  const f=fitFrame(obs,C,q);if(!f)return null;r=f;q=f.q}return r}
/** both posts of the attacked goal as found in the current frame, checked against frame pose q: null when they are
 *  not both seen or the pose already puts them within 12 px; else the refit {q,rms,groups,moved} */
function postRefit(C,q){const pr=camera(C,q),gx=S.attacks==='right'?105:0,model=GOAL.postY.map(y=>[pr(gx,y,0),pr(gx,y,GOAL.height)]);
 if(model.some(([a,b])=>a[2]<=0||a[0]<-400||a[0]>=W+400||b[1]<0||a[1]>=HH))return null;const posts=_.findPosts();if(!posts)return null;
 // findPosts gives far post first (higher in the picture); match to the model's posts by height order
 const mp=[...model].sort((m,n)=>m[0][1]-n[0][1]),ys=[...GOAL.postY].sort((a,b)=>pr(gx,a,0)[1]-pr(gx,b,0)[1]);
 /* the posts found must look like the model's posts: spacing within 40% (a drifted frame is off in zoom too), heights within 30%; the refit must then put both on them */const mdx=Math.abs(mp[0][0][0]-mp[1][0][0]),ddx=Math.abs(posts[0].x-posts[1].x);if(Math.abs(ddx-mdx)>.4*mdx)return null;if(posts.some((p,i)=>{const L=mp[i][0][1]-mp[i][1][1];return p.len<.7*L||p.len>1.35*L}))return null;
 const moved=Math.round(Math.max(...posts.map((p,i)=>Math.hypot(p.x-mp[i][0][0],p.bottom-mp[i][0][1]))));if(moved<=12||moved>400)return null;
 const pts=posts.flatMap((p,i)=>[[ys[i],0,[p.x,p.bottom]],[ys[i],GOAL.height,[p.x,p.bottom-p.len]]]).flatMap(([y,Z,c])=>[{g:'POST',X:gx,Y:y,Z,c,dir:[1,0]},{g:'POST',X:gx,Y:y,Z,c,dir:[0,1]}]);
 /* pose from the posts alone first: lines searched around the drifted pose would match the wrong edges again */
 const q1=lm(q.length===3?[...q,0]:q.slice(),p=>residuals(pts,camera(C,p)),{step:j=>j===2?1e-3:1e-6}).p;
 let f=fitFrame([...pts,..._.observeAll(camera(C,q1),{band:16,posts:false})],C,q1);if(!f)return null;
 for(let k=0;k<2;k++){const obs=[...pts,..._.observeAll(camera(C,f.q),{band:20,posts:false})];const g=fitFrame(obs,C,f.q);if(!g)break;f=g}
 const pr2=camera(C,f.q),post=Math.max(...posts.map((p,i)=>{const a=pr2(gx,ys[i],0);return Math.hypot(p.x-a[0],p.bottom-a[1])}));/* 5% of the goal's width: a few px left by an imperfect camera position, against 80+ px of drift */if(post>Math.max(8,.05*ddx)||f.rms>6)return null;
 return {...f,moved}}
/** coarse search when nothing is known about a frame: aim at a grid of pitch points × zooms × rolls, keep the poses
 *  whose lines land on white pixels, refine the best few; the attacked goal must be in the fit when anyGoal is false */
function globalFit(C,{anyGoal=false}={}){_.mask();const cands=[];
 for(let x=0;x<=105;x+=3.5)for(let y=2;y<=66;y+=6)for(const f of [1100,1500,2000,2700,3600,4800,6400])for(const ro of [-0.06,0,0.06]){const q=[...aim(C,[x,y]),f,ro],sc=_.coverage(camera(C,q));if(sc>0.1)cands.push({q,sc})}
 cands.sort((a,b)=>b.sc-a.sc);const top=[];for(const c of cands){if(top.some(o=>Math.abs(o.q[0]-c.q[0])<0.04&&Math.abs(o.q[1]-c.q[1])<0.04&&Math.abs(o.q[2]/c.q[2]-1)<0.3))continue;top.push(c);if(top.length>=8)break}
 let best=null;for(const c of top){const r=_.fitHere(C,c.q,{band:26,wide:200});if(!r||(!anyGoal&&!atGoal(r.groups)))continue;const cov=_.coverage(camera(C,r.q)),score=r.rms-r.groups.length*1.5-cov*12;if(!best||score<best.score)best={...r,cov,score}}
 return best}
/** camera position from frames showing both posts: posts (bases + tops) as point observations + every line found */
function solveFromPosts(t,C0s){const posts=_.findPosts();if(!posts)return null;const gx=S.attacks==='right'?105:0,[far,near]=posts;
 const pp=[[GOAL.postY[0],0,[far.x,far.bottom]],[GOAL.postY[1],0,[near.x,near.bottom]],[GOAL.postY[0],GOAL.height,[far.x,far.bottom-far.len]],[GOAL.postY[1],GOAL.height,[near.x,near.bottom-near.len]]]
  .flatMap(([y,Z,c])=>[{g:'POST',X:gx,Y:y,Z,c,dir:[1,0]},{g:'POST',X:gx,Y:y,Z,c,dir:[0,1]}]);
 let best=null;for(const C0 of C0s){let C=C0,q=[...aim(C0,[gx===105?103:2,34]),2500,0];
  for(let k=0;k<5;k++){const lines=k?_.observeAll(camera(C,q),{band:k>1?20:30,posts:false}):[];const r=solveCameraPosition([{obs:[...pp,...lines],q0:q}],C);C=r.C;q=r.qs[0];
   if(k===4){const f=fitFrame([...pp,...lines],C,q);if(!f)break;const groups=new Set(lines.map(o=>o.g)).size;const score=f.rms-groups*1.5;if(groups>=2&&(!best||score<best.score))best={C,q:f.q,rms:f.rms,groups,score}}}}
 return best}
// ---- commands ------------------------------------------------------------------------------------------------------
const GK={VERSION,_};
GK.pip=()=>{const el=vid();document.addEventListener('click',()=>{el.requestPictureInPicture().catch(()=>{})},{once:true,capture:true});return 'armed: click the page once (browser tool); keep the small video window open'};
GK.goal=(o)=>{const key=id=>'gk3:goal:'+videoId()+':'+id;
 if(typeof o==='string'){const s=localStorage.getItem(key(o));if(!s)return `no goal ${o}`;S=JSON.parse(s);return GK.state()}
 const old=localStorage.getItem(key(o.id));if(old&&!o.reset){S=JSON.parse(old);return GK.state()}
 const el=vid();el.pause();el.muted=true;try{document.getElementById('movie_player').setPlaybackQualityRange('hd1080','hd1080')}catch{}
 S={id:o.id,from:o.from,to:o.to,attacks:o.attacks,step:o.step||0.3,video:location.href,shots:[],cams:LIB(),frames:{},det:{},cast:{},tracks:{},seen:{},touches:[],job:null,log:[]};save();return GK.state()};
GK.state=()=>{if(!S)return 'no goal: GK.goal({id,from,to,attacks})';const fr=Object.values(S.frames),g=fr.map(f=>f.grade).join('');
 const next=!S.shots.length?'await GK.shots()':!fr.length?`await GK.cam('<live wide shot id>')`:!Object.keys(S.cast).length?'await GK.cast(<key frame>)':!Object.keys(S.tracks).length?'await GK.track()':
  !S.touches.length?"GK.touch(t,name,{air})":Object.keys(S.seen).length<fr.length/2?'await GK.ball()':'await GK.check()';
 return {goal:S.id,version:VERSION,shots:S.shots.map(s=>`${s.id} ${s.a}-${s.b} ${s.type}${s.cam!=null?' cam'+s.cam:''}`),cams:S.cams.map(C=>C.map(r1)),frames:fr.length,grades:g,
  cast:Object.keys(S.cast),touches:S.touches.map(x=>`${x.t} ${x.who}${x.air?' air':''}${x.head?' head':''}`),ballSeen:Object.keys(S.seen).length,job:S.job?.kind||null,next,...(S.warn?{warn:S.warn}:{})}};
GK.shots=async(from=S.from,to=S.to)=>{S.shots=await _.scanShots(from,to);save();
 const tiles=S.shots.slice(0,12).map(s=>({t:r2((s.a+s.b)/2),label:`${s.id} ${s.a}-${s.b}`,draw:(x,P,k)=>tag(x,[W*k/2,(HH-60)*k],`${s.type} grass ${s.grass}`,'#fff',30)}));
 await _.sheet(tiles,`shots ${from}-${to}`);return S.shots.map(s=>`${s.id} ${s.a}-${s.b} ${s.type}`)};
// Camera for one live shot. Position: a camera of this video already solved and fitting this shot, else solved here
// from a frame with both posts. Then every frame at the goal's step inside the shot, walking from the best frame in
// 0.1 s steps (never across the shot's ends — a cut changes everything). Resumable: call again while done:false.
GK.cam=async(id,{C0}={})=>{const sh=S.shots.find(s=>s.id===id);if(!sh)return `no shot ${id}`;const left=budget();
 if(!S.job||S.job.kind!=='cam'||S.job.shot!==id){const times=[];for(let t=Math.ceil(sh.a/S.step)*S.step;t<=sh.b+1e-9;t+=S.step)times.push(r2(t));S.job={kind:'cam',shot:id,times,phase:'anchor'}}
 const J=S.job;
 if(J.phase==='anchor'){// anchor frame: try known cameras on a few frames, else solve the position from posts
  for(const t of J.times.filter((_,i)=>i%Math.max(1,J.times.length>>2)===0)){if(!left())break;await _.img(t);
   // every known camera is tried and the best fit wins: a replay camera can pass the bar on a midfield frame too
   let best=null;for(let ci=0;ci<S.cams.length;ci++){const r=_.globalFit(S.cams[ci]);if(r&&r.rms<4&&r.cov>0.33&&(!best||r.rms/r.cov<best.s))best={s:r.rms/r.cov,t,ci,q:r.q}}
   if(best)J.anchor={t:best.t,ci:best.ci,q:best.q};
   if(J.anchor)break;
   const p=_.solveFromPosts(t,[C0||[52,80,12],[88,77,7],[59,73,6],[35,78,8],[52,60,20]]);
   /* a broadcast camera stands off the pitch and above it: a solve on the pitch or below 2 m is a false fit */
   const offPitch=p&&p.C[2]>2&&(p.C[0]<-1||p.C[0]>106||p.C[1]<-1||p.C[1]>69);
   if(p&&p.rms<4&&offPitch){const ci=S.cams.findIndex(C=>Math.hypot(C[0]-p.C[0],C[1]-p.C[1],C[2]-p.C[2])<3);const k=ci>=0?ci:S.cams.push(p.C.map(r2))-1;saveLib(S.cams);J.anchor={t,ci:k,q:p.q};break}}
  if(!J.anchor){save();return left()?{done:true,shot:id,error:'no camera: no known camera fits and no frame with both posts — give C0 or skip this shot'}:{done:false,phase:'anchor'}}
  sh.cam=J.anchor.ci;J.phase='walk';J.dir=1;J.at=J.anchor.t;J.q=J.anchor.q;J.want=new Set();}
 if(J.phase==='walk'){const C=S.cams[J.anchor.ci],want=new Set(J.times);
  // the anchor frame itself is recorded too (the walk starts one step away from it)
  if(J.dir>0&&J.at===J.anchor.t&&!S.frames[J.anchor.t]&&want.has(J.anchor.t)){await _.img(J.anchor.t);const r=_.fitHere(C,J.anchor.q,{band:22});
   if(r){J.anchor.q=r.q;J.q=r.q;const cov=_.coverage(camera(C,r.q));S.frames[J.anchor.t]={ci:J.anchor.ci,q:r.q.map(v=>+v.toFixed(5)),rms:r2(r.rms),groups:r.groups,cov:r2(cov),grade:grade(r,cov),shot:id}}}
  while(left()){const nt=r2(J.at+J.dir*0.1);if(J.dir>0?nt>sh.b+1e-9:nt<sh.a-1e-9){if(J.dir>0){J.dir=-1;J.at=J.anchor.t;J.q=J.anchor.q;continue}J.phase='done';break}
   await _.img(nt);let r=_.fitHere(C,J.q,{band:22});J.at=nt;/* both posts in view pin the pan: a walk that locked onto the wrong lines snaps back here */if(r){const pf=_.postRefit(C,r.q);if(pf){r=pf;J.snaps=(J.snaps||0)+1;if(!J.reanchored)(J.snapAt=J.snapAt||[]).push(nt)}}if(!r){J.miss=(J.miss||0)+1;if(J.miss>5){if(J.dir>0){J.dir=-1;J.at=J.anchor.t;J.q=J.anchor.q;J.miss=0;continue}J.phase='done';break}continue}
   J.miss=0;J.q=r.q;if(want.has(nt)){const cov=_.coverage(camera(C,r.q));S.frames[nt]={ci:J.anchor.ci,q:r.q.map(v=>+v.toFixed(5)),rms:r2(r.rms),groups:r.groups,cov:r2(cov),grade:grade(r,cov),shot:id}}}}
 // Posts check: a walk can lock onto the wrong lines and drift sideways (11′: 120 px off with five "good" line groups).
 // Wherever both posts of the attacked goal are found in the picture, the frame must put them there; if it is more
 // than 12 px off it is refitted with the posts as fixed points, then the lines are observed again around that fit.
 if(J.phase==='done'&&!J.postsChecked){J.postsChecked=true;const ci=J.anchor.ci,C=S.cams[ci];J.postFix=J.postFix||[];
  for(const t of J.times){if(J.postDone?.includes(t))continue;if(!left()){J.postsChecked=false;save();return {done:false,phase:'posts'}}(J.postDone=J.postDone||[]).push(t);const f=S.frames[t];if(!f||f.ci!==ci)continue;await _.img(t);const r=_.postRefit(C,f.q);if(r){const cov=_.coverage(camera(C,r.q));S.frames[t]={...f,q:r.q.map(v=>+v.toFixed(5)),rms:r2(r.rms),groups:r.groups,cov:r2(cov),grade:grade(r,cov),postFixed:r.moved};J.postFix.push(`${t}:${r.moved}px`)}}
  // a frame the posts corrected means the walk had drifted: walk the whole shot again from the best corrected frame
  const fixedAt=[...J.postFix.map(x=>+x.split(':')[0]),...(J.snapAt||[]).filter(t=>S.frames[t])];if(fixedAt.length&&!J.reanchored){/* the earliest corrected frame: walking back from it repairs the frames before it */const best=Math.min(...fixedAt);J.reanchored=best;J.anchor={t:best,ci,q:S.frames[best].q};const keep=S.frames[best];for(const t of J.times)delete S.frames[t];S.frames[best]=keep;J.phase='walk';J.dir=1;J.at=best;J.q=keep.q;J.miss=0;J.postsChecked=false;J.postDone=[];J.postFix=[];J.refined=0;save();return {done:false,phase:'walk',reanchored:best}}}
 // Refine: one frame's position solve can be metres off (the first 26′ camera was 25 m off; a test clip's 10 m) and
 // every frame then fits "well" with the wrong lens. Several frames of the shot, each with its own pan and zoom,
 // solved together pin the position; if it moves, walk the shot again with the corrected camera (twice at most).
 if(J.phase==='done'&&(J.refined||0)<2){const ci=J.anchor.ci,all=J.times.filter(t=>S.frames[t]&&S.frames[t].ci===ci),good=all.filter(t=>S.frames[t].grade!=='C'),ts=good.length>=6?good:all;/* grade C frames would pull the position */
  if(ts.length>=3){const pick=[...new Set([0,1,2,3,4,5].map(k=>ts[Math.round(k*(ts.length-1)/5)]))],fr=[];
   for(const t of pick){await _.img(t);const q=S.frames[t].q,obs=_.observeAll(camera(S.cams[ci],q),{band:20,wide:40});if(obs.length>=10)fr.push({obs,q0:q,t})}
   if(fr.length>=3){const r=solveCameraPosition(fr,S.cams[ci]),moved=Math.hypot(...r.C.map((v,i)=>v-S.cams[ci][i]));J.refined=(J.refined||0)+1;
    J.log=(J.log||[]).concat(`refine ${J.refined}: moved ${r1(moved)} m rms ${r2(r.rms)}`);
    if(moved>0.3&&r.rms<5){/* a poor joint solve (rms ≥ 5 px) is the wrong camera, never a correction */S.cams[ci]=r.C.map(r2);saveLib(S.cams);
     // frames of OTHER shots fitted with this camera's old position are now stale: refit them in place
     for(const [t,f] of Object.entries(S.frames)){if(f.ci!==ci||f.shot===id)continue;await _.img(+t);const rr=_.fitHere(S.cams[ci],f.q,{band:20});
      if(rr){const cov=_.coverage(camera(S.cams[ci],rr.q));S.frames[t]={...f,q:rr.q.map(v=>+v.toFixed(5)),rms:r2(rr.rms),groups:rr.groups,cov:r2(cov),grade:grade(rr,cov)}}else S.frames[t]={...f,grade:'C'}}const k=fr.findIndex(f=>f.t===J.anchor.t);J.anchor.q=k>=0?r.qs[k]:r.qs[0];if(k<0)J.anchor.t=fr[0].t;
     for(const t of J.times)delete S.frames[t];J.phase='walk';J.dir=1;J.at=J.anchor.t;J.q=J.anchor.q;J.miss=0;J.postsChecked=false;J.postDone=[];J.postFix=[];save();return {done:false,phase:'walk',refined:J.log}}}}}
 if(J.phase!=='done'){save();return {done:false,phase:J.phase,at:J.at}}
 // a zoom that jumps against both neighbours is a wrong fit however small its error
 const ts=J.times.filter(t=>S.frames[t]);for(let i=1;i<ts.length-1;i++){const z=S.frames[ts[i]].q[2],a=S.frames[ts[i-1]].q[2],b=S.frames[ts[i+1]].q[2];if(Math.abs(z/a-1)>0.2&&Math.abs(z/b-1)>0.2)S.frames[ts[i]].grade='C'}
 S.job=null;save();const fr=J.times.map(t=>S.frames[t]);
 return {done:true,shot:id,camera:S.cams[sh.cam].map(r1),refined:J.log,postFix:J.postFix,reanchored:J.reanchored,snaps:J.snaps,frames:`${fr.filter(Boolean).length}/${J.times.length}`,grades:fr.map(f=>f?f.grade:'-').join(''),missing:J.times.filter(t=>!S.frames[t])}};
const projAt=t=>{const f=S.frames[t];return f?camera(S.cams[f.ci],f.q):null};
const ftimes=()=>Object.keys(S.frames).map(Number).sort((a,b)=>a-b);
/** detections of frame t, cached: [{n, kit, px, h, P}] */
async function detect(t){if(S.det[t])return S.det[t];await _.img(t);const pr=projAt(t);const d=_.blobs(pr).map((b,i)=>({n:i+1,rgb:b.rgb,f:b.f,px:b.px,h:b.h,wr:b.wr,P:pr?pr.inv(...b.px).map(r2):null}))
 .filter(b=>!b.P||(b.P[0]>-3&&b.P[0]<108&&b.P[1]>-3&&b.P[1]<71));d.forEach((b,i)=>b.n=i+1);S.det[t]=d;return d}
// The people in the move. First call draws frame t with every blob numbered; second call names them:
// GK.cast(t,{3:'A9',7:'gk',2:'Da'}) — A* attack, D* defend, gk the keeper; digits after A/D ARE the shirt number
// (A9 = #9: only when readable or the official scorer), otherwise letters (Acr, Da, Db). Unnamed blobs are ignored from then on (referees, the bench…).
// A name given again on another frame adds a key (the roster showed him lost there); GK.uncast(name) removes a name.
GK.cast=async(t,names)=>{if(!S.frames[t]){const ks=Object.keys(S.frames).map(Number);return `no camera at ${t}: use a frame of the walk, nearest ${ks.sort((a,b)=>Math.abs(a-t)-Math.abs(b-t))[0]}`}
 const d=await _.detect(t);
 if(!names){await _.sheet([{t,label:'cast '+t,draw:(x,P)=>{for(const b of d){const [a,c]=P(...b.px);ring(x,[a,c],10,'#ff0');tag(x,[a,c-b.h-4],String(b.n),'#ff0',26)}}}]);
  return d.map(b=>`${b.n} ${b.P?b.P.join(','):'?'}`)}
 for(const [n,name] of Object.entries(names)){const b=d.find(x=>x.n===+n);if(!b)return `no blob ${n}`;const side=name==='gk'||name[0]==='D'?'defend':'attack',no=/^[AD](\d+)$/.exec(name)?.[1];
  const old=S.cast[name];if(old&&old.t!==t){/* named again on another frame: a key the tracker restarts from */
   old.keys=(old.keys||[{t:old.t,P:old.P}]).filter(k=>k.t!==t).concat({t,P:b.P,f:b.f}).sort((a,c)=>a.t-c.t);continue}
  if(!b.P)return `blob ${n} has no pitch point (off the pitch?) — GK.place(${t},'${name}',u,w) instead`;
  S.cast[name]={t,P:b.P,rgb:b.rgb,f:b.f,side,no:no?+no:null,gk:name==='gk'}}
 S.tracks={};save();return Object.entries(S.cast).map(([k,c])=>`${k} ${c.side}${c.no?' #'+c.no:''} ${c.P.join(',')}${c.keys?' keys '+c.keys.map(x=>x.t).join(','):''}`)};
GK.uncast=name=>{delete S.cast[name];delete S.tracks[name];save();return Object.keys(S.cast)};
// follow the cast through every calibrated frame (detections cached; resumable)
GK.track=async()=>{const left=budget();for(const t of ftimes()){if(!left()){save();return {done:false,detected:Object.keys(S.det).length}}await _.detect(t)}
 const det={};for(const t of ftimes())det[t]=S.det[t].filter(b=>b.P).map(b=>({P:b.P,kit:b.wr>0.4?null:_.teamOf(b.f),f:b.f,px:b.px})).filter(b=>b.kit!=='other');/* a shirt in front of a red hoarding reads as neither team, and a shape wider than one man may be two (its feet are one man's): kept, matched only near the prediction at a 1 m cost */
 const cast=Object.fromEntries(Object.entries(S.cast).map(([k,c])=>[k,{t:c.t,P:c.P,kit:c.gk?'gk':c.side,f:c.f,keys:c.keys}]));const tr=trackCast(cast,det,ftimes());const misses=tr.misses;delete tr.misses;
 applyEdits(tr);for(const [k,m] of Object.entries(S.fix||{}))for(const [t,P] of Object.entries(m))tr[k][t]=P;S.tracks=tr;save();
 return {frames:ftimes().length,misses:Object.fromEntries(Object.entries(misses).filter(([,v])=>v)),next:'await GK.check() — a wrong man: GK.fix(t,name,u,w)'}};
/** correct one man in one frame by his feet pixel (from a GK.check picture) */
// Edits read off GK.roster, kept and re-applied after every GK.track: two men swapped between two frames, or a
// wrong position dropped (the gap is then interpolated like any unmeasured stretch)
const applyEdits=tr=>{for(const e of S.edits||[]){if(e.op==='swap'?!tr[e.a]||!tr[e.b]:!tr[e.name])continue;const ts=Object.keys(tr[e.a]||tr[e.name]).map(Number).filter(t=>t>=e.from-1e-6&&t<=e.to+1e-6);
 for(const t of ts){if(e.op==='swap'){const x=tr[e.a][t];tr[e.a][t]=tr[e.b][t]??null;tr[e.b][t]=x}else tr[e.name][t]=null}}};
GK.swap=(a,b,from,to=from)=>{if(!S.cast[a]||!S.cast[b])return 'unknown name';(S.edits=S.edits||[]).push({op:'swap',a,b,from,to});
 const keep=S.edits;S.edits=[keep.at(-1)];applyEdits(S.tracks);S.edits=keep;save();return `swapped ${a}/${b} ${from}–${to}`};
GK.drop=(name,from,to=from)=>{if(!S.cast[name])return 'unknown name';(S.edits=S.edits||[]).push({op:'drop',name,from,to});
 const keep=S.edits;S.edits=[keep.at(-1)];applyEdits(S.tracks);S.edits=keep;save();return `dropped ${name} ${from}–${to}`};
// A point on the last sheet, read off a screenshot (screenshot px = CSS px × devicePixelRatio): which frame, which video
// pixel, which pitch point. So a man the detector cannot see (in front of the net or a hoarding) can be placed.
GK.at=(x,y)=>{const sc=Math.min(innerWidth/W,innerHeight/HH)*devicePixelRatio,cx=x/sc,cy=y/sc,tl=LAST.find(o=>cx>=o.ox&&cx<o.ox+o.w&&cy>=o.oy&&cy<o.oy+o.h);
 if(!tl)return 'not on a tile';const u=Math.round(tl.sx+(cx-tl.ox)/tl.k),w=Math.round(tl.sy+(cy-tl.oy)/tl.k),pr=projAt(tl.t);return {t:tl.t,u,w,P:pr?pr.inv(u,w).map(r2):null}};
// Name a man at his feet on frame t without a detected shape (GK.at gives u,w): a new name, or another key for one
GK.place=(t,name,u,w)=>{const pr=projAt(t);if(!pr)return 'frame not calibrated';const P=pr.inv(u,w).map(r2),c=S.cast[name];
 if(c){if(c.t!==t)c.keys=(c.keys||[{t:c.t,P:c.P}]).filter(k=>k.t!==t).concat({t,P}).sort((a,b)=>a.t-b.t);else c.P=P}
 else{const no=/^[AD](\d+)$/.exec(name)?.[1];S.cast[name]={t,P,rgb:null,f:null,side:name==='gk'||name[0]==='D'?'defend':'attack',no:no?+no:null,gk:name==='gk'}}
 save();return `${name} ${t} ${P}`};
GK.fix=(t,name,u,w)=>{const pr=projAt(t);if(!pr)return 'frame not calibrated';const P=pr.inv(u,w).map(r2);((S.fix||(S.fix={}))[name]||(S.fix[name]={}))[t]=P;if(S.tracks[name])S.tracks[name][t]=P;save();return `${name} ${t} ${P}`};
// who '@' = a known point with nobody there (the goal-line crossing seen in the net): GK.touch(t,'@',{P:[105,35.5],z:1.2})
GK.touch=(t,who,{air=false,head=false,P=null,z=0}={})=>{if(who==='@'&&!P)return "'@' needs P";if(who!=='@'&&!S.cast[who])return `no cast member ${who}`;S.touches=S.touches.filter(x=>x.t!==t);S.touches.push({t,who,air,head,...(who==='@'?{P,z}:{})});S.touches.sort((a,b)=>a.t-b.t);save();return GK.state().touches};
// ball path known so far (touches at the feet / head, ball seen on the ground, flights in the air)
const touchAt=x=>x.who==='@'?x.P:(S.tracks[x.who]?.[x.t]??S.cast[x.who].P);
const ballNow=()=>{const touches=S.touches.map(x=>({t:x.t,P:touchAt(x),z:x.who==='@'?x.z||0:x.head?1.8:0,air:x.air}));const p=ballPath(ftimes(),touches,S.seen);
 for(const [t,f] of Object.entries(S.air||{}))if(p[t])p[t]={P:f.P,z:f.z,src:'seen-air'};return p};
// Ball sheet: a crop around where the ball should be in each frame, candidates numbered. Answer with
// GK.ball({t: n (a candidate), t:[u,w] (frame pixels of the ball's bottom), t:'-' (not visible / in the air)}).
GK.ball=async(ans,page=0,n=4)=>{const ts=ftimes(),path=ballNow();
 if(!ans){const pick=ts.slice(page*n,page*n+n),tiles=[];S.bc=S.bc||{};
  for(const t of pick){await _.img(t);const pr=projAt(t),bp=path[t],c0=bp?pr(bp.P[0],bp.P[1],bp.z):[W/2,HH*0.7];const cr=[Math.max(0,Math.min(W-640,c0[0]-320)),Math.max(0,Math.min(HH-360,c0[1]-200)),640,360];
   const cands=_.ballCands(S.det[t]||[],pr).filter(c=>c.px[0]>=cr[0]&&c.px[0]<cr[0]+cr[2]&&c.px[1]>=cr[1]&&c.px[1]<cr[1]+cr[3]).slice(0,9);S.bc[t]=cands.map(c=>c.px);
   tiles.push({t,crop:cr,draw:(x,P)=>{cands.forEach((c,i)=>{const p=P(...c.px);ring(x,p,9,'#ff0');tag(x,[p[0],p[1]-12],String(i+1),'#ff0',20)});if(bp){const p=P(...c0);ring(x,p,16,'#0ff')}}})}
  save();await _.sheet(tiles,`ball page ${page} (cyan = expected)`);return {frames:pick.length,more:ts.length>(page+1)*n,answer:'GK.ball({t:n | [u,w] | "-"})'}}
 for(const [ts2,a] of Object.entries(ans)){const t=+ts2,pr=projAt(t);if(!pr)continue;if(a==='-'){delete S.seen[t];continue}
  const px=Array.isArray(a)?a:S.bc?.[t]?.[a-1];if(!px)return `no candidate ${a} at ${t}`;
  // a ball in the air between two touches lies on the flight plane, not on the grass
  const prv=[...S.touches].reverse().find(x=>x.t<t),nxt=S.touches.find(x=>x.t>t);
  if(prv?.air&&nxt){const A=touchAt(prv),B=touchAt(nxt);const f=A&&B?ballOnFlight(pr,px[0],px[1],A,B):null;if(f){(S.air||(S.air={}))[t]=f;continue}}
  S.seen[t]=pr.inv(...px).map(r2)}
 save();return {seen:Object.keys(S.seen).length,frames:ts.length}};
// Gate 2: names and ball drawn back onto the video, 12 frames per page, cropped around the cast
GK.check=async(page=0,n=12)=>{const ts=ftimes(),path=ballNow(),pick=ts.slice(page*n,page*n+n),tiles=[];
 for(const t of pick){const pr=projAt(t);if(!pr)continue;const pts=Object.entries(S.tracks).map(([k,m])=>m[t]?[k,pr(...m[t])]:null).filter(Boolean);
  const us=pts.map(p=>p[1][0]),ws=pts.map(p=>p[1][1]),cr=us.length?[Math.max(0,Math.min(...us)-160),Math.max(0,Math.min(...ws)-220),0,0]:[0,0,W,HH];
  if(us.length){cr[2]=Math.min(W-cr[0],Math.max(...us)-cr[0]+160);cr[3]=Math.min(HH-cr[1],Math.max(...ws)-cr[1]+60)}
  tiles.push({t,crop:cr,label:`${t} ${S.frames[t].grade}`,draw:(x,P)=>{drawPitch(x,P,pr);for(const [k,p] of pts){const q=P(p[0],p[1]);ring(x,q,7,S.cast[k].side==='attack'?'#f55':'#59f');tag(x,[q[0],q[1]-8],k,'#fff',18)}
   const b=path[t];if(b){const q=P(...pr(b.P[0],b.P[1],b.z));ring(x,q,11,'#ff0')}}})}
 await _.sheet(tiles,`check page ${page}: every label on its man, yellow ring on the ball`);return {frames:tiles.length,more:ts.length>(page+1)*n}};
// Gate 2 at a readable size: one row per frame, one column per named man, each cell his crop around the tracked
// feet (1.4 men tall). Every cell in a column must show the same man; an empty cell = no position that frame.
GK.roster=async(page=0,rows=4)=>{const ts=ftimes().filter(t=>Object.values(S.tracks).some(m=>m[t])),pick=ts.slice(page*rows,page*rows+rows),names=Object.keys(S.cast);
 const cw=Math.floor(W/names.length),chh=Math.floor((HH-40)/rows),c=document.createElement('canvas');c.width=W;c.height=HH;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,W,HH);
 x.font='bold 30px sans-serif';names.forEach((n,i)=>{x.fillStyle=S.cast[n].side==='attack'?'#f88':'#8bf';x.fillText(n,i*cw+6,32)});
 for(let r=0;r<pick.length;r++){const t=pick[r],pr=projAt(t);if(!pr)continue;await _.img(t);x.fillStyle='#ff0';x.font='bold 22px sans-serif';
  names.forEach((n,i)=>{const P=S.tracks[n]?.[t];if(!P)return;const [u,w]=pr(P[0],P[1],0),e=Math.abs(w-pr(P[0],P[1],1.8)[1]),bw=0.9*e,bh=1.4*e,k=Math.min((cw-4)/bw,(chh-4)/bh);
   x.drawImage(cv,u-bw/2,w-1.25*e,bw,bh,i*cw,40+r*chh,bw*k,bh*k)});x.fillText(String(t),4,40+r*chh+24)}
 await put(c);return {rows:pick.length,more:ts.length>(page+1)*rows,names}};
// The spec for build-goal.mjs: meta = {file, goalId, minute, team, scorer, score, pass, shotAt, goalLine, goalLineAt,
// videoFrom, videoTo, summary, summaryTh, tags, status?, draftReason?, draftReasonTh?}
GK.spec=(meta={})=>{const ts=ftimes(),path=ballNow(),records={},quality={},frames={};
 for(const t of ts){const players={};for(const [k,m] of Object.entries(S.tracks))if(m[t])players[k]=m[t].map(r2);const b=path[t];
  records[t]={players,ball:b?b.P.map(r2):null,...(b&&b.z>0.05?{ballZ:r2(b.z)}:{})};const f=S.frames[t];quality[t]={rms:f.rms,lines:f.groups.length,grade:f.grade};frames[t]={ci:f.ci,q:f.q}}
 const roles=Object.fromEntries(Object.entries(S.cast).map(([k,c])=>[k,{side:c.side,no:c.no,...(c.gk?{gk:true}:{})}]));
 return JSON.stringify({...meta,attacksTowards:S.attacks,roles,export:{camera:{cameras:S.cams,K:0,frames},records,quality,tracks:Object.entries(S.cast).map(([k,c])=>({name:k,kit:'#'+(c.rgb||[136,136,136]).map(v=>v.toString(16).padStart(2,'0')).join(''),side:c.side,gk:!!c.gk})),video:S.video,toolkit:VERSION,touches:S.touches}})};
// ---- v4: pose detector ----------------------------------------------------------------------------------------
// The detector runs in its own tab on the demo site (public/tools/detect.html: pinned runtime + YOLOv8m-pose, WebGPU);
// YouTube's page rules do not let the model run here and the pane does not run it in a frame. The two tabs talk over
// a direct WebRTC data channel on this computer (GK.link): frames go as JPEG, people come back with box, score and
// 17 keypoints in frame pixels. Nothing is stored or leaves the machine.
// Tiles follow the perspective: each band of the picture is cut so that a 1.8 m player there is about 100 px tall
// in the 640 px model input (far players are blown up, near ones are not cut); bands and tiles overlap by a quarter.
_.tiles=(t,{target=100,min=224,max=1080}={})=>{const pr=projAt(t);if(!pr)return [[0,0,W,HH]];
 const hAt=y=>{const P=pr.inv(W/2,y);if(!P||!isFinite(P[0]))return null;const a=pr(P[0],P[1],0),b=pr(P[0],P[1],1.8);return a[2]>0?Math.abs(a[1]-b[1]):null};
 let y0=0;for(let y=0;y<HH;y+=10){const P=pr.inv(W/2,y);if(P&&isFinite(P[0])&&P[1]>-15&&P[1]<83&&hAt(y)){y0=Math.max(0,y-60);break}}
 const out=[];let y=y0;while(y<HH){const h=hAt(Math.min(HH-1,y+40))||60,sz=Math.round(Math.min(max,Math.max(min,640*h/target)));
  const ty=Math.min(y,HH-sz);for(let x=0;;x+=Math.round(sz*0.75)){const tx=Math.min(x,W-sz);out.push([tx,Math.max(0,ty),sz,Math.min(sz,HH)]);if(tx>=W-sz)break}
  if(ty+sz>=HH)break;y+=Math.round(sz*0.75)}
 return out};
_.pose=async(t,{tiles,conf=0.2}={})=>{const st=window.__gkrtc;if(!st||st.status!=='ready')throw new Error('detector not connected: GK.link()');await img(t);
 const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',0.95)),buf=await blob.arrayBuffer(),id=++st.N;
 const p=new Promise((res,rej)=>{st.Q[id]=res;setTimeout(()=>rej(new Error('detector timeout')),120000)});
 st.ch.send(JSON.stringify({type:'frame',id,mime:'image/jpeg',tiles:tiles||_.tiles(t),conf}));for(let i=0;i<buf.byteLength;i+=60000)st.ch.send(buf.slice(i,i+60000));st.ch.send(JSON.stringify({type:'end'}));
 const r=await p;if(r.error)throw new Error(r.error);return r};
// feet: the mid point of the two ankles when both are seen, else the seen ankle, else the box bottom centre
_.feet=p=>{const a=p.k[15],b=p.k[16];if(a&&b&&a[2]>0.3&&b[2]>0.3)return [(a[0]+b[0])/2,(a[1]+b[1])/2+4];const c=[a,b].find(q=>q&&q[2]>0.3);return c?[c[0],c[1]+4]:[(p.b[0]+p.b[2])/2,p.b[3]]};
// shirt: colours inside the torso (shoulders to hips from the keypoints, else the box's upper middle), same classes as v3
_.torso=p=>{const k=p.k,ok=i=>k[i]&&k[i][2]>0.3;let x0,x1,y0,y1;
 if(ok(5)&&ok(6)&&(ok(11)||ok(12))){const hy=ok(11)&&ok(12)?(k[11][1]+k[12][1])/2:(ok(11)?k[11][1]:k[12][1]);x0=Math.min(k[5][0],k[6][0]);x1=Math.max(k[5][0],k[6][0]);y0=(k[5][1]+k[6][1])/2;y1=hy;const m=(x1-x0)*0.15;x0+=m;x1-=m}
 else{const w=p.b[2]-p.b[0],h=p.b[3]-p.b[1];x0=p.b[0]+w*0.3;x1=p.b[2]-w*0.3;y0=p.b[1]+h*0.2;y1=p.b[1]+h*0.45}
 const hist=new Array(10).fill(0),kv=new Array(20).fill(0);let c=0,R=0,G=0,B=0,n=0;for(let y=Math.round(y0);y<=y1;y++)for(let x=Math.round(x0);x<=x1;x++){if(x<0||y<0||x>=W||y>=HH)continue;const i=(y*W+x)*4;R+=D[i];G+=D[i+1];B+=D[i+2];c++;hist[shirtBin(D[i],D[i+1],D[i+2])]++;
  // kit vector: 18 hue bins of 20° for coloured pixels, then light and dark; grass pixels left out (they are not shirt)
  if(grass(x,y))continue;n++;const r=D[i],g=D[i+1],b=D[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);
  if(mx>50&&mx-mn>0.25*mx){let h=mx===r?((g-b)/(mx-mn))%6:mx===g?(b-r)/(mx-mn)+2:(r-g)/(mx-mn)+4;h=(h*60+360)%360;kv[Math.floor(h/20)%18]++}else kv[mx>=110?18:19]++}
 return c?{rgb:[R/c|0,G/c|0,B/c|0],hist:shirtHist(hist,c),kv:n?kv.map(v=>r2(v/n)):null}:{rgb:null,hist:null,kv:null}};
// recompute the shirt colours of every stored detection (after a change to _.torso), frame by frame
GK.retorso=async()=>{const left=budget(38000),ts=Object.keys(S.pose||{}).map(Number).sort((a,b)=>a-b).filter(t=>!(S.pose[t][0]&&'kv' in S.pose[t][0]));let n=0;
 for(const t of ts){if(!left())break;await img(t);for(const p of S.pose[t])Object.assign(p,_.torso(p));n++}save();return {did:n,left:ts.length-n}};
// shirt kits: k-means of the detections' kit vectors (on the pitch, a player's size, score ≥ 0.3, not mostly dark); a sheet
// shows two people of each kit; the operator names them once: GK.kitRoles({0:'attack',1:'defend',2:'ref',3:'gk',4:'attack'})
// (several kits may share a role; the tracker never joins two roles; 'drop' removes a kit, 'ref' is tracked but not published)
GK.kits=async({k=4,show=true}={})=>{const L=[];for(const [t,P] of Object.entries(S.pose||{}))for(const p of P)if(p.kv&&p.kv[18]+p.kv[19]<0.7&&p.P&&p.P[0]>-3&&p.P[0]<108&&p.P[1]>-3&&p.P[1]<71&&p.hr>0.55&&p.hr<1.6&&p.s>=0.3)L.push({t:+t,p});
 const r=kmeansL1(L.map(o=>o.p.kv),L.map(o=>o.p.s),k);S.kits={centres:r.centres};for(const [t,P] of Object.entries(S.pose))for(const p of P)p.kit=p.kv?nearestKit(p.kv):null;save();
 if(show){const items=[];for(let j=0;j<r.centres.length;j++){const m=L.filter((o,i)=>r.label[i]===j).sort((a,b)=>b.p.s-a.p.s);for(let q=0;q<2&&q<m.length;q++){const o=m[Math.floor(q*m.length/2)];const b=o.p.b,h=b[3]-b[1],w=Math.max(b[2]-b[0],h*0.6);items.push({t:o.t,label:'kit '+j,crop:[Math.max(0,(b[0]+b[2])/2-w),Math.max(0,b[1]-h*0.2),w*2,h*1.4]})}}await sheet(items,'kits: 2 people each')}
 return r.centres.map((c,j)=>`${j}: ${L.filter((o,i)=>r.label[i]===j).length} dets, main bins ${c.map((v,i)=>[i,v]).filter(a=>a[1]>0.08).map(a=>a[0]+':'+a[1].toFixed(2)).join(' ')}`)};
// a mostly dark or washed-out shirt (shadow, far side at night) gives no kit rather than a wrong one
// …and a shirt about as close to two kits of different roles (a white-and-red shirt between red and light blue) gives none
const nearestKit=v=>{if(v[18]+v[19]>=0.7)return null;const C=S.kits?.centres||[];const d=C.map((c,j)=>[j,c.reduce((s,x,i)=>s+Math.abs(x-v[i]),0)]).sort((a,b)=>a[1]-b[1]);if(!d.length||d[0][1]>=1.2)return null;
 const role=j=>S.kitRole?.[j]??j,other=d.find(e=>role(e[0])!==role(d[0][0]));return other&&other[1]-d[0][1]<(S.kitMargin??0)?null:d[0][0]};
GK.rekit=()=>{for(const P of Object.values(S.pose||{}))for(const p of P)p.kit=p.kv?nearestKit(p.kv):null;save();return 'ok'};
GK.kitRoles=m=>{S.kitRole=m;save();return m};
// people on frame t: box, score, keypoints, feet pixel, pitch point (P) and shirt; kept in S.pose[t]
// hr: the box's size against a 1.8 m person standing at that pitch point (a man behind the boards, whose feet are
// hidden, lands on the pitch far too small; a sliding player counts by his length)
GK.det=async(t,opts)=>{const r=await _.pose(t,{conf:0.05,...opts}),pr=projAt(t);await img(t);
 (S.pose??={})[t]=r.people.map(p=>{const f=_.feet(p),sh=_.torso(p),P=pr?pr.inv(f[0],f[1]).map(r2):null;let hr=null;
  if(P){const a=pr(P[0],P[1],0),b=pr(P[0],P[1],1.8),e=Math.abs(a[1]-b[1]);hr=e>0?r2(Math.max(p.b[3]-p.b[1],0.8*(p.b[2]-p.b[0]))/e):null}
  return {...p,...sh,f,P,hr,team:sh.hist?teamOf(sh.hist):null}});save();
 const on=S.pose[t].filter(p=>p.P&&p.P[0]>-3&&p.P[0]<108&&p.P[1]>-3&&p.P[1]<71);
 return {t,people:r.people.length,onPitch:on.length,teams:on.reduce((o,p)=>(o[p.team??'?']=(o[p.team??'?']||0)+1,o),{}),ms:r.ms}};
// every camera frame of the goal through the detector; call again while done:false (each call stays under the 45 s limit)
GK.detAll=async({every=1}={})=>{const left=budget(38000),fz=t=>(S.freezes||[]).some(([a,b])=>t>a+1e-6&&t<b-1e-6),ts=ftimes().filter((t,i)=>i%every===0&&!fz(t)),todo=ts.filter(t=>!S.pose?.[t]);let n=0;
 for(const t of todo){if(!left())break;await GK.det(t);n++}
 const rest=ts.filter(t=>!S.pose?.[t]).length;return {done:!rest,did:n,left:rest,frames:ts.length}};
// smooth the camera of each shot over time (core smoothPoses), keep the fitted pose as q0, re-place every detection
GK.smoothCam=({half=3}={})=>{const byShot={};for(const [t,f] of Object.entries(S.frames))(byShot[f.shot+'|'+f.ci]??={})[t]={q:f.q0||f.q,rms:f.rms};
 let n=0;for(const fr of Object.values(byShot)){const sm=smoothPoses(fr,{half});for(const [t,q] of Object.entries(sm)){const f=S.frames[t];f.q0=f.q0||f.q;f.q=q.map(v=>+v.toFixed(5));n++}}
 for(const [t,L] of Object.entries(S.pose||{})){const pr=projAt(+t);for(const p of L){p.P=pr?pr.inv(p.f[0],p.f[1]).map(r2):null;if(p.P){const a=pr(p.P[0],p.P[1],0),b=pr(p.P[0],p.P[1],1.8),e=Math.abs(a[1]-b[1]);p.hr=e>0?r2(Math.max(p.b[3]-p.b[1],0.8*(p.b[2]-p.b[0]))/e):null}}}
 save();return {frames:n}};
// freeze frames of a replay (core findFreezes): mean change between frames 0.1 s apart on a 240 px picture; kept in
// S.freezes and passed to the spec, so the frozen second is cut from the replay clock and not detected twice
GK.freezes=async(from=S.from,to=S.to)=>{const el=vid(),sm=document.createElement('canvas');sm.width=240;sm.height=135;const x=sm.getContext('2d',{willReadFrequently:true});let prev=null;const diffs=[];
 for(let t=from;t<=to+1e-9;t+=0.1){const u=r2(t);await seek(u);x.drawImage(el,0,0,240,135);const d=x.getImageData(0,0,240,135).data;if(prev){let s=0;for(let i=0;i<d.length;i+=4)s+=Math.abs(d[i]-prev[i]);diffs.push([u,s/(d.length/4)])}prev=d}
 S.freezes=findFreezes(diffs);save();return S.freezes};
// tracks from every detected frame (core trackPeople) and shirt groups for one look: GK.people() → sheet of the groups
// a man lying down (the keeper diving) is short for his place: allowed in the goal mouth
GK.people=async(opt={})=>{const dets={},R=p=>p.kit!=null&&S.kitRole?S.kitRole[p.kit]??null:null;for(const [t,L] of Object.entries(S.pose||{}))dets[t]=dedupBoxes(L.map(p=>({...p,kit:R(p)}))).filter(p=>p.P&&p.P[0]>-3&&p.P[0]<108&&p.P[1]>-3&&p.P[1]<71&&(p.hr==null||(p.hr>0.55&&p.hr<1.6)||(p.hr>0.25&&p.hr<1.6&&Math.abs(p.P[0]-(S.attacks==='left'?0:105))<6&&Math.abs(p.P[1]-34)<12))).map(p=>({P:p.P,s:p.s,rgb:p.rgb,hist:p.hist,kit:p.kit})).filter(d=>d.kit!=='drop');
 // sure short tracklets (Hungarian per frame, small gate, short memory), doubled ones merged, then joined in one
 // cheapest set of joins across gaps and occlusions (linkTracklets); short pieces inside a track's gaps put back
 // (absorbFragments); opt.old = the first tracker (trackPeople + stitch)
 S.people=opt.old?mergeTwins(stitchTracks(trackPeople(dets,opt),opt.stitch),opt.twins)
  :absorbFragments(mergeTwins(linkTracklets(mergeTwins(trackPeople2(dets,{gate:1.6,keepMiss:2,minLen:2,tentLen:3,...opt.tl}),opt.twins),{reach:2,...opt.link}),opt.twins2),{near:2.5,...opt.absorb});
 S.people=applyPeopleEdits(S.people,S.edits4);const g=shirtGroups(S.people,opt.k||4);S.groups=g;save();
 return {tracks:S.people.length,groups:g.centres.map((c,i)=>`${i}: rgb(${c}) ×${S.people.filter(k=>g.of[k.id]===i).length}`)}};
// draw tracks on frames: id + group colour, to check identities by eye
GK.peopleSheet=async(ts,crop)=>{const col=['#f44','#4af','#ff0','#0f0','#f0f','#fff'];await sheet(ts.map(t=>({t,crop,label:'people '+t,draw:(x,P)=>{const pr=projAt(t);if(!pr)return;
 for(const k of S.people||[]){const p=k.pts[t];if(!p)continue;const [u,w]=pr(p[0],p[1]);const q=P(u,w),c=col[S.groups?.of?.[k.id]??5];ring(x,q,7,c);tag(x,[q[0],q[1]-8],String(k.id),c,18)}}})));return 'drawn'};
// ---- truth frames for score.mjs (clicked on the raw picture, never from the replay) ---------------------------
// GK.gtSheet(t,crop): the raw frame with the detector's boxes numbered small, so every visible player can be judged
// GK.gt(t,{a:[box numbers], d:[...], add:{a:[[sx,sy]…], d:[…]}, ball:[sx,sy]|null}) → truth players of frame t
// (screen points from GK.at on the last sheet); ids are linked frame to frame afterwards by GK.gtLink().
GK.gtSheet=async(t,crop)=>{const L=S.pose?.[t]||[];await sheet([{t,crop,label:'truth '+t,draw:(x,P)=>{L.forEach((p,i)=>{const a=P(p.b[0],p.b[1]),b=P(p.b[2],p.b[3]);
 x.strokeStyle='rgba(0,255,0,.7)';x.lineWidth=1;x.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);tag(x,[(a[0]+b[0])/2,a[1]-2],String(i),'#0f0',16)})}}]);return L.length};
GK.gt=(t,{a=[],d=[],add={},ball}={})=>{const L=S.pose?.[t]||[],pr=projAt(t),out=[];
 for(const [side,ids] of [['attack',a],['defend',d]])for(const i of ids){const p=L[i];if(!p)return 'no box '+i;out.push({side,x:p.P[0],y:p.P[1],src:'box'})}
 for(const [k,side] of [['a','attack'],['d','defend']])for(const [sx,sy] of add[k]||[]){const g=GK.at(sx,sy);out.push({side,x:g.P[0],y:g.P[1],src:'click'})}
 let B=null;if(ball){const g=GK.at(...ball);B=[g.P[0],g.P[1],0]}
 (S.truth??={})[t]={players:out.map(o=>({...o,x:r2(o.x),y:r2(o.y)})),ball:B};save();return out.length};
// truth by clicks only: GK.tadd(t,[['a'|'d',sx,sy],…]) adds players clicked on the last sheet (screen points), GK.tball(t,sx,sy)
GK.tadd=(t,L)=>{const f=((S.truth??={})[t]??={players:[],ball:null});for(const [s,sx,sy] of L){const g=GK.at(sx,sy);if(!g.P||g.t!==t)return 'not on frame '+t+': '+sx+','+sy;f.players.push({side:s==='a'?'attack':'defend',x:r2(g.P[0]),y:r2(g.P[1]),src:'click'})}save();return f.players.length};
GK.tball=(t,sx,sy,z=0)=>{const g=GK.at(sx,sy);if(!g.P||g.t!==t)return 'not on frame '+t;((S.truth??={})[t]??={players:[],ball:null}).ball=[r2(g.P[0]),r2(g.P[1]),z];save();return S.truth[t].ball};
// ids across truth frames: cheapest same-side assignment within a 9 m/s reach (core linkIds), else a new id
GK.gtLink=(o)=>{linkIds(S.truth||{},o);save();const ts=Object.keys(S.truth||{}).map(Number).sort((a,b)=>a-b);return ts.map(t=>t+':'+S.truth[t].players.map(p=>p.id).join(',')).join(' ')};
// the truth file for score.mjs (pitch stored with the scoring side attacking x = 105)
GK.gtExport=(meta={})=>{const L=S.attacks==='left',M=(x,y)=>L?[r2(105-x),r2(68-y)]:[x,y];const frames={};
 for(const [t,f] of Object.entries(S.truth||{})){const pr=projAt(+t);frames[t]={players:f.players.map(p=>{const [x,y]=M(p.x,p.y);return {id:p.id,side:p.side,x,y}}),ball:f.ball?[...M(f.ball[0],f.ball[1]),f.ball[2]]:null,...pr?{view:viewPolygon(pr,{top:150}).map(([x,y])=>M(x,y))}:{}}}
 return JSON.stringify({...meta,video:location.href,frames})};
// v4 goal spec from the people tracks: roles per shirt group (GK.people's groups) → cast + tracks, then GK.spec.
// GK.spec4({groups:{0:'attack',1:'defend',2:'gk',3:'drop'}, ids:{12:'drop', 7:'gk'}, names:{12:'A14'}}, meta)
// Names default to side letter + 't' + track id (At12, Dt3); the keeper is gk. Touches use these names.
GK.spec4=({groups={},ids={},names={},maxGap=1.0,half=0.2,robust=0}={},meta={})=>{const role={},nm={};let gks=0;const gx=S.attacks==='left'?0:105;
 // the keeper: a track that stays in his goal mouth (median within 5 m of the goal line, 10 m of the centre) — his kit
 // is often close to one of the teams, so the place decides
 for(const k of S.people||[]){if(k.role)ids={...ids,[k.id]:k.role};if(ids[k.id])continue;const ts=Object.keys(k.pts),med=i=>ts.map(t=>k.pts[t][i]).sort((a,b)=>a-b)[ts.length>>1];if(Math.abs(med(0)-gx)<5&&Math.abs(med(1)-34)<10)ids={...ids,[k.id]:'gk'}}
 for(const k of S.people||[]){const r=ids[k.id]??(k.kit??groups[S.groups?.of?.[k.id]]);if(!r||r==='drop'||r==='ref')continue;role[k.id]=r;
  nm[k.id]=names[k.id]??(r==='gk'?(gks++?'gk'+gks:'gk'):(r==='attack'?'At':'Dt')+k.id)}
 const rec=tracksToRecords((S.people||[]).filter(k=>role[k.id]),ftimes(),nm,{maxGap,half,robust});
 S.cast={};S.tracks={};for(const k of S.people||[]){const n=nm[k.id];if(!n||!rec[n]||!Object.keys(rec[n]).length)continue;const t0=Math.min(...Object.keys(rec[n]).map(Number));
  S.cast[n]={t:t0,P:rec[n][t0],rgb:k.rgb,f:null,side:role[k.id]==='gk'?'defend':role[k.id],no:/^[AD](\d+)$/.exec(n)?+/^[AD](\d+)$/.exec(n)[1]:null,gk:role[k.id]==='gk'};S.tracks[n]=rec[n]}
 // the operator's feet clicks (GK.place4) move tracks, fill their gaps and start men the detector never held
 S.tracksRaw=S.tracks;if(S.place4?.length){S.tracks=placeTracks(S.tracks,S.place4,ftimes());for(const [n,tr] of Object.entries(S.tracks)){const t0=Math.min(...Object.keys(tr).map(Number));
  S.cast[n]={...(S.cast[n]??{rgb:null,f:null,side:/^A/.test(n)?'attack':'defend',no:null,gk:false}),t:t0,P:tr[t0]}}}
 save();const spec=JSON.parse(GK.spec({toolkit:VERSION,...meta}));
 // v4 ball (GK.ball4) replaces the touch-based one where it exists
 if(S.ball4)for(const [t,r] of Object.entries(spec.export.records)){const b=S.ball4[t];if(b){r.ball=b.slice(0,2);if(b[2]>0.05)r.ballZ=b[2];else delete r.ballZ}}
 return JSON.stringify(spec)};
// score of the page's current tracks (GK.spec4's S.tracks) against the clicked truth (S.truth), both in actual
// coordinates, before anything is published: GK.score4() → {count, position, movement, ball, start, overall}
GK.score4=({frames:withFrames=false}={})=>{const ts=ftimes(),goal={id:S.id,frames:ts.map(t=>{const f={video:t,ball:[-99,-99],attack:[],defend:[]};
  for(const [n,tr] of Object.entries(S.tracks||{}))if(tr[t])f[S.cast[n].side].push({id:n,x:tr[t][0],y:tr[t][1]});const b=S.ball4?.[t];if(b){f.ball=b.slice(0,2);f.ballZ=b[2]||0}return f})};
 const truth={frames:Object.fromEntries(Object.entries(S.truth||{}).map(([t,f])=>{const F=S.frames[t];return [t,{players:f.players,ball:f.ball,...F?{cam:{C:S.cams[F.ci],q:F.q}}:{}}]}))};
 const c=scoreGoal(goal,truth);if(!withFrames)delete c.perFrame;return c};
// ball v4: white blobs of a ball's size on every frame (players' boxes masked), then the cheapest moving path through
// them (core ballTrack); gaps filled in a straight line. GK.ballScan() until done, then GK.ball4() → S.ball4
GK.ballScan=async()=>{const left=budget(38000),ts=ftimes().filter(t=>!S.bcand?.[t]);let n=0;
 for(const t of ts){if(!left())break;await img(t);const pr=projAt(t);const pl=(S.pose?.[t]||[]).map(p=>({px:p.f,h:p.b[3]-p.b[1]}));
  (S.bcand??={})[t]=_.ballCands(pl,pr).slice(0,20).map(c=>{const P=pr.inv(...c.px);return [r2(P[0]),r2(P[1]),r2(Math.abs(Math.log(c.fit)))]});n++}
 save();return {did:n,left:ts.length-n}};
GK.ball4=(o={})=>{const gk=S.tracks?.gk||{},on=c=>c[0]>-0.5&&c[0]<105.5&&c[1]>-0.5&&c[1]<68.5;
 // candidates off the pitch (boards, the net) or on the keeper (gloves, socks) are not the ball
 // …nor on a man's own feet (white boots and socks: within 0.35 m of his point), nor on a referee (flag, socks)
 const refs=(S.people||[]).filter(k=>k.kit==='ref'),feet=(t,c)=>Object.values(S.tracks||{}).some(tr=>tr[t]&&Math.hypot(c[0]-tr[t][0],c[1]-tr[t][1])<0.35)||refs.some(k=>k.pts[t]&&Math.hypot(c[0]-k.pts[t][0],c[1]-k.pts[t][1])<1);
 const C=Object.fromEntries(Object.entries(S.bcand||{}).map(([t,L])=>[t,L.filter(c=>on(c)&&!(gk[t]&&Math.hypot(c[0]-gk[t][0],c[1]-gk[t][1])<1)&&!feet(+t,c))]));
 // a blob far from every player (> farM m) is more likely a sign, a flag or a line mark than the ball: it costs more
 const nearM=(t,c)=>Math.min(99,...Object.values(S.tracks||{}).filter(tr=>tr[t]).map(tr=>Math.hypot(c[0]-tr[t][0],c[1]-tr[t][1])));
 for(const [t,L] of Object.entries(C))C[t]=L.map(c=>nearM(+t,c)>(o.farM??4)?[c[0],c[1],(c[2]||0)+(o.farQ??0)]:c);
 // the operator's own sightings (GK.ballAt) replace the blobs of their frame and are strongly preferred
 // …and frames where the operator saw the ball off the ground or hidden (GK.ballOff(t)) keep no blob at all
 for(const [t,P] of Object.entries(S.bseen4||{}))C[t]=[[P[0],P[1],-4]];for(const t of S.boff4||[])C[t]=[];
 const path=ballTrack(C,o),ks=Object.keys(path).map(Number).sort((a,b)=>a-b);S.ball4={};
 // between two sightings: if one man is within 2 m of the ball at both ends he carries it (ball keeps its offset to
 // him, blended across the gap), else a straight line; gaps over 1.5 s stay empty
 const near=(t,P)=>{let b=null;for(const [n,tr] of Object.entries(S.tracks||{})){const v=tr[t];if(!v)continue;const e=Math.hypot(v[0]-P[0],v[1]-P[1]);if(e<2&&(!b||e<b.e))b={n,e}}return b};
 for(const t of ftimes()){if(path[t]){S.ball4[t]=[...path[t],0];continue}const a=ks.filter(u=>u<t).at(-1),b=ks.find(u=>u>t);if(a==null||b==null||b-a>1.5)continue;const f=(t-a)/(b-a);
  const na=near(a,path[a]),nb=near(b,path[b]);if(na&&nb&&na.n===nb.n&&S.tracks[na.n][t]){const tr=S.tracks[na.n],oa=[path[a][0]-tr[a][0],path[a][1]-tr[a][1]],ob=[path[b][0]-tr[b][0],path[b][1]-tr[b][1]];
   S.ball4[t]=[r2(tr[t][0]+oa[0]+(ob[0]-oa[0])*f),r2(tr[t][1]+oa[1]+(ob[1]-oa[1])*f),0];continue}
  S.ball4[t]=[r2(path[a][0]+(path[b][0]-path[a][0])*f),r2(path[a][1]+(path[b][1]-path[a][1])*f),0]}
 // before the first and after the last sighting (up to 1 s): with the man nearest to it, keeping its offset
 for(const [k,dir] of [[ks[0],-1],[ks.at(-1),1]]){if(k==null)continue;const m=near(k,path[k]);if(!m)continue;const tr=S.tracks[m.n],off=[path[k][0]-tr[k][0],path[k][1]-tr[k][1]];
  for(const t of ftimes())if((t-k)*dir>0&&Math.abs(t-k)<=1+1e-6&&!S.ball4[t]&&tr[t])S.ball4[t]=[r2(tr[t][0]+off[0]),r2(tr[t][1]+off[1]),0]}
 save();return {seen:ks.length,filled:Object.keys(S.ball4).length}};
// operator review of v4 tracks (no truth drawn): GK.review([t…],crop) labels every published track on the frames;
// fixes by eye are kept and replayed after each GK.people(): GK.edit4('join',a,b) | ('cut',a,t) | ('role',a,'defend')
// | ('drop',a) — a, b are the numbers in the track names (At12 → 12)
GK.review=async(ts,crop)=>{await sheet(ts.map(t=>({t,crop,label:'review '+t,draw:(x,P)=>{const pr=projAt(t);if(!pr)return;
 for(const [n,tr] of Object.entries(S.tracks||{})){const v=tr[t];if(!v)continue;const q=P(...pr(v[0],v[1])),c=S.cast[n].gk?'#fff':S.cast[n].side==='attack'?'#4af':'#f66';ring(x,q,6,c);tag(x,[q[0],q[1]-8],n.replace(/^[AD]t/,''),c,26)}}})));return 'drawn'};
GK.edit4=(op,a,b)=>{const anchor=id=>{const k=(S.people||[]).find(q=>q.id===id);if(!k)return id;const ts=Object.keys(k.pts).map(Number).sort((x,y)=>x-y),t=ts[ts.length>>1];return {t,P:k.pts[t]}};
 (S.edits4??=[]).push([op,anchor(a),op==='join'?anchor(b):b]);save();return S.edits4.length};
// the operator marks the ball where the finder misses it (on a sheet: screen point of the ball's foot): GK.ballAt(sx,sy)
GK.ballAt=(sx,sy)=>{const g=GK.at(sx,sy);if(!g.P)return 'not on a tile';(S.bseen4??={})[g.t]=g.P;save();return g};
// the operator clicks a man's feet on a sheet frame: GK.place4(sx,sy,'Dt37') (an existing track, kept by place so a
// rebuild that renames it still finds him) or a new name ('Dop1', 'Aop1': A attack, D defend); then GK.spec4() again
GK.place4=(sx,sy,who)=>{const g=GK.at(sx,sy);if(!g.P)return 'not on a tile';const tr=(S.tracksRaw??S.tracks)?.[who];let w=who;
 if(tr){const ts=Object.keys(tr).map(Number),t=ts.sort((a,b)=>Math.abs(a-g.t)-Math.abs(b-g.t))[0];if(Math.abs(t-g.t)<=0.3)w={t,P:tr[t]}}
 (S.place4??=[]).push({t:g.t,P:g.P,who:w});save();return {...g,who:w}};
GK.ballOff=(...ts)=>{for(const t of ts)if(!(S.boff4??=[]).includes(t))S.boff4.push(t);save();return S.boff4};
// truth (green) and the current tracks (blue attack, red defend, yellow referee) on one frame, to see what is wrong
GK.cmp=async(t,crop)=>{const pr=projAt(t);await sheet([{t,crop,label:'cmp '+t,draw:(x,P)=>{for(const p of S.truth?.[t]?.players||[]){const q=P(...pr(p.x,p.y));ring(x,q,9,'#0f0');tag(x,[q[0],q[1]+30],p.id,'#0f0',16)}
 for(const [n,tr] of Object.entries(S.tracks||{})){const v=tr[t];if(!v)continue;const q=P(...pr(v[0],v[1])),c=S.cast[n].side==='attack'?'#4af':'#f66';ring(x,q,5,c);tag(x,[q[0],q[1]-6],n,c,16)}
 for(const k of S.people||[]){if(k.kit!=='ref')continue;const v=k.pts[t];if(v)ring(x,P(...pr(v[0],v[1])),5,'#ff0')}}}]);return 'ok'};
// connect to the detector tab: GK.link() → offer text for the detector tab's gkAnswer(offer) → GK.link(answer)
GK.link=async answer=>{if(answer){await window.__gkrtc.pc.setRemoteDescription(JSON.parse(answer));const t0=performance.now(),st=window.__gkrtc;
  while(st.status!=='ready'&&!/^error/.test(st.status)&&performance.now()-t0<20000){await sleep(500);if(st.ch.readyState==='open')st.ch.send(JSON.stringify({type:'ping'}))}return st.status+' '+(st.ep||'')}
 try{window.__gkrtc?.pc.close()}catch{}const st=window.__gkrtc={Q:{},N:0,status:'connecting'},pc=new RTCPeerConnection(),ch=pc.createDataChannel('det',{ordered:true});st.pc=pc;st.ch=ch;
 ch.onopen=()=>{st.status='open';ch.send(JSON.stringify({type:'ping'}))};
 ch.onmessage=e=>{const m=JSON.parse(e.data);if(m.type==='ready'||m.type==='status'){st.status=m.type==='ready'?'ready':m.status;st.ep=m.ep}if(m.type==='det'&&st.Q[m.id]){st.Q[m.id](m);delete st.Q[m.id]}};
 await pc.setLocalDescription(await pc.createOffer());await new Promise(r=>{if(pc.iceGatheringState==='complete')return r();pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete')r()});setTimeout(r,4000)});
 return JSON.stringify(pc.localDescription)};
// draw the detections of frame t (boxes, ankles, feet) to check them by eye
GK.detSheet=async(ts,crop)=>{await sheet(ts.map(t=>({t,crop,label:'pose '+t,draw:(x,P)=>{for(const p of (S.pose?.[t]||[])){const a=P(p.b[0],p.b[1]),b=P(p.b[2],p.b[3]);x.strokeStyle='#0f0';x.lineWidth=2;x.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);ring(x,P(...p.f),5,'#ff0')}}})));return 'drawn'};
GK.clear=()=>{document.querySelectorAll('#__ov').forEach(e=>e.remove());return 'cleared'};
GK.goals=()=>Object.keys(localStorage).filter(k=>k.startsWith('gk3:goal:'+videoId()+':')).map(k=>k.split(':').pop());
// GK._.eval(code) runs code INSIDE this module (closure names in scope): a fix to one function is pasted as
// GK._.eval("_.blobs=function(pr,top){…}") instead of the whole bundle (the bundle keeps its names: no mangling)
_.eval=code=>eval(code);
Object.assign(_,{postRefit,teamOf:f=>teamOf(f),shirtBin,histDist,camera,aim,fitFrame,solveCameraPosition,trackCast,ballPath,ballOnFlight,seek,img,mask,observeAll,observePosts,findPosts,coverage,fitHere,globalFit,solveFromPosts,blobs,ballCands,detect,sheet,scanShots,state:()=>S});
window.GK=GK;const last=localStorage.getItem('gk3:last');if(last&&localStorage.getItem('gk3:goal:'+videoId()+':'+last))S=JSON.parse(localStorage.getItem('gk3:goal:'+videoId()+':'+last));
})();
