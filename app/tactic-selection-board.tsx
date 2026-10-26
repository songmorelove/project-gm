"use client";
import {useLayoutEffect,useRef,useState} from 'react';
import {Shirt} from 'lucide-react';
import {Sheet,SheetContent,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import type {FormationName,SquadPlayer,TacticPhase} from '@/application/contracts';
import {formations,formationNames} from '@/application/tactic-shapes';
import './tactic-selection-board.css';
import {tr,teamTr,personTr} from './i18n';
import type {LineupInfo} from './lineup-extras';

export const PREVIEW_BENCH_LIMIT=9;
const columns=[['picked','Picked'],['name','Player'],['positionCode','Can play'],['age','Age'],['preferredFoot','Foot'],['heightCm','Height'],['appearances','Apps'],['goals','Goals'],['assists','Assists'],['averageRating','Rating']] as const;
type SortKey=typeof columns[number][0];
type Props={/** Opens a player's profile from his name in the list (27 Oct). */onProfile?:(player:SquadPlayer)=>void;squad:readonly SquadPlayer[];name:string;phase:TacticPhase;formation:FormationName;places:Record<string,string|null>;xi:string[];bench:string[];selected:string|null;disabled:boolean;status:string;error:string;onName:(s:string)=>void;onPhase:(s:TacticPhase)=>void;onFormation:(s:FormationName)=>void;onSelect:(id:string)=>void;onPlace:(id:string,slot:string)=>void;onBench:(id:string)=>void;onRemove:(id:string)=>void;onSave:()=>void;library:React.ReactNode;info?:Record<string,LineupInfo>;positions?:Record<string,{x:number;y:number}>;onMove?:(slot:string,x:number,y:number)=>void;onResetPositions?:()=>void;temporary?:boolean;benchLimit?:number};
/** Which official position group (GK/DF/MF/FW) suits a formation slot. */
const GROUP:Record<string,string>={GK:'GK',LB:'DF',CB:'DF',RB:'DF',LWB:'DF',RWB:'DF',DM:'MF',CM:'MF',LM:'MF',RM:'MF',AM:'MF',LW:'FW',RW:'FW',ST:'FW'};
const shortName=(name:string)=>{const w=name.trim().split(/\s+/);const s=w[0]&&w[0].length>2?w[0]:w.slice(0,2).join(' ');return s.length>14?s.slice(0,13)+'…':s;};
function age(dob:string|null){if(!dob)return '—';const d=new Date(dob);if(Number.isNaN(d.getTime()))return '—';const now=new Date();return now.getFullYear()-d.getFullYear()-(now.getMonth()<d.getMonth()||(now.getMonth()===d.getMonth()&&now.getDate()<d.getDate())?1:0);}
export function TacticSelectionBoard(p:Props){
 const benchLimit=p.benchLimit??PREVIEW_BENCH_LIMIT;
 const boardRef=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const board=boardRef.current;if(!board)return;
  const measure=()=>{
   const parent=board.parentElement;
   const padding=parent?getComputedStyle(parent):null;
   const available=parent?parent.clientWidth-parseFloat(padding!.paddingLeft)-parseFloat(padding!.paddingRight):800;
   // Phones stack pitch and list at full size instead of shrinking the desktop board.
   // One-screen layout (a4-fit.css): the pitch takes the window's remaining height, keeping real proportions.
   const fit=matchMedia('(min-width: 761px) and (min-height: 480px)').matches;
   const scale=fit||available<700?1:Math.min(1,available/800);
   board.style.zoom=String(scale);
   board.style.width=scale<1?'800px':'100%';
   const table=board.querySelector('.selection-tables');
   const pitch=board.querySelector('.selection-pitch');
   if(!table||!pitch)return;
   // The pitch keeps a real pitch's proportions (about 68 × 105 m, portrait) from its own width, and the
   // player list matches its height; when that is taller than the window, the page scrolls.
   if(fit){
    // Design B: the pitch column is about a third of the page (like the approved mockup); the substitutes strip
    // sits under it and the pitch takes the rest of the window's height.
    const total=Math.max(300,Math.floor(window.innerHeight-pitch.getBoundingClientRect().top-18));
    const benchEl=board.querySelector('.selection-bench') as HTMLElement|null;
    const colW=benchEl?Math.round(Math.max(280,Math.min(board.clientWidth*0.32,total*0.95))):Math.round(total/1.42);
    board.style.setProperty('--fit-pitch-w',`${colW}px`);
    const bench=benchEl?benchEl.offsetHeight+8:0,room=Math.max(240,total-bench);
    board.style.setProperty('--field-height',`${room}px`);board.style.setProperty('--roster-height',`${total}px`);
    board.style.setProperty('--roster-row',`${Math.max(18,Math.min(30,(total-28)/Math.max(1,p.squad.length)))}px`);return;}
   const pitchWidth=pitch.getBoundingClientRect().width/scale;
   const height=Math.round(Math.min(920,Math.max(480,pitchWidth*1.42)));
   board.style.setProperty('--roster-height',`${height}px`);
   board.style.setProperty('--roster-row',`${Math.max(18,Math.min(30,(height-28)/Math.max(1,p.squad.length)))}px`);
   board.style.setProperty('--field-height',`${height}px`);
  };
  measure();const observer=new ResizeObserver(measure);observer.observe(board);
  // Keep the wheel off the page only while the board fits the window; when the page is taller, let it scroll.
  const wheel=(event:WheelEvent)=>{if(event.ctrlKey)return;if(document.documentElement.scrollHeight>window.innerHeight+4)return;if(!(event.target as HTMLElement).closest('.selection-table-scroll'))event.preventDefault();};
  board.addEventListener('wheel',wheel,{passive:false});
  window.visualViewport?.addEventListener('resize',measure);
  window.addEventListener('resize',measure);return()=>{observer.disconnect();board.removeEventListener('wheel',wheel);window.visualViewport?.removeEventListener('resize',measure);window.removeEventListener('resize',measure);};
 },[p.squad.length,p.status,p.error]);
 const [sort,setSort]=useState<{key:SortKey;desc:boolean}>({key:'picked',desc:false});const [pickSlot,setPickSlot]=useState<string|null>(null);const [over,setOver]=useState<string|null>(null);
 // Coach-dragged standing positions override the formation's default spots.
 const slots=formations[p.formation].map(s=>({...s,...p.positions?.[s.id]}));const map=new Map(p.squad.map(x=>[x.id,x]));
 const moved=Object.keys(p.positions??{}).length>0;
 const sections=[{title:tr('Starting XI'),ids:slots.map(s=>p.places[s.id]).filter((x):x is string=>!!x),count:`${p.xi.length} / 11`},{title:tr('Substitutes'),ids:p.bench,count:`${p.bench.length} / ${benchLimit}`},{title:tr('Not selected'),ids:p.squad.filter(x=>!p.xi.includes(x.id)&&!p.bench.includes(x.id)).map(x=>x.id),count:''}];
 // Pointer-based drag (mouse, pen and touch): HTML drag-and-drop does not work on phones and tablets.
 const dragRef=useRef<{id:string;x:number;y:number;moved:boolean;suppress:boolean}|null>(null);
 const [ghost,setGhost]=useState<{id:string;x:number;y:number}|null>(null);
 const dropAt=(x:number,y:number)=>{
  const hit=(document.elementFromPoint(x,y) as HTMLElement|null)?.closest('[data-drop]');if(hit)return hit.getAttribute('data-drop');
  // Table rows can be narrower than the table: fall back to the row (then section) under the pointer.
  const table=boardRef.current?.querySelector('.selection-tables table')?.getBoundingClientRect();if(!table||x<table.left||x>table.right)return null;
  const inside=(e:Element)=>{const r=e.getBoundingClientRect();return y>=r.top&&y<=r.bottom;};
  const all=[...(boardRef.current?.querySelectorAll('.selection-tables [data-drop]')??[])];
  return (all.find(e=>e.tagName==='TR'&&inside(e))??all.find(e=>inside(e)))?.getAttribute('data-drop')??null;
 };
 function consumeDrag(){const d=dragRef.current;if(d?.suppress){dragRef.current=null;return true;}return false;}
 function startDrag(id:string,e:React.PointerEvent){
  if(p.disabled||e.button!==0)return;dragRef.current={id,x:e.clientX,y:e.clientY,moved:false,suppress:false};
  const move=(ev:PointerEvent)=>{const d=dragRef.current;if(!d)return;if(!d.moved&&Math.hypot(ev.clientX-d.x,ev.clientY-d.y)>6)d.moved=true;if(!d.moved)return;ev.preventDefault();setGhost({id:d.id,x:ev.clientX,y:ev.clientY});setOver(dropAt(ev.clientX,ev.clientY));};
  const up=(ev:PointerEvent)=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);const d=dragRef.current;setGhost(null);setOver(null);if(!d)return;if(!d.moved){dragRef.current=null;return;}d.suppress=true;setTimeout(()=>{if(dragRef.current===d)dragRef.current=null;},0);
   if(ev.type==='pointercancel')return;const target=dropAt(ev.clientX,ev.clientY);
   // A player dragged from the pitch to open grass (or back onto his own spot) moves his standing position.
   const from=slots.find(s=>p.places[s.id]===d.id),pitch=boardRef.current?.querySelector('.selection-pitch')?.getBoundingClientRect();
   if(from&&p.onMove&&pitch&&(!target||target==='slot:'+from.id)&&ev.clientX>=pitch.left&&ev.clientX<=pitch.right&&ev.clientY>=pitch.top&&ev.clientY<=pitch.bottom){
    const clamp=(v:number)=>Math.round(Math.min(96,Math.max(4,v))*10)/10;p.onMove(from.id,clamp((ev.clientX-pitch.left)/pitch.width*100),clamp((ev.clientY-pitch.top)/pitch.height*100));return;}
   if(!target)return;const cut=target.indexOf(':'),kind=target.slice(0,cut),value=target.slice(cut+1);
   if(kind==='slot')p.onPlace(d.id,value);else if(kind==='row')swapOnto(d.id,value);else if(kind==='section'){if(value==='bench'){if(!p.bench.includes(d.id)&&p.bench.length<benchLimit)p.onBench(d.id);}else p.onRemove(d.id);}};
  window.addEventListener('pointermove',move,{passive:false});window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
 }
 /** Drop one player onto another's row: whoever is in the XI trades places with the other. */
 function swapOnto(dragged:string,target:string){
  if(!dragged||dragged===target)return;
  const slotOf=(id:string)=>slots.find(s=>p.places[s.id]===id)?.id;
  const targetSlot=slotOf(target),draggedSlot=slotOf(dragged);
  if(targetSlot)p.onPlace(dragged,targetSlot);
  else if(draggedSlot)p.onPlace(target,draggedSlot);
  else if(p.bench.includes(target)){if(!p.bench.includes(dragged)){p.onRemove(target);p.onBench(dragged);}}
  else if(p.bench.includes(dragged)){p.onRemove(dragged);p.onBench(target);}
 }
 function assign(id:string,value:string){if(value==='none')p.onRemove(id);else if(value==='bench')p.onBench(id);else p.onPlace(id,value);}
 function sortValue(id:string):string|number|null{const player=map.get(id)!;if(sort.key==='picked')return slots.findIndex(s=>p.places[s.id]===id)>=0?slots.findIndex(s=>p.places[s.id]===id):p.bench.includes(id)?11+p.bench.indexOf(id):100+p.squad.findIndex(s=>s.id===id);if(sort.key==='age'){const n=age(player.dateOfBirth);return typeof n==='number'?n:null;}const value=player[sort.key];return value==='Unknown'?null:value??null;}
 function ordered(ids:string[]){return [...ids].sort((a,b)=>{const av=sortValue(a),bv=sortValue(b);if(av===null)return bv===null?0:1;if(bv===null)return -1;return (typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv)))*(sort.desc?-1:1);});}
 return <section ref={boardRef} className="selection-tactics" data-temporary={p.temporary||undefined} aria-label={p.temporary?'Temporary tactics workspace':'Master tactics workspace'}><div className="selection-composition"><div className="selection-field-column">
  <header className="selection-toolbar selection-toolbar-plans">
   <h1 className="plan-visually-hidden">{tr('Line Up')}</h1>
   {!p.temporary&&<label className="selection-plan-name"><span className="plan-visually-hidden">{tr('Plan name')}</span><input aria-label="Tactic name" value={p.name} disabled={p.disabled} onChange={e=>p.onName(e.target.value)}/></label>}
   <small className="plan-save-status" role="status" data-draft={p.status.startsWith(tr('Unsaved'))}>{p.status}</small>
   {!p.temporary&&<>{p.library}<button className="plan-primary" disabled={p.disabled} onClick={p.onSave}>{tr('Save')}</button></>}
   <label className="selection-plan-formation">{tr('Formation')}<select aria-label={tr('Formation')} value={p.formation} disabled={p.disabled} onChange={e=>p.onFormation(e.target.value as FormationName)}>{formationNames.map(f=><option key={f}>{f}</option>)}</select></label>
  </header>
  {p.error&&<p role="alert">{p.error}</p>}
  <div className="selection-layout"><div className="selection-pitch-col"><div className="selection-pitch" aria-label="Formation pitch" data-moved={moved||undefined}><div className="selection-markings" aria-hidden="true"><i/><b/><em/></div>{p.temporary&&moved&&<button type="button" className="selection-reset-positions" onClick={p.onResetPositions} title={tr('Players stand where you dragged them. Reset to the formation spots.')}>{tr('Reset positions')}</button>}{slots.map(slot=>{const player=map.get(p.places[slot.id]??'');return <button key={slot.id} className={'selection-marker'+(player?.id===p.selected?' selected':'')+(over==='slot:'+slot.id?' drop-target':'')+(player?'':' empty')} style={{left:`${slot.x}%`,top:`${slot.y}%`}} title={player?.name??tr('Choose player')} aria-label={`${slot.id.toUpperCase()}: ${player?.name??tr('Choose player')}`} disabled={p.disabled} data-drop={'slot:'+slot.id} data-drag={player&&!p.disabled?'':undefined} onPointerDown={e=>{if(player)startDrag(player.id,e);}} onClick={()=>{if(consumeDrag())return;if(p.selected)p.onPlace(p.selected,slot.id);else setPickSlot(slot.id);}}><span className="selection-shirt"><Shirt aria-hidden="true" className={slot.role==='GK'?'keeper':''}/>{player?.shirtNumber!=null&&<b aria-hidden="true">{player.shirtNumber}</b>}</span><small>{slot.id.toUpperCase()}</small><strong title={player?.name}>{player?shortName(player.name):'＋'}</strong></button>;})}</div>{p.temporary&&<div className={'selection-bench'+(over==='section:bench'?' drop-target':'')} data-drop="section:bench" aria-label={tr('Substitutes')}><p><b>{tr('Substitutes')} {p.bench.length}/{benchLimit}</b><span>{tr('Drag onto the pitch to swap in')}</span></p><div>{p.bench.map(id=>{const b=map.get(id);return b?<button key={id} type="button" className={p.selected===id?'selected':undefined} data-drop={'row:'+id} onPointerDown={e=>startDrag(id,e)} onClick={()=>{if(consumeDrag())return;p.onSelect(id);}} title={b.name}><b>{b.shirtNumber??''}</b>{shortName(b.name)}</button>:null;})}{p.bench.length===0&&<em>{tr('Drop a player here to make them a substitute')}</em>}</div></div>}</div>
   <aside className="selection-tables" aria-label="Team selection"><div className="selection-table-scroll" tabIndex={0} role="region" aria-label="Player selection table"><table onPointerDown={e=>{const t=e.target as HTMLElement;if(t.closest('select,th'))return;if(e.pointerType!=='mouse'&&!t.closest('.selection-row-shirt'))return;
    // Rows can be narrower than the table, so pick the row by height.
    const row=[...e.currentTarget.querySelectorAll('tr[data-drop]')].find(r=>{const b=r.getBoundingClientRect();return e.clientY>=b.top&&e.clientY<=b.bottom;});const key=row?.getAttribute('data-drop');if(key)startDrag(key.slice(4),e);}}><caption>{tr('Starting XI')} {p.xi.length}/11 · {tr('Substitutes')} {p.bench.length}/{benchLimit} · {tr('Not selected')} {sections[2].ids.length}{p.info&&<CardSummary info={p.info}/>}</caption><thead><tr>{p.temporary&&<th scope="col" className="sel-no">#</th>}{(p.temporary?[columns[1],columns[2],columns[0]]:columns).map(([key,label])=><th scope="col" key={key} aria-sort={sort.key===key?(sort.desc?'descending':'ascending'):'none'}><button type="button" title={tr('Sort within starting players, substitutes and unselected players')} onClick={()=>setSort({key,desc:sort.key===key?!sort.desc:['appearances','goals','assists','averageRating'].includes(key)})}>{p.temporary&&key==='positionCode'?tr('Position'):p.temporary&&key==='picked'?tr('Status'):tr(label)}<span aria-hidden="true">{sort.key===key?(sort.desc?' ↓':' ↑'):' ↕'}</span></button></th>)}{p.temporary&&p.info&&<><th scope="col" className="sel-last">{tr('Last {n}',{n:5})}</th><th scope="col" className="sel-num">{tr('Apps')}</th><th scope="col" className="sel-num">{tr('Min')}</th><th scope="col" className="sel-num">{tr('Goals')}</th><th scope="col" className="sel-num">{tr('YC')}</th></>}</tr></thead>{sections.map((group,gi)=><tbody key={group.title} aria-label={group.title} data-drop={gi>0?'section:'+(gi===1?'bench':'none'):undefined} className={over==='section:'+(gi===1?'bench':'none')&&gi>0?'drop-target':undefined}>{p.temporary&&<tr className="selection-group"><th colSpan={4+(p.info?5:0)} scope="rowgroup">{group.title}<small>{group.count||group.ids.length}</small></th></tr>}{group.ids.length===0&&gi>0&&<tr className="drop-hint"><td colSpan={(p.temporary?4+(p.info?5:0):columns.length)}>{gi===1?tr('Drop a player here to make them a substitute'):tr('Drop a player here to leave them out')}</td></tr>}{ordered(group.ids).map(id=>{const player=map.get(id)!;const place=slots.find(s=>p.places[s.id]===id);return <tr data-player-row key={id} className={(p.selected===id?'selected':'')+(over==='row:'+id?' drop-target':'')} data-drop={'row:'+id}>{p.temporary?<><td className="sel-no">{player.shirtNumber??'—'}</td><td><button aria-pressed={p.selected===id} disabled={p.disabled} onClick={()=>{if(consumeDrag())return;p.onSelect(id);}}><Shirt aria-hidden="true" className="selection-row-shirt"/>{p.onProfile?<span className="sel-name-link" role="link" title={tr('Open profile')} onClick={e=>{e.stopPropagation();p.onProfile!(player)}}>{player.name}</span>:<span title={player.name}>{player.name}</span>}{p.info?.[id]?.card&&<CardChip card={p.info[id].card!}/>}</button></td><td><span className="sel-pos" data-group={player.positionCode??undefined}>{player.positionCode??'—'}</span></td><td className="sel-status"><select data-role={place?.role??(p.bench.includes(id)?'bench':'none')} aria-label={`Picked ${player.name}`} disabled={p.disabled} value={place?.id??(p.bench.includes(id)?'bench':'none')} onChange={e=>assign(id,e.target.value)}><option value="none">—</option><option value="bench" disabled={p.bench.length>=benchLimit&&!p.bench.includes(id)}>{p.bench.includes(id)?`S${p.bench.indexOf(id)+1}`:tr('Substitute')}</option>{slots.map(s=><option value={s.id} key={s.id}>{s.id.toUpperCase()}</option>)}</select></td></>:<><td><select data-role={place?.role??(p.bench.includes(id)?'bench':'none')} aria-label={`Picked ${player.name}`} disabled={p.disabled} value={place?.id??(p.bench.includes(id)?'bench':'none')} onChange={e=>assign(id,e.target.value)}><option value="none">—</option><option value="bench" disabled={p.bench.length>=benchLimit&&!p.bench.includes(id)}>{p.bench.includes(id)?`S${p.bench.indexOf(id)+1}`:tr('Substitute')}</option>{slots.map(s=><option value={s.id} key={s.id}>{s.id.toUpperCase()}</option>)}</select></td><td><button aria-pressed={p.selected===id} disabled={p.disabled} onClick={()=>{if(consumeDrag())return;p.onSelect(id);}}><Shirt aria-hidden="true" className="selection-row-shirt"/><span title={player.name}>{p.temporary&&<small className="practice-shirt-number">{player.shirtNumber} · </small>}{p.onProfile?<span className="sel-name-link" role="link" title={tr('Open profile')} onClick={e=>{e.stopPropagation();p.onProfile!(player)}}>{player.name}</span>:player.name}</span></button></td><td><span className="sel-pos" data-group={player.positionCode??undefined}>{player.positionCode??'—'}</span></td></>}{p.temporary&&p.info&&(()=>{const i=p.info[id];const n=(v:number|null|undefined)=><td className="sel-num" data-zero={v===0||undefined}>{v??'—'}</td>;return <><td className="sel-last"><span className="sel-dots" aria-label={i?.roles.join(', ')}>{(i?.roles??[]).map((r,k)=><i key={k} data-role={r}/>)}</span></td>{n(i?.appearances)}{n(i?.minutes)}{n(i?.goals)}{n(i?.yellowCards)}</>;})()}{!p.temporary&&<><td>{age(player.dateOfBirth)}</td><td>{player.preferredFoot==='Unknown'?'—':player.preferredFoot}</td><td>{player.heightCm?`${player.heightCm} cm`:'—'}</td><td>{player.appearances??'—'}</td><td>{player.goals??'—'}</td><td>{player.assists??'—'}</td><td>{player.averageRating?.toFixed(2)??'—'}</td></>}</tr>;})}</tbody>)}</table></div></aside>
  </div></div></div>
  <Sheet open={pickSlot!==null} onOpenChange={open=>{if(!open)setPickSlot(null);}}><SheetContent className="selection-picker"><SheetTitle>{tr('Choose player')} · {pickSlot?.toUpperCase()}</SheetTitle><SheetDescription>{tr('Selecting an occupied position swaps or replaces its player.')}</SheetDescription>{(()=>{const role=slots.find(s=>s.id===pickSlot)?.role??'',want=GROUP[role];const status=(id:string)=>{const at=slots.find(s=>p.places[s.id]===id);return at?at.id.toUpperCase():p.bench.includes(id)?`S${p.bench.indexOf(id)+1}`:'';};
     const fits=p.squad.filter(x=>want&&x.positionCode===want),rest=p.squad.filter(x=>!fits.includes(x));
     const row=(player:SquadPlayer)=><button disabled={p.disabled} key={player.id} className={p.places[pickSlot??'']===player.id?'current':undefined} onClick={()=>{if(pickSlot)p.onPlace(player.id,pickSlot);setPickSlot(null);}}><span className="picker-number">{player.shirtNumber??'—'}</span><span className="picker-name">{player.name}<small>{player.positionCode??tr('Unknown position')}{player.appearances!=null?` · ${tr('{n} apps',{n:player.appearances})}`:''}</small></span>{status(player.id)&&<em>{status(player.id)}</em>}</button>;
     return <>{fits.length>0&&<h3 className="picker-group">{tr('Suits {role}',{role})}</h3>}{fits.map(row)}{rest.length>0&&<h3 className="picker-group">{fits.length?tr('Other players'):tr('All players')}</h3>}{rest.map(row)}{pickSlot&&p.places[pickSlot]&&<button className="picker-remove" disabled={p.disabled} onClick={()=>{const id=p.places[pickSlot!];if(id)p.onRemove(id);setPickSlot(null);}}>{tr('Leave this position empty')}</button>}</>;})()}</SheetContent></Sheet>
 {ghost&&(()=>{const g=map.get(ghost.id);return g?<div className="selection-ghost" style={{left:ghost.x,top:ghost.y}} aria-hidden="true"><span>{g.shirtNumber??''}</span>{shortName(g.name)}</div>:null;})()}
 </section>;
}

/** Card watch for the next league match: suspended, or one yellow card from a ban. */
function CardChip({card}:{card:NonNullable<LineupInfo['card']>}){
 const title=card.state==='suspended'?(card.reason==='red'?tr('Sent off on {date} · misses the next league match (at least)',{date:card.cardDate??'—'}):tr('{n} yellow cards · misses {m} league match(es)',{n:card.yellows,m:card.matchesLeft})):tr('{n} yellow cards · one more = suspended',{n:card.yellows});
 return <em className="sel-card" data-state={card.state} title={title} aria-label={title}>{card.state==='suspended'?<>{tr('Suspended')}{card.matchesLeft>1?` ×${card.matchesLeft}`:''}</>:<><i aria-hidden="true"/>{card.yellows}</>}</em>;
}
function CardSummary({info}:{info:Record<string,LineupInfo>}){
 const all=Object.values(info).map(i=>i.card).filter(Boolean) as NonNullable<LineupInfo['card']>[];
 const out=all.filter(c=>c.state==='suspended').length,risk=all.filter(c=>c.state==='risk').length;
 return <span className="sel-card-summary" title={tr('Next match · counted from official match reports of its competition · card rules not yet confirmed for 2026/27')}> · {tr('Suspended')} {out} · {tr('One card from a ban')} {risk}</span>;
}
