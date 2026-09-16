"use client";
/* Full-document navigation intentionally revalidates workspace/session and preserves the legacy hash router. */
/* eslint-disable @next/next/no-html-link-for-pages */
import {boundedFetch as fetch} from '@/application/request';
import {createContext,useContext,useState,useMemo,useEffect,useRef} from 'react';
import {UsersRound,CalendarDays,Trophy,LayoutGrid,ClipboardList,Search,Home,BriefcaseBusiness,HeartPulse,Wallet,GraduationCap,Menu,UserRound,Target} from 'lucide-react';
import {workspaceKey,type ClubWorkspace} from '@/application/club-context';
import './ux-cleanup.css';
import './ux001.css';
import {Sheet,SheetContent,SheetTrigger,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import {ThemeProvider} from 'next-themes';
import {AppearanceSettings} from './appearance-settings';
import {productModules,activeProductModule} from './product-navigation';
import './product-theme.css';
import './responsive-layout.css';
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
export function ClubWorkspaceShell({workspace,workspaces,children}:{workspace:ClubWorkspace;workspaces:ClubWorkspace[];children:React.ReactNode}){
 const [location,setLocation]=useState(''),[open,setOpen]=useState(false),[signingOut,setSigningOut]=useState(false),[accountError,setAccountError]=useState('');
 useEffect(()=>{const read=()=>{setLocation(window.location.pathname+window.location.search+window.location.hash);setOpen(false);};read();window.addEventListener('hashchange',read);window.addEventListener('popstate',read);window.addEventListener('gm-navigation',read);return()=>{window.removeEventListener('hashchange',read);window.removeEventListener('popstate',read);window.removeEventListener('gm-navigation',read);};},[]);
 const navTrigger=useRef<HTMLButtonElement>(null),railTrigger=useRef<HTMLButtonElement>(null);
 const current=activeProductModule(location);
 const icons={home:Home,squad:UsersRound,planner:ClipboardList,tactics:LayoutGrid,staff:BriefcaseBusiness,training:CalendarDays,medical:HeartPulse,schedule:CalendarDays,competitions:Trophy,scouting:Search,recruitment:Target,finances:Wallet,development:GraduationCap};
 const navigation=<nav aria-label="Primary navigation">{productModules.map(m=>{const Icon=icons[m.id];return <a key={m.id} href={m.href} title={m.label+('dev' in m?' · DEV':'')} aria-label={m.label+('dev' in m?' DEV':'')} onClick={()=>setOpen(false)} aria-current={current===m.id?'page':undefined} className={'nav-item'+(current===m.id?' active':'')+('dev' in m?' nav-dev':'')}><Icon size={17}/><span>{m.label}</span>{'dev' in m&&<small className="dev-badge">DEV</small>}</a>;})}</nav>;
 const content=<><div className="gm-brand">PROJECT GM<small>Football Operations</small></div><ClubSwitcher active={workspace} workspaces={workspaces} showAccount={false}/>{navigation}<div className="gm-account"><p className="gm-account-context"><UserRound size={16}/>Signed-in workspace user</p><AppearanceSettings/><button disabled={signingOut} onClick={async()=>{if(!window.confirm('Sign out? Unsaved edits will be discarded.'))return;setSigningOut(true);setAccountError('');try{const r=await fetch('/api/auth/session',{method:'DELETE'});if(!r.ok)throw Error();window.location.assign('/login');}catch{setAccountError('Sign out failed. Try again.');setSigningOut(false);}}}>Log Out</button>{accountError&&<p role="alert">{accountError}</p>}</div></>;
 return <ThemeProvider attribute="data-theme" defaultTheme="light" enableSystem={false} storageKey="project-gm-appearance"><WorkspaceContext.Provider value={workspace}><div className="gm-shell gm-product-shell">
 <aside className="gm-sidebar"><button ref={railTrigger} className="gm-rail-expand" aria-label="Expand navigation" title="Expand navigation" onClick={()=>setOpen(true)}><Menu size={20}/></button>{content}</aside>
 <header className="gm-mobile-bar"><Sheet open={open} onOpenChange={setOpen}><SheetTrigger ref={navTrigger} aria-label="Open navigation"><Menu size={20}/></SheetTrigger><SheetContent side="left" className="gm-mobile-drawer" onCloseAutoFocus={event=>{event.preventDefault();(railTrigger.current?.getBoundingClientRect().width?railTrigger.current:navTrigger.current)?.focus();}}><SheetTitle className="sr-only">Project GM navigation</SheetTitle><SheetDescription className="sr-only">Football department modules and workspace account</SheetDescription>{content}</SheetContent></Sheet><div><strong>PROJECT GM</strong><small>{workspace.clubName} · {workspace.seasonLabel}</small></div></header>
 <div className="gm-content"><p className="gm-rail-context">{workspace.clubName} · {workspace.seasonLabel}</p>{current==='schedule'&&<ScheduleNavigation location={location}/>} {children}</div></div></WorkspaceContext.Provider></ThemeProvider>;
}
export function ScheduleNavigation({location}:{location:string}){
 const match=location.startsWith('/matches/'),opponent=location.startsWith('/opponents');
 return <div className="gm-schedule-context"><p>Schedule{match?' / Match Centre':opponent?' / Opponent Intelligence':''}</p><nav aria-label="Schedule views"><a href="/#calendar" aria-current={location.includes('#calendar')?'page':undefined}>Calendar</a><a href="/#fixtures" aria-current={location.includes('#fixtures')?'page':undefined}>Fixtures</a><a href="/schedule/match-reports" aria-current={location.startsWith('/schedule/match-reports')?'page':undefined}>Match Reports <small className="dev-badge">DEV</small></a></nav></div>;
}
