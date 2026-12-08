"use client";
/**
 * Home: the coach's day at a glance for the selected club, built only from the published official data.
 * Redesign (owner, 25 Oct): the next match leads as a banner; below it what to act on before picking the team, the
 * latest result with its scorers, the latest goals on video, and on the side the league table and the fixtures after
 * the next match. The page scrolls on short screens instead of squeezing cards (the old one-screen fit cut cards off).
 * Every block links to the screen that holds the detail.
 */
import {ChevronRight,CalendarDays,CircleAlert,FileSearch,ShieldAlert,Smartphone,TriangleAlert,UserX} from 'lucide-react';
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
import {goalVideosFor} from '@/application/goal-videos';
import {ClubCrest} from './club-crest';
import {seasonGames} from './use-fixture-catalog';
import {TeamLink,MatchLink,CompetitionLink,SheetPlayerLink,fixtureKeyOf} from './app-links';
import {CoachLine} from './coaches-page';
import {AsiaHomeCard} from './asia-home';
import {MatchRow,openingDay} from './matches-feed';

type LineupReport={tournament:number;date:string;home:string;away:string;homeScore:number;awayScore:number;
 lineups:{home:{number:number;name:string}[];away:{number:number;name:string}[]};events:{minute:number|string;side:'home'|'away';type:string;player:number}[];eventsAvailable:boolean};
/** One thing to act on: red = can't play, amber = watch, blue = context. */
type Note={key:string;level:'out'|'risk'|'info';icon:typeof UserX;title:string;detail?:string;href:string;link:string};

const bangkokDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
const words=(n:string)=>new Set(n.toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
const titleCase=(n:string)=>n.toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
const kickoff=(m:PublicMatch)=>/^\d{2}:\d{2}$/.test(m.kickoffAsDisplayed)?m.kickoffAsDisplayed:null;

// The PipelineSummary prop is kept for the page contract; the data time is shown in the header bar, not on Home.
export function HomePortal(_props:{summary?:PipelineSummary}={}){
 const context=usePublicFootballContext();
 const {t,teamName,personName,locale}=useI18n();
 const club=context?.ready?context.selection.club?.name??null:null;
 const season=context?.selection.season??'';
 if(context&&!context.ready)return <div className="hp-loading" role="status" aria-busy="true"/>;
 if(!club)return <PublicContextUnavailable title={t('Choose a club')} message={t('Pick a club to see what is new.')}/>;
 if(seasonData().seasonLabel!==season||seasonLoadState()==='pending')return <div className="hp-loading" role="status">{t('Loading {season}…',{season})}</div>;

 const href=(h:string)=>context?.href(h)??h;
 const today=bangkokDay();
 const date=(d:string,o:Intl.DateTimeFormatOptions={day:'numeric',month:'short'})=>new Intl.DateTimeFormat(displayLocale(),{...o,timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
 const reports=seasonData().lineups.flatMap(file=>Object.values(file) as LineupReport[]);
 const involves=(m:{home:string;away:string},c:string)=>m.home===c||m.away===c;
 const matches=allMatches().filter(m=>m.date);
 const resultsOf=(c:string)=>matches.filter(m=>m.eventStatus==='FINISHED'&&involves(m,c)).sort((a,b)=>b.date!.localeCompare(a.date!));
 const results=resultsOf(club);
 // Form counts league matches (12 Nov 2026, owner): a cup tie against a lower-league side doesn't colour it. A club
 // with no league this season (cup only) keeps every match.
 const leagueResultsOf=(c:string)=>{const id=leagueOf(c)?.tournament;return id==null?resultsOf(c):resultsOf(c).filter(m=>m.tournament===id)};
 const upcoming=matches.filter(m=>m.eventStatus!=='FINISHED'&&m.eventStatus!=='CANCELLED'&&involves(m,club)&&m.date!>=today).sort((a,b)=>a.date!.localeCompare(b.date!));
 const next=upcoming[0]??null;
 const opponent=next?(next.home===club?next.away:next.home):null;
 const reportOf=(m:PublicMatch)=>reports.find(r=>r.date===m.date&&r.home===m.home&&r.away===m.away)??null;
 const compName=(id:number)=>{const d=competitionById(id);return d?t(competitionShort(d)):''};
 const scorerName=(team:string,number:number,sheet:string)=>{const w=words(sheet);const p=squadOf(team)?.find(x=>x.shirtNumber===number&&[...words(x.name)].some(v=>w.has(v)));return p?personName(p.name,p.nameTh):personName(titleCase(sheet))};
 /** Scorers of one side, in order: name and minutes ("Siam Yapp 42′"); own goals listed for the side they count for. */
 const scorers=(r:LineupReport,team:string)=>{
  const side=r.home===team?'home':'away',other=side==='home'?'away':'home';
  const list=r.events.filter(e=>((e.type==='goal'||e.type==='penalty_goal')&&e.side===side)||(e.type==='own_goal'&&e.side===other));
  const by=new Map<string,{name:string;club:string;sheet:string;number:number;mins:string[]}>();
  for(const e of list){const own=e.type==='own_goal';const name=scorerName(own?r[other]:team,e.player,r.lineups[e.side].find(p=>p.number===e.player)?.name??String(e.player))+(own?` (${t('OG')})`:e.type==='penalty_goal'?` (${t('pen.')})`:'');
   const k=e.side+e.player+own;by.set(k,{name,club:r[e.side],sheet:r.lineups[e.side].find(p=>p.number===e.player)?.name??'',number:e.player,mins:[...(by.get(k)?.mins??[]),`${e.minute}′`]})}
  return [...by.values()];
 };
 const outcome=(m:PublicMatch,team:string)=>{const f=m.home===team?m.homeScore!:m.awayScore!,a=m.home===team?m.awayScore!:m.homeScore!;return f>a?'W':f<a?'L':'D'};
 const tableOf=(c:string)=>{const lg=leagueOf(c);const groups=lg?standingsGroups(lg):[];const g=groups.find(x=>x.rows.some(r=>r[1]===c))??null;return {league:lg,groups,group:g,row:g?.rows.find(r=>r[1]===c)??null}};
 const ours=tableOf(club),theirs=opponent?tableOf(opponent):null;
 const formOf=(c:string)=>leagueResultsOf(c).slice(0,5).reverse().map(m=>outcome(m,c)); // oldest → newest, latest on the right
 const Form=({list}:{list:string[]})=><span className="hm-form" aria-label={list.join(' ')}>{list.map((f,i)=><i key={i} data-result={f}>{t(f)}</i>)}</span>;
 // Each result of the form line opens its match report (3 Nov).
 const FormLinks=({team}:{team:string})=>{const list=leagueResultsOf(team).slice(0,5).reverse();return <span className="hm-form" aria-label={list.map(m=>outcome(m,team)).join(' ')}>{list.map(m=><MatchLink key={m.providerMatchId} fixtureKey={fixtureKeyOf(m.providerMatchId)} className="hm-form-link" title={`${teamName(m.home)} ${m.homeScore}–${m.awayScore} ${teamName(m.away)}`}><i data-result={outcome(m,team)}>{t(outcome(m,team))}</i></MatchLink>)}</span>};

 // What to act on before picking the team (all counted from official data).
 const notes:Note[]=[];
 const league=ours.league,players=getTeamPlayers(club);
 // A season with no match left (e.g. 2025/26 viewed now): no card warnings, they no longer apply.
 if(league&&players){
  // League matches, like the form above it (12 Nov 2026); the note says so.
  const a=teamAnalysis(club,league,archivedMatchReports.filter(r=>r.tournament===league.tournament),seasonData().seasonLabel??'',players);
  const nd=nextMatchDiscipline(club,competitions(),competitionKind,archivedMatchReports,seasonData().seasonLabel??'',today);
  const lw=clubDiscipline(club,league,competitionKind(league),archivedMatchReports,seasonData().seasonLabel??'');
  if(next)for(const p of nd?.suspended??[])notes.push({key:'s'+p.number,level:'out',icon:UserX,title:t('#{n} {name} suspended for the next match',{n:p.number,name:personName(p.name,p.nameTh)}),href:'/?squadTab=analysis&focus=cards#squad',link:t('Our team')});
  if(next)for(const p of (nd?.yellowRule?nd.atRisk:lw?.atRisk)??[])notes.push({key:'r'+p.number,level:'risk',icon:ShieldAlert,title:t('#{n} {name}: one more yellow = ban',{n:p.number,name:personName(p.name,p.nameTh)}),href:'/?squadTab=analysis&focus=cards#squad',link:t('Our team')});
  const lost=-a.lateSwings.reduce((s,x)=>s+Math.min(0,x.pointsChange),0);
  // Half or more of 6+ goals in the last 15 minutes (12 Nov 2026: league-only, Police Tero's 12 of 24 is exactly half).
  if(a.totalConceded>=6&&a.lateConceded*2>=a.totalConceded)notes.push({key:'late',level:'risk',icon:TriangleAlert,title:t('{c} of {t} goals conceded after the 75th minute',{c:a.lateConceded,t:a.totalConceded}),detail:[lost?t('{n} points lost late',{n:lost}):null,t('League matches')].filter(Boolean).join(' · '),href:'/?squadTab=analysis#squad',link:t('Our team')});
  // 27 Oct (WingZab): the "only one goalkeeper has played" note is taken off the home page.
 }
 if(opponent){
  const last=resultsOf(opponent)[0];
  if(last){const o=outcome(last,opponent),other=last.home===opponent?last.away:last.home,f=last.home===opponent?last.homeScore:last.awayScore,ag=last.home===opponent?last.awayScore:last.homeScore;
   const r=reportOf(last),sc=r?.eventsAvailable?scorers(r,opponent).map(s=>`${s.name} ${s.mins.join(', ')}`):[];
   notes.push({key:'opp',level:'info',icon:FileSearch,title:t(o==='W'?'{a} beat {b} {s}':o==='L'?'{a} lost to {b} {s}':'{a} drew with {b} {s}',{a:teamName(opponent),b:teamName(other),s:`${f}–${ag}`}),detail:[date(last.date!),compName(last.tournament),...sc].filter(Boolean).join(' · '),href:'/#opposition',link:t('Opposition report')});}
 }
 const soon=upcoming.filter(m=>(daysUntil(m.date)??99)<=21);
 if(soon.length>2){
  const span=daysUntil(soon[soon.length-1].date)!-(daysUntil(soon[0].date)??0)+1;
  const cups=soon.filter(m=>{const d=competitionById(m.tournament);return !!d&&competitionKind(d)==='cup'});
  notes.push({key:'fx',level:'info',icon:CalendarDays,title:cups.length?t('{n} matches in {d} days, including {c}',{n:soon.length,d:span,c:[...new Set(cups.map(m=>compName(m.tournament)))].join(', ')}):t('{n} matches in {d} days',{n:soon.length,d:span}),detail:`${date(soon[0].date!)} – ${date(soon[soon.length-1].date!)}`,href:'/#calendar',link:t('Match calendar')});
 }

 const last=results[0]??null,lastReport=last?reportOf(last):null;
 // Goal videos only when the clip's match belongs to the season being viewed.
 const videoInSeason=goalVideosFor(club).slice(0,1).some(gv=>matches.some(m=>m.date===gv.match.date&&m.home===gv.match.home&&m.away===gv.match.away));
 const g=ours.group,at=g&&ours.row?g.rows.indexOf(ours.row):-1;
 const start=g&&at>=0?Math.max(0,Math.min(at-2,g.rows.length-5)):0;
 const tableRows=g&&at>=0?g.rows.slice(start,start+5):[];
 const reportLink=(m:PublicMatch)=>{const x=seasonGames().find(s=>s.date===m.date&&s.home===m.home&&s.away===m.away);return x?href(`/match-report?match=${encodeURIComponent(x.fixtureKey)}`):href('/#fixtures')};
 const rankText=(x:ReturnType<typeof tableOf>|null)=>x?.row&&x.row[0]!=null?t('Rank {n}',{n:x.row[0]})+(x.league&&x.league!==ours.league?` · ${t(competitionShort(x.league))}`:''):null;

 return <section className="hm" aria-labelledby="hm-title">
  <header className="hm-head"><h1 id="hm-title">{t('What you need to know today')}</h1><span>{date(today,{weekday:'long',day:'numeric',month:'long'})}</span></header>
  {/* Whose site this is, on the first screen (11 Nov 2026: 3 of 4 testers took it for the club's official app). */}
  <p className="hm-owner">{t('By WingZab, not an official site · data from Thai League’s official records')} · <a href="/about">{t('About')}</a></p>
  <div className="hm-grid">
   <div className="hm-main">
    {next&&opponent?<><a className="hm-next" href={href('/#opposition')}>
     <div className="hm-next-top"><span>{t('Next match')} · {compName(next.tournament)}</span>{countdownLabel(daysUntil(next.date))&&<b>{countdownLabel(daysUntil(next.date))}</b>}</div>
     <div className="hm-next-teams">
      <span className="hm-next-team"><ClubCrest name={next.home}/><strong>{teamName(next.home)}</strong><small>{rankText(next.home===club?ours:theirs)}</small></span>
      <span className="hm-next-mid"><b>{kickoff(next)??'vs'}</b><small>{date(next.date!,{weekday:'short',day:'numeric',month:'short'})}</small></span>
      <span className="hm-next-team"><ClubCrest name={next.away}/><strong>{teamName(next.away)}</strong><small>{rankText(next.away===club?ours:theirs)}</small></span>
     </div>
     <div className="hm-next-foot">
      <span>{next.home===club?t('Home'):t('Away')}{next.venue?` · ${locale==='th'&&next.venueTh?next.venueTh:next.venue}`:''}</span>
      <CoachLine club={opponent} link={false} named/>
      <span className="hm-next-form">{t('{team} form',{team:teamName(opponent)})}<Form list={formOf(opponent)}/><small className="hm-scope">{t('league matches')}</small></span>
      <span className="hm-next-cta">{t('Open opposition report')}<ChevronRight size={15} aria-hidden/></span>
     </div>
    </a>
    {/* Matchday mode (5 Nov 2026): the same match on one phone page. */}
    <a className="hm-matchday" href={href('/matchday')}><Smartphone size={16} aria-hidden/><span><strong>{t('Matchday mode')}</strong><small>{t('Countdown, venue, last XIs and card watch on one phone page')}</small></span><ChevronRight size={15} aria-hidden/></a></>:<div className="hm-next hm-next-none"><div className="hm-next-top"><span>{t('Season {s}',{s:season})}</span></div>
     <strong>{t('No match left in the official fixtures for this season.')}</strong>
     {ours.row&&<span>{t('Final position')}: {t('Rank {n}',{n:ours.row[0]??'—'})} · {ours.row[9]} {t('Pts')} · {ours.row[3]}-{ours.row[4]}-{ours.row[5]} {t('W-D-L')}</span>}</div>}

    <TodayMatches club={club} today={today} href={href}/>
    {(next||notes.length>0)&&<section className="hm-card hm-notes" aria-label={t('Before the next match')}>
     <header><h2>{t('Before the next match')}</h2></header>
     {notes.length?<ul>{notes.map(n=>{const Icon=n.icon;return <li key={n.key} data-level={n.level}><a href={href(n.href)}>
      <span className="hm-note-icon"><Icon size={16} aria-hidden/></span>
      <span className="hm-note-text"><strong>{n.title}</strong>{n.detail&&<small>{n.detail}</small>}</span>
      <span className="hm-note-link">{n.link}<ChevronRight size={14} aria-hidden/></span></a></li>})}</ul>
     :<p className="hm-empty"><CircleAlert size={14} aria-hidden/>{t('No availability flags from the official data.')}</p>}
    </section>}

    <div className="hm-pair">
     {last&&<section className="hm-card hm-result" aria-label={t('Latest result')}>
      <header><h2>{t('Latest result')}</h2><a className="hm-more" href={reportLink(last)}>{t('Match report')}<ChevronRight size={14} aria-hidden/></a></header>
      <p className="hm-result-meta">{date(last.date!,{weekday:'short',day:'numeric',month:'short'})} · <CompetitionLink tournament={last.tournament}>{compName(last.tournament)}</CompetitionLink> · {last.home===club?t('Home'):t('Away')}<i data-result={outcome(last,club)}>{t(outcome(last,club))}</i></p>
      <div className="hm-score">
       <span><ClubCrest name={last.home}/><strong><TeamLink name={last.home}>{teamName(last.home)}</TeamLink></strong></span>
       <MatchLink fixtureKey={fixtureKeyOf(last.providerMatchId)} title={t('Match report')}><b>{last.homeScore}–{last.awayScore}</b></MatchLink>
       <span><ClubCrest name={last.away}/><strong><TeamLink name={last.away}>{teamName(last.away)}</TeamLink></strong></span>
      </div>
      {lastReport?.eventsAvailable?<div className="hm-scorers">{(['home','away'] as const).map(side=><ul key={side}>{scorers(lastReport,last[side]).map(s=><li key={s.name}><SheetPlayerLink club={s.club} name={s.sheet} number={s.number}>{s.name}</SheetPlayerLink> <small>{s.mins.join(', ')}</small></li>)}</ul>)}</div>
       :<p className="hm-empty">{lastReport?t('Line-up read from the official starting list'):t('Waiting for the official match report')}</p>}
     </section>}
     {videoInSeason&&<ClubLatestGoals club={club} reportHref={gv=>{const m=seasonGames().find(x=>x.date===gv.match.date&&x.home===gv.match.home&&x.away===gv.match.away);return m?href(`/match-report?match=${encodeURIComponent(m.fixtureKey)}`):null}}/>}
    </div>
   </div>

   <aside className="hm-side">
    {g&&tableRows.length>0&&<section className="hm-card hm-table" aria-label={t('League table')}>
     <header><h2>{t('League table')}</h2><span>{ours.groups.length>1&&g.group?`${t(competitionShort(league!))} · ${t(g.group.charAt(0)+g.group.slice(1).toLowerCase())}`:t(competitionShort(league!))}</span><a className="hm-more" href={href('/#competitions')}>{t('League & Stats')}<ChevronRight size={14} aria-hidden/></a></header>
     <table><thead><tr><th>#</th><th>{t('Club')}</th><th>{t('P')}</th><th>{t('GD')}</th><th>{t('Pts')}</th></tr></thead>
      <tbody>{tableRows.map(r=><tr key={String(r[1])} aria-current={r[1]===club?'true':undefined} data-opp={r[1]===opponent||undefined}><td>{r[0]}</td><td><ClubCrest name={String(r[1])}/><TeamLink name={String(r[1])}>{teamName(String(r[1]))}</TeamLink>{r[1]===opponent&&<em className="hm-opp-tag">{t('Next up')}</em>}</td><td>{r[2]}</td><td>{Number(r[8])>0?`+${r[8]}`:r[8]}</td><td><strong>{r[9]}</strong></td></tr>)}</tbody></table>
     {leagueResultsOf(club).length>0&&<div className="hm-table-form"><span>{t('Last {n} league results',{n:Math.min(5,leagueResultsOf(club).length)})}</span><FormLinks team={club}/></div>}
    </section>}
    {upcoming.length>1&&<section className="hm-card hm-fixtures" aria-label={t('After the next match')}>
     <header><h2>{t('After the next match')}</h2><a className="hm-more" href={href('/#calendar')}>{t('Match calendar')}<ChevronRight size={14} aria-hidden/></a></header>
     <ul>{upcoming.slice(1,5).map(m=>{const o=m.home===club?m.away:m.home;return <li key={m.providerMatchId}>
      <span className="hm-fx-date"><b>{date(m.date!,{day:'numeric'})}</b><small>{date(m.date!,{month:'short'})}</small></span>
      <ClubCrest name={o}/><span className="hm-fx-text"><strong><TeamLink name={o}>{teamName(o)}</TeamLink></strong><small>{kickoff(m)?`${kickoff(m)} · `:''}<CompetitionLink tournament={m.tournament}>{compName(m.tournament)}</CompetitionLink></small></span>
      <span className="hm-fx-ha" data-home={m.home===club||undefined}>{m.home===club?t('Home'):t('Away')}</span></li>})}</ul>
    </section>}
    {/* Thai clubs in Asia (22 Nov 2026): the next ACL Elite, ACL Two and Shopee Cup matches. */}
    <AsiaHomeCard club={club}/>
   </aside>
  </div>
 </section>;
}

/**
 * Every league's matches of the day on Home (8 Dec 2026, owner: the first page loses people on phones; FotMob as the
 * model — matches first). Today, or the next day with matches; the club's competition first; up to six rows, the rest
 * on the Matches page. Each row opens the match report.
 */
function TodayMatches({club,today,href}:{club:string;today:string;href:(p:string)=>string}){
 const {t,teamName}=useI18n();
 const games=seasonGames().filter(g=>g.date);
 const day=openingDay([...new Set(games.map(g=>g.date!))].sort(),today);
 if(!day)return null;
 const own=leagueOf(club)?.tournament;
 const list=games.filter(g=>g.date===day).sort((a,b)=>Number(b.home===club||b.away===club)-Number(a.home===club||a.away===club)||Number(b.tournament===own)-Number(a.tournament===own)||(a.tournament??0)-(b.tournament??0)||a.kickoffAsDisplayed.localeCompare(b.kickoffAsDisplayed));
 const title=day===today?t('Matches today'):t('Next matches · {date}',{date:new Intl.DateTimeFormat(displayLocale(),{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'))});
 return <section className="hm-card hm-today" aria-label={title}>
  <header><h2>{title}</h2><span>{t('Every league')} · {t('{n} matches',{n:list.length})}</span><a className="hm-more" href={href(`/matches?day=${day}`)}>{t('See all')}<ChevronRight size={14} aria-hidden/></a></header>
  <ul className="hm-today-list">{list.slice(0,6).map(g=><MatchRow key={g.fixtureKey} game={g} club={club} today={today} href={href} teamName={teamName}/>)}</ul>
  {list.length>6&&<a className="hm-today-all" href={href(`/matches?day=${day}`)}>{t('{n} more matches',{n:list.length-6})}<ChevronRight size={14} aria-hidden/></a>}
 </section>;
}
