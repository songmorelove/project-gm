"use client";
/**
 * Opposition Report › Goals 3D: the opponent's goals scored and conceded, replayed on a simple 3D pitch.
 * Positions are approximate reconstructions from official highlight videos and are always labelled as such.
 */
import {useEffect,useMemo,useRef,useState} from 'react';
import {Pause,Play,ChevronLeft,ChevronRight,RotateCcw,ExternalLink} from 'lucide-react';
import {at,replaysFor,videoTime,type ClubReplay} from '@/application/goal-replays';
import {useI18n} from './i18n';
import './goal-replay-3d.css';

// Playback follows the game clock (frame times, freezes of a replay taken out), slowed to 60 % of real time so a
// move can be followed; frames without times (older goals) play at one key frame per 1/0.9 s as before.
const RATE=0.6,SPEED=0.9;
type Scene={render:(goal:ClubReplay,u:number)=>void;setView:(angle:number)=>void;dispose:()=>void};

async function makeScene(canvas:HTMLCanvasElement):Promise<Scene>{
 const THREE=await import('three');
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setClearColor(0x10291c);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,1,600);
 const P=(x:number,y:number,h=0)=>new THREE.Vector3(x-52.5,h,y-34);
 scene.add(new THREE.AmbientLight(0xffffff,0.85));const sun=new THREE.DirectionalLight(0xffffff,0.9);sun.position.set(-30,70,40);scene.add(sun);
 for(let i=0;i<10;i++){const s=new THREE.Mesh(new THREE.PlaneGeometry(10.5,68),new THREE.MeshLambertMaterial({color:i%2?0x2f7d3b:0x378c44}));s.rotation.x=-Math.PI/2;s.position.copy(P(5.25+i*10.5,34));scene.add(s)}
 const lineMat=new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.8});
 const line=(pts:[number,number][])=>scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p=>P(p[0],p[1],.03))),lineMat));
 const arc=(cx:number,cy:number,r:number,a0:number,a1:number)=>{const p:[number,number][]=[];for(let a=a0;a<=a1;a+=4){const t=a*Math.PI/180;p.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}return p};
 line([[0,0],[105,0],[105,68],[0,68],[0,0]]);line([[52.5,0],[52.5,68]]);line(arc(52.5,34,9.15,0,360));
 for(const g of [0,105]){const s=g?-1:1;line([[g,13.85],[g+s*16.5,13.85],[g+s*16.5,54.15],[g,54.15]]);line([[g,24.85],[g+s*5.5,24.85],[g+s*5.5,43.15],[g,43.15]]);
  line(g?arc(94,34,9.15,127,233):arc(11,34,9.15,-53,53));
  const post=new THREE.MeshLambertMaterial({color:0xffffff});
  for(const y of [30.34,37.66]){const m=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,2.44,8),post);m.position.copy(P(g,y,1.22));scene.add(m)}
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,7.32,8),post);bar.rotation.x=Math.PI/2;bar.position.copy(P(g,34,2.44));scene.add(bar);
  const net=new THREE.Mesh(new THREE.BoxGeometry(1.6,2.44,7.32),new THREE.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:.18}));net.position.copy(P(g-s*.8,34,1.22));scene.add(net)}
 const dynamic=new THREE.Group();scene.add(dynamic);
 const labels=new Map<string,import('three').SpriteMaterial>();
 const label=(text:string,color:string)=>{const key=text+color;let m=labels.get(key);if(!m){const c=document.createElement('canvas');c.width=128;c.height=64;const x=c.getContext('2d')!;x.fillStyle=color;x.beginPath();x.roundRect(10,6,108,52,14);x.fill();x.fillStyle='#fff';x.font='bold 38px sans-serif';x.textAlign='center';x.fillText(text,64,45);m=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false});labels.set(key,m)}
  const s=new THREE.Sprite(m);s.scale.set(5,2.5,1);return s};
 const body=new THREE.CylinderGeometry(.75,.75,1.9,18),shadow=new THREE.CircleGeometry(1.05,18),ballGeo=new THREE.SphereGeometry(.65,16,16);
 const mats={attack:new THREE.MeshLambertMaterial({color:0xdc2626}),defend:new THREE.MeshLambertMaterial({color:0x2563eb}),gk:new THREE.MeshLambertMaterial({color:0xfacc15}),
  shadow:new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.25}),ball:new THREE.MeshLambertMaterial({color:0xffffff}),
  trailA:new THREE.LineDashedMaterial({color:0xf87171,dashSize:.9,gapSize:.6}),trailB:new THREE.LineBasicMaterial({color:0xfde047})};
 let angle=0;
 // Camera: from the near touchline, a little behind the move, swung by `angle` around the attacked goal area.
 // Camera frames every player and the ball of the whole move (plus the goal), swung by `angle`.
 let fitFor:ClubReplay|null=null,frame={T:P(93,34),r:34};
 const place=(goal:ClubReplay)=>{if(fitFor!==goal){fitFor=goal;let x0=105,x1=0,y0=68,y1=0;const add=(x:number,y:number)=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)};
   add(105,30);add(105,38);for(const f of goal.frames){add(...f.ball);for(const p of [...f.attack,...f.defend])add(p.x,p.y)}
   const T=P((x0+x1)/2+1,(y0+y1)/2+1.5);const ext=Math.max(x1-x0,(y1-y0)*1.15,24);frame={T,r:ext*1.18};}
  const {T,r}=frame,c=Math.cos(angle),sn=Math.sin(angle),dx=-0.62*r,dz=0.62*r;camera.position.set(T.x+dx*c-dz*sn,0.62*r,T.z+dx*sn+dz*c);camera.lookAt(T)};
 const resize=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};
 let last:{goal:ClubReplay;u:number}|null=null;
 function render(goal:ClubReplay,u:number){last={goal,u};resize();place(goal);
  dynamic.clear();const F=goal.frames;
  // Colours follow the move: the scoring side red, the defending side blue (keeper yellow).
  const attackCol=goal.attackColor,defendCol=goal.defendColor;mats.attack.color.set(attackCol);mats.defend.color.set(defendCol);
  for(const side of ['attack','defend'] as const)for(const p of F[0][side]){
   const pos=at(F,u,f=>{const q=f[side].find(x=>x.id===p.id);return q?[q.x,q.y]:null});if(!pos)continue;
   const m=new THREE.Mesh(body,p.gk?mats.gk:mats[side]);m.position.copy(P(pos[0],pos[1],.95));dynamic.add(m);
   const s=new THREE.Mesh(shadow,mats.shadow);s.rotation.x=-Math.PI/2;s.position.copy(P(pos[0],pos[1],.04));dynamic.add(s);
   if(p.no!==null){const l=label('#'+p.no,side==='attack'?attackCol:defendCol);l.position.copy(P(pos[0],pos[1],3.2));dynamic.add(l)}
   const trail:import('three').Vector3[]=[];for(let v=0;v<=u+1e-6;v+=0.1){const q=at(F,Math.min(v,u),f=>{const z=f[side].find(x=>x.id===p.id);return z?[z.x,z.y]:null});if(q)trail.push(P(q[0],q[1],.06))}
   if(side==='attack'&&trail.length>1){const t=new THREE.Line(new THREE.BufferGeometry().setFromPoints(trail),mats.trailA);t.computeLineDistances();dynamic.add(t)}}
  // Ball height: measured (ballZ, a corner or a cross in the air) when the goal has it, else a small hop per step
  const measuredZ=F.some(f=>f.ballZ!==undefined);
  const ball:import('three').Vector3[]=[];for(let v=0;v<=u+1e-6;v+=0.05){const k=Math.min(v,u),q=at(F,k,f=>f.ball)!;const i=Math.floor(Math.min(k,F.length-1.001));
   const z=measuredZ?at(F,k,f=>[f.ballZ??0,0])![0]:F[i+1]?.shot?0.6:Math.sin((k-i)*Math.PI)*0.9;ball.push(P(q[0],q[1],.4+z))}
  if(ball.length>1)dynamic.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ball),mats.trailB));
  const b=new THREE.Mesh(ballGeo,mats.ball);b.position.copy(ball[ball.length-1]??P(F[0].ball[0],F[0].ball[1],.4));dynamic.add(b);
  renderer.render(scene,camera)}
 return {render,setView:a=>{angle=a;if(last)render(last.goal,last.u)},dispose:()=>{renderer.dispose()}};
}

export function GoalReplay3D({club}:{club:string}){
 const {t,locale,teamName}=useI18n();
 // ?drafts=1 also lists goals that failed the quality gates, for review (never linked from the app)
 const [drafts,setDrafts]=useState(false);useEffect(()=>{setDrafts(new URLSearchParams(window.location.search).get('drafts')==='1')},[]);
 const goals=useMemo(()=>replaysFor(club,{drafts}),[club,drafts]);
 const [id,setId]=useState<string|null>(null);
 const goal=goals.find(g=>g.match.providerMatchId+g.id===id)??goals[0]??null;
 const [u,setU]=useState(0),[playing,setPlaying]=useState(true),[angle,setAngle]=useState(0);
 const canvas=useRef<HTMLCanvasElement>(null),scene=useRef<Scene|null>(null),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 const end=goal?goal.frames.length-1:0;
 useEffect(()=>{let live=true;const c=canvas.current;if(!c)return;
  makeScene(c).then(s=>{if(!live){s.dispose();return}scene.current=s;setReady(true)}).catch(()=>setFailed(true));
  return()=>{live=false;scene.current?.dispose();scene.current=null}},[goal===null]);
 useEffect(()=>{setU(0);setPlaying(true)},[goal?.id,goal?.match.providerMatchId]);
 useEffect(()=>{if(!playing||!goal)return;let raf=0,prev=performance.now();
  const T=goal.frames.map(f=>f.time??f.video),timed=T.every(x=>x!=null);
  const tick=(now:number)=>{const dt=(now-prev)/1000;prev=now;setU(v=>{const i=Math.min(end-1,Math.floor(v)),gap=timed?Math.max(0.04,T[i+1]!-T[i]!):1/SPEED*RATE;const n=Math.min(end,v+dt*RATE/gap);if(n>=end)setPlaying(false);return n});raf=requestAnimationFrame(tick)};
  raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf)},[playing,goal,end]);
 useEffect(()=>{if(ready&&goal)scene.current?.render(goal,u)},[ready,goal,u]);
 useEffect(()=>{scene.current?.setView(angle)},[angle]);
 useEffect(()=>{const c=canvas.current;if(!c)return;const ro=new ResizeObserver(()=>{if(ready&&goal)scene.current?.render(goal,u)});ro.observe(c);return()=>ro.disconnect()});
 // Drag sideways to swing the camera around the goal.
 const drag=useRef<number|null>(null);
 if(!goals.length)return <div className="or-empty gr-empty"><h2>{t('No goal replays for this opponent yet')}</h2><p>{t('Goal replays are drawn by hand from official highlight videos, one match at a time.')}</p></div>;
 const forGoals=goals.filter(g=>g.forClub),against=goals.filter(g=>!g.forClub);
 const item=(g:ClubReplay)=><button type="button" key={g.match.providerMatchId+g.id} aria-pressed={g===goal} onClick={()=>setId(g.match.providerMatchId+g.id)}>
  <b>{g.minute}′</b><span><strong>#{g.scorer} · {g.score}</strong><small>{g.forClub?t('vs {team}',{team:teamName(g.concedingTeam)}):t('by {team}',{team:teamName(g.scoringTeam)})}</small></span><i data-for={g.forClub||undefined}>{g.status==='draft'?t('Draft'):g.forClub?t('Scored'):t('Conceded')}</i></button>;
 const stepTo=(v:number)=>{setPlaying(false);setU(Math.max(0,Math.min(end,v)))};
 const m=goal!.match;
 return <div className="gr">
  <aside className="gr-list" aria-label={t('Goals')}>
   <h3>{t('{team} scored · {n}',{team:teamName(club),n:forGoals.length})}</h3>{forGoals.map(item)}
   <h3>{t('{team} conceded · {n}',{team:teamName(club),n:against.length})}</h3>{against.map(item)}
  </aside>
  <div className="gr-stage">
   <canvas ref={canvas} aria-label={t('3D goal replay')} onPointerDown={e=>{drag.current=e.clientX;(e.target as HTMLElement).setPointerCapture(e.pointerId)}}
    onPointerMove={e=>{if(drag.current===null)return;const dx=e.clientX-drag.current;drag.current=e.clientX;setAngle(a=>Math.max(-1.1,Math.min(1.1,a+dx/260)))}} onPointerUp={()=>{drag.current=null}}/>
   {failed&&<p className="gr-fail">{t('3D view is not available in this browser.')}</p>}
   <span className="gr-cap">{goal!.minute}′ · #{goal!.scorer} · {teamName(goal!.scoringTeam)} {goal!.score}</span>
   <span className="gr-legend"><span><i style={{background:goal!.attackColor}}/>{teamName(goal!.scoringTeam)}</span><span><i style={{background:goal!.defendColor}}/>{teamName(goal!.concedingTeam)}</span><span><i style={{background:'#fff',border:'1px solid #94a3b8'}}/>{t('Ball')}</span></span>
   <div className="gr-ctrl">
    <button type="button" aria-label={playing?t('Pause'):t('Play')} onClick={()=>{if(u>=end){setU(0)}setPlaying(p=>!p||u>=end)}}>{playing?<Pause size={14}/>:<Play size={14}/>}</button>
    <button type="button" aria-label={t('Previous step')} onClick={()=>stepTo(Math.ceil(u)-1)}><ChevronLeft size={14}/></button>
    <input type="range" min={0} max={end} step={0.01} value={u} aria-label={t('Replay position')} onChange={e=>stepTo(Number(e.target.value))}/>
    <button type="button" aria-label={t('Next step')} onClick={()=>stepTo(Math.floor(u)+1)}><ChevronRight size={14}/></button>
    <b>{t('Step {a} / {b}',{a:Math.min(end+1,Math.floor(u)+1),b:end+1})}{(()=>{const f=goal!.frames[Math.min(end,Math.round(u))];return f?.video!=null?` · ${videoTime(f.video)}.${String(Math.round((f.video%1)*10))}`:''})()}</b>
    <button type="button" aria-label={t('Reset view')} onClick={()=>setAngle(0)}><RotateCcw size={13}/></button>
   </div>
  </div>
  <aside className="gr-side">
   <h3>{t('What happened')}</h3>
   <p>{locale==='th'?goal!.summaryTh:goal!.summary}</p>
   <dl className="gr-facts"><div><dt>{t('Match')}</dt><dd>{teamName(m.home)} {m.score.replace('-','–')} {teamName(m.away)}</dd></div>
    <div><dt>{t('Date')}</dt><dd>{new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',year:'numeric'}).format(new Date(m.date+'T12:00:00Z'))}</dd></div>
    <div><dt>{t('Pattern')}</dt><dd>{goal!.tags.map(x=>t(x)).join(' · ')}</dd></div>
    {goal!.measurements?.passDistanceM!=null&&<div><dt>{t('Final pass · shot distance')}</dt><dd>{t('{a} m · {b} m',{a:goal!.measurements.passDistanceM,b:goal!.measurements.shotDistanceM??'—'})}</dd></div>}
    {goal!.measurements?.defendersBetweenBallAndGoalAtShot!=null&&<div><dt>{t('In the shooting lane at the shot (incl. keeper)')}</dt><dd>{goal!.measurements.defendersBetweenBallAndGoalAtShot}</dd></div>}</dl>
   <p className="gr-src">{goal!.status==='draft'?<><b>{t('Draft')}:</b> {locale==='th'?goal!.draftReasonTh:goal!.draftReason} </>:null}{goal!.method==='measured'&&goal!.confidence==='low'?t('Measured from the official highlight video ({from}–{to}), low confidence: few pitch lines were visible in several frames, so positions may be off by several metres.',{from:videoTime(goal!.videoFrom),to:videoTime(goal!.videoTo)}):goal!.method==='measured'?t('Measured from the official highlight video ({from}–{to}): pitch lines fitted in every frame, positions about ±1 m in the box, ±2 m further out. Between two measurements a player out of shot moves in a straight line.',{from:videoTime(goal!.videoFrom),to:videoTime(goal!.videoTo)}):t('Approximate reconstruction from the official highlight video ({from}–{to}). Positions are estimates; only players visible in the video are shown.',{from:videoTime(goal!.videoFrom),to:videoTime(goal!.videoTo)})}
    {' '}<a href={`${m.source.url}&t=${goal!.videoFrom}s`} target="_blank" rel="noreferrer">{t('Watch the clip')}<ExternalLink size={11}/></a></p>
  </aside>
 </div>;
}
