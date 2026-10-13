export const attackDuties=['Unassigned','Taker','Short option','Near post','Central target','Far post','Second ball','Stay back','Support','Goalkeeper'] as const;
export const defendDuties=['Unassigned','Goalkeeper','Near zone','Central zone','Far zone','Player marking','Stop short corner','Second ball','Counter outlet'] as const;
export type CornerContext='attack-left'|'attack-right'|'defend-left'|'defend-right';
export type CornerAssignment={playerId:string|null;previousPlayerId?:string;duty:string;x:number;y:number;target?:{x:number;y:number};};
export type CornerRoutine={id:string;name:string;context:CornerContext;assignments:CornerAssignment[]};
export function initialCorners():CornerRoutine[]{return (['attack-left','attack-right','defend-left','defend-right'] as CornerContext[]).map(context=>({id:context,name:'Routine A',context,assignments:[]}));}
// Vacancies retain the coach's geometry, but never retain an ineligible player.
export function reconcileCorners(routines:CornerRoutine[],xi:readonly string[]):CornerRoutine[]{return routines.map(r=>({...r,assignments:r.assignments.map(a=>a.playerId&&!xi.includes(a.playerId)?{...a,previousPlayerId:a.playerId,playerId:null}:a)}));}
export function mirrorCorner(r:CornerRoutine,id:string):CornerRoutine{return {...r,id,context:r.context.replace(/left|right/,s=>s==='left'?'right':'left') as CornerContext,assignments:r.assignments.map(a=>({...a,x:100-a.x,target:a.target?{x:100-a.target.x,y:a.target.y}:undefined}))};}

// Coach-editable starting geometry, not an assessment of player ability.
export function dutyPosition(duty:string,context:CornerContext,occupied:CornerAssignment[]):{x:number;y:number}{
 const points:Record<string,[number,number]>={'Taker':[12,12],'Short option':[15,33],'Near post':[32,22],'Central target':[50,28],'Far post':[74,22],'Second ball':[48,51],'Stay back':[30,72],'Support':[75,48],'Goalkeeper':[50,88],'Near zone':[30,18],'Central zone':[50,22],'Far zone':[72,18],'Player marking':[38,35],'Stop short corner':[15,32],'Counter outlet':[65,73]};
 const point=duty==='Goalkeeper'&&context.startsWith('defend')?[50,12]:points[duty]??[15,65];const origin={x:context.endsWith('right')?100-point[0]:point[0],y:point[1]};
 const options=[origin,...[0,18,-18,36,-36].flatMap(dx=>[0,18,-18,36,-36].map(dy=>({x:Math.max(12,Math.min(88,origin.x+dx)),y:Math.max(12,Math.min(88,origin.y+dy))})))];
 return options.find(c=>occupied.every(a=>Math.abs(a.x-c.x)>=19||Math.abs(a.y-c.y)>=16))??origin;
}
