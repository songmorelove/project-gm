"use client";
/**
 * Goal videos. The home of a goal's video is its match report: every goal there opens the official highlight video
 * at that goal in a viewer over the page (GoalVideoLightbox). Other pages link to the same viewer — the Opposition
 * Report's "Goals" tab (OpponentGoals) lists how a club scores and concedes and opens the viewer or the report.
 * Scorer and minute are official; assist, situation, pattern and finish are read from the video.
 */
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ChevronLeft,ChevronRight,ExternalLink,FileText,Goal,Play,RotateCcw,X} from 'lucide-react';
import {goalVideosFor,playerGoalVideos,clipTime,situationCounts,assistState,type ClubGoalVideo,type GoalSituation,type Person} from '@/application/goal-videos';
import {useI18n,callName} from './i18n';
import {allMatches} from '@/application/football-store';
import './goal-videos.css';

export const SITUATION:Record<GoalSituation,string>={'open-play':'Open play',corner:'Corner','free-kick':'Free kick',penalty:'Penalty','throw-in':'Throw-in','own-goal':'Own goal'};
export const BODY={foot:'Foot',head:'Header',other:'Other'} as const;
export const ORIGIN={'high-regain':'Won high','counter':'Counter-attack','build-up':'Build-up from the back','long-ball':'Long ball','set-piece':'Set piece','kick-off':'From the kick-off'} as const;
export const FLANK={left:'Left',centre:'Centre',right:'Right'} as const;
export const FINAL={'cross':'Cross','cut-back':'Cut-back','through-ball':'Through ball','short-pass':'Short pass','solo':'Solo run','long-shot':'Long shot','rebound':'Rebound','scramble':'Scramble','set-piece-delivery':'Set-piece delivery','direct-free-kick':'Direct free kick','penalty':'Penalty','own-goal':'Own goal'} as const;
export const ZONE={'six-yard':'Six-yard box','box':'In the box','outside':'Outside the box'} as const;
export const goalKey=(g:ClubGoalVideo)=>g.match.providerMatchId+':'+g.id;

/** YouTube player in an iframe, moved with postMessage commands (no API script needed). */
export function useYouTube(){
 const frame=useRef<HTMLIFrameElement>(null),loaded=useRef(false),pending=useRef<number|null>(null);
 const send=(func:string,args:unknown[]=[])=>frame.current?.contentWindow?.postMessage(JSON.stringify({event:'command',func,args}),'*');
 const seek=(t:number)=>{if(!loaded.current){pending.current=t;return}send('seekTo',[t,true]);send('playVideo')};
 const onLoad=()=>{loaded.current=true;frame.current?.contentWindow?.postMessage(JSON.stringify({event:'listening'}),'*');if(pending.current!==null){const t=pending.current;pending.current=null;setTimeout(()=>{send('seekTo',[t,true]);send('playVideo')},300)}};
 const reset=()=>{loaded.current=false;pending.current=null};
 return [frame,seek,onLoad,reset] as const;
}

function useNames(){
 const {t,locale,teamName,personName}=useI18n();
 // Some official line-ups write surnames in capitals ("Streli MAMBA"); shown in normal case like the rest.
 const cased=(n:string)=>n.replace(/\b[A-Z]{3,}\b/g,w=>w[0]+w.slice(1).toLowerCase());
 const who=(p:Person)=>p?(p.name?`#${p.number} ${cased(personName(p.name,p.nameTh))}`:`#${p.number}`):'—';
 // Short form uses the first name, as Thai football calls players (owner, 25 Oct): "#14 ภัทรพล", "#9 Pedro".
 const short=(p:Person)=>p?(p.name?`#${p.number} ${cased(callName(personName(p.name,p.nameTh)))}`:`#${p.number}`):'—';
 return {t,locale,teamName,who,short};
}

export function SituationChip({situation}:{situation:GoalSituation|null}){const {t}=useI18n();return situation?<i className="gv-chip" data-s={situation}>{t(SITUATION[situation])}</i>:<i className="gv-chip" data-s="unknown" title={t('Not seen in the clip')}>—</i>}

/** Player, the goal card and the list of goals it can move between. `club` labels goals scored / conceded. */
function GoalVideoViewer({goals,initialKey,club,onReport}:{goals:ClubGoalVideo[];initialKey:string|null;club:string|null;onReport?:(g:ClubGoalVideo)=>void}){
 const {t,locale,teamName,who,short}=useNames();
 const [key,setKey]=useState(initialKey);
 const goal=goals.find(g=>goalKey(g)===key)??goals[0];
 const [frame,seek,onLoad,reset]=useYouTube();
 // Opened by a click, so the first goal plays at once; other goals of the same video are reached by seeking.
 const [video,setVideo]=useState({id:goal.match.video.youtubeId,start:Math.floor(goal.clip.from)});
 const open=(g:ClubGoalVideo)=>{setKey(goalKey(g));if(g.match.video.youtubeId!==video.id){reset();setVideo({id:g.match.video.youtubeId,start:Math.floor(g.clip.from)})}else seek(g.clip.from)};
 const idx=goals.indexOf(goal),m=goal.match,c=goal.clip;
 const tag=club?<span className="gv-tag" data-for={goal.forClub||undefined}>{goal.forClub?t('Scored'):t('Conceded')}</span>:null;
 return <div className="gv-viewer">
  <div className="gv-player">
   <iframe ref={frame} onLoad={onLoad} title={m.video.title}
    src={`https://www.youtube-nocookie.com/embed/${video.id}?start=${video.start}&autoplay=1&enablejsapi=1&rel=0&modestbranding=1&playsinline=1`}
    allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>
  </div>
  <div className="gv-card">
   <div className="gv-head">
    <span className="gv-min">{goal.minute}′</span>
    <div><strong>{who(goal.scorerPerson)}</strong><small>{teamName(goal.scoringTeam)} · {teamName(m.home)} {goal.score.replace('-','–')} {teamName(m.away)}</small></div>
    {tag}
    <span className="gv-nav"><button type="button" aria-label={t('Previous goal')} disabled={idx<=0} onClick={()=>open(goals[idx-1])}><ChevronLeft size={15}/></button><button type="button" aria-label={t('Next goal')} disabled={idx>=goals.length-1} onClick={()=>open(goals[idx+1])}><ChevronRight size={15}/></button></span>
   </div>
   <div className="gv-jump">
    <button type="button" onClick={()=>seek(c.from)}><Play size={13}/>{t('Build-up')} <em>{clipTime(c.from)}</em></button>
    {c.goal!=null&&<button type="button" onClick={()=>seek(Math.max(0,c.goal!-3))}><Goal size={13}/>{t('Goal')} <em>{clipTime(c.goal)}</em></button>}
    {c.replay!=null&&<button type="button" onClick={()=>seek(c.replay!)}><RotateCcw size={13}/>{t('Replay')} <em>{clipTime(c.replay)}</em></button>}
    {onReport&&<button type="button" className="gv-report" onClick={()=>onReport(goal)}><FileText size={13}/>{t('Match report')}</button>}
   </div>
   <dl className="gv-facts">
    <div><dt>{t('Assist')}</dt><dd>{goal.assistPerson?who(goal.assistPerson):'—'}{!goal.assistPerson&&goal.assistNote&&<small>{locale==='th'?goal.assistNoteTh:goal.assistNote}</small>}</dd></div>
    <div><dt>{t('Situation')}</dt><dd><SituationChip situation={goal.situation}/></dd></div>
    <div><dt>{t('Start of move')}</dt><dd>{goal.origin?t(ORIGIN[goal.origin]):'—'}</dd></div>
    <div><dt>{t('Flank')}</dt><dd>{goal.flank?t(FLANK[goal.flank]):'—'}</dd></div>
    <div><dt>{t('Final ball')}</dt><dd>{goal.finalAction?t(FINAL[goal.finalAction]):'—'}</dd></div>
    <div><dt>{t('Shot from')}</dt><dd>{goal.shotZone?t(ZONE[goal.shotZone]):'—'}</dd></div>
    <div><dt>{t('Finish')}</dt><dd>{goal.bodyPart?t(BODY[goal.bodyPart]):'—'}</dd></div>
    <div><dt>{t('Pattern')}</dt><dd>{locale==='th'?goal.patternTh:goal.pattern}</dd></div>
   </dl>
   <p className="gv-how">{locale==='th'?goal.howTh:goal.how}</p>
   <p className="gv-src" title={t('Scorer and minute: official match report. Assist, situation and pattern: read from the official highlight video ({publisher}).',{publisher:m.video.publisher})}>{t('Official highlights · {publisher}',{publisher:m.video.publisher})}
    {' · '}<a href={`${m.video.url}&t=${Math.floor(c.from)}s`} target="_blank" rel="noreferrer">{t('Open on YouTube')}<ExternalLink size={11}/></a></p>
  </div>
  {goals.length>1&&<ol className="gv-strip" aria-label={t('Goals')}>{goals.map(g=><li key={goalKey(g)}><button type="button" aria-pressed={g===goal} onClick={()=>open(g)}>
   <b>{g.minute}′</b><span><strong>{short(g.scorerPerson)}</strong><small>{club?(g.forClub?t('vs {team}',{team:teamName(g.concedingTeam)}):t('by {team}',{team:teamName(g.scoringTeam)})):teamName(g.scoringTeam)} · {g.score.replace('-','–')}</small></span><SituationChip situation={g.situation}/></button></li>)}</ol>}
 </div>;
}

/** The viewer over the page (Esc, the close button or a click outside returns). */
export function GoalVideoLightbox({goals,initialKey,club=null,onClose,onReport}:{goals:ClubGoalVideo[];initialKey:string|null;club?:string|null;onClose:()=>void;onReport?:(g:ClubGoalVideo)=>void}){
 const {t}=useI18n();
 const close=useRef<HTMLButtonElement>(null),closing=useRef(onClose);
 useEffect(()=>{closing.current=onClose});
 useEffect(()=>{const back=document.activeElement as HTMLElement|null;close.current?.focus();
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){closing.current();return}
   if(e.key!=='Tab')return;const box=close.current?.closest('.gv-box');if(!box)return;
   const all=[...box.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],iframe')];if(!all.length)return;
   const first=all[0],last=all[all.length-1];if(!box.contains(document.activeElement)){e.preventDefault();first.focus()}
   else if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}};
  window.addEventListener('keydown',key);
  const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
  return()=>{window.removeEventListener('keydown',key);document.body.style.overflow=overflow;back?.focus?.()}},[]);
 if(!goals.length)return null;
 return createPortal(<div className="gv-lightbox" role="dialog" aria-modal="true" aria-label={t('Goal video')} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="gv-box">
   <button ref={close} type="button" className="gv-close" aria-label={t('Close')} onClick={onClose}><X size={18}/></button>
   <GoalVideoViewer goals={goals} initialKey={initialKey} club={club} onReport={onReport?g=>{onClose();onReport(g)}:undefined}/>
  </div>
 </div>,document.body);
}

/** A small "watch" button for a goal row anywhere; opens the viewer on that goal with the others of the list. */
export function WatchGoal({goal,goals,club=null,onReport,label=true}:{goal:ClubGoalVideo;goals:ClubGoalVideo[];club?:string|null;onReport?:(g:ClubGoalVideo)=>void;label?:boolean}){
 const {t}=useI18n();const [open,setOpen]=useState(false);
 return <><button type="button" className="gv-watch" aria-label={t('Watch the goal')} title={t('Watch the goal')} onClick={()=>setOpen(true)}><Play size={12}/>{label&&<span>{t('Watch clip')}</span>}</button>
  {open&&<GoalVideoLightbox goals={goals} initialKey={goalKey(goal)} club={club} onClose={()=>setOpen(false)} onReport={onReport}/>}</>;
}

/** How a set of goals came about, from the readings of the clips: final ball, flank, where the shot was taken, finish.
 *  Only readings that were seen are counted; "not seen" says how many clips didn't show it. */
function GoalBreakdown({list}:{list:ClubGoalVideo[]}){
 const {t}=useI18n();
 const rows:Array<[string,Array<[string,number]>,number]>=([
  ['Final ball',(g:ClubGoalVideo)=>g.finalAction?FINAL[g.finalAction]:null],
  ['Flank',(g:ClubGoalVideo)=>g.flank?FLANK[g.flank]:null],
  ['Shot from',(g:ClubGoalVideo)=>g.shotZone?ZONE[g.shotZone]:null],
  ['Finish',(g:ClubGoalVideo)=>g.bodyPart?BODY[g.bodyPart]:null],
 ] as const).map(([label,read])=>{const m=new Map<string,number>();let unseen=0;for(const g of list){const v=read(g);if(v)m.set(v,(m.get(v)??0)+1);else unseen++}
  return [label,[...m.entries()].sort((a,b)=>b[1]-a[1]),unseen]});
 return <dl className="gv-breakdown">{rows.map(([label,counts,unseen])=><div key={label}><dt>{t(label)}</dt><dd>{counts.map(([k,n])=><span key={k}>{t(k)} <b>{n}</b></span>)}{unseen>0&&<span className="gv-unseen" title={t('Not seen in the clip')}>— <b>{unseen}</b></span>}</dd></div>)}</dl>;
}

/** Opposition Report › Goals: how a club scores and concedes, each goal linked to the video and its match report. */
export function OpponentGoals({club,onReport}:{club:string;onReport:(g:ClubGoalVideo)=>void}){
 const {t,locale,teamName,short}=useNames();
 // Only clips from the season being viewed (the clip files are per match; 2025/26 has none).
 const inSeason=new Set(allMatches().map(m=>`${m.date}|${m.home}|${m.away}`));
 const goals=goalVideosFor(club).filter(g=>inSeason.has(`${g.match.date}|${g.match.home}|${g.match.away}`));
 const dateShort=(d:string)=>new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
 const [watch,setWatch]=useState<string|null>(null);
 if(!goals.length)return <div className="or-empty gv-empty"><h2>{t('No goal videos for this club in this season yet')}</h2><p>{t('Goals are linked to the official highlight video one match at a time.')}</p></div>;
 const side=(forClub:boolean)=>{const list=goals.filter(g=>g.forClub===forClub),counts=situationCounts(list);
  return <article className="gv-col">
   <header><h2>{forClub?t('{team} scored · {n}',{team:teamName(club),n:list.length}):t('{team} conceded · {n}',{team:teamName(club),n:list.length})}</h2>
    {list.length>0&&<div className="gv-bar" aria-hidden="true">{counts.map(([s,n])=><i key={s} data-s={s} style={{flexGrow:n}}/>)}</div>}
    <span className="gv-mix">{counts.map(([s,n])=><span key={s}><SituationChip situation={s}/> {n}</span>)}</span>
    {list.length>0&&<GoalBreakdown list={list}/>}</header>
   {list.length?<ol>{list.map(g=><li key={goalKey(g)}>
    <b>{g.minute}′</b>
    <span><strong>{short(g.scorerPerson)}</strong><small>{g.assistPerson?t('Assist {name}',{name:short(g.assistPerson)}):assistState(g)==='none'?t('No assist'):t('Assist —')} · {dateShort(g.match.date)} · {forClub?t('vs {team}',{team:teamName(g.concedingTeam)}):t('by {team}',{team:teamName(g.scoringTeam)})}</small></span>
    <SituationChip situation={g.situation}/>
    <button type="button" className="gv-watch" onClick={()=>setWatch(goalKey(g))}><Play size={12}/><span>{t('Watch clip')}</span></button>
    <button type="button" className="gv-link" onClick={()=>onReport(g)}><FileText size={13}/><span>{t('Match report')}</span></button>
   </li>)}</ol>:<p className="gv-none">{t('None in matches with video yet.')}</p>}
  </article>};
 return <div className="gv-goals">
  {side(true)}{side(false)}
  <p className="gv-note">{t('Matches with video: {list}',{list:[...new Map(goals.map(g=>[g.match.providerMatchId,`${teamName(g.match.home)} ${g.match.score.replace('-','–')} ${teamName(g.match.away)}`])).values()].join(' · ')})}</p>
  {watch&&<GoalVideoLightbox goals={goals} initialKey={watch} club={club} onClose={()=>setWatch(null)} onReport={onReport}/>}
 </div>;
}

/** Squad › player panel: his goals and assists in matches with video, each opening the viewer. */
export function PlayerGoalVideos({club,player}:{club:string;player:{providerPersonId:number|null;name:string}}){
 const {t,teamName}=useNames();
 const list=playerGoalVideos(club,player);
 const [watch,setWatch]=useState<string|null>(null);
 if(!list.length)return null;
 const goals=list.map(x=>x.goal);
 return <section className="gv-player-goals"><h4>{t('Goals on video')}</h4>
  <ol>{list.map(({goal:g,role})=><li key={goalKey(g)}><b>{g.minute}′</b><span><strong>{role==='goal'?t('Goal'):t('Assist')} · {t('vs {team}',{team:teamName(g.concedingTeam)})}</strong><small><SituationChip situation={g.situation}/> {g.score.replace('-','–')}</small></span>
   <button type="button" className="gv-watch" aria-label={t('Watch the goal')} onClick={()=>setWatch(goalKey(g))}><Play size={12}/></button></li>)}</ol>
  {watch&&<GoalVideoLightbox goals={goals} initialKey={watch} club={club} onClose={()=>setWatch(null)}/>}
 </section>;
}

/** Home: the club's latest match with video, its goals one click from the video. */
export function ClubLatestGoals({club,reportHref}:{club:string;reportHref:(g:ClubGoalVideo)=>string|null}){
 const {t,locale,teamName,short}=useNames();
 const all=goalVideosFor(club),SHOW=4;
 const [watch,setWatch]=useState<string|null>(null);
 if(!all.length)return null;
 const latest=all[0].match,goals=all.filter(g=>g.match===latest),href=reportHref(goals[0]);
 return <section className="hp-card gv-home" aria-label={t('Latest goals on video')}>
  <header><h2>{t('Goal videos')}</h2>{href&&<a className="hp-more" href={href}>{t('Match report')}</a>}</header>
  <p className="gv-home-match">{new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(latest.date+'T12:00:00Z'))} · {teamName(latest.home)} {latest.score.replace('-','–')} {teamName(latest.away)}</p>
  <ol>{goals.slice(0,SHOW).map(g=><li key={goalKey(g)}><button type="button" onClick={()=>setWatch(goalKey(g))}><b>{g.minute}′</b><span><strong>{short(g.scorerPerson)}</strong><small>{teamName(g.scoringTeam)}</small></span><SituationChip situation={g.situation}/><i className="gv-play" aria-hidden><Play size={11}/></i></button></li>)}</ol>
  {goals.length>SHOW&&<button type="button" className="gv-home-more" onClick={()=>setWatch(goalKey(goals[SHOW]))}>{t('{n} more goals in this match',{n:goals.length-SHOW})}</button>}
  {watch&&<GoalVideoLightbox goals={goals} initialKey={watch} club={club} onClose={()=>setWatch(null)} />}
 </section>;
}
