"use client";
import {useLayoutEffect,useRef,useState} from 'react';
import {Shirt} from 'lucide-react';
import {Sheet,SheetContent,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import type {FormationName,SquadPlayer,TacticPhase} from '@/application/contracts';
import {formations,formationNames} from '@/application/tactic-shapes';
import './tactic-selection-board.css';
import {tr,teamTr,personTr} from './i18n';

export const PREVIEW_BENCH_LIMIT=9;
const columns=[['picked','Picked'],['name','Player'],['positionCode','Can play'],['age','Age'],['preferredFoot','Foot'],['heightCm','Height'],['appearances','Apps'],['goals','Goals'],['assists','Assists'],['averageRating','Rating']] as const;
type SortKey=typeof columns[number][0];
type Props={squad:readonly SquadPlayer[];name:string;phase:TacticPhase;formation:FormationName;places:Record<string,string|null>;xi:string[];bench:string[];selected:string|null;disabled:boolean;status:string;error:string;onName:(s:string)=>void;onPhase:(s:TacticPhase)=>void;onFormation:(s:FormationName)=>void;onSelect:(id:string)=>void;onPlace:(id:string,slot:string)=>void;onBench:(id:string)=>void;onRemove:(id:string)=>void;onSave:()=>void;library:React.ReactNode;temporary?:boolean;benchLimit?:number};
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
   const scale=available<700?1:Math.min(1,available/800);
   board.style.zoom=String(scale);
   board.style.width=scale<1?'800px':'100%';
   const table=board.querySelector('.selection-tables');
   const pitch=board.querySelector('.selection-pitch');
   if(!table||!pitch)return;
   // The pitch keeps a real pitch's proportions (about 68 × 105 m, portrait) from its own width, and the
   // player list matches its height; when that is taller than the window, the page scrolls.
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
 const [sort,setSort]=useState<{key:SortKey;desc:boolean}>({key:'picked',desc:false});const [pickSlot,setPickSlot]=useState<string|null>(null);
 const slots=formations[p.formation];const map=new Map(p.squad.map(x=>[x.id,x]));
 const sections=[{title:tr('Starting XI'),ids:slots.map(s=>p.places[s.id]).filter((x):x is string=>!!x),count:`${p.xi.length} / 11`},{title:tr('Substitutes'),ids:p.bench,count:`${p.bench.length} / ${benchLimit}`},{title:tr('Not selected'),ids:p.squad.filter(x=>!p.xi.includes(x.id)&&!p.bench.includes(x.id)).map(x=>x.id),count:''}];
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
  <div className="selection-layout"><div className="selection-pitch" aria-label="Formation pitch"><div className="selection-markings" aria-hidden="true"><i/><b/><em/></div>{slots.map(slot=>{const player=map.get(p.places[slot.id]??'');return <button key={slot.id} className={'selection-marker'+(player?.id===p.selected?' selected':'')} style={{left:`${slot.x}%`,top:`${slot.y}%`}} title={player?.name??tr('Choose player')} aria-label={`${slot.id.toUpperCase()}: ${player?.name??tr('Choose player')}`} disabled={p.disabled} draggable={!!player&&!p.disabled} onDragStart={e=>{if(player)e.dataTransfer.setData('text/plain',player.id);}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();p.onPlace(e.dataTransfer.getData('text/plain'),slot.id);}} onClick={()=>{if(p.selected)p.onPlace(p.selected,slot.id);else setPickSlot(slot.id);}}><Shirt aria-hidden="true" className={slot.role==='GK'?'keeper':''}/><small>{slot.id.toUpperCase()}</small><strong>{player?.name??'＋'}</strong></button>;})}</div>
   <aside className="selection-tables" aria-label="Team selection"><div className="selection-table-scroll" tabIndex={0} role="region" aria-label="Player selection table"><table><caption>{tr('Starting XI')} {p.xi.length}/11 · {tr('Substitutes')} {p.bench.length}/{benchLimit} · {tr('Not selected')} {sections[2].ids.length}</caption><thead><tr>{(p.temporary?columns.slice(0,3):columns).map(([key,label])=><th scope="col" key={key} aria-sort={sort.key===key?(sort.desc?'descending':'ascending'):'none'}><button type="button" title={tr('Sort within starting players, substitutes and unselected players')} onClick={()=>setSort({key,desc:sort.key===key?!sort.desc:['appearances','goals','assists','averageRating'].includes(key)})}>{p.temporary&&key==='positionCode'?tr('Position'):tr(label)}<span aria-hidden="true">{sort.key===key?(sort.desc?' ↓':' ↑'):' ↕'}</span></button></th>)}</tr></thead>{sections.map(group=><tbody key={group.title} aria-label={group.title}>{ordered(group.ids).map(id=>{const player=map.get(id)!;const place=slots.find(s=>p.places[s.id]===id);return <tr data-player-row key={id} className={p.selected===id?'selected':''} draggable={!p.disabled} onDragStart={e=>e.dataTransfer.setData('text/plain',id)}><td><select data-role={place?.role??(p.bench.includes(id)?'bench':'none')} aria-label={`Picked ${player.name}`} disabled={p.disabled} value={place?.id??(p.bench.includes(id)?'bench':'none')} onChange={e=>assign(id,e.target.value)}><option value="none">—</option><option value="bench" disabled={p.bench.length>=benchLimit&&!p.bench.includes(id)}>{p.bench.includes(id)?`S${p.bench.indexOf(id)+1}`:tr('Substitute')}</option>{slots.map(s=><option value={s.id} key={s.id}>{s.id.toUpperCase()}</option>)}</select></td><td><button aria-pressed={p.selected===id} disabled={p.disabled} onClick={()=>p.onSelect(id)}><Shirt aria-hidden="true" className="selection-row-shirt"/><span title={player.name}>{p.temporary&&<small className="practice-shirt-number">{player.shirtNumber} · </small>}{player.name}</span></button></td><td>{player.positionCode??'—'}</td>{!p.temporary&&<><td>{age(player.dateOfBirth)}</td><td>{player.preferredFoot==='Unknown'?'—':player.preferredFoot}</td><td>{player.heightCm?`${player.heightCm} cm`:'—'}</td><td>{player.appearances??'—'}</td><td>{player.goals??'—'}</td><td>{player.assists??'—'}</td><td>{player.averageRating?.toFixed(2)??'—'}</td></>}</tr>;})}</tbody>)}</table></div></aside>
  </div></div></div>
  <Sheet open={pickSlot!==null} onOpenChange={open=>{if(!open)setPickSlot(null);}}><SheetContent className="selection-picker"><SheetTitle>Choose player · {pickSlot?.toUpperCase()}</SheetTitle><SheetDescription>{tr('Selecting an occupied position swaps or replaces its player.')}</SheetDescription>{p.squad.map(player=><button disabled={p.disabled} key={player.id} onClick={()=>{if(pickSlot)p.onPlace(player.id,pickSlot);setPickSlot(null);}}>{player.name}<small>{player.positionCode??tr('Unknown position')}</small></button>)}</SheetContent></Sheet>
 </section>;
}
