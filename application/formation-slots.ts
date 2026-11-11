// Where players stand on a line-up graphic read from a highlight video (data/formations). No imports, so the pages and
// the tests can use it on its own (application/formations.ts re-exports it).

/** Listed-position group of a slot in the drawn line-up (the official sheet only says GK/DF/MF/FW). */
export type SlotRole={group:'GK'|'DF'|'MF'|'FW';role:string};
/** Plain role of a slot from where the graphic draws it: back line, middle lines, front line; left/right only at the
 *  ends of a line wide enough to have flanks. Nothing beyond what the drawing shows. */
export function slotRole(lines:readonly unknown[][],line:number,index:number):SlotRole{
 if(line===0)return {group:'GK',role:'Goalkeeper'};
 const n=lines[line].length,last=lines.length-1;
 const end=index===0?'left':index===n-1?'right':null;
 if(line===1){
  if(n>=4&&end)return {group:'DF',role:n>=5?(end==='left'?'Left wing-back':'Right wing-back'):(end==='left'?'Left back':'Right back')};
  return {group:'DF',role:'Centre-back'};
 }
 if(line===last){
  if(n>=3&&end)return {group:'FW',role:end==='left'?'Left forward':'Right forward'};
  return {group:'FW',role:'Forward'};
 }
 if(n>=3&&end)return {group:'MF',role:end==='left'?'Left midfield':'Right midfield'};
 return {group:'MF',role:'Central midfield'};
}

/**
 * The starting XI on the drawn line-up (11 Nov 2026, testers: a 4-3-3 showed as 3-3-3-1-1 on match day — slots the
 * graphic filled wrongly were dropped and the starters it left out were stacked in an extra row). Each drawn slot keeps
 * its place. A slot the graphic fills wrongly (null, or a number not in the XI) takes one of the official starters the
 * drawing leaves out: first one whose sheet position (GK/DF/MF/FW) fits the slot's line, then the rest in sheet order.
 * Those are marked `fromSheet` (where in the line he stood is not known). Starters still left over come back in `rest`;
 * a slot with nobody left stays empty (null).
 */
export function placeStarters<S extends {number:number;position?:string|null}>(lines:readonly (readonly (number|null)[])[],starters:readonly S[]):{lines:({player:S;fromSheet:boolean}|null)[][];rest:S[]}{
 const used=new Set<number>();
 const placed:({player:S;fromSheet:boolean}|null)[][]=lines.map(line=>line.map(n=>{
  const p=n===null?undefined:starters.find(s=>s.number===n&&!used.has(s.number));
  if(!p)return null;used.add(p.number);return {player:p,fromSheet:false};
 }));
 let left=starters.filter(s=>!used.has(s.number));
 const open:{li:number;i:number;group:SlotRole['group']}[]=[];
 placed.forEach((line,li)=>line.forEach((slot,i)=>{if(!slot)open.push({li,i,group:slotRole(lines as unknown[][],li,i).group});}));
 const fill=(o:typeof open[number],p:S)=>{placed[o.li][o.i]={player:p,fromSheet:true};left=left.filter(s=>s!==p);};
 const waiting:typeof open=[];
 for(const o of open){const p=left.find(s=>s.position===o.group);if(p)fill(o,p);else waiting.push(o);}
 // A goalkeeper slot is only ever filled by a listed goalkeeper; outfield slots take whoever is left.
 for(const o of waiting){if(o.group==='GK')continue;const p=left.find(s=>s.position!=='GK');if(p)fill(o,p);}
 return {lines:placed,rest:left};
}
