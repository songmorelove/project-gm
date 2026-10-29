// Formations read from the pre-match line-up graphic of each match's official highlight video
// (data/formations, built and checked against the official starting lists by scripts/formations-build.mjs).
import f224 from '../data/formations/thaileague-224.json';
import f226 from '../data/formations/thaileague-226.json';
import f228 from '../data/formations/thaileague-228.json';
import f230 from '../data/formations/thaileague-230.json';
import f231 from '../data/formations/thaileague-231.json';

/** One team's line-up as the graphic draws it. Lines run from the goalkeeper outward; inside a line, from the
 *  team's own left to its right. null = a slot the graphic fills wrongly (repeated number, player not in the XI). */
export type FormationSide={formation:string;lines:(number|null)[][];drawn?:string;at?:number;note?:string;noteTh?:string};
export type MatchFormation={providerMatchId:number;date:string;home:string;away:string;
 video:{publisher:string;url:string;youtubeId:string;viewedAt:string};sides:{home:FormationSide|null;away:FormationSide|null}};
type FormationFile={tournament:number;season:string;matches:MatchFormation[]};

const files=[f224,f226,f228,f230,f231] as unknown as FormationFile[];
const key=(t:number|undefined,date:string|null,home:string,away:string)=>`${t}|${date}|${home}|${away}`;
const index=new Map<string,MatchFormation>();
for(const file of files)for(const m of file.matches)index.set(key(file.tournament,m.date,m.home,m.away),m);

/** The match's formations (both sides), or null when its highlight showed no line-up graphic. */
export function matchFormation(match:{tournament?:number;date:string|null;home:string;away:string}):MatchFormation|null{
 return index.get(key(match.tournament,match.date,match.home,match.away))??null;
}
/** One team's formation in a match, with the highlight it was read from. */
export function formationFor(match:{tournament?:number;date:string|null;home:string;away:string},team:string){
 const m=matchFormation(match),side=!m?null:m.home===team?'home':m.away===team?'away':null;
 const f=m&&side?m.sides[side]:null;
 return f&&m?{...f,video:m.video}:null;
}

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
