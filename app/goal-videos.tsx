"use client";
/**
 * Opposition Report › Goal videos: every goal the opponent scored and conceded, each opening the official highlight
 * video at that goal. Assist, situation and pattern are read from the video; scorer and minute are official.
 */
import {useMemo,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,ExternalLink,Goal,Play,RotateCcw} from 'lucide-react';
import {goalVideosFor,clipTime,situationCounts,type ClubGoalVideo,type GoalSituation,type Person} from '@/application/goal-videos';
import {useI18n} from './i18n';
import './goal-videos.css';

const SITUATION:Record<GoalSituation,string>={'open-play':'Open play',corner:'Corner','free-kick':'Free kick',penalty:'Penalty','throw-in':'Throw-in','own-goal':'Own goal'};
const BODY={foot:'Foot',head:'Header',other:'Other'} as const;
const keyOf=(g:ClubGoalVideo)=>g.match.providerMatchId+':'+g.id;

/** YouTube player in an iframe, moved with postMessage commands (no API script needed). */
function useYouTube(){
 const frame=useRef<HTMLIFrameElement>(null),loaded=useRef(false),pending=useRef<number|null>(null);
 const send=(func:string,args:unknown[]=[])=>frame.current?.contentWindow?.postMessage(JSON.stringify({event:'command',func,args}),'*');
 const seek=(t:number)=>{if(!loaded.current){pending.current=t;return}send('seekTo',[t,true]);send('playVideo')};
 const onLoad=()=>{loaded.current=true;frame.current?.contentWindow?.postMessage(JSON.stringify({event:'listening'}),'*');if(pending.current!==null){const t=pending.current;pending.current=null;setTimeout(()=>{send('seekTo',[t,true]);send('playVideo')},300)}};
 const reset=()=>{loaded.current=false;pending.current=null};
 return [frame,seek,onLoad,reset] as const;
}

export function GoalVideos({club}:{club:string}){
 const {t,locale,teamName,personName}=useI18n();
 const goals=useMemo(()=>goalVideosFor(club),[club]);
 const [key,setKey]=useState<string|null>(null);
 const goal=goals.find(g=>keyOf(g)===key)??goals[0]??null;
 const [frame,seek,onLoad,reset]=useYouTube();
 // One iframe per video, opened at the first goal; other goals of the same video are reached by seeking, a goal of
 // another match's video reloads it there (and plays, as it follows a click).
 const [video,setVideo]=useState(()=>goal?{id:goal.match.video.youtubeId,start:Math.floor(goal.clip.from),auto:false}:null);
 const player=useRef<HTMLDivElement>(null);
 if(!goal||!video)return <div className="or-empty gv-empty"><h2>{t('No goal videos for this opponent yet')}</h2><p>{t('Goals are linked to the official highlight video one match at a time.')}</p></div>;
 const forGoals=goals.filter(g=>g.forClub),against=goals.filter(g=>!g.forClub);
 const who=(p:Person)=>p?(p.name?`#${p.number} ${personName(p.name,p.nameTh)}`:`#${p.number}`):'—';
 const short=(p:Person)=>p?(p.name?`#${p.number} ${personName(p.name,p.nameTh).split(' ').slice(-1)[0]}`:`#${p.number}`):'—';
 const open=(g:ClubGoalVideo)=>{setKey(keyOf(g));
  if(g.match.video.youtubeId!==video.id){reset();setVideo({id:g.match.video.youtubeId,start:Math.floor(g.clip.from),auto:true})}else seek(g.clip.from);
  // On a phone the list sits under the video: bring the video back into view.
  if(window.innerWidth<761)player.current?.scrollIntoView({block:'start',behavior:'smooth'})};
 const idx=goals.indexOf(goal);
 const mix=(list:ClubGoalVideo[])=><span className="gv-mix">{situationCounts(list).map(([s,n])=><i key={s} data-s={s}>{t(SITUATION[s])} {n}</i>)}</span>;
 const row=(g:ClubGoalVideo)=><button type="button" key={keyOf(g)} aria-pressed={g===goal} onClick={()=>open(g)}>
  <b>{g.minute}′</b>
  <span><strong>{short(g.scorerPerson)}</strong><small>{g.assistPerson?t('Assist {name}',{name:short(g.assistPerson)}):t('No assist')} · {g.forClub?t('vs {team}',{team:teamName(g.concedingTeam)}):t('by {team}',{team:teamName(g.scoringTeam)})}</small></span>
  <i data-s={g.situation}>{t(SITUATION[g.situation])}</i></button>;
 const m=goal.match,c=goal.clip;
 return <div className="gv">
  <aside className="gv-list" aria-label={t('Goals')}>
   <h3>{t('{team} scored · {n}',{team:teamName(club),n:forGoals.length})}{mix(forGoals)}</h3>{forGoals.map(row)}
   <h3>{t('{team} conceded · {n}',{team:teamName(club),n:against.length})}{mix(against)}</h3>{against.map(row)}
  </aside>
  <section className="gv-main">
   <div className="gv-player" ref={player}>
    <iframe ref={frame} onLoad={onLoad} title={m.video.title}
     src={`https://www.youtube-nocookie.com/embed/${video.id}?start=${video.start}${video.auto?'&autoplay=1':''}&enablejsapi=1&rel=0&modestbranding=1&playsinline=1`}
     allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>
   </div>
   <div className="gv-card">
    <div className="gv-head">
     <span className="gv-min">{goal.minute}′</span>
     <div><strong>{who(goal.scorerPerson)}</strong><small>{teamName(goal.scoringTeam)} · {teamName(m.home)} {goal.score.replace('-','–')} {teamName(m.away)}</small></div>
     <span className="gv-tag" data-for={goal.forClub||undefined}>{goal.forClub?t('Scored'):t('Conceded')}</span>
     <span className="gv-nav"><button type="button" aria-label={t('Previous goal')} disabled={idx<=0} onClick={()=>open(goals[idx-1])}><ChevronLeft size={15}/></button><button type="button" aria-label={t('Next goal')} disabled={idx>=goals.length-1} onClick={()=>open(goals[idx+1])}><ChevronRight size={15}/></button></span>
    </div>
    <div className="gv-jump">
     <button type="button" onClick={()=>seek(c.from)}><Play size={13}/>{t('Build-up')} <em>{clipTime(c.from)}</em></button>
     {c.goal!=null&&<button type="button" onClick={()=>seek(Math.max(0,c.goal!-3))}><Goal size={13}/>{t('Goal')} <em>{clipTime(c.goal)}</em></button>}
     {c.replay!=null&&<button type="button" onClick={()=>seek(c.replay!)}><RotateCcw size={13}/>{t('Replay')} <em>{clipTime(c.replay)}</em></button>}
    </div>
    <dl className="gv-facts">
     <div><dt>{t('Assist')}</dt><dd>{goal.assistPerson?who(goal.assistPerson):'—'}{!goal.assistPerson&&(goal.assistNote)&&<small>{locale==='th'?goal.assistNoteTh:goal.assistNote}</small>}</dd></div>
     <div><dt>{t('Situation')}</dt><dd><i data-s={goal.situation}>{t(SITUATION[goal.situation])}</i></dd></div>
     <div><dt>{t('Pattern')}</dt><dd>{locale==='th'?goal.patternTh:goal.pattern}</dd></div>
     <div><dt>{t('Finish')}</dt><dd>{goal.bodyPart?t(BODY[goal.bodyPart]):'—'}</dd></div>
    </dl>
    <p className="gv-how">{locale==='th'?goal.howTh:goal.how}</p>
    <p className="gv-src">{t('Scorer and minute: official match report. Assist, situation and pattern: read from the official highlight video ({publisher}).',{publisher:m.video.publisher})}
     {' '}<a href={`${m.video.url}&t=${Math.floor(c.from)}s`} target="_blank" rel="noreferrer">{t('Open on YouTube')}<ExternalLink size={11}/></a></p>
   </div>
  </section>
 </div>;
}
