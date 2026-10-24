#!/usr/bin/env node
// End-to-end test of the page toolkit (dist/gk3.js) on the synthetic clip (make.mjs): shots, camera, cast, tracking,
// ball, spec — every result compared with the known answer. The answers the agent would give by looking (which
// blob is who, which candidate is the ball) are taken from the truth, so this tests the machine part only.
//   node scripts/video-replay/bundle.mjs && node scripts/video-replay/synth/make.mjs /tmp/synth && node scripts/video-replay/synth/run.mjs /tmp/synth
import {readFileSync,statSync,createReadStream} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import * as SC from './scene.mjs';
import {camera,aim} from '../core.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const dir=process.argv[2]||'synth-out',file=dir+'/synth.webm',size=statSync(file).size;
const srv=createServer((q,s)=>{if(q.url.startsWith('/v.webm')){const m=/bytes=(\d+)-(\d*)/.exec(q.headers.range||'');const a=m?+m[1]:0,b=m&&m[2]?+m[2]:size-1;
  s.writeHead(m?206:200,{'Content-Type':'video/webm','Accept-Ranges':'bytes','Content-Length':b-a+1,...(m?{'Content-Range':`bytes ${a}-${b}/${size}`}:{})});createReadStream(file,{start:a,end:b}).pipe(s)}
 else{s.writeHead(200,{'Content-Type':'text/html'});s.end('<body style="margin:0;background:#000"><video id=v src="/v.webm" muted playsinline style="width:960px"></video></body>')}}).listen(0);
const port=srv.address().port,b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),p=await b.newPage({viewport:{width:1280,height:720}});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(`http://127.0.0.1:${port}/?v=synth`);await p.waitForFunction(()=>document.querySelector('video').readyState>=2);
await p.evaluate(readFileSync(new URL(process.env.GK_MIN?'../dist/gk3.min.js':'../dist/gk3.js',import.meta.url),'utf8'));
const run=async(js)=>p.evaluate(js);const loop=async js=>{for(let k=0;k<40;k++){const r=await run(js);if(r?.done!==false)return r}throw new Error('never done: '+js)};
const truthQ=t=>SC.pose(t,aim),pxOf=(t,P,z=0)=>camera(SC.C,truthQ(t))(P[0],P[1],z);
const report={},fail=[];const ok=(name,cond,info)=>{report[name]={ok:!!cond,...info};if(!cond)fail.push(name)};
await run(`GK.goal({id:'t1',from:0,to:5.96,attacks:'right',step:0.3,reset:true})`);
// 1 shots: two cuts, at 3 s and 4 s
const shots=await run('GK.shots()');const cuts=shots.map(s=>s.split(' ')[1]);
ok('shots',shots.length===3&&/close|mid/.test(shots[1])&&/wide/.test(shots[0])&&/wide/.test(shots[2]),{shots});
// 2 camera: position and per-frame pose for both wide shots
const c1=await loop(`GK.cam('S1')`),c2=await loop(`GK.cam('S3')`);
const st=await run('GK._.state()');const Cs=st.cams.map(C=>Math.hypot(...C.map((v,i)=>v-SC.C[i])));
ok('camera position',Cs.length===1&&Cs[0]<1.5,{cams:st.cams,err_m:Cs.map(x=>+x.toFixed(2)),S1:c1.grades,S3:c2.grades,missing:[...(c1.missing||[]),...(c2.missing||[])]});
let worst=0;const perFrame={};for(const [t,f] of Object.entries(st.frames)){const pr=camera(st.cams[f.ci],f.q);let e=0;for(const P of [[88,30],[95,40],[100,34]]){const [u,w]=pr(...P),[u0,w0]=pxOf(+t,P);e=Math.max(e,Math.hypot(u-u0,w-w0))}perFrame[t]=+e.toFixed(1)+f.grade;worst=Math.max(worst,e)}
ok('camera per frame',worst<6&&Object.keys(st.frames).length>=16,{frames:Object.keys(st.frames).length,worstPx:+worst.toFixed(1),perFrame});
// 3 cast at 1.2 s: name each blob after the nearest true person
const t0=1.2,list=await run(`GK.cast(${t0})`),names={};
for(const line of list){const [n,xy]=line.split(' ');if(xy==='?')continue;const P=xy.split(',').map(Number);let best=null;
 for(const k of Object.keys(SC.PEOPLE)){const d=Math.hypot(P[0]-SC.at(k,t0)[0],P[1]-SC.at(k,t0)[1]);if(d<2&&(!best||d<best.d))best={k,d}}if(best&&!Object.values(names).includes(best.k))names[n]=best.k}
ok('cast',Object.keys(names).length===7,{blobs:list.length,named:names});
await run(`GK.cast(${t0},${JSON.stringify(names)})`);
// 4 tracking
const tr=await loop('GK.track()');const st2=await run('GK._.state()');let terr=0,tmiss=0;
const bad=[];let tsum=0,tn=0;for(const [k,m] of Object.entries(st2.tracks))for(const [t,P] of Object.entries(m)){if(!P){tmiss++;continue}const e=Math.hypot(P[0]-SC.at(k,+t)[0],P[1]-SC.at(k,+t)[1]);tsum+=e;tn++;if(e>1.5)bad.push(`${k}@${t} ${e.toFixed(1)}m`);terr=Math.max(terr,e)}
if(process.env.DUMP)(await import('node:fs')).writeFileSync(process.env.DUMP,JSON.stringify(st2));
ok('tracking',terr<2&&tsum/tn<0.5&&tmiss<=0.15*(tn+tmiss),{mean_m:+(tsum/tn).toFixed(2),worst_m:+terr.toFixed(2),missing:tmiss,misses:tr.misses,bad});
// 5 touches + ball: pick the candidate nearest the true ball in every frame
for(const x of SC.TOUCHES)await run(`GK.touch(${x.t},'${x.who}',${JSON.stringify({air:!!x.air,...(x.P?{P:x.P,z:x.z}:{})})})`);
// a ball no candidate catches is pointed at by pixel, as the agent would from the sheet
const ft=Object.keys(st2.frames).map(Number).sort((a,b)=>a-b);let answered=0,pointed=0;
for(let pg=0;pg*12<ft.length;pg++){await run(`GK.ball(null,${pg})`);const bc=(await run('GK._.state()')).bc,ans={};
 for(const [t,cands] of Object.entries(bc)){const B=SC.ball(+t),[u,w]=pxOf(+t,B,B[2]);let best=null;cands.forEach((c,i)=>{const d=Math.hypot(c[0]-u,c[1]-w);if(d<12&&(!best||d<best.d))best={i:i+1,d}});if(best){ans[t]=best.i;answered++}else if(B[2]<0.05&&+t<=5){ans[t]=[Math.round(u),Math.round(w)];pointed++}}
 await run(`GK.ball(${JSON.stringify(ans)})`)}
const spec=JSON.parse(await run(`GK.spec({goalId:'t1'})`));let berr=0,zerr=0;const bbad=[];
for(const [t,r] of Object.entries(spec.export.records)){const B=SC.ball(+t);if(!r.ball||+t>5)continue;/* after the goal-line crossing (5.0) the ball rests in the net: not part of a replay */const e=Math.hypot(r.ball[0]-B[0],r.ball[1]-B[1]);if(e>1.2||Math.abs((r.ballZ||0)-B[2])>0.8)bbad.push(`${t} ${e.toFixed(1)}m z${r.ballZ||0}/${B[2].toFixed(1)}`);berr=Math.max(berr,e);zerr=Math.max(zerr,Math.abs((r.ballZ||0)-B[2]))}
ok('ball',berr<1.2&&zerr<0.8,{answered,pointed,frames:ft.length,worst_m:+berr.toFixed(2),worstZ_m:+zerr.toFixed(2),bad:bbad});
ok('spec',Object.keys(spec.export.records).length===ft.length&&Object.keys(spec.roles).length===7,{bytes:JSON.stringify(spec).length});
ok('no page errors',!errors.length,{errors});
await b.close();srv.close();console.log(JSON.stringify(report,null,1));if(fail.length){console.error('FAILED: '+fail.join(', '));process.exit(1)}
