import {z} from 'zod';

// No provider SDK, credentials, performance fields or workspace authority here.
const id=z.string().min(1), nullableText=z.string().min(1).nullable();
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);
const state=z.enum(['Verified','Unresolved','Conflicting','Unknown']);
const playerId=z.string().regex(/^PLY_\d{6}$/);
export const playerFoundationSchema=z.object({
  players:z.array(z.object({id:playerId,name:z.string().trim().min(1)})),
  sourceRecords:z.array(z.object({id})),
  sources:z.array(z.object({id,namespace:id,rights:z.enum(['OfficialApproved','Licensed','SyntheticLocal']),reference:id})),
  observations:z.array(z.object({id,sourceId:id,sourcePlayerId:nullableText,reference:id,observedAt:z.string().datetime(),observedName:nullableText,
    playerId:playerId.nullable(),state,reviewBasis:z.enum(['ProviderAndCorroboration','OfficialRegistration','IndependentEvidence']).nullable(),reviewReference:nullableText})),
  mappings:z.array(z.object({sourceId:id,sourcePlayerId:id,playerId,observationId:id})),
  aliases:z.array(z.object({id,playerId,observationId:id,name:id,locale:nullableText})),
  facts:z.array(z.object({id,playerId:playerId.nullable(),observationId:id,field:z.enum(['displayName','officialName','dob','nationality','heightCm','preferredFoot']),value:z.union([z.string(),z.number()]).nullable(),state})),
  memberships:z.array(z.object({id,playerId,observationId:id,editionId:id,clubId:id,seasonId:id,start:day.nullable(),end:day.nullable(),shirtNumber:z.number().int().positive().nullable(),registration:nullableText,state})),
  positions:z.array(z.object({id,playerId,observationId:id,code:nullableText,sourceLabel:nullableText,primary:z.boolean().nullable(),state})),
  participants:z.array(z.object({editionId:id,clubId:id,seasonId:id})),
  positionCodes:z.array(id),
}).strict();
export type PlayerFoundation=z.infer<typeof playerFoundationSchema>;
export type PlayerConflict={playerId:string;field:string;claimIds:string[]};

/** Validate references and review evidence, never resolve a person from a name. */
export function validatePlayerFoundation(input:unknown):PlayerFoundation {
  const d=playerFoundationSchema.parse(input);
  const unique=<T>(rows:T[],key:(row:T)=>string,label:string)=>{const seen=new Set<string>();for(const r of rows){const k=key(r);if(seen.has(k))throw new Error('Duplicate '+label);seen.add(k);}return seen;};
  const players=unique(d.players,r=>r.id,'player');
  const records=unique(d.sourceRecords,r=>r.id,'source record');
  unique(d.sources,r=>r.id,'source policy');unique(d.sources,r=>r.namespace,'namespace');
  for(const source of d.sources)if(!records.has(source.id))throw new Error('Orphan generic source record');
  unique(d.observations,r=>r.id,'observation');
  unique(d.mappings,r=>JSON.stringify([r.sourceId,r.sourcePlayerId]),'provider identity');
  for(const rows of [d.aliases,d.facts,d.memberships,d.positions])unique<{id:string}>(rows,r=>r.id,'claim');
  const sources=new Map(d.sources.map(s=>[s.id,s]));
  const observations=new Map(d.observations.map(o=>[o.id,o]));
  for(const o of d.observations){
    if(!sources.has(o.sourceId))throw new Error('Orphan source');
    if(o.playerId!==null&&(!players.has(o.playerId)||o.state!=='Verified'||!o.reviewBasis||!o.reviewReference))throw new Error('Unreviewed identity');
    if(o.playerId===null&&o.state==='Verified')throw new Error('Verified identity missing player');
  }
  for(const m of d.mappings){const o=observations.get(m.observationId);if(!o||o.playerId!==m.playerId||o.sourceId!==m.sourceId||o.sourcePlayerId!==m.sourcePlayerId)throw new Error('Provider identity evidence mismatch');}
  for(const rows of [d.aliases,d.facts,d.memberships,d.positions])for(const r of rows){if((r.playerId!==null&&!players.has(r.playerId))||!observations.has(r.observationId)||observations.get(r.observationId)?.playerId!==r.playerId)throw new Error('Orphan/mismatched player evidence');}
  for(const f of d.facts){
    if(f.value===null){if(f.state!=='Unknown')throw new Error('Null fact must be Unknown');continue;}
    if(f.field==='heightCm'){if(typeof f.value!=='number'||!Number.isInteger(f.value)||f.value<=0)throw new Error('Invalid height');}
    else if(typeof f.value!=='string'||!f.value.trim())throw new Error('Invalid fact');
    if(f.field==='dob'&&!day.safeParse(f.value).success)throw new Error('Invalid DOB');
    if(f.field==='preferredFoot'&&!['Left','Right','Both'].includes(String(f.value)))throw new Error('Invalid foot');
  }
  for(const m of d.memberships){
    if(!d.participants.some(p=>p.editionId===m.editionId&&p.clubId===m.clubId&&p.seasonId===m.seasonId))throw new Error('Unresolved club/season scope');
    if(m.start!==null&&m.end!==null&&m.end<m.start)throw new Error('Invalid membership interval');
  }
  for(const p of d.positions)if(p.code!==null&&!d.positionCodes.includes(p.code))throw new Error('Invalid position code');
  return d;
}

/** Conflicts are surfaced, never selected by provider priority or arrival order. */
export function playerConflicts(data:PlayerFoundation):PlayerConflict[]{
  const d=validatePlayerFoundation(data),groups=new Map<string,{playerId:string;field:string;values:Map<string,string[]>}>();
  const add=(playerId:string,field:string,value:unknown,claimId:string)=>{if(value===null)return;const key=JSON.stringify([playerId,field]);const g=groups.get(key)??{playerId,field,values:new Map()};const v=JSON.stringify(value);g.values.set(v,[...(g.values.get(v)??[]),claimId]);groups.set(key,g);};
  for(const f of d.facts)if(f.playerId!==null)add(f.playerId,f.field,f.value,f.id);
  for(const p of d.positions)if(p.primary===true)add(p.playerId,'primaryPosition',p.code,p.id);
  const result:PlayerConflict[]=[];
  for(const g of groups.values())if(g.values.size>1)result.push({playerId:g.playerId,field:g.field,claimIds:[...g.values.values()].flat().sort()});
  for(let i=0;i<d.memberships.length;i++)for(let j=i+1;j<d.memberships.length;j++){
    const a=d.memberships[i],b=d.memberships[j];
    if(a.playerId!==b.playerId||a.seasonId!==b.seasonId)continue;
    const overlap=(a.end===null||b.start===null||a.end>=b.start)&&(b.end===null||a.start===null||b.end>=a.start);
    if(overlap&&(a.clubId!==b.clubId||a.shirtNumber!==b.shirtNumber||a.registration!==b.registration))result.push({playerId:a.playerId,field:'membership',claimIds:[a.id,b.id].sort()});
  }
  return result.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

export function reconcilePlayerObservation(data:PlayerFoundation,observationId:string):{state:'ExistingPlayer'|'Unresolved';playerId:string|null}{
  const d=validatePlayerFoundation(data),o=d.observations.find(x=>x.id===observationId);
  if(!o)throw new Error('Unknown observation');
  // No name lookup, allocation, deletion or automatic overwrite.
  return o.playerId===null?{state:'Unresolved',playerId:null}:{state:'ExistingPlayer',playerId:o.playerId};
}
export interface PlayerFoundationRepository {read():Promise<PlayerFoundation>}
export function playerFoundationCoverage(data:PlayerFoundation,expectedClubs:number|null){
  const d=validatePlayerFoundation(data);
  if(expectedClubs!==null&&(!Number.isInteger(expectedClubs)||expectedClubs<0))throw new Error('Invalid expected club count');
  return {expectedClubs,sourceObservations:d.observations.length,
    canonicallyResolvedPlayers:new Set(d.observations.flatMap(o=>o.playerId===null?[]:[o.playerId])).size,
    unresolvedObservations:d.observations.filter(o=>o.playerId===null).length,
    unknownFactClaims:d.facts.filter(f=>f.value===null||f.state==='Unknown').length,
    conflicts:playerConflicts(d).length,
    // An absent claim is unsourced, not proof of a known zero value.
    unsourcedCoreFields:d.players.reduce((n,p)=>n+['displayName','officialName','dob','nationality','heightCm','preferredFoot'].filter(field=>!d.facts.some(f=>f.playerId===p.id&&f.field===field)).length,0)};
}
/** Injected transport must provide a coherent authorized snapshot; no silent fallback. */
export class SnapshotPlayerFoundationAdapter implements PlayerFoundationRepository {
  constructor(private readonly load:()=>Promise<unknown>){}
  async read(){return validatePlayerFoundation(await this.load());}
}
