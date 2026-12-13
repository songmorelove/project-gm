"use client";
/**
 * สร้างทีมในฝัน (owner, 16 Nov 2026: a button that opens "build your dream team", content for fans). Pick a formation,
 * tap a place on the pitch, choose a player of this season's Thai League 1–3 squads (official data), name the team,
 * then copy the link or save a picture to post. The link carries the whole team, so a shared team opens as it was
 * built.
 * 22 Nov 2026 (owner: "ทำทีมในฝันให้ดีกว่านี้ … ในทุกด้าน เพราะเป็นฟีเจอร์ที่ให้คนมากด และมีปุ่มแชร์สร้างรูปให้เค้าไปแชร์ต่อแล้ว
 * เรียกคนมาใช้เว็บต่อไป"): the whole loop — build fast (random team, fill the empty places, Thai players only, the next
 * empty place opens by itself), make it yours (captain, your name, shirt colour), share a picture worth posting (post or
 * story, drawn on the server: app/dream-team/og/route.ts) or the link (whose preview is the team itself), and a friend
 * who opens the link sees the team with a way to build their own — without losing a team they built before.
 * 28 Nov 2026 (owner: "หน้าทีมในฝันทีมชาติผมอยากให้ผู้ใช้เค้าจัดเต็มทีม 23 คนเลย"): Thailand mode picks a whole squad of 23,
 * the eleven on the pitch and twelve substitutes on the bench under it.
 */
import {useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {Bookmark,Check,Copy,Download,ExternalLink,Link2,LogIn,Move,RotateCcw,Search,Share2,Shuffle,Sparkles,Star,Trash2,UserRound,Wand2,X} from 'lucide-react';
import {dataVersion,onSeasonData,seasonData,seasonLoadState} from '@/application/football-store';
import {isThai,searchRows,type SearchRow} from '@/application/player-search';
import {bangkokToday} from '@/application/matchday-fixture-state.mjs';
import {BENCH_SIZE,CREATOR_MAX,FORMATION_GROUPS,KITS,TEAM_NAME_MAX,benchOf,decodeTeam,sizeOf,dropTarget,emptyTeam,encodeTeam,fillTeam,keeperKit,kitOf,moveSpot,place,placesOf,setCaptain,swapPlayers,teamFacts,withFormation,
 type Candidate,type DreamMode,type DreamTeam,type Role,type Spot} from '@/application/dream-team';
import type {NtData} from '@/application/thailand';
import {loadThailand} from './thailand-data';
import {usePublicFootballContext} from './public-football-context';
import {changeError,changeMemberData,newTeamId,signInHref,useMemberData} from './member-account';
import {ClubCrest} from './club-crest';
import {useI18n} from './i18n';

/** The team this browser built last, one per mode (Thailand mode since 28 Nov 2026). */
const storeKey=(m:DreamMode)=>m==='th'?'gm-dream-team-th':'gm-dream-team';
/** Players abroad in the latest national squad (data/public/thailand.json), as rows the picker can list: their link id is
 *  "x-" and the slug of their profile on the Thailand page. */
const ABROAD='ABROAD';
function abroadRows(nt:NtData|null):SearchRow[]{
 const sq=nt?.teams.find(x=>x.id==='senior')?.squad;if(!sq)return [];
 return sq.players.filter(p=>p.abroad&&p.slug).map(p=>({key:`nt-abroad:${p.slug}`,club:p.club,league:ABROAD,tournament:0,group:null,
  player:{rowKey:`x-${p.slug}`,providerPersonId:null,name:p.en,nameTh:p.th,position:p.pos,shirtNumber:null,photo:null,country:'Thailand',countryCode:'TH'},
  age:null,height:null,apps:null,starts:null,minutes:null,goals:null,yellows:null,reds:null,cleanSheets:null,weight:null,motm:null,ageGroup:null,quota:null,loanFrom:null,
  clubTh:p.clubTh} as unknown as SearchRow));
}
/** Thailand mode lists the latest national squad first (most starts for Thailand first). */
function squadPriority(nt:NtData|null):Map<string,number>{
 const sq=nt?.teams.find(x=>x.id==='senior')?.squad;const m=new Map<string,number>();
 for(const p of sq?.players??[]){const id=p.abroad&&p.slug?`x-${p.slug}`:p.personId!==null?String(p.personId):null;if(id)m.set(id,1000+(p.starts??0))}
 return m;
}
const isAbroad=(r:SearchRow)=>r.league===(ABROAD as SearchRow['league']);
const clubOf=(r:SearchRow,teamName:(n:string)=>string,locale:string)=>isAbroad(r)?(locale==='th'?(r as SearchRow&{clubTh?:string}).clubTh??r.club:r.club):teamName(r.club);
/** The id a player keeps in links: the official person id (one person may have rows at two clubs). */
const idOf=(r:SearchRow)=>r.player.providerPersonId!==null&&r.player.providerPersonId!==undefined?String(r.player.providerPersonId):r.player.rowKey.replace(/[^A-Za-z0-9_-]/g,'').slice(0,60);
const LEAGUES=['T1','T2','T3'] as const;
const ROLES:Role[]=['GK','DF','MF','FW'];
const ROLE_LABEL:Record<Role,string>={GK:'Goalkeeper',DF:'Defender',MF:'Midfielder',FW:'Forward'};
const KIT_LABEL:Record<string,string>=Object.fromEntries(KITS.map(k=>[k.id,k.label]));
const profileHref=(r:SearchRow)=>r.key.startsWith('nt-abroad:')?`/thailand?player=${encodeURIComponent(r.key.slice(10))}`:`/?dbPlayer=${encodeURIComponent(r.key)}#players`;
/** The picture of a team, drawn on the server in the visitor's language. */
const pictureSrc=(team:DreamTeam,size:'post'|'story',locale:string)=>`/dream-team/og?${encodeTeam(team)}&size=${size}${locale==='en'?'&lang=en':''}`;
/** The link a fan shares: the team, marked as shared so the back office can count who came from one. */
const shareLink=(team:DreamTeam)=>`${location.origin}/dream-team?${encodeTeam(team)}&from=share`;
/** Every place in order: the eleven, then (Thailand mode) the substitutes. */
const idsOf=(team:DreamTeam)=>[...team.picks,...benchOf(team)];
const filledOf=(team:DreamTeam)=>idsOf(team).filter(Boolean).length;
/** The latest national squad's mix of positions (three goalkeepers, …), for filling the substitutes. */
function squadShape(nt:NtData|null):Partial<Record<Role,number>>|undefined{
 const sq=nt?.teams.find(x=>x.id==='senior')?.squad;if(!sq)return undefined;
 const out:Partial<Record<Role,number>>={};for(const p of sq.players)out[p.pos]=(out[p.pos]??0)+1;return out;
}

export function DreamTeamRoute(){
 useSyncExternalStore(onSeasonData,dataVersion,dataVersion);
 const context=usePublicFootballContext();
 const {t,teamName,personName,locale}=useI18n();
 const season=context?.selection.season??seasonData().seasonLabel;
 const loaded=seasonData().seasonLabel===season&&seasonLoadState()!=='pending';
 const rows=useMemo(()=>loaded?searchRows(bangkokToday()):[],
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [loaded,dataVersion()]);
 const [nt,setNt]=useState<NtData|null>(null);
 useEffect(()=>{loadThailand().then(setNt,()=>{/* Thailand mode then lists Thai League players only */})},[]);
 const abroad=useMemo(()=>abroadRows(nt),[nt]);
 const priority=useMemo(()=>squadPriority(nt),[nt]);
 const shape=useMemo(()=>squadShape(nt),[nt]);
 const byId=useMemo(()=>{const m=new Map<string,SearchRow>();for(const r of [...rows,...abroad]){const id=idOf(r),o=m.get(id);if(!o||(r.minutes??0)>(o.minutes??0))m.set(id,r)}return m},[rows,abroad]);
 const candidates=useMemo<Candidate[]>(()=>[...byId.entries()].filter(([,r])=>ROLES.includes(r.player.position as Role))
  .map(([id,r])=>({id,role:r.player.position as Role,minutes:r.minutes??0,thai:isThai(r.player),league:r.league})),[byId]);
 const [team,setTeam]=useState<DreamTeam>(()=>emptyTeam());
 const [started,setStarted]=useState(false);
 // The saved team being edited (signed in, free mode): saving again replaces it on the account (member-account.tsx).
 const [savedId,setSavedId]=useState<string|null>(null);
 const [active,setActive]=useState<number|null>(null);
 // A friend's team opened from a shared link: shown as theirs until the visitor builds their own or edits it.
 const [viewing,setViewing]=useState<{by:string}|null>(null);
 const viewingRef=useRef(false);viewingRef.current=!!viewing;
 const [fromShare,setFromShare]=useState(false);
 const [sharing,setSharing]=useState(false);
 const [justFull,setJustFull]=useState(false);
 const [fillLeague,setFillLeague]=useState<'T1'|'T2'|'T3'|'all'>('T1');
 const [thaiOnly,setThaiOnly]=useState(false);
 // Promo clip mode (12 Dec 2026, owner: "ปรับปรุงหน้าจัดทีมในฝัน … จะเอาไปทำคลิปโปรโมท"): /dream-team?clip=1 turns it on for
 // this tab (?clip=0 off). Clip mode hides club crests and marks the pitch with projectgmdata.com; player photos stay
 // (13 Dec 2026, owner: "ผมอยากให้เป็นรูปหน้านักเตะครับ").
 const [clip,setClip]=useState(false);
 useEffect(()=>{const v=new URLSearchParams(location.search).get('clip');
  try{if(v==='1')sessionStorage.setItem('gm-dt-clip','1');else if(v==='0')sessionStorage.removeItem('gm-dt-clip');setClip(sessionStorage.getItem('gm-dt-clip')==='1')}catch{setClip(v==='1')}},[]);
 useEffect(()=>{document.documentElement.classList.toggle('gm-clip',clip);return()=>document.documentElement.classList.remove('gm-clip')},[clip]);
 // A whole team arriving at once (opening the page, random team, fill the empty places) walks onto the pitch one by one.
 const [burst,setBurst]=useState(0);
 useEffect(()=>{if(!burst)return;const id=setTimeout(()=>setBurst(0),1800);return()=>clearTimeout(id)},[burst]);
 // A shared link opens that team; otherwise the team this browser built last time (kept only in this browser).
 useEffect(()=>{
  const q=new URLSearchParams(location.search);let next:DreamTeam|null=q.has('f')||q.has('p')?decodeTeam(location.search):null;
  const mode:DreamMode=next?.mode??(q.get('m')==='th'?'th':'club');
  const kept=q.get('t');if(next&&kept&&/^[A-Za-z0-9_-]{6,32}$/.test(kept))setSavedId(kept);
  let mine:string|null=null;try{mine=localStorage.getItem(storeKey(mode))}catch{/* private mode */}
  if(next&&!kept&&filledOf(next)>0&&(mine===null||encodeTeam(decodeTeam(mine))!==encodeTeam(next))){setViewing({by:next.by});setFromShare(q.get('from')==='share')}
  if(!next&&mine)next=decodeTeam(mine);
  if(!next&&mode==='th')next=emptyTeam(undefined,{mode:'th'});
  if(next){setTeam(next);if(filledOf(next)>0)setBurst(Date.now())}setStarted(true);
 },[]);
 useEffect(()=>{if(!started)return;const qs=encodeTeam(team);
  if(!viewing){try{localStorage.setItem(storeKey(team.mode),qs)}catch{/* private mode */}}
  history.replaceState(history.state,'','/dream-team?'+qs+(savedId?`&t=${savedId}`:'')+(viewing&&fromShare?'&from=share':''))},[team,started,savedId,viewing,fromShare]);
 // Any change to a friend's team makes it the visitor's own (their name, not the friend's, goes on it).
 const edit=(f:(x:DreamTeam)=>DreamTeam)=>{if(viewingRef.current){viewingRef.current=false;setViewing(null);setTeam(x=>f({...x,by:''}))}else setTeam(f)};
 const filled=filledOf(team),size=sizeOf(team);
 const prevFilled=useRef<number|null>(null);
 useEffect(()=>{if(!started)return;const before=prevFilled.current;prevFilled.current=filled;
  if(before!==null&&before<size&&filled===size&&!viewing)setJustFull(true);else if(filled<size)setJustFull(false)},[filled,size,started,viewing]);
 const slots=placesOf(team);
 const picked=team.picks.map(id=>id?byId.get(id)??null:null);
 const bench=benchOf(team).map(id=>id?byId.get(id)??null:null);
 const name=(r:SearchRow)=>personName(r.player.name,r.player.nameTh);
 // Thailand mode counts the whole squad of 23.
 const facts=teamFacts([...picked,...bench].filter((r):r is SearchRow=>!!r).map(r=>({id:idOf(r),club:r.club,league:r.league,nationalityThai:isThai(r.player),age:r.age,goals:r.goals,minutes:r.minutes})));
 const kit=kitOf(team.kit),keeper=keeperKit(kit);
 // Choosing for an empty place opens the next empty place (fast building); replacing a player closes the list.
 const choose=(id:string|null)=>{if(active===null)return;const wasEmpty=!idsOf(team)[active];const next=place(team,active,id);edit(()=>next);
  if(id&&wasEmpty){const n=sizeOf(next),all=idsOf(next);const after=[...Array(n).keys()].map(k=>(active+1+k)%n).find(i=>!all[i]);setActive(after??null)}else setActive(null)};
 const th=team.mode==='th';
 // Thailand mode: Thai players of every league and the players abroad, the latest national squad first.
 const quick=(how:'top'|'random')=>{setActive(null);
  const pool=th?candidates.filter(c=>c.thai).map(c=>({...c,priority:priority.get(c.id)??0})):candidates.filter(c=>c.league!==ABROAD);
  setBurst(Date.now());edit(x=>fillTeam(x,pool,how,th?{shape}:{leagues:fillLeague==='all'?undefined:[fillLeague],thaiOnly}))};
 // The other mode keeps its own team (each mode has its own in this browser).
 const switchMode=(m:DreamMode)=>{if(team.mode===m)return;setActive(null);setViewing(null);viewingRef.current=false;setFromShare(false);setSavedId(null);
  let mine:DreamTeam|null=null;try{const s=localStorage.getItem(storeKey(m));if(s)mine=decodeTeam(s)}catch{/* private mode */}
  setTeam(mine&&mine.mode===m?mine:emptyTeam(team.formation,{by:team.by,mode:m}))};
 const pickRows=th?[...rows.filter(r=>isThai(r.player)),...abroad]:rows;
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
  edit(x=>target!==null?swapPlayers(x,d.i,target):moveSpot(x,d.i,at));setDragAt(null)};
 const onCancel=()=>{drag.current=null;setDragAt(null)};
 const onKey=(i:number)=>(e:React.KeyboardEvent<HTMLButtonElement>)=>{const step=e.shiftKey?5:2;
  const d={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];if(!d)return;
  e.preventDefault();edit(x=>moveSpot(x,i,{x:slots[i].x+d[0],y:slots[i].y+d[1]}))};
 const hover=dragAt?dropTarget(slots,dragAt.i,dragAt.at):null;
 const moved=team.spots.some(Boolean);
 const ownTeam=()=>{let mine:DreamTeam|null=null;try{const s=localStorage.getItem(storeKey(team.mode));if(s)mine=decodeTeam(s)}catch{/* private mode */}
  viewingRef.current=false;setViewing(null);setFromShare(false);setActive(null);setTeam(mine??emptyTeam(team.formation,{by:'',kit:team.kit,mode:team.mode}))};
 if(!loaded)return <section className="dt"><Head season={season} mode={team.mode} onMode={switchMode}/><div className="dt-loading" role="status" aria-busy="true">{t('Loading the {season} squads…',{season})}</div></section>;
 return <section className="dt" aria-labelledby="dt-title" data-kit={team.kit} data-clip={clip?'':undefined}>
  <Head season={season} mode={team.mode} onMode={switchMode}/>
  {viewing&&<div className="dt-shared" role="status">
   <span className="dt-shared-icon" aria-hidden><Sparkles size={18}/></span>
   <div className="dt-shared-text"><b>{viewing.by?t('{name}’s dream team',{name:viewing.by}):t('A dream team shared with you')}</b>
    <span>{t('Think you can do better? Build your own and share it back.')}</span></div>
   <div className="dt-shared-actions">
    <button type="button" className="dt-primary" onClick={ownTeam}><Wand2 size={15} aria-hidden/>{t('Build my own team')}</button>
    <button type="button" onClick={()=>edit(x=>x)}><RotateCcw size={15} aria-hidden/>{t('Edit this team')}</button>
   </div>
  </div>}
  <div className="dt-layout">
   <div className="dt-main">
    <div className="dt-tools">
     <label className="dt-formation"><span>{t('Formation')}</span>
      <select value={team.formation} onChange={e=>{const f=e.target.value;edit(x=>withFormation(x,f))}} aria-label={t('Formation')}>
       {FORMATION_GROUPS.map(g=><optgroup key={g.label} label={t(g.label)}>{g.names.map(f=><option key={f} value={f}>{f}</option>)}</optgroup>)}
      </select></label>
     <label className="dt-name"><span className="sr-only">{t('Team name')}</span>
      <input id="dt-team-name" value={team.name} maxLength={TEAM_NAME_MAX} onChange={e=>{const v=e.target.value;edit(x=>({...x,name:v}))}} placeholder={t('Name your team')}/></label>
    </div>
    <div className="dt-quick" role="group" aria-label={t('Quick start')}>
     <span className="dt-quick-label">{t('Quick start')}</span>
     <button type="button" onClick={()=>quick('random')}><Shuffle size={14} aria-hidden/>{t('Random team')}</button>
     <button type="button" disabled={filled===size} onClick={()=>quick('top')}><Wand2 size={14} aria-hidden/>{filled?t('Fill the empty places'):t('Most-used players')}</button>
     {!th&&<><select value={fillLeague} onChange={e=>setFillLeague(e.target.value as typeof fillLeague)} aria-label={t('League for quick start')}>
      {LEAGUES.map(l=><option key={l} value={l}>{l}</option>)}<option value="all">{t('T1–T3')}</option></select>
     <button type="button" className="dt-chip" aria-pressed={thaiOnly} onClick={()=>setThaiOnly(v=>!v)}>{thaiOnly&&<Check size={13} aria-hidden/>}{t('Thai players only')}</button></>}
     {th&&<span className="dt-quick-note">{t('Thai players only · the latest national squad first')}</span>}
    </div>
    <div className="dt-pitch" ref={pitch} data-burst={burst?'':undefined} data-full={filled===size?'':undefined} aria-label={t('Pitch: tap a place to choose a player')}>
     <div className="dt-lines" aria-hidden><i className="dt-half"/><i className="dt-circle"/><i className="dt-spot"/><i className="dt-box dt-box-top"/><i className="dt-box dt-box-bottom"/><i className="dt-six dt-six-top"/><i className="dt-six dt-six-bottom"/><i className="dt-arc dt-arc-top"/><i className="dt-arc dt-arc-bottom"/></div>
     {clip&&<span className="dt-mark" aria-hidden>projectgmdata.com · {t('Free, no sign-up')}</span>}
     {justFull&&<Confetti key={idsOf(team).join()} delay={burst?900:0} label={th?t('Squad of 23 complete!'):t('Eleven chosen!')}/>}
     {slots.map((s,i)=>{const r=picked[i],at=dragAt?.i===i?dragAt.at:s,k=i===0?keeper:kit;const captain=!!r&&team.captain===team.picks[i];
      return <button key={`${i}:${team.picks[i]??''}`} type="button" className="dt-slot" data-role={s.role} data-filled={r?'':undefined}
      data-dragging={dragAt?.i===i?'':undefined} data-drop={hover===i?'':undefined} aria-pressed={active===i}
      style={{left:`${at.x}%`,top:`${at.y}%`,['--i' as string]:i,['--kit' as string]:k.shirt,['--kit-text' as string]:k.text,['--kit-trim' as string]:k.trim}}
      onPointerDown={onDown(i)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onKeyDown={onKey(i)}
      onClick={()=>{if(Date.now()<skipClickUntil.current)return;setActive(active===i?null:i)}}
      aria-label={r?`${t(ROLE_LABEL[s.role])}: ${name(r)}, ${clubOf(r,teamName,locale)}${captain?`, ${t('captain')}`:''}`:t('Choose a {role}',{role:t(ROLE_LABEL[s.role]).toLowerCase()})}>
      <span className="dt-dot">{r&&!r.player.photo?<ShirtMark n={r.player.shirtNumber} role={s.role}/>:r?.player.photo?<Face key={r.player.photo} src={r.player.photo} fallback={<ShirtMark n={r.player.shirtNumber} role={s.role}/>} pitch/>:r?<b>{r.player.shirtNumber??s.role}</b>:<em>+</em>}
       {r&&r.player.shirtNumber!==null&&r.player.photo&&<i className="dt-num">{r.player.shirtNumber}</i>}
       {captain&&<i className="dt-cap" aria-hidden>C</i>}</span>
      <span className="dt-label"><b>{r?name(r):s.role}</b>{r&&<small>{clubOf(r,teamName,locale)}</small>}</span>
     </button>})}
    </div>
    <p className="dt-tip"><Move size={13} aria-hidden/>{t('Drag to move · drop on a player to swap')}
     {moved&&<button type="button" onClick={()=>edit(x=>withFormation(x,x.formation))}><RotateCcw size={12} aria-hidden/>{t('Back to the formation')}</button>}</p>
    {th&&<section className="dt-bench" aria-labelledby="dt-bench-title">
     <h2 id="dt-bench-title">{t('Substitutes')} <small>{bench.filter(Boolean).length}/{BENCH_SIZE}</small></h2>
     <ol>{bench.map((r,j)=>{const i=11+j;return <li key={i}><button type="button" className="dt-sub" data-filled={r?'':undefined} aria-pressed={active===i} onClick={()=>setActive(active===i?null:i)}
      aria-label={r?`${t('Substitute {n}',{n:j+1})}: ${name(r)}, ${clubOf(r,teamName,locale)}`:t('Choose substitute {n}',{n:j+1})}>
      <span className="dt-sub-pos" data-role={r?.player.position}>{r?r.player.position:'+'}</span>
      <span className="dt-sub-who"><b>{r?name(r):t('Substitute {n}',{n:j+1})}</b>{r&&<small>{clubOf(r,teamName,locale)}</small>}</span></button></li>})}</ol>
     
    </section>}
   </div>
   <aside className="dt-side">
    {active!==null?<Picker clip={clip} at={active} slot={active<11?slots[active]:{role:null}} current={idsOf(team)[active]} captain={team.captain} rows={pickRows} picks={idsOf(team)} empty={size-filled} th={th} priority={priority}
      onChoose={choose} onCaptain={id=>edit(x=>setCaptain(x,id))} onClose={()=>setActive(null)}/>
     :<Summary team={team} facts={facts} picked={picked} bench={bench} season={season} savedId={savedId} justFull={justFull} viewing={!!viewing}
       inSquad={idsOf(team).filter(id=>id&&priority.has(id)).length}
       onSaved={setSavedId} onShare={()=>{setJustFull(false);setSharing(true)}} onCaptain={id=>edit(x=>setCaptain(x,id))}
       onReset={()=>{setSavedId(null);setActive(null);edit(x=>emptyTeam(x.formation,{by:x.by,kit:x.kit,mode:x.mode}))}}/>}
   </aside>
  </div>
  <p className="dt-foot">{t('Official Thai League 1–3 data, season {season}',{season})}</p>
  {active===null&&!sharing&&<div className="dt-bar">
   <span className="dt-bar-count"><b>{filled}/{size}</b><small>{filled===size?t('Team complete'):t('players chosen')}</small></span>
   <button type="button" className="dt-primary" disabled={filled===0} onClick={()=>{setJustFull(false);setSharing(true)}}><Share2 size={16} aria-hidden/>{t('Share team')}</button>
  </div>}
  {sharing&&<ShareSheet team={team} mine={!viewing} onKit={k=>edit(x=>({...x,kit:k}))} onBy={v=>edit(x=>({...x,by:v}))} onClose={()=>setSharing(false)}/>}
 </section>;
}

/** A shirt in the team's colours with the player's number (no number: his position). */
/** A player's face from the official site; if it does not load (host down, blocked in an in-app browser) the shirt or
 *  number shows instead of a broken picture (QC 13 Dec). */
function Face({src,fallback,pitch}:{src:string;fallback:React.ReactNode;pitch?:boolean}){
 const [bad,setBad]=useState(false);
 // eslint-disable-next-line @next/next/no-img-element
 return bad?<>{fallback}</>:<img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" draggable={pitch?false:undefined} onError={()=>setBad(true)}/>;
}

function ShirtMark({n,role}:{n:number|null;role:Role}){
 return <svg className="dt-shirt" viewBox="0 0 64 64" aria-hidden>
  <path d="M22 6l-14 7-6 15 10 4 3-6v34h34V26l3 6 10-4-6-15-14-7c-1.5 4-5.5 7-10 7s-8.5-3-10-7z"/>
  <text x="32" y="45" textAnchor="middle">{n??role}</text></svg>;
}

/** A short burst of paper in the site's and the shirt's colours when the team is complete. */
function Confetti({delay,label}:{delay:number;label:string}){
 // A fixed scatter (the same every time, so the page draws the same on the server and in the browser).
 const rnd=(k:number,n:number)=>{const v=Math.sin(k*12.9898+n*78.233)*43758.5453;return v-Math.floor(v)};
 const bits=Array.from({length:44},(_,k)=>({x:4+rnd(k,1)*92,d:rnd(k,2)*500,r:rnd(k,3)*720-360,s:.7+rnd(k,4)*.7,c:k%4,dx:rnd(k,5)*30-15}));
 return <div className="dt-confetti" aria-hidden style={{['--wait' as string]:`${delay}ms`}}>
  {bits.map((b,k)=><i key={k} data-c={b.c} style={{left:`${b.x}%`,animationDelay:`calc(var(--wait) + ${b.d}ms)`,['--r' as string]:`${b.r}deg`,['--s' as string]:b.s,['--dx' as string]:`${b.dx*4}px`}}/>)}
  <span className="dt-cheer" style={{animationDelay:`var(--wait)`}}><Check size={22} aria-hidden/>{label}</span>
 </div>;
}

// The season is the one chosen on the site (this season unless the visitor picked an earlier one).
function Head({season,mode,onMode}:{season:string;mode:DreamMode;onMode:(m:DreamMode)=>void}){
 const {t}=useI18n();
 return <header className="dt-head"><p className="dt-kicker"><Star size={13} aria-hidden/>{t('For fans')}</p>
  <div className="dt-modes" role="group" aria-label={t('Which team')}>
   <button type="button" aria-pressed={mode==='club'} onClick={()=>onMode('club')}>{t('Thai League dream team')}</button>
   <button type="button" aria-pressed={mode==='th'} onClick={()=>onMode('th')}><span className="dt-th-flag" aria-hidden/>{t('Thailand national team')}</button>
  </div>
  <h1 id="dt-title">{mode==='th'?t('Build your Thailand dream team'):t('Build your dream team')}</h1>
  <ol className="dt-steps"><li>{t('Pick a formation')}</li><li>{mode==='th'?t('Choose 23 players'):t('Choose 11 players')}</li><li>{t('Share the picture')}</li></ol></header>;
}

/** Shirt colours for the picture and the pitch. */
function KitPicker({value,onChange}:{value:string;onChange:(id:string)=>void}){
 const {t}=useI18n();
 return <div className="dt-kits" role="radiogroup" aria-label={t('Shirt colour')}>
  {KITS.map(k=><button key={k.id} type="button" role="radio" aria-checked={value===k.id} aria-label={t(KIT_LABEL[k.id])} title={t(KIT_LABEL[k.id])}
   style={{['--kit' as string]:k.shirt,['--kit-trim' as string]:k.trim}} onClick={()=>onChange(k.id)}>{value===k.id&&<Check size={13} color={k.text} aria-hidden/>}</button>)}
 </div>;
}

// The player list (13 Dec 2026, owner: "ตัวช่วยเลือกต้องดีกว่านี้ ง่ายกว่านี้" and "ตัวหนังสือเยอะไป"): one tap per league,
// a club list, search, "Pick for me" (a random player from the best-used twenty-five who is not in the team yet), rows that
// say only who, which club, games and goals, and more rows as the list scrolls.
function Picker({clip=false,at,slot,current,captain,rows,picks,empty,th=false,priority,onChoose,onCaptain,onClose}:{clip?:boolean;at:number;
 /** role null: a substitute's place (Thailand mode), any position, with a position filter. */ slot:{role:Role|null};current:string|null;captain:string|null;rows:SearchRow[];picks:(string|null)[];empty:number;
 th?:boolean;priority?:ReadonlyMap<string,number>;onChoose:(id:string|null)=>void;onCaptain:(id:string)=>void;onClose:()=>void}){
 const {t,teamName,personName,locale}=useI18n();
 // Thai League 1 first (the names fans know best); Thailand mode: every league and the players abroad.
 const [q,setQ]=useState(''),[league,setLeague]=useState<string>(th?'all':'T1'),[anyRole,setAnyRole]=useState(false),[thai,setThai]=useState(false),[club,setClub]=useState('all'),[shown,setShown]=useState(30);
 const leagues=league==='all'?[...LEAGUES,ABROAD]:[league];
 const sub=slot.role===null;
 const [role,setRole]=useState<Role|'all'>('all');
 const input=useRef<HTMLInputElement>(null);
 const list0=useRef<HTMLUListElement>(null);
 const end=useRef<HTMLLIElement>(null);
 useEffect(()=>{setShown(30);setRole('all');list0.current?.scrollTo?.({top:0});if(matchMedia('(min-width: 861px)').matches)input.current?.focus()},[at]);
 const clubs=useMemo(()=>[...new Set(rows.filter(r=>leagues.includes(r.league)).map(r=>r.club))].sort((a,b)=>teamName(a).localeCompare(teamName(b),'th')),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [rows,league,teamName]);
 const key=q.trim().normalize('NFC').toLocaleLowerCase();
 const seen=new Set<string>();
 const prio=(r:SearchRow)=>th?priority?.get(idOf(r))??0:0;
 const fits=(r:SearchRow)=>sub?role==='all'||r.player.position===role:anyRole||r.player.position===slot.role;
 const list=rows.filter(r=>leagues.includes(r.league)&&fits(r)&&(club==='all'||r.club===club)&&(!thai||isThai(r.player))
  &&(!key||r.player.name.normalize('NFC').toLocaleLowerCase().includes(key)||(r.player.nameTh??'').normalize('NFC').toLocaleLowerCase().includes(key)||teamName(r.club).toLocaleLowerCase().includes(key)))
  .sort((a,b)=>prio(b)-prio(a)||(b.minutes??-1)-(a.minutes??-1)||a.player.name.localeCompare(b.player.name))
  .filter(r=>{const id=idOf(r);if(seen.has(id))return false;seen.add(id);return true});
 // More rows as the list scrolls to its end.
 useEffect(()=>{const el=end.current;if(!el||typeof IntersectionObserver==='undefined')return;
  const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))setShown(n=>n+30)},{root:list0.current,rootMargin:'240px'});io.observe(el);return()=>io.disconnect()},[shown,list.length]);
 const lucky=()=>{const pool=list.filter(r=>!picks.includes(idOf(r))).slice(0,25);if(pool.length)onChoose(idOf(pool[Math.floor(Math.random()*pool.length)]))};
 const title=slot.role===null?t('Choose a substitute'):t('Choose a {role}',{role:t(ROLE_LABEL[slot.role]).toLowerCase()});
 const pickLeague=(l:string)=>{setLeague(l);setClub('all');setShown(30);list0.current?.scrollTo?.({top:0})};
 return <div className="dt-picker" role="dialog" aria-label={title}>
  <header><h2>{title}{!current&&empty>1&&<small>{t('{n} places still empty',{n:empty})}</small>}</h2><button type="button" className="dt-icon" onClick={onClose} aria-label={t('Close')}><X size={18}/></button></header>
  <div className="dt-find">
   <label className="dt-search"><Search size={15} aria-hidden/><input ref={input} value={q} onChange={e=>{setQ(e.target.value);setShown(30)}} placeholder={t('Player or club')} aria-label={t('Search players')}/>
    {q&&<button type="button" onClick={()=>setQ('')} aria-label={t('Clear')}><X size={13}/></button>}</label>
   <button type="button" className="dt-lucky" onClick={lucky} disabled={!list.length}><Shuffle size={15} aria-hidden/>{t('Pick for me')}</button>
  </div>
  <div className="dt-seg dt-leagues" role="group" aria-label={t('League')}>
   {[...LEAGUES,...(th?[ABROAD]:[]),'all'].map(l=><button key={l} type="button" aria-pressed={league===l} onClick={()=>pickLeague(l)}>{l==='all'?t('All'):l===ABROAD?t('Abroad'):l}</button>)}
  </div>
  <div className="dt-filters">
   <select value={club} onChange={e=>{setClub(e.target.value);setShown(30)}} aria-label={t('Club')}><option value="all">{t('All clubs')}</option>{clubs.map(c=><option key={c} value={c}>{teamName(c)}</option>)}</select>
   {!th&&<button type="button" aria-pressed={thai} onClick={()=>setThai(v=>!v)}>{t('Thai only')}</button>}
   {sub?(['all',...ROLES] as const).map(r=><button key={r} type="button" aria-pressed={role===r} onClick={()=>setRole(r)}>{r==='all'?t('All positions'):r}</button>)
    :<button type="button" aria-pressed={anyRole} onClick={()=>setAnyRole(v=>!v)}>{t('Any position')}</button>}
  </div>
  {current&&<div className="dt-current">
   {!sub&&<button type="button" className="dt-cap-btn" aria-pressed={captain===current} onClick={()=>onCaptain(current)}><span aria-hidden>C</span>{captain===current?t('Captain'):t('Make captain')}</button>}
   <button type="button" className="dt-remove" onClick={()=>onChoose(null)}><Trash2 size={14} aria-hidden/>{t('Leave this place empty')}</button>
  </div>}
  <ul className="dt-list" ref={list0}>{list.slice(0,shown).map(r=>{const id=idOf(r),inTeam=picks.includes(id);return <li key={r.key}>
   <button type="button" onClick={()=>onChoose(id)} aria-current={id===current?'true':undefined}>
    <span className="dt-face">{r.player.photo?<Face key={r.player.photo} src={r.player.photo} fallback={<b>{r.player.shirtNumber??r.player.position}</b>}/>:<b>{r.player.shirtNumber??r.player.position}</b>}</span>
    <span className="dt-who"><b>{personName(r.player.name,r.player.nameTh)}{prio(r)>0&&<i className="dt-nt" title={t('In the latest national squad')}>{t('National squad')}</i>}</b>
     <small>{!isAbroad(r)&&!clip&&<ClubCrest name={r.club}/>}{clubOf(r,teamName,locale)}{league==='all'?` · ${isAbroad(r)?t('Abroad'):r.league}`:''}{sub||anyRole?` · ${r.player.position}`:''}</small></span>
    <span className="dt-pills">{(r.goals??0)>0&&<i className="dt-goals">⚽ {r.goals}</i>}{r.apps!==null&&<i>{t('{n} matches',{n:r.apps})}</i>}</span>
    {inTeam?<span className="dt-in" title={t('Already in your team: choosing moves him here')}><Check size={13} aria-hidden/></span>:<span/>}
   </button></li>})}
   {list.length>shown&&<li ref={end} className="dt-list-end" aria-hidden/>}</ul>
  {!list.length&&<p className="dt-empty">{t('No player matches. Try another league, club or “Any position”.')}</p>}
 </div>;
}

function Summary({team,facts,picked,bench,season,savedId,justFull,viewing,inSquad,onSaved,onShare,onCaptain,onReset}:{team:DreamTeam;facts:ReturnType<typeof teamFacts>;picked:(SearchRow|null)[];
 /** Thailand mode's substitutes (empty otherwise). */ bench:(SearchRow|null)[];season:string;savedId:string|null;
 justFull:boolean;viewing:boolean;inSquad:number;onSaved:(id:string)=>void;onShare:()=>void;onCaptain:(id:string)=>void;onReset:()=>void}){
 const {t,teamName,personName,locale}=useI18n();
 const [copied,setCopied]=useState(false),[note,setNote]=useState<string|null>(null);
 const copy=async()=>{const link=shareLink(team);try{await navigator.clipboard.writeText(link);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{setNote(link)}};
 const filled=[...picked,...bench].filter(Boolean).length,size=sizeOf(team);
 const places=placesOf(team);
 const th=team.mode==='th';
 return <div className="dt-summary">
  <header><h2>{team.name||(team.mode==='th'?t('My Thailand dream team'):t('My dream team'))}</h2><span>{team.formation}</span></header>
  <div className="dt-progress" aria-label={t('{n} of {size} players chosen',{n:filled,size})}><i style={{width:`${filled/size*100}%`}}/></div>
  {justFull&&<div className="dt-full" role="status"><b>{th?t('Squad of 23 complete!'):t('Eleven chosen!')}</b><span>{t('Share it and see whose team your friends think is better.')}</span></div>}
  {filled===0?<p className="dt-hint">{t('Tap a place on the pitch to choose a player, or use Quick start above.')}</p>:<>
   <dl className="dt-facts">
    <div><dt>{t('Players')}</dt><dd>{filled}/{size}</dd></div>
    <div><dt>{t('Average age')}</dt><dd>{facts.averageAge??'—'}</dd></div>
    {team.mode==='th'?<div><dt>{t('In the latest national squad')}</dt><dd>{inSquad}</dd></div>:<div><dt>{t('Thai / foreign')}</dt><dd>{facts.thai} / {facts.foreign}</dd></div>}
    <div><dt>{t('Clubs')}</dt><dd>{facts.clubs}</dd></div>
    <div><dt>{t('League goals {season}',{season})}</dt><dd>{facts.goals}</dd></div>
    <div><dt>{t('From')}</dt><dd>{[...LEAGUES,ABROAD].filter(l=>facts.leagues[l]).map(l=>`${l===ABROAD?t('Abroad'):l} ${facts.leagues[l]}`).join(' · ')||'—'}</dd></div>
   </dl>
   <ol className="dt-xi">{picked.map((r,i)=>{if(!r)return null;const id=team.picks[i]!,cap=team.captain===id;return <li key={i}>
    <span>{places[i].role}</span><a href={profileHref(r)}><b>{personName(r.player.name,r.player.nameTh)}</b><small>{clubOf(r,teamName,locale)}</small></a>
    <button type="button" className="dt-cap-btn dt-cap-mini" aria-pressed={cap} onClick={()=>onCaptain(id)} aria-label={cap?t('Captain'):t('Make {name} captain',{name:personName(r.player.name,r.player.nameTh)})} title={cap?t('Captain'):t('Make captain')}>C</button></li>})}</ol>
   {bench.some(Boolean)&&<><h3 className="dt-xi-h">{t('Substitutes')}</h3><ol className="dt-xi dt-xi-bench">{bench.map((r,j)=>r?<li key={j}>
    <span>{r.player.position}</span><a href={profileHref(r)}><b>{personName(r.player.name,r.player.nameTh)}</b><small>{clubOf(r,teamName,locale)}</small></a></li>:null)}</ol></>}
   {!team.captain&&<p className="dt-cap-hint">{t('Tap C to give a player the armband — it shows on the picture.')}</p>}
  </>}
  <div className="dt-actions">
   <button type="button" className="dt-primary dt-share" disabled={filled===0} onClick={onShare}><Share2 size={16} aria-hidden/>{viewing?t('Share this team'):t('Share team')}</button>
   <button type="button" disabled={filled===0} onClick={copy}>{copied?<Check size={15} aria-hidden/>:<Link2 size={15} aria-hidden/>}{copied?t('Link copied'):t('Copy link')}</button>
   <button type="button" disabled={filled===0} onClick={onReset}><RotateCcw size={15} aria-hidden/>{t('Start again')}</button>
  </div>
  {!viewing&&<SaveToAccount team={team} filled={filled} savedId={savedId} onSaved={onSaved}/>}
  {note&&<p className="dt-note" role="status"><Copy size={13} aria-hidden/>{note}</p>}
 </div>;
}

/**
 * Share (22 Nov 2026): the picture as the server draws it (post 4:5 or story 9:16, in the chosen shirt colour), then the
 * phone's own share sheet with the picture, a download, the link (its preview is the team) to Facebook, LINE or X, or
 * the link copied. Inside the LINE and Facebook apps a download often does nothing, so a long press on the picture is
 * offered there.
 */
function ShareSheet({team,mine,onKit,onBy,onClose}:{team:DreamTeam;mine:boolean;onKit:(id:string)=>void;onBy:(v:string)=>void;onClose:()=>void}){
 const {t,locale}=useI18n();
 const [size,setSize]=useState<'post'|'story'>('post');
 const src=pictureSrc(team,size,locale);
 const [state,setState]=useState<'loading'|'ready'|'failed'>('loading');
 const [busy,setBusy]=useState(false),[copied,setCopied]=useState(false),[note,setNote]=useState<string|null>(null);
 const closeRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{setState('loading')},[src]);
 useEffect(()=>{closeRef.current?.focus();const k=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};addEventListener('keydown',k);
  const o=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{removeEventListener('keydown',k);document.body.style.overflow=o}},[onClose]);
 const link=shareLink(team);
 const title=team.name||(team.mode==='th'?t('My Thailand dream team'):t('My dream team'));
 const text=team.mode==='th'?t('{title} · my Thailand dream team ({formation}). How would you line up? Build yours:',{title,formation:team.formation})
  :t('{title} · my Thai League dream team ({formation}). How would you line up? Build yours:',{title,formation:team.formation});
 const inApp=typeof navigator!=='undefined'&&/FBAN|FBAV|FB_IAB|Instagram|Line\//i.test(navigator.userAgent);
 const nav=typeof navigator!=='undefined'?navigator as Navigator&{canShare?:(d:unknown)=>boolean}:null;
 const canShare=!!nav&&'share' in nav;
 const file=async()=>{const r=await fetch(src);if(!r.ok)throw new Error('picture');return new File([await r.blob()],`dream-team-${size}.png`,{type:'image/png'})};
 const save=async(f?:File)=>{const pic=f??await file();const a=document.createElement('a');a.href=URL.createObjectURL(pic);a.download=pic.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)};
 const run=async(job:()=>Promise<void>)=>{setBusy(true);setNote(null);try{await job()}catch(e){if((e as Error)?.name!=='AbortError')setNote(t('Couldn’t make the picture on this device. Press and hold the picture to save it.'))}setBusy(false)};
 const sharePicture=()=>run(async()=>{const f=await file();if(nav?.canShare?.({files:[f]}))await navigator.share({files:[f],text:`${text} ${link}`,title});else if(canShare)await navigator.share({title,text,url:link});else await save(f)});
 const copy=async()=>{try{await navigator.clipboard.writeText(link);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{setNote(link)}};
 const enc=encodeURIComponent;
 return <div className="dt-sheet-wrap" onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="dt-sheet" role="dialog" aria-modal="true" aria-labelledby="dt-sheet-title">
   <header><h2 id="dt-sheet-title">{t('Share your team')}</h2><button ref={closeRef} type="button" className="dt-icon" onClick={onClose} aria-label={t('Close')}><X size={18}/></button></header>
   <div className="dt-sheet-body">
    <figure className="dt-shot" data-size={size} data-state={state}>
     {/* eslint-disable-next-line @next/next/no-img-element */}
     <img key={src} src={src} alt={t('Picture of {title}',{title})} onLoad={()=>setState('ready')} onError={()=>setState('failed')}/>
     {state==='loading'&&<span className="dt-shot-wait" role="status">{t('Drawing your picture…')}</span>}
     {state==='failed'&&<span className="dt-shot-wait" role="alert">{t('The picture could not be drawn. Try again in a moment.')}</span>}
    </figure>
    <div className="dt-sheet-side">
     <div className="dt-seg" role="group" aria-label={t('Picture size')}>
      <button type="button" aria-pressed={size==='post'} onClick={()=>setSize('post')}>{t('Post')} <small>4:5</small></button>
      <button type="button" aria-pressed={size==='story'} onClick={()=>setSize('story')}>{t('Story')} <small>9:16</small></button>
     </div>
     {mine&&<><p className="dt-sheet-label">{t('Your name on the picture')}</p>
     <label className="dt-by"><UserRound size={14} aria-hidden/><span className="sr-only">{t('Your name on the picture')}</span>
      <input id="dt-by" value={team.by} maxLength={CREATOR_MAX} onChange={e=>onBy(e.target.value)} placeholder={t('Your name (optional)')}/></label></>}
     <p className="dt-sheet-label">{t('Shirt colour')}</p>
     <KitPicker value={team.kit} onChange={onKit}/>
     <div className="dt-sheet-actions">
      <button type="button" className="dt-primary" disabled={busy||state==='failed'} onClick={()=>void sharePicture()}><Share2 size={16} aria-hidden/>{canShare?t('Share picture'):t('Save picture')}</button>
      {canShare&&<button type="button" disabled={busy||state==='failed'} onClick={()=>void run(()=>save())}><Download size={15} aria-hidden/>{t('Save picture')}</button>}
      <button type="button" onClick={()=>void copy()}>{copied?<Check size={15} aria-hidden/>:<Link2 size={15} aria-hidden/>}{copied?t('Link copied'):t('Copy link')}</button>
     </div>
     <p className="dt-sheet-label">{t('Share the link (its preview is your team)')}</p>
     <div className="dt-social">
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${enc(link)}`} target="_blank" rel="noopener noreferrer" data-net="facebook">Facebook<ExternalLink size={12} aria-hidden/></a>
      <a href={`https://social-plugins.line.me/lineit/share?url=${enc(link)}`} target="_blank" rel="noopener noreferrer" data-net="line">LINE<ExternalLink size={12} aria-hidden/></a>
      <a href={`https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(link)}`} target="_blank" rel="noopener noreferrer" data-net="x">X<ExternalLink size={12} aria-hidden/></a>
     </div>
     {inApp&&<p className="dt-tip-box">{t('In the LINE or Facebook app: press and hold the picture to save it.')}</p>}
     {note&&<p className="dt-note" role="status">{note.startsWith('http')?<><Copy size={13} aria-hidden/>{note}</>:note}</p>}
    </div>
   </div>
  </div>
 </div>;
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
