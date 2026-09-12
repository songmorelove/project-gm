"use client";
/* Full-document navigation intentionally revalidates workspace/session and preserves the legacy hash router. */
/* eslint-disable @next/next/no-html-link-for-pages */
import {boundedFetch as fetch} from '@/application/request';
import {createContext,useContext,useState,useMemo,useEffect,useRef} from 'react';
import {UsersRound,CalendarDays,Trophy,LayoutGrid,ClipboardList,Search,ChevronRight} from 'lucide-react';
import {workspaceKey,type ClubWorkspace} from '@/application/club-context';
import './ux-cleanup.css';
import './ux001.css';
import {useHorizontalPan} from './use-horizontal-pan';
const WorkspaceContext=createContext<ClubWorkspace|null>(null);
export const useClubWorkspace=()=>useContext(WorkspaceContext);
export function useWorkspaceHeaders(): Record<string,string> {
  const workspace=useClubWorkspace();return useMemo(():Record<string,string>=>workspace?{'X-Project-GM-Workspace':workspaceKey(workspace)}:{},[workspace]);
}
export function ClubSwitcher({workspaces,active}:{workspaces:ClubWorkspace[];active?:ClubWorkspace}) {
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
    </select></label>}{active&&<details className="gm-user-menu"><summary aria-label="User and settings">User</summary><div><p>Workspace account</p><span>Settings — not available yet</span><button disabled={busy} onClick={async()=>{if(!window.confirm('Sign out? Unsaved edits will be discarded.'))return;setBusy(true);try{const r=await fetch('/api/auth/session',{method:'DELETE'});if(!r.ok)throw Error();window.location.assign('/login');}catch{setError('Sign out failed. Try again.');setBusy(false);}}}>Sign out</button></div></details>}{error&&<p role="alert">{error}</p>}
  </section>;
}
export function ClubWorkspaceShell({workspace,workspaces,children}:{workspace:ClubWorkspace;workspaces:ClubWorkspace[];children:React.ReactNode}){
  const [location,setLocation]=useState('');
  const navRef=useRef<HTMLElement>(null);
  const {panning,...pan}=useHorizontalPan();
  useEffect(()=>{navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest',inline:'nearest'});},[location]);
  useEffect(()=>{const read=()=>setLocation(window.location.pathname+window.location.hash);read();window.addEventListener('hashchange',read);window.addEventListener('popstate',read);return()=>{window.removeEventListener('hashchange',read);window.removeEventListener('popstate',read);};},[]);
  const links=[{href:'/#squad',label:'Squad',icon:UsersRound},{href:'/tactics',label:'Tactics',icon:LayoutGrid},{href:'/#calendar',label:'Calendar',icon:CalendarDays},{href:'/#fixtures',label:'Fixtures',icon:ClipboardList},{href:'/#competitions',label:'Competitions',icon:Trophy},{href:'/training',label:'Training / Operations',icon:CalendarDays},{href:'/scouting',label:'Scouting / Recruitment',icon:Search}];
  const current=location.startsWith('/matches')||location.startsWith('/opponents')?'/#fixtures':location==='/'?'/#squad':location;
  return <WorkspaceContext.Provider value={workspace}><div className="gm-shell"><header className="gm-sidebar"><div className="brand-lockup"><div><p>PROJECT GM</p></div></div><nav {...pan} className={panning?'gm-pan is-panning':'gm-pan'} ref={navRef} aria-label="Primary navigation">{links.map(({href,label,icon:Icon})=><a key={href} href={href} aria-current={current.startsWith(href)?'page':undefined} className={current.startsWith(href)?'nav-item active':'nav-item'}><Icon size={17}/><span>{label}</span><ChevronRight size={15}/></a>)}</nav><ClubSwitcher active={workspace} workspaces={workspaces}/></header><div className="gm-content">{children}</div></div></WorkspaceContext.Provider>;
}
