"use client";
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {boundedFetch} from '@/application/request';
import {planLoadFailure,planSaveFailure} from '@/application/plan-feedback';
import {parseDocument,type CoachingDocument,type DocumentKind,type PlannerDocument,type CoachingBoard} from '@/application/coaching-documents';
import {useWorkspaceHeaders} from './club-workspace';
import './coaching-library.css';
import {useCoachingConfirm} from './coaching-confirm';
import {tr} from './i18n';
import {PlanLibraryMenu} from './plan-library-menu';
export function fingerprint(value:unknown):string {
 if(Array.isArray(value))return '['+value.map(fingerprint).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+fingerprint(v)).join(',')+'}';
 return JSON.stringify(value);
}
/** Asks before leaving a page with unsaved edits. `warn:false` (27 Oct, owner): the public demo has nothing to save,
 * so its practice Line Up / Board never asks when you switch page. */
export function useUnsavedChanges(dirty:boolean,{warn=true}:{warn?:boolean}={}){
 useEffect(()=>{if(!dirty||!warn)return;
  const unload=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
  const navigate=(e:MouseEvent)=>{if(e.defaultPrevented)return;const a=(e.target as Element).closest?.('a[href]') as HTMLAnchorElement|null;if(!a||a.target==='_blank'||a.hasAttribute('download')||a.getAttribute('href')?.startsWith('#gm-'))return;if(a.href===location.href)return;
   // Line Up ⇄ Tactical Board switch views on the same page and keep the practice; nothing is lost.
   if(new URL(a.href).pathname==='/tactics'&&location.pathname==='/tactics')return;
   if(!window.confirm(tr('Leave this page? Unsaved changes will be lost.'))){e.preventDefault();e.stopPropagation();return;}
   // Already confirmed: don't ask a second time with the browser's own "Leave site?" prompt.
   window.removeEventListener('beforeunload',unload);};
  window.addEventListener('beforeunload',unload);document.addEventListener('click',navigate,true);
  return()=>{window.removeEventListener('beforeunload',unload);document.removeEventListener('click',navigate,true);};
 },[dirty,warn]);
}
export function useCoachingLibrary<T extends PlannerDocument|CoachingBoard>(kind:DocumentKind,value:T,restore:(p:T)=>void){
 const headers=useWorkspaceHeaders();
 const confirmation=useCoachingConfirm();
 const [records,setRecords]=useState<CoachingDocument[]>([]),[selected,setSelected]=useState<CoachingDocument|null>(null);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[writable,setWritable]=useState(false),[error,setError]=useState('');
 const [loadError,setLoadError]=useState(''),[loaded,setLoaded]=useState(false);
 const [baseline,setBaseline]=useState(()=>fingerprint(value));
 const [saving,setSaving]=useState(false);
 const restoreRef=useRef(restore);
 const pendingCreate=useRef<{id:string;signature:string}|null>(null);
 const currentRef=useRef(value);
 useLayoutEffect(()=>{restoreRef.current=restore;currentRef.current=value;},[restore,value]);
 const dirty=fingerprint(value)!==baseline;
 useUnsavedChanges(dirty);
 function adopt(record:CoachingDocument){const p=parseDocument(kind,record.payload) as T;restoreRef.current(structuredClone(p));setSelected(record);setBaseline(fingerprint(p));pendingCreate.current=null;setError('');}
 useEffect(()=>{let cancelled=false;
  // Workspace changes must close the write gate before the new library arrives.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  setLoading(true);setWritable(false);setLoaded(false);setLoadError('');
  void boundedFetch('/api/coaching-documents?kind='+kind,{headers,cache:'no-store'}).then(async r=>{if(!r.ok)throw Error(planLoadFailure(r.status));return r.json();}).then(data=>{if(cancelled)return;setRecords(data.documents);setWritable(data.canWrite);setLoaded(true);if(data.documents[0])adopt(data.documents[0]);}).catch(e=>{if(!cancelled)setLoadError(e.message);}).finally(()=>{if(!cancelled)setLoading(false);});
  return()=>{cancelled=true;};
 // Workspace identity owns this library; restore/value are deliberately refs.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[kind,headers]);
 async function refresh(){if(loading||busy)return;setBusy(true);setLoadError('');try{const r=await boundedFetch('/api/coaching-documents?kind='+kind,{headers,cache:'no-store'});if(!r.ok)throw Error(planLoadFailure(r.status));const data=await r.json();setRecords(data.documents);setWritable(data.canWrite);setLoaded(true);}catch(e){setLoadError(e instanceof Error?e.message:'Could not load plans.');}finally{setBusy(false);}}
 async function save(copy=false){if(loading||busy||!writable)return;setBusy(true);setSaving(true);setError('');
  try{const payload=parseDocument(kind,currentRef.current),signature=fingerprint(payload);if((copy||!selected)&&pendingCreate.current?.signature!==signature)pendingCreate.current={id:crypto.randomUUID(),signature};const r=await boundedFetch('/api/coaching-documents?kind='+kind,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({id:copy||!selected?pendingCreate.current!.id:selected.id,expectedRevision:copy?0:selected?.revision??0,kind,payload})});if(!r.ok)throw Error(planSaveFailure(r.status));const data=await r.json();setRecords(prev=>[data.document,...prev.filter(x=>x.id!==data.document.id)]);adopt(data.document);}
  catch(e){setError(e instanceof Error?e.message:'Save failed; draft kept.');}finally{setBusy(false);setSaving(false);}
 }
 async function open(id:string){const record=records.find(r=>r.id===id);if(!record){setError('This plan is no longer in the loaded list. Refresh library or save your draft as a copy.');return;}if(dirty&&!await confirmation.confirm('Open the saved version and discard this draft?'))return;adopt(record);}
 async function fresh(payload:T){if(dirty&&!await confirmation.confirm('Start a new plan and discard this draft?'))return;setSelected(null);restoreRef.current(payload);setBaseline(fingerprint(payload));pendingCreate.current=null;setError('');}
 return{records,selected,loading,busy,error:error||loadError,loadError,dirty,writable,saving,dialog:confirmation.dialog,blocked:loading||busy||!writable,save,open,fresh,refresh,status:loading?'Loading club plans…':saving?'Saving…':busy?'Refreshing…':!loaded?'Plans unavailable':!writable?'Read only':selected?(dirty?'Unsaved changes':`Saved · r${selected.revision}`):'New · not saved'};
}
type Library=Omit<ReturnType<typeof useCoachingLibrary>,'fresh'>;
export function CoachingLibraryControls({library,onNew,label,compact=false}:{library:Library;onNew:()=>void;label:string;compact?:boolean}){
 if(compact)return <div className="coaching-library coaching-library-compact" role="group" aria-label={label+' library'}>
  {library.dialog}<span className="plan-save-status" role="status">{library.status}</span>
  <PlanLibraryMenu label="Board" records={library.records.map(r=>({id:r.id,name:r.payload.name,revision:r.revision}))} currentId={library.selected?.id} currentRevision={library.selected?.revision} loading={library.loading} busy={library.busy} writable={library.writable} loadError={library.loadError} onOpen={library.open} onNew={onNew} onCopy={()=>library.save(true)} onRefresh={library.refresh} onReopen={library.selected&&library.records.some(r=>r.id===library.selected!.id)?()=>library.open(library.selected!.id):undefined}/>
  <button className="plan-primary" disabled={library.blocked} onClick={()=>void library.save()}>Save</button>
 </div>;
 return <div className="coaching-library" role="group" aria-label={label+' library'}>
  {library.dialog}
  <button disabled={library.blocked} onClick={()=>void library.save()}>Save {label}</button>
  <details><summary>Plans</summary><div className="coaching-library-menu">
   <label>Open saved {label}<select aria-label={'Open saved '+label} disabled={library.loading||library.busy} value={library.selected?.id??''} onChange={e=>library.open(e.target.value)}><option value="" disabled>Select a saved plan</option>{library.records.map(r=><option key={r.id} value={r.id}>{r.payload.name} · r{r.revision}</option>)}</select></label>
   <button disabled={library.blocked} onClick={onNew}>New {label}</button><button disabled={library.blocked} onClick={()=>void library.save(true)}>Save a copy</button><button disabled={library.busy} onClick={()=>void library.refresh()}>Refresh library</button>
   {library.selected&&<button disabled={library.busy} onClick={()=>library.open(library.selected!.id)}>Reopen saved version</button>}
   <small>Club storage · Internal coaching data</small>
  </div></details><span role="status">{library.status}</span>{library.error&&<p role="alert">{library.error}</p>}
 </div>;
}
