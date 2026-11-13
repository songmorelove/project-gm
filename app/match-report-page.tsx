"use client";
// Match report page (26 Oct, Film: a page of its own, not a pop-up): score with half-time and both coaches, the
// match on a 0–90′ strip, the full official highlight video with a button per goal that jumps to it, both teams'
// pre-match formations on one pitch where the highlight shows them (29 Oct), what decided it, both line-ups with the
// minutes each player was on, and the goals in order. Prints to A4.
import {useMemo,useRef,useState,useSyncExternalStore} from 'react';
// The match follows the address: another match report opened from a link replaces it in place.
const onAddress=(fn:()=>void)=>{addEventListener('popstate',fn);addEventListener('gm-navigation',fn);return()=>{removeEventListener('popstate',fn);removeEventListener('gm-navigation',fn);};};
import {ArrowLeft,Link2,Play,Printer} from 'lucide-react';
import {getArchivedReportByReference,getMatchReport,type MatchReport} from '../application/match-report';
import {competitionById,competitionShort,leagueOf,seasonData,seasonLoadState,standingsGroups} from '../application/football-store';
import {fixtureDateLabel} from '../application/matchday-fixture-state.mjs';
import {seasonGames} from './use-fixture-catalog';
import {roundText} from './round-label';
import {usePublicFootballContext} from './public-football-context';
import {goalVideosForMatch,videoGoalForEvents,assistState,type ClubGoalVideo} from '../application/goal-videos';
import {ClubCrest} from './club-crest';
import {MatchFormation} from './match-formation';
import {SituationChip,FINAL,FLANK,BODY,goalKey,useYouTube} from './goal-videos';
import {tr,teamTr,personTr,callName,venueTr} from './i18n';
import './match-report-page.css';
import {TeamLink,SheetPlayerLink,CompetitionLink,CoachLink} from './app-links';
import {useCanGoBack} from './nav-trail';

type Side='home'|'away';
type Ev=MatchReport['events'][number];
type Player=MatchReport['lineups']['home'][number]&{dateOfBirth?:string|null};
export type SummaryContext={competition:string;tournament?:number|null;round:string;date:string;own?:string|null;rank?:Partial<Record<Side,{rank:number|null;points:number|null;form:string}>>};

const GOALS=new Set(['goal','penalty_goal','own_goal']);
const OFF=new Set(['red_card','second_yellow']);
/** "45+2" → 45.02 for ordering; base minute for minutes played. */
const order=(m:number|string)=>{const [a,b]=String(m).split('+');return Number(a)+Number(b??0)/100};
const base=(m:number|string)=>Number(String(m).split('+')[0]);
const forSide=(e:Ev):Side=>e.type==='own_goal'?(e.side==='home'?'away':'home'):e.side as Side;
const titleCase=(s:string)=>s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu,c=>c.toUpperCase());
const shortName=(full:string)=>{const w=full.split(/\s+/);return full.length>22&&w.length>2?`${w[0]} ${w[w.length-1]}`:full};
const age=(dob:string|null|undefined,on:string)=>{if(!dob)return null;const a=new Date(dob+'T00:00:00Z'),b=new Date(on+'T00:00:00Z');let y=b.getUTCFullYear()-a.getUTCFullYear();if(b.getUTCMonth()<a.getUTCMonth()||(b.getUTCMonth()===a.getUTCMonth()&&b.getUTCDate()<a.getUTCDate()))y--;return y};

function analyse(r:MatchReport){
 const known=r.eventsAvailable!==false;
 const events=known?[...r.events].sort((a,b)=>order(a.minute)-order(b.minute)):[];
 const goals=events.filter(e=>GOALS.has(e.type));
 // Running score, half-time, biggest deficit each side overcame.
 let h=0,a=0,ht={home:0,away:0},trail={home:0,away:0},lead={home:0,away:0};
 const steps:{e:Ev;home:number;away:number}[]=[];
 for(const e of goals){if(forSide(e)==='home')h++;else a++;if(base(e.minute)<=45)ht={home:h,away:a};
  trail={home:Math.max(trail.home,a-h),away:Math.max(trail.away,h-a)};lead={home:Math.max(lead.home,h-a),away:Math.max(lead.away,a-h)};steps.push({e,home:h,away:a})}
 // Minutes on the pitch, from substitutions and sendings-off (stoppage time not counted).
 const mins=new Map<string,{on:number;off:number|null;in?:string|number;out?:string|number;red?:boolean}>();
 const key=(s:Side,n:number)=>s+':'+n;
 for(const s of ['home','away'] as const)for(const p of r.lineups[s])if(p.starter)mins.set(key(s,p.number),{on:0,off:null});
 for(const e of events){const s=e.side as Side;
  if(e.type==='substitution'){mins.set(key(s,e.player),{on:base(e.minute),off:null,in:e.minute});if(e.out!==undefined){const o=mins.get(key(s,e.out));if(o){o.off=base(e.minute);o.out=e.minute}}}
  if(OFF.has(e.type)){const o=mins.get(key(s,e.player));if(o){o.off=base(e.minute);o.out=e.minute;o.red=true}}}
 const played=(s:Side,n:number)=>{const m=mins.get(key(s,n));return m?Math.max(1,(m.off??90)-m.on):null};
 const winner:Side|null=r.homeScore>r.awayScore?'home':r.awayScore>r.homeScore?'away':null;
 const decisive=winner?steps.find(x=>forSide(x.e)===winner&&(winner==='home'?x.home:x.away)===(winner==='home'?r.awayScore:r.homeScore)+1)?.e??null:null;
 return {known,events,goals,steps,ht,trail,lead,mins,played,winner,decisive,key};
}

export function MatchReportView({report:r,context,shareUrl,backHref}:{report:MatchReport;context:SummaryContext;shareUrl:string;backHref:string}){
 const A=useMemo(()=>analyse(r),[r]);
 const canGoBack=useCanGoBack();
 const videos=useMemo(()=>goalVideosForMatch(r),[r]);
 const video=useMemo(()=>videoGoalForEvents(A.goals,videos),[A.goals,videos]);
 // The full official highlight; a goal button jumps the player to where that goal's move starts.
 const highlight=videos[0]?.match.video??null;
 const [frame,seek,onLoad]=useYouTube();
 const [playing,setPlaying]=useState<string|null>(null);
 const [copied,setCopied]=useState(false);
 const playerBox=useRef<HTMLElement>(null);
 const play=(g:ClubGoalVideo)=>{setPlaying(goalKey(g));seek(Math.max(0,Math.floor(g.clip.from)));playerBox.current?.scrollIntoView({behavior:'smooth',block:'nearest'})};
 const person=(s:Side,n:number)=>{const p=r.lineups[s].find(x=>x.number===n);return p?personTr(p.name,p.nameTh??null):`#${n}`};
 const coaches=(r as MatchReport&{headCoaches?:Partial<Record<Side,string|null>>}).headCoaches;
 const ownSide:Side|null=context.own===r.home?'home':context.own===r.away?'away':null;
 const ownResult=ownSide?(A.winner===null?'D':A.winner===ownSide?'W':'L'):null;
 // Scorers under each team, each name a link to the player (an own goal's scorer plays for the other side).
 const scorers=(s:Side)=>{const m=new Map<string,{side:Side;number:number;tag:string;minutes:string[]}>();for(const e of A.goals){if(forSide(e)!==s)continue;const tag=e.type==='own_goal'?` (${tr('og')})`:e.type==='penalty_goal'?` (${tr('pen')})`:'';const k=`${e.side}:${e.player}:${tag}`;const x=m.get(k)??{side:e.side as Side,number:e.player,tag,minutes:[]};x.minutes.push(`${e.minute}′`);m.set(k,x)}return [...m.entries()]};
 const playerLink=(side:Side,number:number,text:string)=>{const p=r.lineups[side].find(x=>x.number===number);return p?<SheetPlayerLink club={r[side]} name={p.name} number={p.number}>{text}</SheetPlayerLink>:<>{text}</>};
 // What decided it — only lines the events support.
 const story:string[]=[];
 if(A.known&&A.goals.length){
  const first=A.goals[0];story.push(tr('{team} scored first ({m}′)',{team:teamTr(r[forSide(first)]),m:String(first.minute)}));
  if(A.winner&&A.trail[A.winner]>0)story.push(tr('{team} came from {n} down to win',{team:teamTr(r[A.winner]),n:A.trail[A.winner]}));
  for(const s of ['home','away'] as const)if(A.lead[s]>=2&&A.winner!==s)story.push(tr('{team} led by {n} and did not win',{team:teamTr(r[s]),n:A.lead[s]}));
  if(A.decisive&&base(A.decisive.minute)>=80)story.push(tr('Winner in the {m}′',{m:String(A.decisive.minute)}));
  const late=A.goals.filter(e=>base(e.minute)>=75).length;if(late>=2)story.push(tr('{n} goals from the 75th minute',{n:late}));
  const subGoals=A.goals.filter(e=>e.type!=='own_goal'&&A.mins.get(A.key(e.side as Side,e.player))?.in!==undefined);
  if(subGoals.length)story.push(tr('Substitutes scored {n}: {names}',{n:subGoals.length,names:subGoals.map(e=>{const who=person(e.side as Side,e.player);return `${who.startsWith('#')?who:`#${e.player} ${callName(who)}`} (${teamTr(r[e.side as Side])})`;}).join(', ')}));
 }
 const count=(s:Side,types:string[])=>A.events.filter(e=>e.side===s&&types.includes(e.type)).length;
 const avgAge=(s:Side)=>{const ages=r.lineups[s].filter(p=>p.starter).map(p=>age((p as Player).dateOfBirth,r.date)).filter((x):x is number=>x!==null);return ages.length>=8?(ages.reduce((n,x)=>n+x,0)/ages.length).toFixed(1):'—'};
 const facts:[string,string,string][]=[
  [tr('Half-time'),String(A.ht.home),String(A.ht.away)],
  [tr('Yellow cards'),String(count('home',['yellow','second_yellow'])),String(count('away',['yellow','second_yellow']))],
  [tr('Red cards'),String(count('home',['red_card','second_yellow'])),String(count('away',['red_card','second_yellow']))],
  [tr('Substitutions'),String(count('home',['substitution'])),String(count('away',['substitution']))],
  [tr('Average age of the XI'),avgAge('home'),avgAge('away')],
 ];
 const copy=()=>{navigator.clipboard?.writeText(shareUrl).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),1800)}).catch(()=>{})};
 const pos=(m:number|string)=>{const b=Math.min(base(m),90),extra=String(m).includes('+')?Math.min(Number(String(m).split('+')[1]),8):0;return b+extra*0.9};
 const pct=(m:number|string)=>`${(pos(m)/98)*100}%`;
 const level=(list:Ev[],e:Ev)=>{const i=list.indexOf(e),near=(x?:Ev)=>x!==undefined&&Math.abs(pos(x.minute)-pos(e.minute))<4.5;return near(list[i+1])?'l':near(list[i-1])?'r':undefined};
 const mark=(e:Ev)=>GOALS.has(e.type)?'goal':e.type==='yellow'?'yc':OFF.has(e.type)?'rc':e.type==='substitution'?'sub':null;
 const evText=(e:Ev)=>`${e.minute}′ ${e.type==='substitution'?`${tr('IN')} ${person(e.side as Side,e.player)}${e.out!==undefined?` · ${tr('OUT')} ${person(e.side as Side,e.out)}`:''}`:person(e.side as Side,e.player)}`;
 const icons=(s:Side,n:number)=>{const own=A.events.filter(e=>e.side===s&&e.player===n);
  const g=own.filter(e=>e.type==='goal'||e.type==='penalty_goal'),og=own.filter(e=>e.type==='own_goal');
  return <span className="ms-icons">{g.length>0&&<i className="ms-ball" title={g.map(e=>`${e.minute}′`).join(', ')}>⚽{g.length>1&&<b>×{g.length}</b>}</i>}
   {og.length>0&&<i className="ms-ball og" title={`${tr('Own goal')} ${og.map(e=>`${e.minute}′`).join(', ')}`}>⚽<b>{tr('og')}</b></i>}
   {own.filter(e=>e.type==='yellow'||e.type==='second_yellow').map((e,i)=><i key={'y'+i} className="ms-card y" title={`${e.minute}′`}/>)}
   {own.filter(e=>OFF.has(e.type)).map((e,i)=><i key={'r'+i} className="ms-card r" title={`${e.minute}′`}/>)}</span>};
 const lineup=(s:Side)=>{const list=r.lineups[s] as Player[];const starters=list.filter(p=>p.starter),bench=list.filter(p=>!p.starter);
  const used=bench.filter(p=>A.mins.has(A.key(s,p.number))).sort((a,b)=>order(A.mins.get(A.key(s,a.number))!.in!)-order(A.mins.get(A.key(s,b.number))!.in!)),unused=bench.filter(p=>!A.mins.has(A.key(s,p.number)));
  const row=(p:Player,sub:boolean)=>{const m=A.mins.get(A.key(s,p.number));return <tr key={p.number} data-off={m?.out!==undefined||undefined}>
   <td className="ms-no">{p.number}</td>
   <td className="ms-name"><span><SheetPlayerLink club={r[s]} name={p.name} number={p.number}>{shortName(personTr(p.name,p.nameTh??null))}</SheetPlayerLink></span>{p.captain&&<b className="ms-c" title={tr('Captain')}>C</b>}{icons(s,p.number)}</td>
   <td className="ms-pos">{p.position??''}</td>
   <td className="ms-sub">{sub&&m?.in!==undefined?<em className="in">▲ {m.in}′</em>:null}{m?.out!==undefined?(m.red?<em className="red" title={tr('Sent off')}><i aria-hidden/>{m.out}′</em>:<em className="out">▼ {m.out}′</em>):null}</td>
   <td className="ms-min">{A.known?(A.played(s,p.number)??'—'):'—'}</td></tr>};
  return <section className="ms-xi" aria-label={teamTr(r[s])}>
   <h3><ClubCrest name={r[s]}/><span><TeamLink name={r[s]}>{teamTr(r[s])}</TeamLink></span></h3>
   <table><thead><tr><th>#</th><th>{tr('Starting XI')}</th><th>{tr('Pos.')}</th><th/><th title={tr('Minutes played')}>{tr('Min')}</th></tr></thead>
    <tbody>{starters.map(p=>row(p,false))}</tbody>
    {used.length>0&&<tbody className="ms-used"><tr><th colSpan={5}>{tr('Came on')}</th></tr>{used.map(p=>row(p,true))}</tbody>}</table>
   {unused.length>0&&<p className="ms-unused"><b>{tr('Unused')}</b> {unused.map((p,i)=><span key={p.number}>{i>0?' · ':''}{p.number} <SheetPlayerLink club={r[s]} name={p.name} number={p.number}>{callName(personTr(p.name,p.nameTh??null))}</SheetPlayerLink></span>)}</p>}
  </section>};
 return <article className="ms-page mr-page" aria-label={tr('Match report')}>
   <header className="ms-top">
    <a className="mr-back" href={backHref} onClick={e=>{if(canGoBack){e.preventDefault();history.back();}}}><ArrowLeft size={14}/>{canGoBack?tr('Back'):tr('Match results')}</a>
    <span><CompetitionLink tournament={context.tournament} className="gm-link-light">{context.competition}</CompetitionLink> · {context.round} · {context.date}{r.kickoff?` · ${r.kickoff}`:''}{r.venue?` · ${venueTr(r.venue)}`:''}{r.attendance?` · ${tr('Attendance')} ${r.attendance.toLocaleString()}`:''}</span>
    <nav className="ms-actions"><button type="button" onClick={copy}><Link2 size={14}/>{copied?tr('Link copied'):tr('Copy link')}</button><button type="button" onClick={()=>window.print()}><Printer size={14}/>{tr('Print / PDF')}</button></nav>
   </header>
   <div className="mr-hero"><div className="mr-left">
   <section className="ms-score" data-result={ownResult??undefined}>
    {(['home','away'] as const).map(s=><div key={s} className={'ms-team '+s} data-won={A.winner===s||undefined}>
     <TeamLink name={r[s]} className="gm-link-block" tabIndex={-1} ariaHidden><ClubCrest name={r[s]}/></TeamLink><div><h2><TeamLink name={r[s]}>{teamTr(r[s])}</TeamLink></h2>
      <small>{coaches?.[s]?<>{tr('Head coach')} <CoachLink name={coaches[s]!}>{titleCase(coaches[s]!)}</CoachLink></>:''}</small>{context.rank?.[s]?.rank?<small className="ms-rank">{tr('Now #{n} · {p} pts',{n:context.rank[s]!.rank!,p:context.rank[s]!.points??'—'})}</small>:null}
      <ul className="ms-scorers">{scorers(s).map(([k,x])=><li key={k}>{playerLink(x.side,x.number,callName(person(x.side,x.number)))}{x.tag} {x.minutes.join(', ')}</li>)}</ul></div></div>)}
    <div className="ms-board"><strong>{r.homeScore}<i>–</i>{r.awayScore}</strong>
     {A.known&&<small>{tr('Half-time')} {A.ht.home}–{A.ht.away}</small>}
     {ownResult&&<em data-r={ownResult}>{tr(ownResult==='W'?'Win':ownResult==='D'?'Draw':'Loss')}</em>}</div>
   </section>
   {A.known?<section className="ms-strip" aria-label={tr('Match timeline')}>
    <div className="ms-axis">{[15,30,60,75].map(m=><span key={m} style={{left:pct(m)}}/>)}</div>
    <div className="ms-half" style={{left:pct(45)}}><small>{tr('HT')}</small></div><div className="ms-half ft" style={{left:pct(90)}}><small>90′</small></div>
    {(['home','away'] as const).map(s=>{const goalsHere=A.goals.filter(e=>forSide(e)===s);return <div key={s} className={'ms-lane '+s}>{A.events.filter(e=>(GOALS.has(e.type)?forSide(e):e.side)===s).map((e,i)=>{const k=mark(e);return k?<i key={i} className={'ms-m '+k} style={{left:pct(e.minute)}} title={evText(e)}>{k==='goal'?<b data-lv={level(goalsHere,e)}>{e.minute}′</b>:null}</i>:null})}</div>})}
   </section>:<p className="ms-note">{tr('Events not read from the official report yet.')}</p>}
   </div>
   <section className="mr-video" ref={playerBox} aria-label={tr('Highlights')}>
    {highlight?<>
     <div className="mr-player"><iframe ref={frame} onLoad={onLoad} title={highlight.title} src={`https://www.youtube-nocookie.com/embed/${highlight.youtubeId}?enablejsapi=1&rel=0&modestbranding=1&playsinline=1`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/></div>
     <div className="mr-jump"><span>{tr('Jump to a goal')}</span>{A.steps.map(({e,home,away},i)=>{const v=video.get(e);if(!v)return null;const s=forSide(e);return <button key={i} type="button" data-side={s} aria-pressed={playing===goalKey(v)} onClick={()=>play(v)}><Play size={10}/><b>{e.minute}′</b>{callName(person(e.side as Side,e.player))}<small>{home}–{away}</small></button>})}</div>
     <p className="mr-src">{tr('Official highlights')} · {highlight.publisher}</p>
    </>:<div className="mr-novideo"><Play size={22}/><p>{tr('No highlight video for this match yet.')}</p></div>}
   </section>
   </div>
   <MatchFormation report={r} events={A.events}/>
   <div className="ms-body">
    {lineup('home')}
    <section className="ms-mid">
     {story.length>0&&<><h3>{tr('What decided it')}</h3><ul className="ms-story">{story.map(x=><li key={x}>{x}</li>)}</ul></>}
     <table className="ms-facts"><thead><tr><th><ClubCrest name={r.home}/></th><th/><th><ClubCrest name={r.away}/></th></tr></thead><tbody>{facts.map(([l,h,a])=><tr key={l}><td>{h}</td><th>{l}</th><td>{a}</td></tr>)}</tbody></table>
     {A.goals.length>0&&<><h3>{tr('Goals')}</h3><ol className="ms-goals">{A.steps.map(({e,home,away},i)=>{const v=video.get(e);const s=forSide(e);return <li key={i} data-side={s}>
      <b>{e.minute}′</b><span className="ms-run">{home}–{away}</span>
      <div><strong>{playerLink(e.side as Side,e.player,shortName(person(e.side as Side,e.player)))}{e.type==='own_goal'?` (${tr('og')})`:e.type==='penalty_goal'?` (${tr('pen')})`:''}</strong>
       <small><TeamLink name={r[s]}>{teamTr(r[s])}</TeamLink>{v?<> · <SituationChip situation={v.situation}/>{v.finalAction?` ${tr(FINAL[v.finalAction])}`:''}{v.flank?` · ${tr('from the {side}',{side:tr(FLANK[v.flank])})}`:''}{v.bodyPart&&v.bodyPart!=='foot'?` · ${tr(BODY[v.bodyPart])}`:''}{v.assist!==null?<> · {tr('Assist')} {playerLink(e.side as Side,v.assist,callName(person(e.side as Side,v.assist)))}</>:assistState(v)==='none'?'':` · ${tr('Assist —')}`}</>:null}</small></div>
      {v&&<button type="button" className="gv-watch" aria-label={tr('Watch the goal')} title={tr('Watch the goal')} onClick={()=>play(v)}><Play size={12}/></button>}</li>})}</ol></>}
    </section>
    {lineup('away')}
   </div>
   <footer className="ms-foot">{tr('From the official Thai League match report and starting lists; goal details from the official highlight clip where read. Minutes played do not count stoppage time.')}</footer>
  </article>;
}

/** /match-report?match=<fixture key>: finds the fixture in the loaded season and its official report. */
export function MatchReportRoute(){
 const context=usePublicFootballContext();
 const key=useSyncExternalStore<string|null|undefined>(onAddress,()=>new URLSearchParams(window.location.search).get('match'),()=>undefined);
 const season=context?.selection.season??seasonData().seasonLabel;
 const own=context?.ready?context.selection.club?.name??null:null;
 const back=context?.href('/#fixtures')??'/#fixtures';
 const loading=<section className="mr-wrap"><div className="mr-state" role="status" aria-busy="true">{tr('Loading match report…')}</div></section>;
 if(key===undefined||(context&&!context.ready))return loading;
 if(seasonData().seasonLabel!==season||seasonLoadState()==='pending')return loading;
 const game=key?seasonGames().find(m=>m.fixtureKey===key):undefined;
 const report=game?(game.sourceReference?getArchivedReportByReference(game.sourceReference):null)??(game.date?getMatchReport({date:game.date,home:game.home,away:game.away,homeScore:game.homeScore,awayScore:game.awayScore},seasonData().seasonLabel):null):null;
 if(!game||!report)return <section className="mr-wrap"><div className="mr-state" role="status"><h1>{tr('Match report not available')}</h1><p>{tr('The match was not found in this season, or its official report has not been read yet.')}</p><a href={back}><ArrowLeft size={14}/>{tr('Match results')}</a></div></section>;
 const rankOf=(name:string)=>{const d=leagueOf(name);const row=d?standingsGroups(d).flatMap(g=>g.rows).find(r=>r[1]===name):null;return row?{rank:row[0],points:row[9],form:row[10]}:undefined};
 const comp=game.tournament!=null?competitionById(game.tournament):null;
 const shareUrl=typeof window==='undefined'?'':window.location.href;
 return <MatchReportView report={report} backHref={back} shareUrl={shareUrl} context={{competition:comp?tr(competitionShort(comp)):'',tournament:comp?.tournament??null,round:typeof game.round==='number'?tr('Matchweek {n}',{n:game.round}):roundText(game.round),date:game.date?fixtureDateLabel(game.date,{day:'numeric',month:'long',year:'numeric'}):'',own,rank:{home:rankOf(game.home),away:rankOf(game.away)}}}/>;
}
