#!/usr/bin/env node
// Renders the synthetic clip of scene.mjs to <out>/synth.webm (VP8, 1920x1080, 50 fps) with headless Chromium and
// ffmpeg.   node scripts/video-replay/synth/make.mjs <outDir>
import {readFileSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import * as SC from './scene.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const out=process.argv[2]||'synth-out';mkdirSync(out+'/frames',{recursive:true});
const core=readFileSync(new URL('../core.mjs',import.meta.url),'utf8').replace(/^export /gm,'');
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.setContent('<body style="margin:0"><canvas id=c width=1920 height=1080></canvas></body>');
await p.addScriptTag({content:core+'\nwindow.CORE={camera,aim,LINES,CURVES,GOAL};'});
const scene={C:SC.C,people:{...SC.PEOPLE,ref:{kit:'ref'}},dur:SC.DUR,shots:SC.SHOTS};
for(let i=0;i<SC.FPS*SC.DUR;i++){const t=i/SC.FPS;const people=Object.fromEntries([...Object.keys(SC.PEOPLE),'ref'].map(n=>[n,SC.at(n,t)]));
 const q=SC.pose(t,(C,P)=>[Math.atan2(P[0]-C[0],-(P[1]-C[1])),Math.atan2(C[2],Math.hypot(P[0]-C[0],P[1]-C[1]))]);
 const close=t>=3&&t<4;
 await p.evaluate(({scene,t,q,people,ball,close})=>{const {camera,LINES,CURVES,GOAL}=window.CORE,c=document.getElementById('c'),x=c.getContext('2d');
  if(close){// close-up: a player's shirt filling the frame, crowd behind — no pitch lines
   x.fillStyle='#3a3a44';x.fillRect(0,0,1920,1080);for(let k=0;k<400;k++){x.fillStyle=`hsl(${(k*47)%360},40%,${30+(k*13)%40}%)`;x.fillRect((k*197)%1920,(k*89)%500,22,30)}
   x.fillStyle='#c81e1e';x.fillRect(600+80*(t-3),300,700,780);x.fillStyle='#e8c39e';x.beginPath();x.arc(950+80*(t-3),220,140,0,7);x.fill();return}
  const pr=camera(scene.C,q);
  x.fillStyle='#2c3138';x.fillRect(0,0,1920,1080);
  // grass with mowing stripes (5.25 m bands across the pitch), boards behind the far touchline
  const quad=(pts,col)=>{const P=pts.map(([X,Y,Z])=>pr(X,Y,Z||0));if(P.some(p=>p[2]<=0))return;x.fillStyle=col;x.beginPath();P.forEach(([u,w],i)=>i?x.lineTo(u,w):x.moveTo(u,w));x.closePath();x.fill()};
  // grass in 3 m tiles (a polygon with a corner behind the camera is not drawn, so no big quads): 5 m of run-off
  // behind both goals and the far touchline, then hoardings on all three sides, like a real ground
  for(let X=-6;X<111;X+=3)for(let Y=-6;Y<74;Y+=3){const band=Math.floor(Math.max(0,Math.min(104.9,X))/5.25);quad([[X,Y],[X+3,Y],[X+3,Y+3],[X,Y+3]],X>=0&&X<105&&band%2===0?'#38883a':'#2f7d32')}
  for(let k=0;k<13;k++)quad([[k*9-6,-7,0],[k*9+2,-7,0],[k*9+2,-7,1],[k*9-6,-7,1]],k%2?'#d0021b':'#1747a6');
  for(let k=0;k<9;k++)quad([[111,k*9-6,0],[111,k*9+2,0],[111,k*9+2,1],[111,k*9-6,1]],k%2?'#d0021b':'#1747a6');
  // white lines 0.12 m wide, as ground polygons
  const seg=(a,b,wd=0.12)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),nx=-dy/L*wd/2,ny=dx/L*wd/2;quad([[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]],'#f2f2f2')};
  for(const [a,b] of Object.values(LINES))for(let k=0;k<20;k++)seg([a[0]+(b[0]-a[0])*k/20,a[1]+(b[1]-a[1])*k/20],[a[0]+(b[0]-a[0])*(k+1)/20,a[1]+(b[1]-a[1])*(k+1)/20]);
  for(const pts of Object.values(CURVES))for(let k=0;k+1<pts.length;k++)seg(pts[k],pts[k+1]);seg(CURVES.CC.at(-1),CURVES.CC[0]);
  // the right goal: net (thin grey), posts and bar (white, 0.12 m)
  const line3=(a,b,px,col)=>{const A=pr(...a),B=pr(...b);if(A[2]<=0||B[2]<=0)return;x.strokeStyle=col;x.lineWidth=Math.max(1,px);x.beginPath();x.moveTo(A[0],A[1]);x.lineTo(B[0],B[1]);x.stroke()};
  const fpx=z=>0.12*q[2]/z;
  for(let k=0;k<=8;k++){const y=GOAL.postY[0]+(GOAL.postY[1]-GOAL.postY[0])*k/8;line3([105,y,GOAL.height],[107,y,0],1,'rgba(220,220,220,.5)')}
  for(const y of GOAL.postY){const d=pr(105,y,1)[2];line3([105,y,0],[105,y,GOAL.height],fpx(d),'#fafafa')}
  line3([105,GOAL.postY[0],GOAL.height],[105,GOAL.postY[1],GOAL.height],fpx(pr(105,34,2.44)[2]),'#fafafa');
  // players far to near: legs, shorts, shirt (0.5 m wide)
  const order=Object.entries(people).sort((a,b)=>pr(...b[1])[2]-pr(...a[1])[2]);const col={red:'#c81e1e',blue:'#1e46c8',yellow:'#e6dc28'};
  const body=(P,z0,z1,c)=>{const [u0,w0,d]=pr(P[0],P[1],z0),[,w1]=pr(P[0],P[1],z1),hw=0.25*q[2]/d;x.fillStyle=c;x.fillRect(u0-hw,w1,2*hw,w0-w1)};
  // red = striped red/white shirts (like the home side's), the referee in black
  col.ref='#151515';const stripes=(P,z0,z1)=>{const [u0,w0,d]=pr(P[0],P[1],z0),[,w1]=pr(P[0],P[1],z1),hw=0.25*q[2]/d;for(let k=0;k<4;k++){x.fillStyle=k%2?'#f2f2f2':'#c81e1e';x.fillRect(u0-hw+k*hw/2,w1,hw/2,w0-w1)}};
  const draw=([n,P])=>{body(P,0,0.5,'#d9a77c');body(P,0.5,0.9,'#111');const k=scene.people[n].kit;if(k==='red')stripes(P,0.9,1.8);else body(P,0.9,1.8,col[k])};
  const bz=pr(...ball)[2];let ballDrawn=false;
  for(const e of order){if(!ballDrawn&&pr(...e[1])[2]<bz){const [u,w]=pr(ball[0],ball[1],ball[2]+0.11);x.fillStyle='#fdfdfd';x.beginPath();x.arc(u,w,Math.max(3,0.11*q[2]/bz),0,7);x.fill();ballDrawn=true}draw(e)}
  if(!ballDrawn){const [u,w]=pr(ball[0],ball[1],ball[2]+0.11);x.fillStyle='#fdfdfd';x.beginPath();x.arc(u,w,Math.max(3,0.11*q[2]/bz),0,7);x.fill()}
 },{scene,t,q,people,ball:SC.ball(t),close});
 await (await p.$('#c')).screenshot({path:`${out}/frames/f${String(i).padStart(4,'0')}.png`})}
await b.close();
execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(SC.FPS),'-i',`${out}/frames/f%04d.png`,'-c:v','libvpx','-b:v','12M','-crf','4','-g','25','-pix_fmt','yuv420p',`${out}/synth.webm`]);
rmSync(out+'/frames',{recursive:true});writeFileSync(out+'/truth.json',JSON.stringify({C:SC.C,shots:SC.SHOTS}));
console.log(JSON.stringify({out:`${out}/synth.webm`,frames:SC.FPS*SC.DUR}));
