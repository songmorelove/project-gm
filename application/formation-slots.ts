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

/** Position code of a slot on the drawn line-up, in the short form football games use (13 Nov 2026, owner: "ใคร st rw lw
 *  cm"). Read only from the shape of the drawing — which line, how many players in it, left/right end — never from the
 *  player: back line LB/CB/RB (five across: LWB/RWB at the ends), front line ST (three or more: LW/RW at the ends);
 *  one middle line CM, with LM/RM at the ends of four or more (LWB/RWB behind a back three); several middle lines: the
 *  deepest of one or two is DM, the most advanced of one or two is AM and of three is LW/AM/RW, a line of four or more
 *  is LM/CM/RM (LWB/RWB behind a back three). */
export type PositionCode='GK'|'LB'|'CB'|'RB'|'LWB'|'RWB'|'DM'|'CM'|'LM'|'RM'|'AM'|'LW'|'RW'|'ST';
export const POSITION_CODES:readonly PositionCode[]=['GK','LB','CB','RB','LWB','RWB','DM','CM','LM','RM','AM','LW','RW','ST'];
export function slotPosition(lines:readonly (readonly unknown[])[],line:number,index:number):PositionCode{
 if(line===0)return 'GK';
 const n=lines[line].length,last=lines.length-1,back=lines[1]?.length??4;
 const end=n>1&&index===0?'left':n>1&&index===n-1?'right':null;
 const wide=(l:PositionCode,r:PositionCode,inner:PositionCode)=>end==='left'?l:end==='right'?r:inner;
 if(line===1)return n>=5?wide('LWB','RWB','CB'):n===4?wide('LB','RB','CB'):'CB';
 if(line===last)return n>=3?wide('LW','RW','ST'):'ST';
 const flank=(inner:PositionCode)=>back<=3?wide('LWB','RWB',inner):wide('LM','RM',inner);
 const middles=last-2,k=line-2;// middle lines are 2..last-1
 if(middles===1)return n>=4?flank('CM'):'CM';
 if(n>=4)return flank('CM');
 if(k===0)return n<=2?'DM':'CM';
 if(k===middles-1)return n===3?wide('LW','RW','AM'):'AM';
 return 'CM';
}
/** The listed-position group (GK/DF/MF/FW) a position code belongs to. */
export function positionGroup(code:PositionCode):'GK'|'DF'|'MF'|'FW'{
 return code==='GK'?'GK':['LB','CB','RB','LWB','RWB'].includes(code)?'DF':['LW','RW','ST'].includes(code)?'FW':'MF';
}
