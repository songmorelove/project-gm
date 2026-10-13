import type {FormationName,Tactic,TacticPhase} from './contracts';
import {formations,tacticalPhases} from './tactic-shapes';
import {linkedSlots} from './linked-shapes';

export type PracticeAction =
 | {type:'place';player:string;slot:string;phase:TacticPhase}
 | {type:'bench'|'remove';player:string}
 | {type:'formation';formation:FormationName;phase:TacticPhase};

/** Only changes an in-memory experimental arrangement; no public facts or IDs are persisted. */
export function editPracticeLineup(current:Tactic,action:PracticeAction,players:readonly string[],benchLimit:number):Tactic {
 if(action.type!=='formation'&&!players.includes(action.player))return current;
 const next=structuredClone(current);
 const remove=(id:string)=>{
  next.xiPlayerIds=next.xiPlayerIds.filter(value=>value!==id);
  next.benchPlayerIds=next.benchPlayerIds.filter(value=>value!==id);
  for(const {id:phase} of tacticalPhases)for(const slot of Object.keys(next.placements[phase]))if(next.placements[phase][slot]===id)next.placements[phase][slot]=null;
 };
 if(action.type==='remove'||action.type==='bench'){
  if(action.type==='bench'&&!next.benchPlayerIds.includes(action.player)&&next.benchPlayerIds.length>=benchLimit)return current;
  remove(action.player);
  if(action.type==='bench')next.benchPlayerIds.push(action.player);
  return next;
 }
 if(action.type==='formation'){
  if(!formations[action.formation])return current;
  const old=next.phaseFormations[action.phase],links=linkedSlots(old,action.formation);
  const places:Record<string,string|null>=Object.fromEntries(formations[action.formation].map(slot=>[slot.id,null]));
  for(const slot of formations[old])places[links[slot.id]]=next.placements[action.phase][slot.id]??null;
  next.phaseFormations[action.phase]=action.formation;
  next.placements[action.phase]=places;
  if(action.phase==='formation')next.baseFormation=action.formation;
  return next;
 }
 if(action.type!=='place')return current;
 const places=next.placements[action.phase],shape=next.phaseFormations[action.phase];
 if(!formations[shape].some(slot=>slot.id===action.slot))return current;
 const oldSlot=Object.keys(places).find(slot=>places[slot]===action.player),occupant=places[action.slot];
 if(occupant===action.player)return current;
 if(oldSlot){places[oldSlot]=occupant;places[action.slot]=action.player;return next;}
 if(occupant){
  next.xiPlayerIds=next.xiPlayerIds.map(id=>id===occupant?action.player:id);
  next.benchPlayerIds=next.benchPlayerIds.map(id=>id===action.player?occupant:id);
  for(const {id:phase} of tacticalPhases)for(const slot of Object.keys(next.placements[phase]))if(next.placements[phase][slot]===occupant)next.placements[phase][slot]=action.player;
 }else{
  if(next.xiPlayerIds.length>=11)return current;
  next.xiPlayerIds.push(action.player);
  next.benchPlayerIds=next.benchPlayerIds.filter(id=>id!==action.player);
  for(const {id:phase} of tacticalPhases){
   const preferred=linkedSlots(shape,next.phaseFormations[phase])[action.slot];
   const slot=!next.placements[phase][preferred]?preferred:Object.keys(next.placements[phase]).find(key=>!next.placements[phase][key]);
   if(slot)next.placements[phase][slot]=action.player;
  }
 }
 return next;
}
