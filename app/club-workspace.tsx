"use client";
/* Links stay plain anchors (they work without JS); the shell turns same-site clicks into client navigations so the
   loaded season and the page chrome stay in place (26 Oct, WingZab: "clicking still stutters"). Hash-only links keep the
   legacy hash router. The server still renders every page, so workspace/session checks are unchanged. */
/* eslint-disable @next/next/no-html-link-for-pages */
import Image from 'next/image';
import {useRouter,usePathname} from 'next/navigation';
import {TabletOrientationHint} from './tablet-orientation-hint';
import {boundedFetch as fetch} from '@/application/request';
import {createContext,useContext,useState,useMemo,useEffect,useLayoutEffect,useRef} from 'react';
import {ArrowLeftRight,Shirt,UsersRound,CalendarDays,ListOrdered,Trophy,Presentation,Dumbbell,ClipboardList,Search,UserSearch,Home,BriefcaseBusiness,HeartPulse,Wallet,GraduationCap,UserRound,Target,FileSearch,DatabaseZap,Milestone,Info,Menu as MenuIcon,Newspaper} from 'lucide-react';
import {workspaceKey,type ClubWorkspace} from '@/application/club-context';
import {isDemoWorkspace} from '@/application/demo-mode';
import {LocaleProvider,LanguageSwitch,LanguageToggle,useI18n,tr} from './i18n';
import {FootballDataProvider} from './football-data';
import {Sheet,SheetContent,SheetTrigger,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import {ThemeProvider} from 'next-themes';
import {WorkspaceSkipLink} from './workspace-skip-link';
import {observeWorkspaceLocation} from '@/application/workspace-location';
import {PublicFootballProvider,PublicClubSwitcher,usePublicFootballContext} from './public-football-context';
import {ClubPicker} from './club-picker';
import {seasonData,leagueOf,competitionShort} from '@/application/football-store';
import {displayLocale} from '@/application/display-locale.mjs';
import {Check as CheckIcon} from 'lucide-react';
import {UsageTracker} from './usage-tracker';
import {crestSrc} from '@/application/club-crests';
import {productModules,activeProductModule,navigationGroups,navigationGroupForModule,usesMatchdayHubNavigation} from './product-navigation';
import {startTrail,setNavigator,useCanGoBack,goBack} from './nav-trail';
import {PlayerHoverCard} from './player-hover-card';
import {ArrowLeft,BadgeCheck,Flag as FlagIcon,Globe2,Goal,Handshake,School,Star} from 'lucide-react';
import {MemberGate,MemberChip} from './membership';
import {AccountChip} from './member-account';
import {SiteFooter} from './legal-page';
import {FeedbackButton,FeedbackDialog} from './feedback';
// The Back button needs every page change of this tab, from the first one.
if(typeof window!=='undefined')startTrail();
const WorkspaceContext=createContext<ClubWorkspace|null>(null);
export const useClubWorkspace=()=>useContext(WorkspaceContext);
export function useWorkspaceHeaders(): Record<string,string> {
  const workspace=useClubWorkspace();return useMemo(():Record<string,string>=>workspace?{'X-Project-GM-Workspace':workspaceKey(workspace)}:{},[workspace]);
}
export function ClubSwitcher({workspaces,active,showAccount=true}:{workspaces:ClubWorkspace[];active?:ClubWorkspace;showAccount?:boolean}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function change(value:string){
    if(!value)return;
    if(active&&!window.confirm('Switch club? Unsaved edits will be discarded.'))return;
    setBusy(true);setError('');
    try{const r=await fetch('/api/club-context',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({workspace:value})});if(!r.ok)throw Error();window.history.replaceState(null,'','/#squad');window.location.reload();}
    catch{setError('Club switch failed. Reload and try again.');setBusy(false);}
  }
  return <section className="gm-context" aria-label="Club workspace">
    {workspaces.length===0?<p>No authorized club workspace.</p>:<label><span className="sr-only">Active club</span><select aria-label="Active club" disabled={busy||workspaces.length===1&&!!active} value={active?workspaceKey(active):''} onChange={e=>change(e.target.value)} style={{maxWidth:'100%'}}>
      {!active&&<option value="">Select a club</option>}{workspaces.map(w=><option key={workspaceKey(w)} value={workspaceKey(w)}>{w.clubName} · {w.seasonLabel}</option>)}
    </select></label>}{active&&showAccount&&<details className="gm-user-menu"><summary aria-label="User and settings">User</summary><div><p>Workspace account</p><span>Settings — not available yet</span><button disabled={busy} onClick={async()=>{if(!window.confirm('Sign out? Unsaved edits will be discarded.'))return;setBusy(true);try{const r=await fetch('/api/auth/session',{method:'DELETE'});if(!r.ok)throw Error();window.location.assign('/login');}catch{setError('Sign out failed. Try again.');setBusy(false);}}}>Sign out</button></div></details>}{error&&<p role="alert">{error}</p>}
  </section>;
}
function NavigationScrollHint(){
 const ref=useRef<HTMLButtonElement>(null);
 const [more,setMore]=useState(false);
 useEffect(()=>{const scroller=ref.current?.closest<HTMLElement>('.gm-sidebar,[data-slot="sheet-content"]');if(!scroller)return;const update=()=>setMore(scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop>8);const observer=new ResizeObserver(update);observer.observe(scroller);Array.from(scroller.children).forEach(child=>observer.observe(child));scroller.addEventListener('scroll',update,{passive:true});update();return()=>{observer.disconnect();scroller.removeEventListener('scroll',update);};},[]);
 return <button ref={ref} className="gm-nav-more" aria-label="Scroll to more navigation items" title="More navigation items" style={{visibility:more?'visible':'hidden'}} onClick={()=>ref.current?.closest('.gm-sidebar,[data-slot="sheet-content"]')?.scrollBy({top:180,behavior:'smooth'})}><span aria-hidden="true">⌄</span></button>;
}
/** Line Up and Tactical Board share one page: switching between them keeps the practice in place (no reload). */
function switchTacticsView(event:React.MouseEvent<HTMLAnchorElement>){
 const to=new URL(event.currentTarget.href,location.href);
 if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||location.pathname!=='/tactics'||to.pathname!=='/tactics'||to.origin!==location.origin)return;
 event.preventDefault();history.pushState(null,'',to.pathname+to.search);dispatchEvent(new Event('gm-navigation'));
}
export function ClubWorkspaceShell({workspace,workspaces,children}:{workspace:ClubWorkspace;workspaces:ClubWorkspace[];children:React.ReactNode}){
 // Theme sits outside the language provider: switching language remounts the page, not the theme script.
 return <ThemeProvider attribute="data-theme" defaultTheme="light" forcedTheme="light" enableSystem={false} storageKey="project-gm-appearance"><LocaleProvider><PublicFootballProvider><FootballDataProvider><UsageTracker/><ClubWorkspaceContent workspace={workspace} workspaces={workspaces}>{children}</ClubWorkspaceContent></FootballDataProvider></PublicFootballProvider></LocaleProvider></ThemeProvider>;
}
let shellHydrated=false;
// Next keeps the address a page was last seen at (with its #section) and adds the new #section to it on a client
// navigation ('/#opposition#squad'). The intended address is remembered here and put back before the page reads it.
let pendingAddress:{path:string;hash:string}|null=null;
function ClubWorkspaceContent({workspace,workspaces,children}:{workspace:ClubWorkspace;workspaces:ClubWorkspace[];children:React.ReactNode}){
 const viewing=usePublicFootballContext();
 const {t:tr,teamName,locale}=useI18n();
 // 'Home' already means the home side (เหย้า) in the dictionary; the section name gets its own key.
 const t=((k:string,v?:Record<string,string|number>)=>k==='Home'&&locale!=='en'?tr('Home (section)'):tr(k,v)) as typeof tr;
 const [location,setLocation]=useState(()=>shellHydrated?window.location.pathname+window.location.search+window.location.hash:''),[open,setOpen]=useState(false),[signingOut,setSigningOut]=useState(false),[accountError,setAccountError]=useState('');
 const [more,setMore]=useState(false);
 const [feedback,setFeedback]=useState(false);
 // From a menu that is closing, the form opens once the menu has gone (two dialogs at once fight over focus).
 const openFeedback=(close?:()=>void)=>{if(close){close();setTimeout(()=>setFeedback(true),240)}else setFeedback(true)};
 useEffect(()=>observeWorkspaceLocation(value=>{setLocation(value);setOpen(false);setMore(false);}),[]);
 useEffect(()=>{shellHydrated=true;},[]);
 const router=useRouter(),pathname=usePathname();
 // A client navigation does not fire popstate: re-read the address when the route changes.
 useLayoutEffect(()=>{
  const want=pendingAddress;
  if(want&&window.location.pathname+window.location.search===want.path){pendingAddress=null;
   if(window.location.hash!==want.hash){window.history.replaceState(null,'',want.path+want.hash);window.dispatchEvent(new HashChangeEvent('hashchange'));}}
  delete document.documentElement.dataset.navigating;
  window.dispatchEvent(new Event('gm-navigation'));
  // 28 Oct: the router can commit the new page before it updates the address bar (seen going Home → Tactical
  // Board: the menu kept Home highlighted). Read the address again once the browser has caught up.
  const again=()=>window.dispatchEvent(new Event('gm-navigation'));
  const raf=requestAnimationFrame(again),late=setTimeout(again,120);
  return()=>{cancelAnimationFrame(raf);clearTimeout(late);};
 },[pathname]);
 useEffect(()=>{
  const internal=(e:Event)=>{const a=(e.target as Element|null)?.closest?.('a[href]') as HTMLAnchorElement|null;if(!a||a.target||a.hasAttribute('download'))return null;
   const to=new URL(a.href,window.location.href);if(to.origin!==window.location.origin||/^\/(api|data|assets)\//.test(to.pathname))return null;return to};
  // Another view of the same page (3 Nov, site-wide links: a team page, a profile, another match report): the page
  // follows the address itself, so only the address changes — like the pages' own in-page navigation.
  const samePage=(to:URL)=>{window.history.pushState(null,'',to.pathname+to.search+to.hash);window.dispatchEvent(new PopStateEvent('popstate'));window.dispatchEvent(new Event('gm-navigation'));window.scrollTo(0,0);};
  const otherPage=(to:URL)=>{pendingAddress={path:to.pathname+to.search,hash:to.hash};document.documentElement.dataset.navigating='1';setTimeout(()=>{delete document.documentElement.dataset.navigating},4000);router.push(to.pathname+to.search+to.hash);};
  const go=(to:URL)=>{if(to.pathname!==window.location.pathname)otherPage(to);else if(to.search!==window.location.search)samePage(to);else if(to.hash!==window.location.hash)window.location.hash=to.hash;};
  setNavigator(href=>{const to=new URL(href,window.location.href);if(to.origin===window.location.origin)go(to);else window.location.assign(href);});
  const onClick=(e:MouseEvent)=>{if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;const to=internal(e);if(!to)return;
   // Same page, only the #section changes: the browser's hash navigation is already instant.
   if(to.pathname===window.location.pathname&&to.search===window.location.search)return;
   e.preventDefault();go(to);};
  const warm=new Set<string>();
  const onHover=(e:Event)=>{const to=internal(e);if(!to||to.pathname===window.location.pathname)return;const k=to.pathname+to.search;if(warm.has(k))return;warm.add(k);router.prefetch(k);};
  document.addEventListener('click',onClick);document.addEventListener('pointerover',onHover,{passive:true});document.addEventListener('focusin',onHover);
  return()=>{setNavigator(null);document.removeEventListener('click',onClick);document.removeEventListener('pointerover',onHover);document.removeEventListener('focusin',onHover);};
 },[router]);
 const canGoBack=useCanGoBack();
 const backButton=<button type="button" className="gm-back" hidden={!canGoBack} onClick={()=>goBack('/home')} title={t('Back to the previous page')} aria-label={t('Back to the previous page')}><ArrowLeft size={17} aria-hidden/><span>{t('Back')}</span></button>;
 const navTrigger=useRef<HTMLButtonElement>(null),railTrigger=useRef<HTMLButtonElement>(null);
 const current=activeProductModule(location);
 const publicPage=['home','scores','squad','tactics','board','opposition','schedule','fixtures','competitions','players','coaches','transfers','data','plan','about','member','champ7','asia','thailand','dream','seeking'].includes(current);
 const champ7=current==='champ7';
 // Thai clubs in Asia is not about one club either (22 Nov 2026); its data is the AFC's and AFF's, not the Thai League's.
 const asia=current==='asia';
 // Fan pages are not about one Thai League club: the bar names the page instead of the club picker.
 const fanPage=champ7?{icon:School,title:'Schools 7-a-side',line:'Channel 7HD schools competition'}:asia?{icon:Globe2,title:'Thai clubs in Asia',line:'ACL Elite · ACL Two · Shopee Cup'}:current==='thailand'?{icon:FlagIcon,title:'Thailand national team',line:'Senior team · U-23 · data from FIFA and the AFC'}:current==='dream'?{icon:Star,title:'Dream team',line:'Thai League 1–3 players · for fans'}:current==='seeking'?{icon:Handshake,title:'Players seeking a team',line:'Footballers looking for a club · free'}:null;
 const displayedClub=publicPage&&viewing?viewing.ready?viewing.selection.club?.name??t('Choose a club'):t('Loading club…'):workspace.clubName;
 const displayedSeason=publicPage&&viewing?viewing.ready?viewing.selection.season:'':workspace.seasonLabel;
 // The browser tab and shared links name the section and the club in the viewer's language (QC 14 Nov 2026: several
 // pages kept the site-wide title, the others an English one).
 useEffect(()=>{const dev=document.title.startsWith('[DEV] ')?'[DEV] ':'';
  // The privacy and terms pages are not a section of the menu: their tab says what they are (QC 18 Nov 2026: it said "ทีม").
  const path=new URL(location||'/','http://local.invalid').pathname;
  const legal=path==='/privacy'?(locale==='en'?'Privacy policy':'นโยบายความเป็นส่วนตัว'):path==='/terms'?(locale==='en'?'Terms of use':'ข้อตกลงการใช้งาน'):null;
  if(legal){document.title=`${dev}${legal} — Project GM`;return;}
  const m=productModules.find(x=>x.id===current);if(!m)return;
  // บอล 7 สี and About are not about a club: no club name in their titles.
  document.title=`${dev}${t(m.label)} — Project GM${fanPage||current==='about'?'':` · ${teamName(displayedClub)}`}`;
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[current,displayedClub,locale]);
 const displayedBadge=publicPage&&viewing?crestSrc(displayedClub):workspace.badgeUrl;
 const icons={data:DatabaseZap,plan:Milestone,home:Home,scores:Goal,squad:UsersRound,planner:ClipboardList,tactics:Shirt,board:Presentation,opposition:FileSearch,staff:BriefcaseBusiness,training:Dumbbell,medical:HeartPulse,schedule:CalendarDays,fixtures:ListOrdered,competitions:Trophy,players:UserSearch,coaches:ClipboardList,transfers:ArrowLeftRight,scouting:Search,recruitment:Target,finances:Wallet,development:GraduationCap,about:Info,member:BadgeCheck,champ7:School,asia:Globe2,thailand:FlagIcon,dream:Star,seeking:Handshake};
 const group=navigationGroupForModule(current);
 const navigation=<nav aria-label="Primary navigation">{navigationGroups.map(g=>{const m=productModules.find(m=>m.id===g.primary)!;const Icon=icons[m.id];const active=g.members.includes(current);return <a key={g.primary} href={viewing?.href(m.href)??m.href} title={t(g.label)} aria-label={t(g.label)} onClick={e=>{setOpen(false);switchTacticsView(e);}} aria-current={active?'page':undefined} className={'nav-item'+(active?' active':'')}><Icon size={17}/><span>{t(g.label)}</span>{g.members.every(id=>'dev' in productModules.find(m=>m.id===id)!)&&<small className="dev-badge">DEV</small>}</a>;})}</nav>;
 const crest=displayedBadge?<Image className="gm-team-crest" src={displayedBadge} alt={displayedClub+' crest'} width={40} height={44} unoptimized/>:<span className="gm-team-crest-fallback">{displayedClub.slice(0,2)}</span>;
 const content=<><div className="gm-brand">{crest}<div>{teamName(displayedClub)}<small>PROJECT GM</small></div></div>{publicPage?<PublicClubSwitcher/>:<ClubSwitcher active={workspace} workspaces={workspaces} showAccount={false}/>} {navigation}{isDemoWorkspace(workspace)?<div className="gm-account"><p className="gm-account-context"><UserRound size={16}/>{t('Demo · official public data')}</p><FeedbackButton className="gm-account-about gm-account-feedback" onOpen={()=>openFeedback(()=>setOpen(false))}/><a className="gm-account-about" href={viewing?.href('/about')??'/about'} onClick={()=>setOpen(false)}><Info size={15} aria-hidden/>{t('About this site · contact')}</a><LanguageSwitch/></div>:<div className="gm-account"><p className="gm-account-context"><UserRound size={16}/>Signed-in workspace user</p><LanguageSwitch/>{publicPage&&<details className="gm-account-workspaces"><summary>Account workspace</summary><ClubSwitcher active={workspace} workspaces={workspaces} showAccount={false}/></details>}<button disabled={signingOut} onClick={async()=>{if(!window.confirm('Sign out? Unsaved edits will be discarded.'))return;setSigningOut(true);setAccountError('');try{const r=await fetch('/api/auth/session',{method:'DELETE'});if(!r.ok)throw Error();window.location.assign('/login');}catch{setAccountError('Sign out failed. Try again.');setSigningOut(false);}}}>Log Out</button>{accountError&&<p role="alert">{accountError}</p>}</div>}</>;
 // FM-style club bar (desktop): club identity, viewing context, data freshness, language and settings.
 const viewedLeague=publicPage&&viewing?.ready&&viewing.selection.club?leagueOf(viewing.selection.club.name):null;
 const built=seasonData().generatedAt;
 const builtAt=built?new Date(built):null;
 const fresh=builtAt&&!Number.isNaN(builtAt.getTime())?{day:new Intl.DateTimeFormat(displayLocale(),{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Bangkok'}).format(builtAt),time:new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'}).format(builtAt),
  // The date beside the time (13 Nov 2026, tester: "Official data 17:59" had no date where the day line is hidden).
  date:new Intl.DateTimeFormat(displayLocale(),{day:'numeric',month:'short',timeZone:'Asia/Bangkok'}).format(builtAt)}:null;
 // Site name first (owner, 25 Oct); the club being viewed is a secondary chip that opens the club picker.
 const clubLine=[viewedLeague?t(competitionShort(viewedLeague)):null,displayedSeason].filter(Boolean).join(' · ');
 const clubBar=<header className="gm-clubbar">{backButton}<a className="gm-site" href={viewing?.href('/home')??'/home'} aria-label="Project GM — Home"><span className="gm-site-mark" aria-hidden>GM</span><span className="gm-site-name" title={t('A demo by WingZab, not the club’s official site · data from Thai League’s official records')}><strong>Project GM</strong><small>{t('By WingZab')}</small></span></a>
  <span className="gm-site-sep" aria-hidden/>
  {/* บอล 7 สี is not about a Thai League club: the bar names the competition there instead of the club picker. */}
  {fanPage?<div className="gm-clubbar-id gm-clubbar-c7"><span className="gm-c7-mark" aria-hidden><fanPage.icon size={18}/></span><span><strong>{t(fanPage.title)}</strong><small>{t(fanPage.line)}</small></span></div>
   :publicPage?<ClubPicker subtitle={clubLine}/>:<div className="gm-clubbar-id">{crest}<span><strong>{teamName(displayedClub)}</strong><small>{clubLine}</small></span></div>}
  {fresh&&!champ7&&!asia&&current!=='thailand'&&<span className="gm-clubbar-fresh" title={t('Source: official Thai League data')}><CheckIcon size={18} aria-hidden/><span title={fresh.day}><strong>{t('Official data {time}',{time:`${fresh.date} ${fresh.time}`})}</strong></span></span>}
  {/* Owner, 16 Nov 2026: "แจ้งปัญหา / เสนอแนะ" in the club bar, always with its words (บอล 7 สี moved to the main menu). */}
  <div className="gm-clubbar-tools">{/* Owner 20 Dec 2026: the players network is the main product; its feed is one click from every data page. */}<a className="gm-feed-link" href="/feed"><Newspaper size={15} aria-hidden/><span>{t('Players feed')}</span></a><FeedbackButton className="gm-clubbar-feedback" onOpen={()=>openFeedback()}/><MemberChip/><AccountChip/><a className="gm-about-link" href={viewing?.href('/about')??'/about'} aria-current={current==='about'?'page':undefined} title={t('About this site · contact')}><Info size={15} aria-hidden/><span>{t('About')}</span></a><LanguageSwitch/></div></header>;
 // English labels are longer than Thai: the top menu uses the short names in English so all sections fit at 1280px (27 Oct).
 const topNav=<nav className="gm-topnav" aria-label="Main sections">{navigationGroups.map(g=>{const m=productModules.find(m=>m.id===g.primary)!;const Icon=icons[m.id];const active=g.members.includes(current);return <a key={g.primary} href={viewing?.href(m.href)??m.href} onClick={switchTacticsView} aria-current={active?'page':undefined} title={t(g.label)}><Icon size={18} aria-hidden/><span>{locale==='en'?g.short??g.label:t(g.label)}</span></a>;})}</nav>;
 return <WorkspaceContext.Provider value={workspace}><div className="gm-shell gm-product-shell">
 {clubBar}{topNav}
 {['squad','planner','tactics'].includes(current)&&<TabletOrientationHint/>}
 <aside className="gm-sidebar"><button ref={railTrigger} className="gm-rail-expand gm-crest-trigger" aria-expanded={open} aria-haspopup="dialog" aria-label="Expand navigation" title="Expand navigation" onClick={()=>setOpen(true)}>{crest}</button>{content}<NavigationScrollHint/></aside>
 <header className="gm-mobile-bar">{canGoBack&&backButton}<Sheet open={open} onOpenChange={setOpen}><SheetTrigger ref={navTrigger} className="gm-crest-trigger" title={tr('Open navigation')} aria-label={tr('Open navigation')}><MenuIcon size={18} aria-hidden/>{crest}</SheetTrigger><SheetContent side="left" closeLabel={tr('Close')} className="gm-mobile-drawer" onCloseAutoFocus={event=>{event.preventDefault();(railTrigger.current?.getBoundingClientRect().width?railTrigger.current:navTrigger.current)?.focus();}}><SheetTitle className="sr-only">{tr('Project GM navigation')}</SheetTitle><SheetDescription className="sr-only">{tr('Every section of the site')}</SheetDescription>{content}<NavigationScrollHint/></SheetContent></Sheet>{/* 13 Nov 2026 (tester on a phone: "tapping the club name in the header does nothing"; English was hard to find): the
     name opens the menu with the club picker, and the other language is one tap away. */}<button type="button" className="gm-mobile-identity" onClick={()=>setOpen(true)} title={t('Change club or season')}><span className="gm-mobile-identity-text"><strong>{fanPage?t(fanPage.title):teamName(displayedClub)}</strong><small>{fanPage?t(fanPage.line):[viewedLeague?t(competitionShort(viewedLeague)):'PROJECT GM',displayedSeason].join(' · ')}</small>{/* Every page says it is a demo (12 Nov 2026, testers: a shared link showed only the club's crest and name). */}{/* Phones (29 Nov 2026): the full line did not fit beside the crest, so the bar keeps its point and the rest is
     in the tooltip, the page and the footer. */}<small className="gm-demo-tag" title={t('By WingZab · not an official site')}>{t('Not an official site')}</small></span></button><LanguageToggle/><MemberChip compact/><AccountChip compact/><div id="workspace-top-controls"/></header>
 <nav className="gm-tabbar" aria-label="Main sections"><a href="/feed"><Newspaper aria-hidden/><span>{t('Players feed')}</span></a>{navigationGroups.filter(g=>TAB_BAR.includes(g.primary)).map(g=>{const m=productModules.find(m=>m.id===g.primary)!;const Icon=icons[m.id];const active=g.members.includes(current);return <a key={g.primary} href={viewing?.href(m.href)??m.href} aria-current={active?'page':undefined}><Icon aria-hidden/><span>{t(g.short??g.label)}</span></a>;})}<button type="button" aria-haspopup="dialog" aria-expanded={more} onClick={()=>setMore(true)}><MenuIcon aria-hidden/><span>{t('More')}</span></button></nav>
 {/* Phone review (9 Nov 2026): "More" opens every section at once as a grid from the bottom (it used to open the long
     side menu with the club pickers first; the first club visitor on a phone pressed it five times). */}
 <Sheet open={more} onOpenChange={setMore}><SheetContent side="bottom" closeLabel={tr('Close')} className="gm-more-sheet"><SheetTitle className="gm-more-title">{t('All sections')}</SheetTitle><SheetDescription className="sr-only">{t('All sections')}</SheetDescription>
  <div className="gm-more-extra"><FeedbackButton className="gm-more-feedback" onOpen={()=>openFeedback(()=>setMore(false))}/></div>
  <nav className="gm-more-grid" aria-label={t('All sections')}>{navigationGroups.map(g=>{const m=productModules.find(m=>m.id===g.primary)!;const Icon=icons[m.id];const active=g.members.includes(current);return <a key={g.primary} href={viewing?.href(m.href)??m.href} aria-current={active?'page':undefined} onClick={e=>{setMore(false);switchTacticsView(e);}}><Icon aria-hidden/><span>{locale==='en'?g.short??g.label:t(g.label)}</span></a>;})}
   <a href={viewing?.href('/about')??'/about'} aria-current={current==='about'?'page':undefined} onClick={()=>setMore(false)}><Info aria-hidden/><span>{t('About')}</span></a></nav>
  <div className="gm-more-foot"><button type="button" className="gm-more-club" onClick={()=>{setMore(false);setTimeout(()=>setOpen(true),220);}}>{crest}<span><small>{t('Change club or season')}</small><strong>{teamName(displayedClub)}</strong></span></button><LanguageSwitch/></div>
 </SheetContent></Sheet>
 <FeedbackDialog open={feedback} onOpenChange={setFeedback}/>
 <PlayerHoverCard/><WorkspaceSkipLink/><div className="gm-content" role="main" id="gm-main-content" tabIndex={-1}>{group.members.length>1&&group.primary!=='schedule'&&<div className="gm-schedule-context"><p>{group.label}</p><nav aria-label={`${group.label} sections`}>{group.members.map(id=>{const m=productModules.find(m=>m.id===id)!;return <a key={id} href={m.href} aria-current={current===id?'page':undefined}>{id==='recruitment'?'Pipeline':m.label}{'dev' in m&&<small className="dev-badge">DEV</small>}</a>;})}</nav></div>}{current==='schedule'&&!usesMatchdayHubNavigation(location)&&<ScheduleNavigation location={location}/>} <MemberGate>{children}</MemberGate><SiteFooter/></div></div></WorkspaceContext.Provider>;
}
// Phone tab bar (8 Dec 2026, FotMob as the model): the day's matches second, the club calendar moves to More.
const TAB_BAR:readonly string[]=['home','scores','squad','opposition'];
export function ScheduleNavigation({location}:{location:string}){
 const match=location.startsWith('/matches/'),opponent=location.startsWith('/opponents');
 return <div className="gm-schedule-context"><p>Schedule{match?' / Match Centre':opponent?' / Opponent Intelligence':''}</p><nav aria-label="Schedule views"><a href="/#calendar" aria-current={location.includes('#calendar')?'page':undefined}>Calendar</a><a href="/#fixtures" aria-current={location.includes('#fixtures')?'page':undefined}>Fixtures</a><a href="/schedule/match-reports" aria-current={location.startsWith('/schedule/match-reports')?'page':undefined}>Match Reports <small className="dev-badge">DEV</small></a></nav></div>;
}
