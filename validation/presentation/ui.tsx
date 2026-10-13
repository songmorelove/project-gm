import React,{useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {CalendarDays,FileSearch,Presentation,UsersRound} from 'lucide-react';
import '../../app/globals.css';
import '../../app/squad-review.css';
import '../../app/ux-cleanup.css';
import '../../app/ux001.css';
import '../../app/product-theme.css';
import '../../app/responsive-layout.css';
import '../../app/founder-workspace-review.css';
import '../../app/fm-workspace.css';
import {OppositionReport} from '../../app/opposition-report';
import {TemporaryTacticsWorkspace} from '../../app/temporary-tactics';
import {ClubCrest} from '../../app/club-crest';
import {navigationGroups} from '../../app/product-navigation';
import {PublicFootballProvider,PublicClubSwitcher,PublicContextUnavailable,usePublicFootballContext} from '../../app/public-football-context';
import {publicClubs} from '../../application/public-football-context';
import './fixture.css';

const icons={squad:UsersRound,tactics:Presentation,opposition:FileSearch,schedule:CalendarDays};
// Keep previously shared fixtureClub links useful without creating a second
// viewing-context implementation. This rewrites only this local fixture URL.
const initialUrl=new URL(location.href),legacyClub=initialUrl.searchParams.get('fixtureClub');
if(!initialUrl.searchParams.has('mainClub')&&legacyClub){
 const club=publicClubs.find(candidate=>candidate.name===legacyClub);
 if(club)initialUrl.searchParams.set('mainClub',club.id);
}
if(!initialUrl.hash)initialUrl.hash='#opposition';
if(initialUrl.href!==location.href)history.replaceState(null,'',initialUrl);

function Fixture(){
 const context=usePublicFootballContext();
 const mode=location.hash==='#tactics'?'tactics':'opposition';
 const title=mode==='tactics'?'Tactics UI fixture — not live':'Opposition UI fixture — not live';
 useEffect(()=>{document.title=title;},[title]);
 if(!context?.ready)return <p role="status">Opening local UI fixture…</p>;
 const mainClub=context.selection.club?.name??'Club unavailable',season=context.selection.season;
 const href=(target:string)=>{
  const url=new URL(context.href(target),location.href),state=new URLSearchParams(location.search).get('fixtureState');
  if(state)url.searchParams.set('fixtureState',state);
  return url.pathname+url.search+url.hash;
 };
 return <div className="gm-shell gm-product-shell fixture-shell">
  <aside className="gm-sidebar"><div className="gm-brand"><ClubCrest name={mainClub}/><div>{mainClub}<small>PROJECT GM</small></div></div>
   <div className="fixture-context"><span>Public fixture context</span><PublicClubSwitcher/></div>
   <nav aria-label="Primary navigation">{navigationGroups.map(group=>{const Icon=icons[group.primary as keyof typeof icons];return group.primary==='opposition'||group.primary==='tactics'?<a key={group.primary} href={href('/#'+group.primary)} className={'nav-item'+(mode===group.primary?' active':'')} aria-current={mode===group.primary?'page':undefined}><Icon size={17}/><span>{group.label}</span></a>:<span key={group.primary} className="nav-item" aria-disabled="true" title="Only Opposition Report and Tactics are mounted in this fixture"><Icon size={17}/><span>{group.label}</span></span>;})}</nav>
   <p className="fixture-sidebar-note">Local visual fixture<br/>No app session or API access</p>
  </aside>
  <header className="gm-mobile-bar"><button type="button" className="gm-crest-trigger" title="Navigation is unavailable in this visual fixture" aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={false} disabled><ClubCrest name={mainClub}/></button><div className="gm-mobile-identity"><div><strong>{mainClub}</strong><small>PROJECT GM · {season}</small></div></div><div id="workspace-top-controls"/></header>
  <div className="gm-content" id="gm-main-content" tabIndex={-1}>
   <main className="app-shell"><section className="workspace"><div className="workspace-body">
    <div className="fixture-notice" role="note"><strong>{title}</strong><span>Saved public records · simulated reads · {season}</span></div>
    {context.selection.error?<PublicContextUnavailable title={mode==='tactics'?'Tactics':'Opposition Report'}/>:mode==='tactics'?<TemporaryTacticsWorkspace key={context.selection.key} club={mainClub} season={season}/>:<OppositionReport key={context.selection.key} mainClub={mainClub} season={season}/>}
   </div></section></main>
  </div>
 </div>;
}
createRoot(document.getElementById('root')!).render(<PublicFootballProvider><Fixture/></PublicFootballProvider>);
