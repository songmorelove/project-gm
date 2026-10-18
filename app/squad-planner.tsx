"use client";
import {useState, useEffect, useRef, type DragEvent} from 'react';
import type {FormationName,SquadDepth} from '@/application/contracts';
import {formations,formationNames} from '@/application/tactic-shapes';
import {Sheet,SheetContent,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import {useCoachingLibrary,CoachingLibraryControls} from './coaching-library';
import type {PlannerDocument} from '@/application/coaching-documents';
import './squad-planner.css';
import './planner-approved.css';
import './planner-refresh.css';

// Presentation bands only. The shared formation catalogue and tactical data stay unchanged.
const bandsKnown:Partial<Record<FormationName,string[][]>>={
 '4-3-3':[['lw','st','rw'],['lcm','dm','rcm'],['lb','lcb','rcb','rb'],['gk']],
 '4-2-3-1':[['st'],['lam','am','ram'],['ldm','rdm'],['lb','lcb','rcb','rb'],['gk']],
 '4-4-2':[['lst','rst'],['lm','lcm','rcm','rm'],['lb','lcb','rcb','rb'],['gk']],
 '3-4-3':[['lw','st','rw'],['lm','lcm','rcm','rm'],['lcb','cb','rcb'],['gk']],
 '3-5-2':[['lst','rst'],['lwb','lcm','dm','rcm','rwb'],['lcb','cb','rcb'],['gk']],
 '4-1-4-1':[['st'],['lm','lcm','rcm','rm'],['dm'],['lb','lcb','rcb','rb'],['gk']],
};
// Other shapes: rows of slots from the attack back to the goalkeeper, grouped by depth on the pitch.
const bandsFor=(f:FormationName):string[][]=>bandsKnown[f]??Object.values(formations[f].reduce<Record<number,string[]>>((rows,slot)=>{const key=Math.round(slot.y/8);(rows[key]??=[]).push(slot.id);return rows;},{}));
const bands=new Proxy({} as Record<FormationName,string[][]>,{get:(_,k)=>bandsFor(k as FormationName)});
type PlayerContext={age:number|null;preferredFoot:string;appearances?:number|null;goals?:number|null;assists?:number|null};
type DropTarget={slot:string;before:string|null};
const rankName=(i:number)=>i===0?'First choice':i===1?'Backup':i===2?'Cover':'Further cover';
const category=(position:string|null)=>position==='GK'?'GK':['CB','LB','RB','LWB','RWB'].includes(position??'')?'DEF':['DM','CM','AM','LM','RM'].includes(position??'')?'MID':['ST','CF','LW','RW'].includes(position??'')?'ATT':'Unknown';

// Internal formation depth plans are separate from factual player positions.
export function SquadPlanner({depth,canWrite:permitted,onOpenPlayer,playerContext={}}:{depth:SquadDepth;canWrite:boolean;onOpenPlayer:(id:string)=>void;playerContext?:Record<string,PlayerContext>}){
 const workspaceRef=useRef<HTMLElement>(null);
 const zoomViewport=useRef<HTMLDivElement>(null);
 const [zoom,setZoom]=useState(1);
 const [autoFit,setAutoFit]=useState(true);
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 useEffect(()=>{
  const node=zoomViewport.current,board=workspaceRef.current;if(!node||!board)return;
  let frame=0;
  const fit=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
   const height=Math.max(120,(window.visualViewport?.height??window.innerHeight)-node.getBoundingClientRect().top-12);
   node.style.height=height+'px';
   if(autoFit)setZoom(Math.min(1,node.clientWidth/1120,height/board.offsetHeight));
  });};
  const wheel=(event:WheelEvent)=>{if(event.ctrlKey)return;const target=event.target as HTMLElement;if(!target.closest('.planner-pool-scroll'))event.preventDefault();};
  const observer=new ResizeObserver(fit);observer.observe(node);observer.observe(board);
  window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);
  node.addEventListener('wheel',wheel,{passive:false});fit();
  return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('resize',fit);window.visualViewport?.removeEventListener('resize',fit);node.removeEventListener('wheel',wheel);};
 },[autoFit]);
 const poolTriggerRef=useRef<HTMLButtonElement>(null);
 const [formation,setFormation]=useState<FormationName>('4-3-3');
 const [mode,setMode]=useState<'wide'|'narrow'|'mobile'>('mobile');
 const [poolOpen,setPoolOpen]=useState(false);
 const [pickingSlot,setPickingSlot]=useState<string|null>(null);
 const [pickSearch,setPickSearch]=useState('');
 // CSS owns the breakpoints. Observe only to mount one board/pool representation,
 // never a duplicate planner state or eleven hidden copies of mobile detail.
 useEffect(()=>{const node=workspaceRef.current;if(!node)return;const read=()=>{const next=getComputedStyle(node).getPropertyValue('--planner-mode').trim();setMode(next==='wide'?'wide':next==='narrow'?'narrow':'mobile');};const observer=new ResizeObserver(read);observer.observe(node);window.addEventListener('resize',read);return()=>{observer.disconnect();window.removeEventListener('resize',read);};},[]);
 const players=[...new Map(depth.groups.flatMap(g=>g.players).map(p=>[p.playerId,p])).values()];
 const [slots,setSlots]=useState<Record<string,string[]>>({});
 const [planName,setPlanName]=useState('First team depth');
 const library=useCoachingLibrary<PlannerDocument>('planner',{name:planName,formation,slots},p=>{setPlanName(p.name);setFormation(p.formation);setSlots(p.slots);setSelected('');setExpanded({});});
 const canWrite=permitted&&!library.blocked;
 const [selected,setSelected]=useState('');
 const [mobileSlot,setMobileSlot]=useState('st');
 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('ALL');
 const [dragging,setDragging]=useState('');
 const [drop,setDrop]=useState<DropTarget|null>(null);
 const [message,setMessage]=useState('');
 const assigned=new Set(Object.values(slots).flat());
 const pool=players;
 const visible=pool.filter(p=>(filter==='ALL'||category(p.positionCode)===filter)&&p.playerName.toLocaleLowerCase().includes(search.toLocaleLowerCase().trim()));
 const selectedPlayer=players.find(p=>p.playerId===selected);
 function move(id:string,target:string,index?:number){
  if(!canWrite||!players.some(p=>p.playerId===id))return;
  if(target!=='pool'&&!formations[formation].some(s=>s.id===target))return;
  setSlots(previous=>{const next={...previous};if(target==='pool'){for(const key of Object.keys(next))next[key]=next[key].filter(p=>p!==id);}else{const list=(next[target]??[]).filter(p=>p!==id);list.splice(index??list.length,0,id);next[target]=list;}return next;});
  setSelected('');setDragging('');setDrop(null);
  if(target!=='pool')setMobileSlot(target);
  setMessage('Depth order updated. Save plan to keep these changes in club storage.');
 }
 function change(next:FormationName){
  const compatible=new Set(formations[next].map(s=>s.id));
  // Exact slot identity is the only unambiguous mapping; never guess left/right ST.
  setSlots(previous=>Object.fromEntries(Object.entries(previous).filter(([id])=>compatible.has(id))));
  setFormation(next);setMobileSlot(compatible.has(mobileSlot)?mobileSlot:formations[next][0].id);setDrop(null);setDragging('');
  setMessage('Formation changed. Players from removed positions returned to Available Players.');
 }
 function hover(e:DragEvent,slot:string,before:string|null){
  if(!canWrite||!dragging)return;
  e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='move';
  if(before!==dragging)setDrop({slot,before});
 }
 function finish(e:DragEvent,slot:string){
  e.preventDefault();e.stopPropagation();
  const id=e.dataTransfer.getData('text/plain');
  const ids=(slots[slot]??[]).filter(p=>p!==id);
  const before=drop?.slot===slot?drop.before:null;
  move(id,slot,before&&ids.includes(before)?ids.indexOf(before):undefined);
 }
 function row(id:string,slot:string,index:number){
  const p=players.find(p=>p.playerId===id);
  if(!p)return <li key={id}>Player no longer in current squad: {id}{canWrite&&<button onClick={()=>setSlots(prev=>({...prev,[slot]:(prev[slot]??[]).filter(pid=>pid!==id)}))}>Remove from plan</button>}</li>;
  const role=formations[formation].find(s=>s.id===slot)?.role;
  const context=playerContext[id];
  const foot=context?.preferredFoot==='Right'?'R':context?.preferredFoot==='Left'?'L':context?.preferredFoot==='Both'?'B':'—';
  const off=role&&p.positionCode&&role!==p.positionCode;
  const info=(p.positionCode??'Unknown position')+' · Age '+(context?.age??'Unknown')+(context?.preferredFoot&&context.preferredFoot!=='Unknown'?' · '+context.preferredFoot+' foot':'');
  return <li key={id} className={'planner-player'+(selected===id?' is-selected':'')+(dragging===id?' is-dragging':'')+(drop?.slot===slot&&drop.before===id?' insert-before':'')} data-player={id} draggable={canWrite}
   onDragStart={e=>{e.dataTransfer.setData('text/plain',id);e.dataTransfer.effectAllowed='move';setDragging(id);setSelected('');}}
   onDragEnd={()=>{setDragging('');setDrop(null);}}
   onDragOver={e=>{const rect=e.currentTarget.getBoundingClientRect();const list=slot==='pool'?visible.map(p=>p.playerId):(slots[slot]??[]);hover(e,slot,e.clientY<rect.top+rect.height/2?id:list[index+1]??null);}}
   onDrop={e=>finish(e,slot)}>
   <button type="button" className="planner-select" disabled={!canWrite} aria-label={'Select '+p.playerName} aria-pressed={selected===id} onClick={()=>{setSelected(selected===id?'':id);if(slot==='pool')setPoolOpen(false);}} title={p.playerName+' — '+info}>
    {slot==='pool'?<span className="planner-handle" aria-hidden="true">⠿</span>:<b className="planner-rank" title={rankName(index)}>{index+1}</b>}
    <span className="planner-avatar" aria-hidden="true">{p.playerName.split(/\s+/).slice(0,2).map(n=>n[0]).join('')}</span>
    <span className="planner-player-text"><strong>{p.playerName}</strong>{slot!=='pool'?<small>Age {context?.age??'—'} · {foot}<span className="sr-only"> · {rankName(index)}</span></small>:<small className="planner-pool-mobile-meta">{p.positionCode??'Unknown position'} · Age {context?.age??'—'} · {foot}{assigned.has(id)&&<b> · {Object.entries(slots).filter(([,ids])=>ids.includes(id)).map(([key])=>key.toUpperCase()).join(', ')}</b>}</small>}</span>
   </button>
   {slot==='pool'&&<span className="planner-player-facts"><span title="Factual position">{p.positionCode??'—'}</span><span title="Age">{context?.age??'—'}</span><span title="Preferred foot">{foot}</span><span title="Appearances"><i>Apps </i>{context?.appearances??'—'}</span><span title="Goals"><i>G </i>{context?.goals??'—'}</span><span title="Assists"><i>A </i>{context?.assists??'—'}</span></span>}
   {off&&<span className="planner-off" title="Off-position planning; factual position unchanged" aria-label="Off-position">△</span>}
   {role&&!p.positionCode&&<span className="planner-off" title="Factual position Unknown" aria-label="Unknown factual position">?</span>}
   {slot!=='pool'&&canWrite&&<button className="planner-remove" aria-label={'Remove '+p.playerName+' from '+slot.toUpperCase()} onClick={()=>setSlots(prev=>({...prev,[slot]:(prev[slot]??[]).filter(pid=>pid!==id)}))}>×</button>}
   <button type="button" className="planner-profile" aria-label={'Open '+p.playerName+' profile'} onClick={()=>{if(!dragging){setPoolOpen(false);onOpenPlayer(id);}}}>↗</button>
  </li>;
 }
 function card(id:string){
  const s=formations[formation].find(s=>s.id===id)!;
  const ids=slots[id]??[];
  return <section key={id} className={'planner-slot'+(mobileSlot===id?' mobile-active':'')+(drop?.slot===id?' is-target':'')} aria-label={id.toUpperCase()+' depth'} onDragOver={e=>hover(e,id,null)} onDrop={e=>finish(e,id)}>
   <h2><button disabled={!canWrite} onClick={()=>{if(selected)move(selected,id);else{setPickSearch('');setPickingSlot(id);}}} aria-label={(selected?'Assign selected player to ':'Choose player for ')+id.toUpperCase()}>{id.toUpperCase()}<small>{ids.length} {ids.length===1?'player':'players'}</small></button></h2>
   <ol className={drop?.slot===id&&drop.before===null?'insert-end':''}>{(expanded[id]?ids:ids.slice(0,3)).map((p,i)=>row(p,id,i))}</ol>
   {ids.length>3&&<button className="planner-more" onClick={()=>setExpanded(prev=>({...prev,[id]:!prev[id]}))}>{expanded[id]?'Show top 3':`View all ${ids.length} players`}</button>}
   {!ids.length&&<p className="planner-vacancy">No first choice</p>}
   {ids.length===1&&<p className="planner-vacancy">No backup</p>}
   {canWrite&&<button className="planner-choose" onClick={()=>{setPickSearch('');setPickingSlot(id);}}>+ Add player<span className="sr-only"> to {id.toUpperCase()}</span></button>}
   <span className="sr-only">{s.role} staff depth order, not a lineup or player rating.</span>
  </section>;
 }
 const poolView=(   <aside className={'planner-pool'+(drop?.slot==='pool'?' is-target':'')} aria-label="Available Players" onDragOver={e=>hover(e,'pool',null)} onDrop={e=>finish(e,'pool')}>
    <h2>Squad <small>{pool.length}</small></h2>
    <input type="search" aria-label="Search Players" placeholder="Search Players" value={search} onChange={e=>setSearch(e.target.value)}/>
    <div className="planner-filters" role="group" aria-label="Filter available positions">{['ALL','GK','DEF','MID','ATT'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div>
    <div className="planner-pool-scroll" tabIndex={0} role="region" aria-label="Available player list"><div className="planner-pool-columns" aria-hidden="true"><span>Player</span><span>Pos</span><span>Age</span><span>Foot</span><span>Apps</span><span>G</span><span>A</span><span/></div><ol>{visible.map((p,i)=>row(p.playerId,'pool',i))}</ol>{!visible.length&&<p className="planner-empty">{pool.length?'No players match these filters.':'All players assigned.'}</p>}</div>
    <p className="planner-stat-note">Season squad context · — means unavailable</p>
    <footer>{assigned.size} in plan · {players.length-assigned.size} not planned · {players.length} total</footer>
   </aside>);
 return <div className="planner-zoom-viewport" ref={zoomViewport}><section ref={workspaceRef} data-planner-mode={mode} className="squad-planner planner-depth-v2 planner-approved planner-refresh" style={{zoom}}>
  <header><h1>Squad Planner</h1><label>Formation <select aria-label="Formation" value={formation} disabled={!canWrite} onChange={e=>change(e.target.value as FormationName)}>{formationNames.map(f=><option key={f}>{f}</option>)}</select></label>
   {canWrite&&assigned.size>0&&<button title="Clear this local plan" onClick={()=>{if(window.confirm('Clear this local plan and return all players to Available Players?')){setSlots({});setSelected('');setMessage('Local plan cleared.');}}}>Reset</button>}
   {mode!=='wide'&&<button ref={poolTriggerRef} type="button" onClick={()=>setPoolOpen(true)} aria-haspopup="dialog">Players ({pool.length})</button>}
   <input className="planner-plan-name" aria-label="Planner name" maxLength={120} value={planName} disabled={!canWrite} onChange={e=>setPlanName(e.target.value)}/>
   <CoachingLibraryControls library={library} label="plan" onNew={()=>library.fresh({name:'New depth plan',formation:'4-3-3',slots:{}})}/>
   <div className="planner-zoom" role="group" aria-label="Planner zoom"><button aria-label="Zoom out planner" onClick={()=>{setAutoFit(false);setZoom(z=>Math.max(.2,z-.1));}}>−</button><button aria-label="Reset planner zoom" onClick={()=>{setAutoFit(false);setZoom(1);}}>{Math.round(zoom*100)}%</button><button aria-label="Zoom in planner" onClick={()=>{setAutoFit(false);setZoom(z=>Math.min(1.5,z+.1));}}>+</button><button aria-pressed={autoFit} onClick={()=>setAutoFit(true)}>Fit</button></div>
  </header>
  <div className="planner-summary"><span><b>{formations[formation].filter(s=>!(slots[s.id]?.length)).length}</b> positions empty</span><span><b>{formations[formation].filter(s=>slots[s.id]?.length===1).length}</b> without backup</span><span>1 First choice · 2 Backup · 3 Cover</span><small>Players can cover multiple positions</small></div>
  <p className="sr-only" role="status">{message}</p>
  {selectedPlayer&&<div className="planner-move" role="group" aria-label="Move selected player"><strong>{selectedPlayer.playerName}</strong>
   <label>Add to position <select aria-label={'Move '+selectedPlayer.playerName} value="" onChange={e=>move(selected,e.target.value)}><option value="" disabled>Choose destination</option><option value="pool">Remove from all positions</option>{formations[formation].map(s=><option key={s.id} value={s.id}>{s.id.toUpperCase()}</option>)}</select></label>
   {Object.entries(slots).filter(([,ids])=>ids.includes(selected)).map(([slot,ids])=><label key={slot}>{slot.toUpperCase()} rank <select aria-label={'Rank '+selectedPlayer.playerName+' at '+slot.toUpperCase()} value={ids.indexOf(selected)} onChange={e=>move(selected,slot,Number(e.target.value))}>{ids.map((_,i)=><option key={i} value={i}>{i+1} · {rankName(i)}</option>)}</select></label>)}
   {assigned.has(selected)&&<button onClick={()=>move(selected,'pool')}>Remove from plan</button>}
   <button onClick={()=>setSelected('')}>Cancel selection</button></div>}
  <Sheet open={pickingSlot!==null} onOpenChange={open=>{if(!open)setPickingSlot(null);}}><SheetContent className={"planner-picker"+(mode==='mobile'?' planner-picker-phone':'')} side={mode==='mobile'?'bottom':'right'}><SheetTitle>Add player to {pickingSlot?.toUpperCase()}</SheetTitle><SheetDescription>Choose an available player. This changes your local plan only; recorded positions stay unchanged.</SheetDescription><input type="search" aria-label="Find player for position" placeholder="Search name or position…" value={pickSearch} onChange={e=>setPickSearch(e.target.value)}/><ul>{pool.filter(p=>(p.playerName+' '+(p.positionCode??'Unknown')).toLocaleLowerCase().includes(pickSearch.trim().toLocaleLowerCase())).map(p=><li key={p.playerId}><button disabled={!canWrite} onClick={()=>{if(pickingSlot){move(p.playerId,pickingSlot);setPickingSlot(null);}}}><span><strong>{p.playerName}</strong><small>{p.positionName} · Age {playerContext[p.playerId]?.age??'Unknown'}</small></span><span>{p.positionCode??'—'} <span aria-hidden="true">＋</span></span></button></li>)}</ul>{!pool.length&&<p>All players are assigned. Select an assigned player to move them to another position.</p>}{pool.length>0&&!pool.some(p=>(p.playerName+' '+(p.positionCode??'Unknown')).toLocaleLowerCase().includes(pickSearch.trim().toLocaleLowerCase()))&&<p>No players match your search.</p>}</SheetContent></Sheet>
  <div className="planner-workspace">
   <div className="planner-pitch-area"><label className="planner-mobile-position">Position <select aria-label="View position depth" value={mobileSlot} onChange={e=>setMobileSlot(e.target.value)}>{formations[formation].map(s=><option key={s.id} value={s.id}>{s.id.toUpperCase()} · {(slots[s.id]??[]).length} players</option>)}</select></label>
    <div className="planner-pitch" role="region" aria-label="Formation pitch"><div className="planner-field-markings" aria-hidden="true"><i/></div>{bands[formation].map((line,i)=><div className="planner-band" key={i}>{line.map(card)}</div>)}</div>
   </div>
   {mode==='wide'?poolView:<Sheet open={poolOpen} onOpenChange={setPoolOpen}><SheetContent className="planner-depth-v2 planner-approved planner-drawer" side="right" onCloseAutoFocus={event=>{event.preventDefault();const destination=workspaceRef.current?.querySelector<HTMLSelectElement>('.planner-move select');(destination??poolTriggerRef.current)?.focus();}}><SheetTitle>Available Players <span>{pool.length}</span></SheetTitle><SheetDescription>Select a player, then choose a pitch position.</SheetDescription>{poolView}</SheetContent></Sheet>}
  </div>
 </section></div>;
}
