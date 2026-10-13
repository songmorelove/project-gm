"use client";

import {useId, useRef, useState, type ReactNode} from 'react';
import {Popover} from 'radix-ui';
import {ChevronDown, FolderOpen, X} from 'lucide-react';
import './plan-library-menu.css';

export type PlanMenuRecord = {id:string; name:string; revision:number};
type Props = {
 label:string; records:readonly PlanMenuRecord[]; currentId?:string; currentRevision?:number;
 loading:boolean; busy:boolean; writable:boolean; loadError?:string;
 onOpen:(id:string)=>unknown; onNew:()=>unknown; onCopy:()=>unknown;
 onRefresh:()=>unknown; onReopen?:()=>unknown; children?:ReactNode;
};

/** Selection is local to this picker; only explicit actions may replace the editor. */
export function PlanLibraryMenu(p:Props) {
 const [open,setOpen]=useState(false),[picked,setPicked]=useState('');
 const titleId=useId(), descriptionId=useId(), groupId=useId();
 const triggerRef=useRef<HTMLButtonElement>(null);
 const waiting=p.loading||p.busy;
 const choice=p.records.find(record=>record.id===picked);
 const nameCounts=new Map<string,number>();
 for(const record of p.records)nameCounts.set(record.name,(nameCounts.get(record.name)??0)+1);
 function act(action:()=>unknown) {
  setOpen(false);
  // Return focus to Plans before a possible discard-confirmation takes focus.
  requestAnimationFrame(()=>{triggerRef.current?.focus();void action();});
 }
 return <Popover.Root open={open} onOpenChange={next=>{setOpen(next);if(next)setPicked(p.currentId??'');}}>
  <Popover.Trigger ref={triggerRef} className="plan-menu-trigger" type="button"><FolderOpen size={16} aria-hidden="true"/>Plans<ChevronDown size={14} aria-hidden="true"/></Popover.Trigger>
  <Popover.Portal container={typeof document==='undefined'?undefined:document.fullscreenElement as HTMLElement|null}>
   <Popover.Content className="plan-menu-panel" align="end" sideOffset={8} collisionPadding={12} aria-labelledby={titleId} aria-describedby={descriptionId}>
    <header><div><h2 id={titleId}>{p.label} plans</h2><p id={descriptionId}>Select a plan, then open it.</p></div><Popover.Close type="button" aria-label="Close plans"><X size={18}/></Popover.Close></header>
    {p.loadError&&<p className="plan-menu-error" role="alert">{p.loadError}{p.records.length>0?' Showing the previously loaded list.':''}</p>}
    <fieldset disabled={waiting} className="plan-menu-list"><legend className="plan-visually-hidden">Saved {p.label} plans</legend>
     {p.loading?<p role="status">Loading plans…</p>:p.records.length===0?<p>{p.loadError?'The saved list could not be loaded.':p.writable?'No saved plans yet. Save your current work to keep it here.':'No saved plans yet.'}</p>:p.records.map(record=><label key={record.id} className="plan-menu-record" data-selected={picked===record.id}>
      <input type="radio" name={groupId} value={record.id} checked={picked===record.id} onChange={()=>setPicked(record.id)}/>
      <span><strong>{record.name}</strong><small>r{record.revision}{(nameCounts.get(record.name)??0)>1?` · ID ${record.id.slice(-8)}`:''}{record.id===p.currentId?(p.currentRevision!==undefined&&record.revision!==p.currentRevision?' · Different saved version':' · Currently open'):''}</small></span>
     </label>)}
    </fieldset>
    <button className="plan-primary" type="button" disabled={waiting||!choice} onClick={()=>{if(choice)act(()=>p.onOpen(choice.id));}}>Open selected</button>
    <div className="plan-menu-actions">
     <button type="button" disabled={waiting||!p.writable} onClick={()=>act(p.onNew)}>New {p.label}</button>
     <button type="button" disabled={waiting||!p.writable} onClick={()=>act(p.onCopy)}>Save a copy</button>
     <button type="button" disabled={waiting} onClick={()=>void p.onRefresh()}>Refresh library</button>
     {p.onReopen&&<button type="button" disabled={waiting} onClick={()=>act(p.onReopen!)}>Reopen saved version</button>}
    </div>
    {p.children&&<div className="plan-menu-extra">{p.children}</div>}
    {!p.writable&&!p.loading&&!p.loadError&&<p className="plan-menu-hint">Read only · You can open saved plans.</p>}
   </Popover.Content>
  </Popover.Portal>
 </Popover.Root>;
}
