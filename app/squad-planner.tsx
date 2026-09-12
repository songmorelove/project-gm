"use client";
import {useState} from 'react';
import type {FormationName,SquadDepth} from '@/application/contracts';
import {formations,formationNames} from '@/application/tactic-shapes';
import {SquadDepthView} from './squad-depth';

// Preview state only: slot identity and off-position assignments have no safe depth RPC representation.
export function SquadPlanner({depth,canWrite,onOpenPlayer}:{depth:SquadDepth;canWrite:boolean;onOpenPlayer:(id:string)=>void}){
 const players=[...new Map(depth.groups.flatMap(g=>g.players).map(p=>[p.playerId,p])).values()];
 const [formation,setFormation]=useState<FormationName>('4-3-3');
 const [slots,setSlots]=useState<Record<string,string[]>>({});
 const [selected,setSelected]=useState('');
 const [message,setMessage]=useState('');
 const assigned=new Set(Object.values(slots).flat());
 const pool=players.filter(p=>!assigned.has(p.playerId));
 function move(id:string,target:string,index?:number){
  if(!canWrite||!players.some(p=>p.playerId===id))return;
  if(target!=='pool'&&!formations[formation].some(s=>s.id===target))return;
  setSlots(previous=>{const next=Object.fromEntries(Object.entries(previous).map(([key,ids])=>[key,ids.filter(p=>p!==id)]));if(target!=='pool'){const list=next[target]??[];list.splice(index??list.length,0,id);next[target]=list;}return next;});
  setSelected('');setMessage('Local planner updated. Not saved.');
 }
 function change(next:FormationName){
  const compatible=new Set(formations[next].map(s=>s.id));
  setSlots(previous=>Object.fromEntries(Object.entries(previous).filter(([id])=>compatible.has(id))));
  setFormation(next);setMessage('Formation changed. Players from removed slots returned to the pool.');
 }
 function row(id:string,slot:string,index:number){
  const p=players.find(p=>p.playerId===id)!;const role=formations[formation].find(s=>s.id===slot)?.role;
  return <li key={id} draggable={canWrite} onDragStart={e=>{e.dataTransfer.setData('text/plain',id);e.dataTransfer.effectAllowed='move';}} onDragOver={e=>{if(canWrite)e.preventDefault();}} onDrop={e=>{e.preventDefault();e.stopPropagation();move(e.dataTransfer.getData('text/plain'),slot,index);}}>
   <button type="button" disabled={!canWrite} aria-pressed={selected===id} onClick={()=>setSelected(selected===id?'':id)} title="Select, then choose a position or Player Pool">{slot!=='pool'&&<b>{index+1}</b>}<span>{p.playerName}</span>{role&&role!==p.positionCode&&<small title="Outside factual position">△</small>}</button>
   <button type="button" aria-label={'Open '+p.playerName+' profile'} onClick={()=>onOpenPlayer(id)}>↗</button>
   {canWrite&&selected===id&&<select aria-label={'Move '+p.playerName} value={slot} onChange={e=>move(id,e.target.value)}><option value="pool">Pool</option>{formations[formation].map(s=><option key={s.id} value={s.id}>{s.id.toUpperCase()} · {s.role}</option>)}</select>}
   {canWrite&&selected===id&&slot!=='pool'&&<button aria-label={'Move '+p.playerName+' up'} disabled={index===0} onClick={()=>move(id,slot,index-1)}>↑</button>}
  </li>;
 }
return <section className="squad-planner"><header><h1>Squad Planner</h1><label>Formation <select aria-label="Formation" value={formation} disabled={!canWrite} onChange={e=>change(e.target.value as FormationName)}>{formationNames.map(f=><option key={f}>{f}</option>)}</select></label><span>Internal planning · local preview</span></header>
  <p className="planner-note">Formation and placements are not saved. Existing factual depth ordering is available below. {canWrite?'Drag players, or select a player and a destination.':'Read only.'}</p>
  <p className="sr-only" role="status">{message}</p>
  <div className="planner-workspace"><aside className="planner-pool" onDragOver={e=>{if(canWrite)e.preventDefault();}} onDrop={e=>{e.preventDefault();move(e.dataTransfer.getData('text/plain'),'pool');}}><h2>Player Pool <small>{pool.length}</small></h2><button disabled={!canWrite||!selected} onClick={()=>move(selected,'pool')}>Return selected player</button><ol>{pool.map((p,i)=>row(p.playerId,'pool',i))}</ol></aside>
  <div className="planner-scroll" tabIndex={0} role="region" aria-label="Formation pitch"><div className="planner-pitch">{formations[formation].map(s=><section key={s.id} className="planner-slot" style={{left:s.x+'%',top:s.y+'%'}} onDragOver={e=>{if(canWrite)e.preventDefault();}} onDrop={e=>{e.preventDefault();move(e.dataTransfer.getData('text/plain'),s.id);}} aria-label={s.id.toUpperCase()+' depth'}><h2><button disabled={!canWrite||!selected} onClick={()=>move(selected,s.id)}>{s.id.toUpperCase()} <small>{s.role}</small></button></h2><ol>{(slots[s.id]??[]).map((id,i)=>row(id,s.id,i))}</ol>{!(slots[s.id]?.length)&&<p>Unassigned</p>}</section>)}</div></div></div>
  <details className="planner-saved"><summary>Saved factual depth ordering</summary><SquadDepthView canWrite={canWrite} depth={depth} onOpenPlayer={onOpenPlayer}/></details>
 </section>;
}
