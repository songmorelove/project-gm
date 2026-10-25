// League position after each matchday (26 Oct): rebuilt from the official results of the league, counting the
// matches of rounds 1..r. Ordering is points, goal difference, goals scored — the official table can differ on
// head-to-head tie-breaks, so the latest point is taken from the official rank when it is given.
type Match={round:number|string;home:string;away:string;homeScore:number|null;awayScore:number|null;eventStatus?:string|null};
export type PositionPoint={round:number;rank:number;points:number;played:number};

export function positionHistory(matches:readonly Match[],teams:readonly string[],official?:ReadonlyMap<string,number|null>):Map<string,PositionPoint[]>{
 const inGroup=new Set(teams);
 const done=matches.filter(m=>typeof m.round==='number'&&m.eventStatus==='FINISHED'&&m.homeScore!==null&&m.awayScore!==null&&inGroup.has(m.home)&&inGroup.has(m.away));
 const rounds=[...new Set(done.map(m=>m.round as number))].sort((a,b)=>a-b);
 const out=new Map<string,PositionPoint[]>(teams.map(t=>[t,[]]));
 for(const r of rounds){
  const t=new Map(teams.map(n=>[n,{pts:0,gd:0,gf:0,p:0}]));
  for(const m of done){if((m.round as number)>r)continue;const h=t.get(m.home)!,a=t.get(m.away)!,hs=m.homeScore!,as=m.awayScore!;
   h.p++;a.p++;h.gf+=hs;a.gf+=as;h.gd+=hs-as;a.gd+=as-hs;if(hs>as)h.pts+=3;else if(hs<as)a.pts+=3;else{h.pts++;a.pts++}}
  const order=[...t.entries()].sort((x,y)=>y[1].pts-x[1].pts||y[1].gd-x[1].gd||y[1].gf-x[1].gf||x[0].localeCompare(y[0]));
  order.forEach(([n,s],i)=>out.get(n)!.push({round:r,rank:i+1,points:s.pts,played:s.p}));
 }
 if(official)for(const [n,list]of out){const rank=official.get(n);if(rank&&list.length)list[list.length-1]={...list[list.length-1],rank}}
 return out;
}

/** Places gained (+) or lost (−) since the previous matchday; null when there is no earlier point. */
export function movement(list:readonly PositionPoint[]|undefined):number|null{
 if(!list||list.length<2)return null;
 return list[list.length-2].rank-list[list.length-1].rank;
}
