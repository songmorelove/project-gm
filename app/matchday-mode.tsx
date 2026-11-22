"use client";
/**
 * Matchday mode ("โหมดวันแข่ง", 5 Nov 2026): one phone-first page for the viewed club's next match, without the top
 * menu — kick-off countdown, venue, head coaches, our players at risk of a ban, the opponent in a few lines, both
 * teams' last starting XI and formation, and the way into the full opposition report. Big type, one hand at 390px;
 * a centred column on desktop. Opened from Home's next-match card and the calendar's match panel.
 * Every line comes from the same official data and readings as the pages it summarises; unknown is "—".
 */
import {useEffect,useMemo,useState} from 'react';
import {ThemeProvider} from 'next-themes';
import {ArrowLeft,ArrowRight,Globe2,MapPin,ShieldAlert,Shirt,UserX} from 'lucide-react';
import {allMatches,competitionById,competitionKind,competitionShort,leagueOf,seasonData,seasonLoadState} from '@/application/football-store';
import {archivedMatchReports} from '@/application/match-report';
import {clubDiscipline} from '@/application/discipline';
import {formationFor} from '@/application/formations';
import {opponentPatterns,averageMinute,firstChangeLine} from '@/application/opponent-patterns';
import {getTeamPlayers} from '@/application/team-players';
import {goalVideosFor} from '@/application/goal-videos';
import {currentSpell,coachDisplay} from '@/application/coaches';
import {setPieceReport,setPieceLine,SET_PIECE_LABEL} from '@/application/set-piece-goals';
import {nextMatchOf,kickoffAt,countdown,lastXI,xiRows,type LastXI} from '@/application/matchday-mode';
import {LocaleProvider,LanguageSwitch,useI18n,callName,venueTr} from './i18n';
import {PublicFootballProvider,usePublicFootballContext} from './public-football-context';
import {FootballDataProvider} from './football-data';
import {UsageTracker} from './usage-tracker';
import {ClubCrest} from './club-crest';
import {useCoaches} from './coaches-page';
import {takeaways,standingOf,daysUntil,countdownLabel,headCoachOf} from './opposition-briefing';
import '@fontsource/anuphan/400.css';
import '@fontsource/anuphan/600.css';
import '@fontsource/anuphan/700.css';
import './matchday-mode.css';
import {MemberGate} from './membership';
import {loadAsia} from './asia-data';
import {sideOfClub,upcoming,type AsiaData} from '@/application/asia';

const bangkokDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());

/** The page without the workspace menus: the same providers as the shell, then the matchday view. */
export function MatchdayModePage(){
 return <ThemeProvider attribute="data-theme" defaultTheme="light" forcedTheme="light" enableSystem={false} storageKey="project-gm-appearance"><LocaleProvider><PublicFootballProvider><FootballDataProvider><UsageTracker/><MemberGate><MatchdayMode/></MemberGate></FootballDataProvider></PublicFootballProvider></LocaleProvider></ThemeProvider>;
}

function Countdown({kickoff,date}:{kickoff:number|null;date:string|null}){
 const {t}=useI18n();
 const [now,setNow]=useState<number|null>(null);
 useEffect(()=>{setNow(Date.now());const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id);},[]);
 if(kickoff===null||now===null){const label=countdownLabel(daysUntil(date));return <p className="mdm-count mdm-count-days" role="timer">{label??'—'}</p>;}
 const c=countdown(kickoff,now);
 if(c.state!=='before')return <p className="mdm-count mdm-count-days" role="timer">{c.state==='started'?t('Kicked off'):t('Kick-off time has passed')}</p>;
 const two=(n:number)=>String(n).padStart(2,'0');
 return <p className="mdm-count" role="timer" aria-label={t('{d} days {h} hours {m} minutes to kick-off',{d:c.days,h:c.hours,m:c.minutes})}>
  {c.days>0&&<span><b>{c.days}</b><small>{t('days')}</small></span>}
  <span><b>{two(c.hours)}</b><small>{t('hours')}</small></span>
  <span><b>{two(c.minutes)}</b><small>{t('min')}</small></span>
  {c.days===0&&<span><b>{two(c.seconds)}</b><small>{t('sec')}</small></span>}
 </p>;
}

type XIData={x:LastXI;formation:string|null;drawn:string|null;rows:(LastXI['starters'][number]&{fromSheet?:true})[][]}|null;
/** One team's last starting XI in rows, the front line on top (attack is up), with the match it was from. */
// Players banned for this match are marked in their side's last XI (12 Nov 2026, tester: the opponent's suspended #17
// stood in their XI with no marker while the report and the brief named him).
function XI({title,data,banned}:{title:string;data:XIData;banned?:ReadonlySet<number>}){
 const {t,teamName,personName,locale}=useI18n();
 const v=data;
 return <div className="mdm-xi-team"><h3>{title}{v?.formation&&<b className="mdm-shape">{v.drawn??v.formation}</b>}</h3>
  {v?<><p className="mdm-sub">{t('{date} vs {team}',{date:new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(v.x.date+'T12:00:00Z')),team:teamName(v.x.opponent)})} · {v.x.side==='home'?`${v.x.homeScore}–${v.x.awayScore}`:`${v.x.awayScore}–${v.x.homeScore}`}{!v.formation&&` · ${t('formation not read')}`}</p>
   <ol className="mdm-rows">{[...v.rows].reverse().map((row,i)=><li key={i}>{row.map(p=><span key={p.number} className="mdm-player" data-sheet={p.fromSheet||undefined} data-banned={banned?.has(p.number)||undefined} title={banned?.has(p.number)?t('Suspended for this match'):p.fromSheet?t('Placed from the official starting list'):undefined}><b>{p.number}</b>{callName(personName(p.name,p.nameTh))}{p.captain&&<i title={t('Captain')}>C</i>}{banned?.has(p.number)&&<i className="mdm-ban">{t('Banned')}</i>}</span>)}</li>)}</ol>
   {v.drawn&&v.formation&&<p className="mdm-sub mdm-xi-note">{t('The graphic labels it {label} but draws the players as {drawn}.',{label:v.formation,drawn:v.drawn})}</p>}
   {v.rows.some(r=>r.some(p=>p.fromSheet))&&<p className="mdm-sub mdm-xi-note">{t('Dashed: the graphic showed a wrong number in that place; the player is taken from the official starting list.')}</p>}</>
  :<p className="mdm-sub">—</p>}
 </div>;
}

function MatchdayMode(){
 const context=usePublicFootballContext();
 const {t,teamName,personName,locale}=useI18n();
 const coaches=useCoaches();
 const club=context?.ready?context.selection.club?.name??null:null;
 const season=context?.selection.season??'';
 const href=(h:string)=>context?.href(h)??h;
 const loaded=!!club&&seasonData().seasonLabel===season&&seasonLoadState()!=='pending';
 const today=bangkokDay();
 const next=useMemo(()=>loaded&&club?nextMatchOf(club,allMatches(),today):null,[loaded,club,today]);
 // Thai clubs in Asia (owner 22 Nov 2026, "โหมดวันแข่ง ต้องปรับป่าว"): an Asian match before this one is said up front
 // (Buriram, Port, Ratchaburi and BG Pathum play in Asia between league rounds).
 const [asia,setAsia]=useState<AsiaData|null>(null);
 useEffect(()=>{let live=true;loadAsia().then(d=>{if(live)setAsia(d)},()=>{});return()=>{live=false}},[]);
 const opponent=next&&club?(next.home===club?next.away:next.home):null;

 const view=useMemo(()=>{
  if(!next||!club||!opponent)return null;
  const comp=competitionById(next.tournament)??leagueOf(club);
  const discipline=comp?clubDiscipline(club,comp,competitionKind(comp),archivedMatchReports,season):null;
  const theirDiscipline=comp?clubDiscipline(opponent,comp,competitionKind(comp),archivedMatchReports,season):null;
  const xi=(team:string)=>{const x=lastXI(team,archivedMatchReports,season,next.date!);const f=x?formationFor({tournament:x.tournament,date:x.date,home:x.home,away:x.away},team):null;return x?{x,formation:f?.formation??null,drawn:f?.drawn??null,rows:xiRows(x.starters,f?.lines)}:null};
  // A league match is read from league matches throughout: tips, first change and form (12 Nov 2026: form and first
  // change still counted cup ties).
  const leagueId=comp&&competitionKind(comp)==='cup'?null:leagueOf(opponent)?.tournament??null;
  const patterns=opponentPatterns(opponent,leagueId===null?archivedMatchReports:archivedMatchReports.filter(r=>r.tournament===leagueId),season);
  const sp=setPieceReport({club:opponent,finished:allMatches(),goals:goalVideosFor(opponent),reports:archivedMatchReports,season});
  return {comp,discipline,theirDiscipline,ours:xi(club),theirs:xi(opponent),standing:standingOf(opponent),firstSub:averageMinute(patterns.firstSubMinutes),firstSubFrom:patterns,
   // A league match is read from league matches (11 Nov 2026: cup goals against lower-league sides made the tips).
   tips:takeaways(opponent,season,getTeamPlayers(opponent),comp&&competitionKind(comp)==='cup'?'all':'league'),sp,spFor:setPieceLine(sp.scored),spAgainst:setPieceLine(sp.conceded),
   form:allMatches().filter(m=>(m.home===opponent||m.away===opponent)&&(leagueId===null||m.tournament===leagueId)&&m.eventStatus==='FINISHED'&&m.homeScore!==null&&m.date).sort((a,b)=>b.date!.localeCompare(a.date!)).slice(0,5).reverse()
    .map(m=>{const f=m.home===opponent?m.homeScore!:m.awayScore!,a=m.home===opponent?m.awayScore!:m.homeScore!;return {key:m.providerMatchId,r:f>a?'W':f<a?'L':'D',label:`${teamName(m.home===opponent?m.away:m.home)} ${f}–${a}`}})};
 },[next,club,opponent,season,teamName]);

 // The tab says which page this is (QC 18 Nov 2026: it kept the site-wide title).
 useEffect(()=>{const dev=document.title.startsWith('[DEV] ')?'[DEV] ':'';document.title=`${dev}${t('Matchday mode')} — Project GM${club?` · ${teamName(club)}`:''}`;},[locale,club,t,teamName]);
 const shell=(body:React.ReactNode)=><main className="mdm" lang={locale}>
  <header className="mdm-top"><a className="mdm-back" href={href('/home')}><ArrowLeft size={18} aria-hidden/>{locale==='en'?t('Home'):t('Home (section)')}</a><h1 className="mdm-title">{t('Matchday mode')}</h1><LanguageSwitch/></header>
  <p className="mdm-demo">{t('By WingZab · not an official site')}</p>
  {body}
 </main>;
 if(!context?.ready)return shell(<p className="mdm-note" role="status">{t('Loading…')}</p>);
 if(!club)return shell(<p className="mdm-note">{t('Choose a club')}</p>);
 if(!loaded)return shell(<p className="mdm-note" role="status">{t('Loading {season}…',{season})}</p>);
 if(!next||!opponent||!view)return shell(<section className="mdm-card"><h2>{teamName(club)}</h2><p>{t('No match left in the official fixtures for this season.')}</p></section>);

 const kick=/^\d{2}:\d{2}$/.test(next.kickoffAsDisplayed)?next.kickoffAsDisplayed:null;
 const day=new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(next.date+'T12:00:00Z'));
 const who=(p:{number:number;name:string;nameTh:string|null})=>`#${p.number} ${callName(personName(p.name,p.nameTh))}`;
 const coachOf=(team:string)=>{const s=coaches.data?currentSpell(coaches.data.spells,team):null;return s?coachDisplay(s.coach):headCoachOf(team)?.name??null};
 const oppHref=href(`/?opponent=${encodeURIComponent(opponent)}#opposition`);
 const d=view.discipline,st=view.standing;
 const team=(name:string)=><div className="mdm-team"><ClubCrest name={name}/><strong>{teamName(name)}</strong><small>{t('Head coach')}: {coachOf(name)??'—'}</small></div>;

 // The opponent in a few lines, each from the opposition report's own data.
 const facts:{key:string;title:React.ReactNode;body?:string}[]=[];
 facts.push({key:'table',title:<>{st?.rank!=null?t('Rank {n}',{n:st.rank}):'—'}{st?.points!=null?` · ${st.points} ${t('Pts')}`:''}{view.form.length>0&&<span className="mdm-form" aria-label={view.form.map(f=>f.label).join(', ')}>{view.form.map(f=><i key={f.key} data-result={f.r} title={f.label}>{t(f.r)}</i>)}</span>}</>,body:st?.table??undefined});
 view.tips.forEach((k,i)=>facts.push({key:k.kind+i,title:k.title,body:k.body}));
 if(view.spFor||view.spAgainst)facts.push({key:'sp',title:[view.spFor?t('Set pieces: scored {n} of {t} goals whose start the clip shows',{n:view.spFor.n,t:view.spFor.of})+(view.spFor.top&&view.spFor.n?` (${t('most: {k}',{k:t(SET_PIECE_LABEL[view.spFor.top])})})`:''):null,view.spAgainst?t('conceded {n} of {t}',{n:view.spAgainst.n,t:view.spAgainst.of}):null].filter(Boolean).join(' · '),
  body:t('Clips read: {n} of {m} matches',{n:view.sp.read,m:view.sp.matches})+(view.sp.goalless>0?' · '+t('including {n} goalless (no clip needed)',{n:view.sp.goalless}):'')});
 // The scoring takeaway already ends with the first-change line when it is shown (QC 5 Nov: it was said twice).
 const subLine=firstChangeLine(view.firstSubFrom,t);
 if(subLine&&!view.tips.some(k=>k.body?.includes(subLine)))facts.push({key:'sub',title:subLine});

 const asiaFirst=asia?upcoming(asia.competitions.flatMap(c=>c.matches.filter(m=>sideOfClub(m,club))),today).filter(m=>!!m.date&&m.date<=next.date!):[];
 const shortDate=(x:string)=>new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(x+'T12:00:00Z'));

 return shell(<>
  <section className="mdm-hero" aria-label={t('Next match')}>
   <p className="mdm-comp">{view.comp?t(competitionShort(view.comp)):''}{typeof next.round==='number'?` · ${t('Matchweek {n}',{n:next.round})}`:''}</p>
   <div className="mdm-teams">{team(next.home)}<span className="mdm-vs">{t('vs')}</span>{team(next.away)}</div>
   <Countdown kickoff={kickoffAt(next.date,next.kickoffAsDisplayed)} date={next.date}/>
   <p className="mdm-when">{day} · {kick??t('Kick-off to be confirmed')}</p>
   <p className="mdm-venue"><MapPin size={18} aria-hidden/><span>{venueTr(next.venue)??t('Venue to be confirmed')}<small>{next.home===club?t('We are at home'):t('We are away')}</small></span></p>
  </section>

  {asia&&asiaFirst.length>0&&<section className="mdm-card mdm-facts mdm-asia" aria-label={t('An Asian match comes first')}>
   <h2><Globe2 size={20} aria-hidden/>{t('An Asian match comes first')}</h2>
   <ul>{asiaFirst.map(m=>{const home=m.home.club===club,other=home?m.away:m.home,comp=asia.competitions.find(c=>c.id===m.competition);
    return <li key={m.id}><strong>{shortDate(m.date!)}{m.time?` · ${m.time}`:''} · {comp?.short??''}</strong><small>{home?t('Home to {team}',{team:teamName(other.club??other.name)}):t('Away at {team}',{team:teamName(other.club??other.name)})}{m.venue?` · ${m.venue}`:''}</small></li>})}</ul>
   <p className="mdm-sub"><a href={href('/asia')}>{t('Thai clubs in Asia')} →</a> · {t('This page is about the league match below; its suspensions count league cards only.')}</p>
  </section>}

  <section className="mdm-card mdm-risk" aria-label={t('Our players: suspensions')}>
   <h2><ShieldAlert size={20} aria-hidden/>{t('Our players: suspensions')}</h2>
   {d?<>
    <p className="mdm-line" data-level="out"><UserX size={18} aria-hidden/><span><b>{t('Suspended')}</b>{d.suspended.length?d.suspended.map(p=>`${who(p)} (${p.reason==='red'?t('red card'):t('{n} yellows',{n:p.yellows})})`).join(', '):t('None')}</span></p>
    {view.theirDiscipline?.suspended.length?<p className="mdm-line" data-level="info"><UserX size={18} aria-hidden/><span><b>{t('{team} suspended',{team:teamName(opponent)})}</b>{view.theirDiscipline.suspended.map(p=>`${who(p)} (${p.reason==='red'?t('red card'):t('{n} yellows',{n:p.yellows})})`).join(', ')}</span></p>:null}
    {/* Recent sendings-off (12 Nov 2026, tester coach: our top scorer's red card was nowhere on this card). */}
    {(()=>{const reds=d.recentSendingsOff.filter((p,i,all)=>!d.suspended.some(s=>s.number===p.number)&&all.findIndex(x=>x.number===p.number)===i);
     const short=(x:string)=>new Intl.DateTimeFormat(locale==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(x+'T12:00:00Z'));
     return reds.length?<p className="mdm-line" data-level="out"><UserX size={18} aria-hidden/><span><b>{t('Sent off recently')}</b>{reds.map(p=>`${who(p)} (${p.second?t('second yellow {d}',{d:short(p.date)}):short(p.date)})`).join(', ')}<small>{t('a sending-off bans at least {n} match; the actual length is not in the official data',{n:d.rules.redCardMinimumBan})}</small></span></p>:null;})()}
    {d.yellowRule?<p className="mdm-line" data-level="risk"><ShieldAlert size={18} aria-hidden/><span><b>{t('One card from a ban')}</b>{d.atRisk.length?d.atRisk.map(p=>`${who(p)} (${t('{n} yellows',{n:p.yellows})})`).join(', '):t('None')}</span></p>
     :<p className="mdm-sub">{t('Sending-offs only · this competition’s yellow-card rule is not recorded')}</p>}
    <p className="mdm-sub">{t('{comp} · counted from {n} official match reports',{comp:view.comp?t(competitionShort(view.comp)):'',n:d.reportsRead})}{d.reportsRead<d.finishedMatches?` · ${t('{m} of {t} matches have no report yet: a card from them is not counted',{m:d.finishedMatches-d.reportsRead,t:d.finishedMatches})}`:''}{d.rules.status!=='confirmed'&&d.yellowRule?` · ${t('card rule as reported, not yet confirmed')}`:''}</p>
   </>:<p className="mdm-sub">—</p>}
  </section>

  <section className="mdm-card mdm-facts" aria-label={t('{team} in brief',{team:teamName(opponent)})}>
   <h2>{t('{team} in brief',{team:teamName(opponent)})}</h2>
   <ul>{facts.slice(0,6).map(f=><li key={f.key}><strong>{f.title}</strong>{f.body&&<small>{f.body}</small>}</li>)}</ul>
  </section>

  <section className="mdm-card mdm-xi" aria-label={t('Last starting XI')}>
   <h2><Shirt size={20} aria-hidden/>{t('Last starting XI')}</h2>
   <XI title={teamName(opponent)} data={view.theirs} banned={new Set(view.theirDiscipline?.suspended.map(p=>p.number)??[])}/>
   <XI title={teamName(club)} data={view.ours} banned={new Set(d?.suspended.map(p=>p.number)??[])}/>
   <p className="mdm-sub">{t('Official starting lists; formation read from the match highlight’s line-up graphic. Attack is up.')}</p>
  </section>

  <nav className="mdm-actions" aria-label={t('More')}>
   <a className="mdm-primary" href={oppHref}>{t('Full opposition report')}<ArrowRight size={20} aria-hidden/></a>
   <a href={href('/tactics')}>{t('Line Up')}</a>
  </nav>
 </>);
}
