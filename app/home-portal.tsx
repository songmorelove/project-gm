"use client";
/**
 * Home (FM26 "Portal" idea): what changed and what is next for the selected club, built only from the
 * published official data. Every item links to the screen that holds the detail.
 */
import {ChevronRight,Database,FileSearch,Trophy,CalendarDays,TriangleAlert} from 'lucide-react';
import type {PipelineSummary} from '@/application/data-status.server';
import {allMatches,competitionById,competitionShort,competitionKind,leagueOf,seasonData,seasonLoadState,squadOf,standingsGroups} from '@/application/football-store';
import type {PublicMatch} from '@/application/public-dataset';
import {displayLocale} from '@/application/display-locale.mjs';
import {usePublicFootballContext,PublicContextUnavailable} from './public-football-context';
import {useI18n} from './i18n';
import {countdownLabel,daysUntil} from './opposition-briefing';
import {getTeamPlayers} from '@/application/team-players';
import {archivedMatchReports} from '@/application/match-report';
import {teamAnalysis} from '@/application/team-analysis';
import {clubDiscipline,nextMatchDiscipline} from '@/application/discipline';
import {competitions} from '@/application/football-store';
import {ClubLatestGoals} from './goal-videos';
import {seasonGames} from './use-fixture-catalog';
import './home-portal.css';

type LineupReport={tournament:number;date:string;home:string;away:string;homeScore:number;awayScore:number;
 lineups:{home:{number:number;name:string}[];away:{number:number;name:string}[]};events:{minute:number|string;side:'home'|'away';type:string;player:number}[];eventsAvailable:boolean};
type Item={key:string;kind:'data'|'opponent'|'result'|'fixtures'|'check';tag:string;when:string;title:string;body:string;action:string;href:string;fresh:boolean};

const bangkokDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
const words=(n:string)=>new Set(n.toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
const titleCase=(n:string)=>n.toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());

export function HomePortal({summary}:{summary:PipelineSummary}){
 const context=usePublicFootballContext();
 const {t,teamName,personName,locale}=useI18n();
 const club=context?.ready?context.selection.club?.name??null:null;
 const season=context?.selection.season??'';
 if(context&&!context.ready)return <div className="hp-loading" role="status" aria-busy="true"/>;
 if(!club)return <PublicContextUnavailable title={t('Choose a club')} message={t('Pick a club to see what is new.')}/>;
 if(seasonData().seasonLabel!==season||seasonLoadState()==='pending')return <div className="hp-loading" role="status">{t('Loading {season}…',{season})}</div>;

 const today=bangkokDay();
 const date=(d:string,o:Intl.DateTimeFormatOptions={day:'numeric',month:'short'})=>new Intl.DateTimeFormat(displayLocale(),{...o,timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
 const reports=seasonData().lineups.flatMap(file=>Object.values(file) as LineupReport[]);
 const involves=(m:{home:string;away:string},c:string)=>m.home===c||m.away===c;
 const matches=allMatches().filter(m=>m.date);
 const results=matches.filter(m=>m.eventStatus==='FINISHED'&&involves(m,club)).sort((a,b)=>b.date!.localeCompare(a.date!));
 const upcoming=matches.filter(m=>m.eventStatus!=='FINISHED'&&m.eventStatus!=='CANCELLED'&&involves(m,club)&&m.date!>=today).sort((a,b)=>a.date!.localeCompare(b.date!));
 const next=upcoming[0]??null;
 const opponent=next?(next.home===club?next.away:next.home):null;
 const reportOf=(m:PublicMatch)=>reports.find(r=>r.date===m.date&&r.home===m.home&&r.away===m.away)??null;
 const compName=(id:number)=>{const d=competitionById(id);return d?t(competitionShort(d)):''};
 const scorerName=(team:string,number:number,sheet:string)=>{const w=words(sheet);const p=squadOf(team)?.find(x=>x.shirtNumber===number&&[...words(x.name)].some(v=>w.has(v)));return p?personName(p.name,p.nameTh):titleCase(sheet)};
 const goals=(r:LineupReport,team:string)=>{
  const side=r.home===team?'home':'away';
  const list=r.events.filter(e=>(e.type==='goal'||e.type==='penalty_goal')&&e.side===side);
  const by=new Map<number,(string|number)[]>();for(const e of list)by.set(e.player,[...(by.get(e.player)??[]),e.minute]);
  return [...by.entries()].map(([n,mins])=>`${scorerName(team,n,r.lineups[side].find(p=>p.number===n)?.name??String(n))} ${mins.map(m=>`${m}′`).join(', ')}`);
 };
 const outcome=(m:PublicMatch,team:string)=>{const f=m.home===team?m.homeScore!:m.awayScore!,a=m.home===team?m.awayScore!:m.homeScore!;return f>a?'W':f<a?'L':'D'};
 const recent=(d:string|null|undefined)=>!!d&&d>=new Date(Date.parse(today+'T00:00:00Z')-3*86400000).toISOString().slice(0,10);

 const items:Item[]=[];
 const built=summary.generatedAt?new Date(summary.generatedAt):null;
 if(built&&!Number.isNaN(built.getTime())){
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(built);
  const time=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'}).format(built);
  items.push({key:'data',kind:'data',tag:t('Data update'),when:`${date(day)} ${time}`,title:t('Official Thai League data is in'),
   body:t('{l} line-ups · {e} match reports read · {p} of {c} automated checks passed',{l:summary.lineups.toLocaleString('en-US'),e:summary.withEvents.toLocaleString('en-US'),p:summary.checksPassed,c:summary.checks}),
   action:t('Match results'),href:'/#fixtures',fresh:recent(day)});
 }
 if(opponent){
  const theirs=matches.filter(m=>m.eventStatus==='FINISHED'&&involves(m,opponent)).sort((a,b)=>b.date!.localeCompare(a.date!))[0];
  if(theirs){
   const r=reportOf(theirs),o=outcome(theirs,opponent),other=theirs.home===opponent?theirs.away:theirs.home;
   const f=theirs.home===opponent?theirs.homeScore:theirs.awayScore,a=theirs.home===opponent?theirs.awayScore:theirs.homeScore;
   const scorers=r?.eventsAvailable?goals(r,opponent):[];
   items.push({key:'opp',kind:'opponent',tag:t('Next opponent'),when:date(theirs.date!),
    title:t(o==='W'?'{a} beat {b} {s}':o==='L'?'{a} lost to {b} {s}':'{a} drew with {b} {s}',{a:teamName(opponent),b:teamName(other),s:`${f}–${a}`}),
    body:[scorers.length?scorers.join(' · '):null,t('Opposition report updated')].filter(Boolean).join(' · '),action:t('Open report'),href:'/#opposition',fresh:recent(theirs.date)});
  }
 }
 const last=results[0];
 if(last){
  const r=reportOf(last),other=last.home===club?last.away:last.home;
  const ours=r?.eventsAvailable?goals(r,club):[],them=r?.eventsAvailable?goals(r,other):[];
  const body=r?.eventsAvailable?[ours.length?t('Ours: {g}',{g:ours.join(', ')}):null,them.length?t('Theirs: {g}',{g:them.join(', ')}):null,t('Line-up and events read from the official report')].filter(Boolean).join(' · '):r?t('Line-up read from the official starting list'):t('Waiting for the official match report');
  items.push({key:'result',kind:'result',tag:t('Result'),when:date(last.date!),title:`${teamName(last.home)} ${last.homeScore}–${last.awayScore} ${teamName(last.away)}`,body,action:t('Match report'),href:'/?matchday=reports#fixtures',fresh:recent(last.date)});
 }
 // Team watch: what the coach should know before picking the team (all counted from official data).
 {const league=leagueOf(club),players=getTeamPlayers(club);
  if(league&&players){
   const season=seasonData().seasonLabel??'';
   const a=teamAnalysis(club,league,archivedMatchReports,season,players);
   const next=nextMatchDiscipline(club,competitions(),competitionKind,archivedMatchReports,season,today);
   const lw=clubDiscipline(club,league,competitionKind(league),archivedMatchReports,season);
   const lost=-a.lateSwings.reduce((t,x)=>t+Math.min(0,x.pointsChange),0);
   const notes:string[]=[];
   for(const p of next?.suspended??[])notes.push(t('#{n} {name} suspended for the next match',{n:p.number,name:personName(p.name,p.nameTh)}));
   for(const p of (next?.yellowRule?next.atRisk:lw?.atRisk)??[])notes.push(t('#{n} {name}: one more yellow = ban',{n:p.number,name:personName(p.name,p.nameTh)}));
   const gk=a.depth.find(g=>g.position==='GK');
   if(gk&&gk.used===1&&gk.registered>1)notes.push(t('Only one goalkeeper has played ({r} registered)',{r:gk.registered}));
   const title=a.totalConceded&&a.lateConceded*2>a.totalConceded?t('{c} of {t} goals conceded after the 75th minute',{c:a.lateConceded,t:a.totalConceded})+(lost?' · '+t('{n} points lost late',{n:lost}):''):notes.length?t('Before you pick the team'):'';
   if(title)items.push({key:'team',kind:'check',tag:t('Team watch'),when:t('This season'),title,body:notes.join(' · ')||t('No availability flags from the official data.'),action:t('Our team'),href:'/?squadTab=analysis#squad',fresh:true});
  }}
 const soon=upcoming.filter(m=>(daysUntil(m.date)??99)<=21);
 if(soon.length>1){
  const span=daysUntil(soon[soon.length-1].date)!-(daysUntil(soon[0].date)??0)+1;
  const cups=soon.filter(m=>{const d=competitionById(m.tournament);return !!d&&competitionKind(d)==='cup';});
  items.push({key:'fixtures',kind:'fixtures',tag:t('Fixtures'),when:`${date(soon[0].date!)} – ${date(soon[soon.length-1].date!)}`,
   title:cups.length?t('{n} matches in {d} days, including {c}',{n:soon.length,d:span,c:[...new Set(cups.map(m=>compName(m.tournament)))].join(', ')}):t('{n} matches in {d} days',{n:soon.length,d:span}),
   body:soon.map(m=>`${teamName(m.home===club?m.away:m.home)} (${m.home===club?t('Home'):t('Away')})`).join(' · '),action:t('Match calendar'),href:'/#calendar',fresh:false});
 }
 // Official-data disagreements are listed in the back office (/admin), not on the users' Home.
 const ICON={data:Database,opponent:FileSearch,result:Trophy,fixtures:CalendarDays,check:TriangleAlert};

 const league=leagueOf(club);
 const groups=league?standingsGroups(league):[];
 const group=groups.find(g=>g.rows.some(r=>r[1]===club))??null;
 const at=group?group.rows.findIndex(r=>r[1]===club):-1;
 const window=group&&at>=0?group.rows.slice(Math.max(0,Math.min(at-2,group.rows.length-5)),Math.max(0,Math.min(at-2,group.rows.length-5))+5):[];
 const form=results.slice(0,5).reverse().map(m=>outcome(m,club)); // oldest → newest, latest on the right

 return <section className="hp-page" aria-labelledby="hp-title">
  <div className="hp-main">
   <header className="hp-head"><h1 id="hp-title">{t('What you need to know today')}</h1><span>{date(today,{weekday:'long',day:'numeric',month:'long'})}</span></header>
   <ol className="hp-inbox">{items.map(item=>{const Icon=ICON[item.kind];return <li key={item.key}><a href={context?.href(item.href)??item.href} data-kind={item.kind}>
    <span className="hp-icon"><Icon size={22} aria-hidden/></span>
    <span className="hp-text"><span className="hp-meta"><b>{item.tag}</b>{item.when&&<span>{item.when}</span>}{item.fresh&&<em>{t('New')}</em>}</span><strong>{item.title}</strong><span className="hp-body">{item.body}</span></span>
    <span className="hp-action">{item.action}<ChevronRight size={16} aria-hidden/></span>
   </a></li>;})}</ol>
  </div>
  <aside className="hp-side">
   {next&&<a className="hp-next" href={context?.href('/#opposition')??'/#opposition'}>
    <span className="hp-next-top"><span>{t('Next match')} · {compName(next.tournament)}</span>{countdownLabel(daysUntil(next.date))&&<b>{countdownLabel(daysUntil(next.date))}</b>}</span>
    <strong>{t('vs {team}',{team:teamName(opponent!)})}</strong>
    <span>{date(next.date!,{weekday:'short',day:'numeric',month:'short'})}{/^\d{2}:\d{2}$/.test(next.kickoffAsDisplayed)?` · ${next.kickoffAsDisplayed}`:''} · {next.home===club?t('Home'):t('Away')}</span>
    <span className="hp-next-cta">{t('Open opposition report')}</span>
   </a>}
   {club&&<ClubLatestGoals club={club} reportHref={g=>{const m=seasonGames().find(x=>x.date===g.match.date&&x.home===g.match.home&&x.away===g.match.away);const h=m?`/?match=${encodeURIComponent(m.fixtureKey)}#fixtures`:null;return h?context?.href(h)??h:null}}/>}
   {group&&window.length>0&&<section className="hp-card" aria-label={t('League table')}>
    <header><h2>{t('League table')}</h2><a className="hp-more" href={context?.href('/#competitions')??'/#competitions'}>{t('League & Stats')}<ChevronRight size={14} aria-hidden/></a><span>{groups.length>1&&group.group?`${t(competitionShort(league!))} · ${t(group.group.charAt(0)+group.group.slice(1).toLowerCase())}`:t(competitionShort(league!))}</span></header>
    <table><tbody>{window.map(r=><tr key={String(r[1])} aria-current={r[1]===club?'true':undefined}><td>{r[0]}</td><td>{teamName(String(r[1]))}</td><td>{Number(r[8])>0?`+${r[8]}`:r[8]}</td><td><strong>{r[9]}</strong></td></tr>)}</tbody></table>
    {form.length>0&&<div className="hp-form"><span>{t('Last {n} results',{n:form.length})}</span>{form.map((f,i)=><i key={i} data-result={f}>{t(f)}</i>)}</div>}
   </section>}
   {upcoming.length>0&&<section className="hp-card" aria-label={t('Upcoming fixtures')}>
    <header><h2>{t('Upcoming fixtures')}</h2><a className="hp-more" href={context?.href('/#calendar')??'/#calendar'}>{t('Match calendar')}<ChevronRight size={14} aria-hidden/></a></header>
    <ul className="hp-fixtures">{upcoming.slice(0,3).map(m=><li key={m.providerMatchId}><span>{date(m.date!,{day:'numeric',month:'short'})}</span><span><strong>{teamName(m.home===club?m.away:m.home)}</strong><small>{[/^\d{2}:\d{2}$/.test(m.kickoffAsDisplayed)?m.kickoffAsDisplayed:null,compName(m.tournament)].filter(Boolean).join(' · ')}</small></span><span>{m.home===club?t('Home'):t('Away')}</span></li>)}</ul>
   </section>}
  </aside>
 </section>;
}
