import {formations} from './tactic-shapes';
import type {FormationName} from './contracts';

// Match every shirt, including empty shirts, so a partial XI never collapses
// towards the first slots. Exact positions survive; other positions stay nearby.
export function linkedSlots(from:FormationName,to:FormationName):Record<string,string>{
 const sources=formations[from],targets=formations[to];
 const result:Record<string,string>={},used=new Set<string>();
 for(const source of sources){if(targets.some(t=>t.id===source.id)){result[source.id]=source.id;used.add(source.id);}}
 const remaining=sources.filter(s=>!result[s.id]);
 while(remaining.length){
  let best:{i:number;id:string;cost:number}|undefined;
  remaining.forEach((source,i)=>targets.filter(t=>!used.has(t.id)).forEach(target=>{
   const cost=(source.x-target.x)**2+(source.y-target.y)**2+(source.role===target.role?0:200);
   if(!best||cost<best.cost)best={i,id:target.id,cost};
  }));
  if(!best)break;
  const match=best as {i:number;id:string;cost:number};
  result[remaining.splice(match.i,1)[0].id]=match.id;used.add(match.id);
 }
 return result;
}
