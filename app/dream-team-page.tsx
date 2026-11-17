"use client";
/**
 * สร้างทีมในฝัน (owner, 16 Nov 2026: a button that opens "build your dream team", content for fans). Pick a formation,
 * tap a place on the pitch, choose a player of this season's Thai League 1–3 squads (official data), name the team,
 * then copy the link or save a picture to post. The link carries the whole team, so a shared team opens as it was
 * built. The picture is drawn here from names, shirt numbers and clubs only (no official photos or crests in it).
 */
import {useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {Bookmark,Check,Copy,Download,Link2,LogIn,Move,RotateCcw,Search,Share2,Star,Trash2,X} from 'lucide-react';
import {dataVersion,onSeasonData,seasonData,seasonLoadState} from '@/application/football-store';
import {isThai,searchRows,type SearchRow} from '@/application/player-search';
import {bangkokToday} from '@/application/matchday-fixture-state.mjs';
import {FORMATION_GROUPS,TEAM_NAME_MAX,decodeTeam,dropTarget,emptyTeam,encodeTeam,moveSpot,place,placesOf,swapPlayers,teamFacts,withFormation,type DreamTeam,type Role,type Spot} from '@/application/dream-team';
import {usePublicFootballContext} from './public-football-context';
import {changeError,changeMemberData,newTeamId,signInHref,useMemberData} from './member-account';
import {ClubCrest} from './club-crest';
import {useI18n} from './i18n';
import './dream-team-page.css';

const STORE='gm-dream-team';
/** The id a player keeps in links: the official person id (one person may have rows at two clubs). */
const idOf=(r:SearchRow)=>r.player.providerPersonId!==null&&r.player.providerPersonId!==undefined?String(r.player.providerPersonId):r.player.rowKey.replace(/[^A-Za-z0-9_-]/g,'').slice(0,60);
const LEAGUES=['T1','T2','T3'] as const;
const ROLE_LABEL:Record<Role,string>={GK:'Goalkeeper',DF:'Defender',MF:'Midfielder',FW:'Forward'};

export function DreamTeamRoute(){
 useSyncExternalStore(onSeasonData,dataVersion,dataVersion);
 const context=usePublicFootballContext();
 const {t,teamName,personName,locale}=useI18n();
 const season=context?.selection.season??seasonData().seasonLabel;
 const loaded=seasonData().seasonLabel===season&&seasonLoadState()!=='pending';
 const rows=useMemo(()=>loaded?searchRows(bangkokToday()):[],
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [loaded,dataVersion()]);
 const byId=useMemo(()=>{const m=new Map<string,SearchRow>();for(const r of rows){const id=idOf(r),o=m.get(id);if(!o||(r.minutes??0)>(o.minutes??0))m.set(id,r)}return m},[rows]);
 const [team,setTeam]=useState<DreamTeam>(()=>emptyTeam());
 const [started,setStarted]=useState(false);
 // The saved team being edited (signed in, free mode): saving again replaces it on the account (member-account.tsx).
 const [savedId,setSavedId]=useState<string|null>(null);
 const [active,setActive]=useState<number|null>(null);
 // A shared link opens that team; otherwise the team this browser built last time (kept only in this browser).
 useEffect(()=>{
  const q=new URLSearchParams(location.search);let next:DreamTeam|null=q.has('f')||q.has('p')?decodeTeam(location.search):null;
  const kept=q.get('t');if(next&&kept&&/^[A-Za-z0-9_-]{6,32}$/.test(kept))setSavedId(kept);
  if(!next){try{const s=localStorage.getItem(STORE);if(s)next=decodeTeam(s)}catch{/* private mode */}}
  if(next)setTeam(next);setStarted(true);
 },[]);
 useEffect(()=>{if(!started)return;const qs=encodeTeam(team);try{localStorage.setItem(STORE,qs)}catch{/* private mode */}
  history.replaceState(history.state,'','/dream-team?'+qs+(savedId?`&t=${savedId}`:''))},[team,started,savedId]);
 const slots=placesOf(team);
 const picked=team.picks.map(id=>id?byId.get(id)??null:null);
 const name=(r:SearchRow)=>personName(r.player.name,r.player.nameTh);
 const facts=teamFacts(picked.filter((r):r is SearchRow=>!!r).map(r=>({id:idOf(r),club:r.club,league:r.league,nationalityThai:isThai(r.player),age:r.age,goals:r.goals,minutes:r.minutes})));
 const choose=(id:string|null)=>{if(active===null)return;setTeam(x=>place(x,active,id));setActive(null)};
 // Dragging (owner, 16 Nov 2026: "ลากตำแหน่งได้ด้วย"): press and move a player to put him anywhere on the pitch; drop
 // him on another player and the two swap. A press without moving still opens the player list. Arrow keys move the
 // focused player (Shift: further).
 const pitch=useRef<HTMLDivElement>(null);
 const drag=useRef<{i:number;x0:number;y0:number;moved:boolean;pointer:number}|null>(null);
 // After a drag the browser may or may not send a click; any click in the next moment is the end of that drag.
 const skipClickUntil=useRef(0);
 const [dragAt,setDragAt]=useState<{i:number;at:Spot}|null>(null);
 const spotOf=(e:{clientX:number;clientY:number}):Spot=>{const r=pitch.current!.getBoundingClientRect();
  return {x:Math.min(97,Math.max(3,(e.clientX-r.left)/r.width*100)),y:Math.min(97,Math.max(3,(e.clientY-r.top)/r.height*100))}};
 const onDown=(i:number)=>(e:React.PointerEvent<HTMLButtonElement>)=>{if(e.button!==0)return;
  drag.current={i,x0:e.clientX,y0:e.clientY,moved:false,pointer:e.pointerId};try{e.currentTarget.setPointerCapture(e.pointerId)}catch{/* old browser */}};
 const onMove=(e:React.PointerEvent<HTMLButtonElement>)=>{const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  if(!d.moved&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<6)return;
  if(!d.moved){d.moved=true;setActive(null)}
  setDragAt({i:d.i,at:spotOf(e)})};
 const onUp=(e:React.PointerEvent<HTMLButtonElement>)=>{const d=drag.current;drag.current=null;if(!d||!d.moved)return;
  skipClickUntil.current=Date.now()+350;const at=spotOf(e);const target=dropTarget(slots,d.i,at);
  setTeam(x=>target!==null?swapPlayers(x,d.i,target):moveSpot(x,d.i,at));setDragAt(null)};
 const onCancel=()=>{drag.current=null;setDragAt(null)};
 const onKey=(i:number)=>(e:React.KeyboardEvent<HTMLButtonElement>)=>{const step=e.shiftKey?5:2;
  const d={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];if(!d)return;
  e.preventDefault();setTeam(x=>moveSpot(x,i,{x:slots[i].x+d[0],y:slots[i].y+d[1]}))};
 const hover=dragAt?dropTarget(slots,dragAt.i,dragAt.at):null;
 const moved=team.spots.some(Boolean);
 if(!loaded)return <section className="dt"><Head season={season}/><div className="dt-loading" role="status" aria-busy="true">{t('Loading the {season} squads…',{season})}</div></section>;
 return <section className="dt" aria-labelledby="dt-title">
  <Head season={season}/>
  <div className="dt-layout">
   <div className="dt-main">
    <div className="dt-tools">
     <label className="dt-formation"><span>{t('Formation')}</span>
      <select value={team.formation} onChange={e=>{const f=e.target.value;setTeam(x=>withFormation(x,f))}}>
       {FORMATION_GROUPS.map(g=><optgroup key={g.label} label={t(g.label)}>{g.names.map(f=><option key={f} value={f}>{f}</option>)}</optgroup>)}
      </select></label>
     <label className="dt-name"><span className="sr-only">{t('Team name')}</span>
      <input value={team.name} maxLength={TEAM_NAME_MAX} onChange={e=>{const v=e.target.value;setTeam(x=>({...x,name:v}))}} placeholder={t('Name your team')}/></label>
    </div>
    <div className="dt-pitch" ref={pitch} aria-label={t('Pitch: tap a place to choose a player')}>
     <div className="dt-lines" aria-hidden><i className="dt-half"/><i className="dt-circle"/><i className="dt-box dt-box-top"/><i className="dt-box dt-box-bottom"/></div>
     {slots.map((s,i)=>{const r=picked[i],at=dragAt?.i===i?dragAt.at:s;return <button key={i} type="button" className="dt-slot" data-role={s.role} data-filled={r?'':undefined}
      data-dragging={dragAt?.i===i?'':undefined} data-drop={hover===i?'':undefined} aria-pressed={active===i}
      style={{left:`${at.x}%`,top:`${at.y}%`}} onPointerDown={onDown(i)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onKeyDown={onKey(i)}
      onClick={()=>{if(Date.now()<skipClickUntil.current)return;setActive(active===i?null:i)}}
      aria-label={r?`${t(ROLE_LABEL[s.role])}: ${name(r)}, ${teamName(r.club)}`:t('Choose a {role}',{role:t(ROLE_LABEL[s.role]).toLowerCase()})}>
      <span className="dt-dot">{r?.player.photo?<>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={r.player.photo} alt="" loading="lazy" referrerPolicy="no-referrer" draggable={false}/></>:r?<b>{r.player.shirtNumber??s.role}</b>:<em>+</em>}</span>
      <span className="dt-label"><b>{r?name(r):s.role}</b>{r&&<small>{teamName(r.club)}</small>}</span>
     </button>})}
    </div>
    <p className="dt-tip"><Move size={13} aria-hidden/>{t('Tap a player to change him · drag to move him · drop on another player to swap')}
     {moved&&<button type="button" onClick={()=>setTeam(x=>withFormation(x,x.formation))}><RotateCcw size={12} aria-hidden/>{t('Back to the formation')}</button>}</p>
   </div>
   <aside className="dt-side">
    {active!==null?<Picker slot={slots[active]} current={team.picks[active]} rows={rows} picks={team.picks} onChoose={choose} onClose={()=>setActive(null)}/>
     :<Summary team={team} facts={facts} picked={picked} season={season} savedId={savedId} onSaved={setSavedId} onReset={()=>{setSavedId(null);setTeam(emptyTeam(team.formation))}}/>}
   </aside>
  </div>
  <p className="dt-foot">{t('Players and figures: official Thai League 1–3 data, season {season} (league matches). Your team is kept in this browser and in the link you share.',{season})}</p>
 </section>;
}

// The season is the one chosen on the site (this season unless the visitor picked an earlier one).
function Head({season}:{season:string}){
 const {t}=useI18n();
 return <header className="dt-head"><p className="dt-kicker"><Star size={13} aria-hidden/>{t('For fans')}</p><h1 id="dt-title">{t('Build your dream team')}</h1>
  <p>{t('Pick a formation and eleven players from Thai League 1–3, season {season}, then share it.',{season})}</p></header>;
}

function Picker({slot,current,rows,picks,onChoose,onClose}:{slot:{role:Role};current:string|null;rows:SearchRow[];picks:(string|null)[];onChoose:(id:string|null)=>void;onClose:()=>void}){
 const {t,teamName,personName}=useI18n();
 // Thai League 1 first (the names fans know best); T2 and T3 are one tap away.
 const [q,setQ]=useState(''),[leagues,setLeagues]=useState<string[]>(['T1']),[anyRole,setAnyRole]=useState(false),[club,setClub]=useState('all'),[shown,setShown]=useState(40);
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{setShown(40);if(matchMedia('(min-width: 761px)').matches)input.current?.focus()},[slot]);
 const clubs=useMemo(()=>[...new Set(rows.filter(r=>leagues.includes(r.league)).map(r=>r.club))].sort((a,b)=>teamName(a).localeCompare(teamName(b),'th')),[rows,leagues,teamName]);
 const key=q.trim().normalize('NFC').toLocaleLowerCase();
 const seen=new Set<string>();
 const list=rows.filter(r=>leagues.includes(r.league)&&(anyRole||r.player.position===slot.role)&&(club==='all'||r.club===club)
  &&(!key||r.player.name.normalize('NFC').toLocaleLowerCase().includes(key)||(r.player.nameTh??'').normalize('NFC').toLocaleLowerCase().includes(key)||teamName(r.club).toLocaleLowerCase().includes(key)))
  .sort((a,b)=>(b.minutes??-1)-(a.minutes??-1)||a.player.name.localeCompare(b.player.name))
  .filter(r=>{const id=idOf(r);if(seen.has(id))return false;seen.add(id);return true});
 return <div className="dt-picker" role="dialog" aria-label={t('Choose a {role}',{role:t(ROLE_LABEL[slot.role]).toLowerCase()})}>
  <header><h2>{t('Choose a {role}',{role:t(ROLE_LABEL[slot.role]).toLowerCase()})}</h2><button type="button" className="dt-icon" onClick={onClose} aria-label={t('Close')}><X size={18}/></button></header>
  <label className="dt-search"><Search size={15} aria-hidden/><input ref={input} value={q} onChange={e=>{setQ(e.target.value);setShown(40)}} placeholder={t('Player or club')} aria-label={t('Search players')}/>
   {q&&<button type="button" onClick={()=>setQ('')} aria-label={t('Clear')}><X size={13}/></button>}</label>
  <div className="dt-filters">
   {LEAGUES.map(l=><button key={l} type="button" aria-pressed={leagues.includes(l)} onClick={()=>{setLeagues(x=>x.includes(l)?(x.length>1?x.filter(y=>y!==l):x):[...x,l]);setClub('all')}}>{l}</button>)}
   <button type="button" aria-pressed={anyRole} onClick={()=>setAnyRole(v=>!v)}>{t('Any position')}</button>
   <select value={club} onChange={e=>setClub(e.target.value)} aria-label={t('Club')}><option value="all">{t('All clubs')}</option>{clubs.map(c=><option key={c} value={c}>{teamName(c)}</option>)}</select>
  </div>
  {current&&<button type="button" className="dt-remove" onClick={()=>onChoose(null)}><Trash2 size={14} aria-hidden/>{t('Leave this place empty')}</button>}
  <p className="dt-count">{t('{n} players · most league minutes first',{n:list.length})}</p>
  <ul className="dt-list">{list.slice(0,shown).map(r=>{const id=idOf(r),inTeam=picks.includes(id);return <li key={r.key}>
   <button type="button" onClick={()=>onChoose(id)} aria-current={id===current?'true':undefined}>
    <span className="dt-face">{r.player.photo?<>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={r.player.photo} alt="" loading="lazy" referrerPolicy="no-referrer"/></>:<b>{r.player.shirtNumber??r.player.position}</b>}</span>
    <span className="dt-who"><b>{personName(r.player.name,r.player.nameTh)}</b><small><ClubCrest name={r.club}/>{teamName(r.club)} · {r.league} · {r.player.position}{r.age!==null?` · ${t('{n} yrs',{n:r.age})}`:''}</small></span>
    <span className="dt-stat"><b>{r.goals??'—'}</b><small>{t('goals')}</small></span>
    <span className="dt-stat"><b>{r.minutes??'—'}</b><small>{t('min')}</small></span>
    {inTeam&&<span className="dt-in" title={t('Already in your team: choosing moves him here')}><Check size={13} aria-hidden/></span>}
   </button></li>})}</ul>
  {list.length>shown&&<button type="button" className="dt-more" onClick={()=>setShown(n=>n+40)}>{t('Show more')}</button>}
  {!list.length&&<p className="dt-empty">{t('No player matches. Try another league, club or “Any position”.')}</p>}
 </div>;
}

function Summary({team,facts,picked,season,savedId,onSaved,onReset}:{team:DreamTeam;facts:ReturnType<typeof teamFacts>;picked:(SearchRow|null)[];season:string;savedId:string|null;onSaved:(id:string)=>void;onReset:()=>void}){
 const {t,teamName,personName}=useI18n();
 const [copied,setCopied]=useState(false),[busy,setBusy]=useState(false),[note,setNote]=useState<string|null>(null);
 const link=()=>`${location.origin}/dream-team?${encodeTeam(team)}`;
 const copy=async()=>{try{await navigator.clipboard.writeText(link());setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{setNote(link())}};
 const picture=async(share:boolean)=>{setBusy(true);setNote(null);
  try{
   const slots=placesOf(team);
   const blob=await drawTeam({title:team.name||t('My dream team'),subtitle:`${team.formation} · ${t('Thai League {season}',{season})}`,
    footer:`${t('Built on Project GM')} · ${location.host}`,
    players:slots.map((s,i)=>{const r=picked[i];return {x:s.x,y:s.y,role:s.role,number:r?.player.shirtNumber??null,name:r?personName(r.player.name,r.player.nameTh):null,club:r?teamName(r.club):null}})});
   const file=new File([blob],'dream-team.png',{type:'image/png'});
   const nav=navigator as Navigator&{canShare?:(d:unknown)=>boolean};
   if(share&&nav.canShare?.({files:[file]})){await navigator.share({files:[file],title:team.name||t('My dream team'),text:link()});}
   else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='dream-team.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
  }catch(e){if((e as Error)?.name!=='AbortError')setNote(t('Couldn’t make the picture on this device.'))}
  setBusy(false)};
 const canShare=typeof navigator!=='undefined'&&'share' in navigator;
 const filled=picked.filter(Boolean).length;
 return <div className="dt-summary">
  <header><h2>{team.name||t('My dream team')}</h2><span>{team.formation}</span></header>
  {filled===0?<p className="dt-hint">{t('Tap a place on the pitch to choose a player.')}</p>:<>
   <dl className="dt-facts">
    <div><dt>{t('Players')}</dt><dd>{filled}/11</dd></div>
    <div><dt>{t('Average age')}</dt><dd>{facts.averageAge??'—'}</dd></div>
    <div><dt>{t('Thai / foreign')}</dt><dd>{facts.thai} / {facts.foreign}</dd></div>
    <div><dt>{t('Clubs')}</dt><dd>{facts.clubs}</dd></div>
    <div><dt>{t('League goals {season}',{season})}</dt><dd>{facts.goals}</dd></div>
    <div><dt>{t('From')}</dt><dd>{LEAGUES.filter(l=>facts.leagues[l]).map(l=>`${l} ${facts.leagues[l]}`).join(' · ')||'—'}</dd></div>
   </dl>
   <ol className="dt-xi">{picked.map((r,i)=>r&&<li key={i}><span>{placesOf(team)[i].role}</span><b>{personName(r.player.name,r.player.nameTh)}</b><small>{teamName(r.club)}</small></li>)}</ol>
  </>}
  <div className="dt-actions">
   {canShare&&<button type="button" className="dt-primary" disabled={busy||filled===0} onClick={()=>picture(true)}><Share2 size={15} aria-hidden/>{t('Share picture')}</button>}
   <button type="button" className={canShare?'':'dt-primary'} disabled={busy||filled===0} onClick={()=>picture(false)}><Download size={15} aria-hidden/>{t('Save picture')}</button>
   <button type="button" disabled={filled===0} onClick={copy}>{copied?<Check size={15} aria-hidden/>:<Link2 size={15} aria-hidden/>}{copied?t('Link copied'):t('Copy link')}</button>
   <button type="button" disabled={filled===0} onClick={onReset}><RotateCcw size={15} aria-hidden/>{t('Start again')}</button>
  </div>
  <SaveToAccount team={team} filled={filled} savedId={savedId} onSaved={onSaved}/>
  {note&&<p className="dt-note" role="status">{note.startsWith('http')?<><Copy size={13} aria-hidden/>{note}</>:note}</p>}
 </div>;
}

type DrawPlayer={x:number;y:number;role:Role;number:number|null;name:string|null;club:string|null};
/** The picture to post (1080×1350): our own drawing of a pitch with names, shirt numbers and clubs. */
async function drawTeam({title,subtitle,footer,players}:{title:string;subtitle:string;footer:string;players:DrawPlayer[]}):Promise<Blob>{
 const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;
 const g=c.getContext('2d');if(!g)throw new Error('canvas');
 try{await document.fonts?.ready}catch{/* default font */}
 const font=(w:number,s:number)=>`${w} ${s}px Inter, "Noto Sans Thai", "Sarabun", "Segoe UI", sans-serif`;
 const fit=(text:string,max:number,w:number,size:number)=>{let s=size;g.font=font(w,s);while(g.measureText(text).width>max&&s>14){s-=1;g.font=font(w,s)}return s};
 g.fillStyle='#0d3326';g.fillRect(0,0,W,H);
 g.fillStyle='#ffffff';g.textAlign='center';g.textBaseline='alphabetic';
 fit(title,W-120,800,56);g.fillText(title,W/2,92);
 g.fillStyle='#b9dcc9';g.font=font(600,28);g.fillText(subtitle,W/2,136);
 const px=60,py=170,pw=W-120,ph=1080;
 for(let i=0;i<10;i++){g.fillStyle=i%2?'#14533c':'#175d44';g.fillRect(px,py+i*ph/10,pw,ph/10)}
 g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=3;g.strokeRect(px,py,pw,ph);
 g.beginPath();g.moveTo(px,py+ph/2);g.lineTo(px+pw,py+ph/2);g.stroke();
 g.beginPath();g.arc(W/2,py+ph/2,95,0,Math.PI*2);g.stroke();
 const bw=pw*0.56,bh=ph*0.15,sw=pw*0.26,sh=ph*0.06;
 g.strokeRect(W/2-bw/2,py,bw,bh);g.strokeRect(W/2-sw/2,py,sw,sh);g.strokeRect(W/2-bw/2,py+ph-bh,bw,bh);g.strokeRect(W/2-sw/2,py+ph-sh,sw,sh);
 for(const p of players){
  // Pulled in a little from the goal lines so names under the goalkeeper and the forwards stay on the picture.
  const cx=px+p.x/100*pw,cy=py+(6+p.y*0.86)/100*ph;
  g.beginPath();g.arc(cx,cy,42,0,Math.PI*2);
  if(p.name){g.fillStyle='#ffffff';g.fill();g.fillStyle='#0d3326';g.font=font(800,p.number!==null?34:24);g.textBaseline='middle';g.fillText(p.number!==null?String(p.number):p.role,cx,cy+1)}
  else{g.setLineDash([8,7]);g.strokeStyle='rgba(255,255,255,.7)';g.stroke();g.setLineDash([]);g.fillStyle='rgba(255,255,255,.8)';g.font=font(700,22);g.textBaseline='middle';g.fillText(p.role,cx,cy+1)}
  g.textBaseline='alphabetic';
  if(p.name){g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=6;g.fillStyle='#ffffff';fit(p.name,200,800,26);g.fillText(p.name,cx,cy+78);
   if(p.club){g.fillStyle='#d4ecdf';fit(p.club,200,600,19);g.fillText(p.club,cx,cy+104)}g.shadowBlur=0;g.shadowColor='transparent'}
 }
 g.fillStyle='#b9dcc9';g.font=font(600,22);g.fillText(footer,W/2,H-28);
 return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('blob')),'image/png'));
}

/** Keep the team on the account (free mode). Signed out: a way to sign in that comes back to this team. */
function SaveToAccount({team,filled,savedId,onSaved}:{team:DreamTeam;filled:number;savedId:string|null;onSaved:(id:string)=>void}){
 const {t}=useI18n();
 const {free,signedIn,data}=useMemberData();
 const [state,setState]=useState<'idle'|'busy'|'saved'>('idle'),[problem,setProblem]=useState<string|null>(null);
 const q=encodeTeam(team);
 const stored=savedId?data?.teams.find(x=>x.id===savedId)??null:null;
 const unchanged=!!stored&&stored.q===q&&stored.name===team.name.trim();
 if(!free)return null;
 if(!signedIn)return <p className="dt-account"><a href={signInHref(`/dream-team?${q}`)}><LogIn size={14} aria-hidden/>{t('Sign in to keep this team on your account')}</a></p>;
 const save=async()=>{setState('busy');setProblem(null);const id=savedId??newTeamId();
  const r=await changeMemberData({action:'save-team',id,name:team.name,q});
  if(r.ok){onSaved(id);setState('saved');setTimeout(()=>setState('idle'),2500)}else{setState('idle');setProblem(t(changeError(r.error)))}};
 return <div className="dt-account">
  <button type="button" disabled={filled===0||state==='busy'||unchanged} onClick={()=>void save()}>{unchanged||state==='saved'?<Check size={15} aria-hidden/>:<Bookmark size={15} aria-hidden/>}{unchanged||state==='saved'?t('Saved in my account'):savedId&&stored?t('Save changes'):t('Save to my account')}</button>
  <a href="/member">{t('My teams')}</a>
  {problem&&<small role="alert">{problem}</small>}
 </div>;
}
