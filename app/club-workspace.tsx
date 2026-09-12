"use client";
/* Full-document navigation intentionally revalidates workspace/session and preserves the legacy hash router. */
/* eslint-disable @next/next/no-html-link-for-pages */
import {boundedFetch as fetch} from '@/application/request';
import {createContext,useContext,useState,useMemo} from 'react';
import {workspaceKey,type ClubWorkspace} from '@/application/club-context';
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
  return <section aria-label="Club workspace" style={{padding:'12px 16px',maxWidth:'100%'}}>
    {workspaces.length===0?<p>No authorized club workspace.</p>:<label>Active club <select aria-label="Active club" disabled={busy||workspaces.length===1&&!!active} value={active?workspaceKey(active):''} onChange={e=>change(e.target.value)} style={{maxWidth:'100%'}}>
      {!active&&<option value="">Select a club</option>}{workspaces.map(w=><option key={workspaceKey(w)} value={workspaceKey(w)}>{w.clubName} · {w.seasonLabel}</option>)}
    </select></label>}{active&&<nav aria-label="Workspace shortcuts" style={{display:'flex',flexWrap:'wrap',gap:12,marginTop:8}}><a href="/#squad">Squad workspace</a><a href="/tactics">Master Tactics</a><a href="/#fixtures">Fixtures / Match Centre</a><a href="/training">Training / Operations</a><a href="/scouting">Scouting / Recruitment</a><button disabled={busy} onClick={async()=>{if(!window.confirm('Sign out? Unsaved edits will be discarded.'))return;setBusy(true);try{const r=await fetch('/api/auth/session',{method:'DELETE'});if(!r.ok)throw Error();window.location.assign('/login');}catch{setError('Sign out failed. Try again.');setBusy(false);}}}>Sign out</button></nav>}{error&&<p role="alert">{error}</p>}
  </section>;
}
export function ClubWorkspaceShell({workspace,workspaces,children}:{workspace:ClubWorkspace;workspaces:ClubWorkspace[];children:React.ReactNode}){
  return <WorkspaceContext.Provider value={workspace}><ClubSwitcher active={workspace} workspaces={workspaces}/>{children}</WorkspaceContext.Provider>;
}
