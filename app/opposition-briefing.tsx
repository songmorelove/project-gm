"use client";
/**
 * The A2 briefing pieces: when the next match is, three things to know, and the two clubs side by side.
 * Every sentence is computed from official data (match reports, squads, standings) and stays silent when
 * the sample is too small; nothing is estimated.
 */
import {useMemo} from 'react';
import {archivedMatchReports} from '../application/match-report';
import {opponentPatterns,median} from '../application/opponent-patterns';
import {leagueOf,seasonData,competitionShort} from '../application/football-store';
import type {TeamMatch} from '../application/team-overview';
import {withScope,type TeamPlayer} from '../application/team-players';
import {tr,teamTr,personTr} from './i18n';

const bangkokToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function daysUntil(date:string|null,today=bangkokToday()):number|null{
 if(!date)return null;
 const d=(Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000;
 return Number.isFinite(d)?Math.round(d):null;
}
export function countdownLabel(days:number|null){
 if(days===null||days<0)return null;
 return days===0?tr('Today'):days===1?tr('Tomorrow'):tr('In {n} days',{n:days});
}

/** League rank and points for a club in its league this season (null when it has no league table). */
/** The club's own league table row. `table` names the league (and regional group for Thai League 3),
 *  because a cup opponent's rank is in a different table from ours. */
export function standingOf(club:string){
 const league=leagueOf(club),s=league?.standings.find(x=>x.team===club);
 const group=s?.group&&!/LEAGUE|\d{4}/i.test(s.group)?s.group.charAt(0)+s.group.slice(1).toLowerCase():null;
 const table=league?[tr(competitionShort(league)),group].filter(Boolean).join(' '):null;
 return s?{rank:s.rank,points:s.points,played:s.played,won:s.won,goalsFor:s.goalsFor,goalsAgainst:s.goalsAgainst,table}:null;
}

const POSITION:Record<string,string>={GK:'Goalkeeper',DF:'Defender',MF:'Midfielder',FW:'Forward'};
export type Takeaway={kind:'weakness'|'danger'|'watch';title:string;body:string};
const plural=(n:number,one:string,many:string)=>tr(n===1?one:many,{n});

/** Up to three observations; each needs at least 3 matches with read events (or a scorer with goals). */
export function takeaways(club:string,season:string,players:TeamPlayer[]|null):Takeaway[]{
 const p=opponentPatterns(club,archivedMatchReports,season);
 const out:Takeaway[]=[];
 const scored=p.periods.map(x=>x.scored),conceded=p.periods.map(x=>x.conceded);
 const totalScored=scored.reduce((a,b)=>a+b,0),totalConceded=conceded.reduce((a,b)=>a+b,0);
 if(p.eventMatches>=3){
  const early=scored[0]+scored[1],earlyAgainst=conceded[0]+conceded[1];
  if(early===0&&earlyAgainst>0)out.push({kind:'weakness',title:tr('No goal in the first 30 minutes yet'),body:tr('But {c} conceded in that time, from {m} matches this season.',{c:earlyAgainst,m:p.eventMatches})});
  else if(totalConceded>0){const i=conceded.indexOf(Math.max(...conceded));out.push({kind:'weakness',title:tr('Most goals conceded: {p}′',{p:p.periods[i].label}),body:tr('{c} of {t} goals conceded, from {m} matches this season.',{c:conceded[i],t:totalConceded,m:p.eventMatches})});}
  const late=scored[4]+scored[5],first=median(p.firstSubMinutes);
  const sub=first!==null?' '+tr('Their first change usually comes around {m}′.',{m:first}):'';
  if(totalScored>0&&late*2>totalScored)out.push({kind:'danger',title:tr('{l} of {t} goals came after the 60th minute',{l:late,t:totalScored}),body:tr('The end of the match is when they score most.')+sub});
  else if(totalScored>0){const i=scored.indexOf(Math.max(...scored));out.push({kind:'danger',title:tr('Most goals scored: {p}′',{p:p.periods[i].label}),body:tr('{s} of {t} goals scored.',{s:scored[i],t:totalScored})+sub});}
 }
 const top=players?withScope(players,'all').filter(x=>(x.stats.goals??0)>0).sort((a,b)=>(b.stats.goals??0)-(a.stats.goals??0)||(b.stats.minutes??0)-(a.stats.minutes??0))[0]:null;
 if(top){
  const goals=top.stats.goals!;
  // "of the team's goals" only when every match of the season was read, so the team total is complete.
  const ofTeam=p.eventMatches===p.lineupMatches&&totalScored>=goals?tr('{g} of the team’s {t} goals',{g:goals,t:totalScored}):plural(goals,'{n} goal','{n} goals');
  out.push({kind:'watch',title:`#${top.shirtNumber??'—'} ${personTr(top.name,top.nameTh)} · ${ofTeam}`,
   body:[POSITION[top.position]?tr(POSITION[top.position]):null,top.stats.starts!==null?tr('{n} starts',{n:top.stats.starts}):null,top.stats.minutes!==null?tr('{n} minutes',{n:top.stats.minutes}):null,tr('all competitions')].filter(Boolean).join(' · ')});
 }
 return out;
}

const TAG:Record<Takeaway['kind'],string>={weakness:'Weakness',danger:'Danger',watch:'Watch'};
export function Takeaways({club,season,players}:{club:string;season:string;players:TeamPlayer[]|null}){
 const list=useMemo(()=>takeaways(club,season,players),[club,season,players]);
 if(!list.length)return null;
 return <section className="or-takeaways" aria-label={tr('Three things to know')}>
  {list.map(k=><article key={k.kind} data-kind={k.kind}><span className="or-tag">{tr(TAG[k.kind])}</span><h2>{k.title}</h2><p>{k.body}</p></article>)}
 </section>;
}

/** Both clubs in their league this season, when they share one. */
export function TaleOfTheTape({mainClub,opponent}:{mainClub:string;opponent:string}){
 const a=standingOf(mainClub),b=standingOf(opponent);
 if(!a||!b||leagueOf(mainClub)?.tournament!==leagueOf(opponent)?.tournament)return null;
 const per=(x:number|null,p:number|null)=>x!==null&&p?x/p:null;
 const rows:[string,number|null,number|null,number,boolean][]=[
  [tr('Wins'),a.won,b.won,Math.max(1,a.won??0,b.won??0),false],
  [tr('Points'),a.points,b.points,Math.max(1,a.points??0,b.points??0),false],
  [tr('Scored per match'),per(a.goalsFor,a.played),per(b.goalsFor,b.played),Math.max(1,per(a.goalsFor,a.played)??0,per(b.goalsFor,b.played)??0),true],
  [tr('Conceded per match'),per(a.goalsAgainst,a.played),per(b.goalsAgainst,b.played),Math.max(1,per(a.goalsAgainst,a.played)??0,per(b.goalsAgainst,b.played)??0),true],
 ];
 const show=(v:number|null,dec:boolean)=>v===null?'—':dec?v.toFixed(2):String(v);
 const width=(v:number|null,max:number)=>`${v===null?0:Math.round(v/max*100)}%`;
 return <article className="or-card or-tape" aria-label={tr('Side by side')}>
  <header><h2>{tr('Side by side')}</h2><span>{tr('League this season')}</span></header>
  <div className="or-tape-clubs"><span>{teamTr(mainClub)}</span><span>{teamTr(opponent)}</span></div>
  {rows.map(([label,x,y,max,dec])=><div key={label} className="or-tape-row">
   <div className="or-tape-values"><strong>{show(x,dec)}</strong><span>{label}</span><strong>{show(y,dec)}</strong></div>
   <div className="or-tape-bars"><span><i style={{width:width(x,max)}}/></span><span><i style={{width:width(y,max)}}/></span></div>
  </div>)}
  <p className="or-tape-note">{a.table===b.table?tr('#{a} vs #{b} in the table · {n} matches each',{a:a.rank??'—',b:b.rank??'—',n:a.played===b.played?String(a.played):`${a.played}/${b.played}`}):tr('#{a} in {la} · #{b} in {lb} (different leagues)',{a:a.rank??'—',la:a.table??'—',b:b.rank??'—',lb:b.table??'—'})}</p>
 </article>;
}

/** Last results as W/D/L chips, oldest → newest (the list arrives latest first). */
export function FormChips({matches,club}:{matches:TeamMatch[];club:string}){
 if(!matches.length)return null;
 const rows=[...matches].reverse().map(m=>{const home=m.home===club,f=(home?m.homeScore:m.awayScore)??0,a=(home?m.awayScore:m.homeScore)??0;
  return {key:m.fixtureKey??`${m.date}-${m.home}`,r:f>a?'W':f<a?'L':'D',label:`${teamTr(home?m.away:m.home)} ${f}–${a}`};});
 return <span className="or-form-chips" role="img" aria-label={tr('Form')+': '+rows.map(x=>x.label).join(', ')}>{rows.map(x=><i key={x.key} data-result={x.r} title={x.label}>{tr(x.r==='W'?'W':x.r==='L'?'L':'D')}</i>)}</span>;
}

const titleCase=(n:string)=>/[a-z]/.test(n)?n:n.toLowerCase().replace(/(^|[\s'-])\p{L}/gu,c=>c.toUpperCase());
/** The head coach printed on the club's most recent official team sheet this season, or null. */
export function headCoachOf(club:string):{name:string;date:string}|null{
 const key=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
 let best:{name:string;date:string}|null=null;
 for(const file of seasonData().lineups??[])for(const v of Object.values(file)){
  const r=v as {date:string;home:string;away:string;headCoaches?:{home?:string|null;away?:string|null}};
  const side=key(r.home)===key(club)?'home':key(r.away)===key(club)?'away':null;
  const name=side?r.headCoaches?.[side]:null;
  if(name&&(!best||r.date>best.date))best={name:titleCase(name),date:r.date};
 }
 return best;
}
