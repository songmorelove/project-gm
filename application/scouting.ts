import {requireClubAction,type AuthorizationContext,type ClubSeasonScope} from './authorization';

export const priorities=['LOW','MEDIUM','HIGH','TOP TARGET'] as const;
export const monitoring=['WATCHING','SCOUTING','SHORTLISTED','ON HOLD','CLOSED'] as const;
export const recommendations=['PRIORITY TARGET','SHORTLIST','MONITOR','REJECT','INSUFFICIENT EVIDENCE'] as const;
export const stages=['IDENTIFIED','MONITORING','SCOUTING','SHORTLISTED','PRIORITY','CONTACT','NEGOTIATION','AGREED','REJECTED','CLOSED'] as const;
export const observationTypes=['Live match','Video','Training/reference','Staff note','Public evidence reference'] as const;
export const assessmentDomains=['Technical','Tactical','Physical','Mental/behavioral','Fit'] as const;
export type RecordKind='watchlist'|'observation'|'report'|'case';
export type ScoutingContent={priority?:string;status?:string;reason?:string;targetRole?:string;nextDate?:string|null;notes?:string;type?:string;observedAt?:string;reference?:string|null;matchId?:string|null;confidence?:string;strengths?:string;risks?:string;roleFit?:string;projection?:string;recommendation?:string;ratings?:{domain:string;aspect:string;value:number|null;evidenceIds:string[]}[];evidence?:{id:string;revision:number}[];stage?:string;nextAction?:string;decision?:string;reports?:{id:string;revision:number}[]};
export type ScoutingRecord={id:string;owner_club_id:string;season_id:string;player_id:string;revision:number;content:ScoutingContent;provenance:unknown[];history:{stage:string;revision:number;at:string;by:string}[];created_at:string;updated_at:string;updated_by:string;data_category:'InternalData'};
export type DiscoveryPlayer={id:string;name:string;nationality:string|null;date_of_birth:string|null;preferred_foot:string|null;positions:{code:string|null;status:string}[]};
export type ScoutingState={players:DiscoveryPlayer[];total:number;records:Record<RecordKind,ScoutingRecord[]>;canScoutingWrite:boolean;canRecruitmentWrite:boolean;canScoutingRead:boolean;canRecruitmentRead:boolean};
export type ScoutingCommand={kind:RecordKind;id:string|null;playerId:string;expectedRevision:number|null;content:ScoutingContent};
export class ScoutingConflict extends Error{}
export class ScoutingInvalid extends Error{}
const fail=():never=>{throw new ScoutingInvalid('Invalid internal scouting record.');};
export function validateScouting(value:unknown):ScoutingCommand{
 if(!value||typeof value!=='object')return fail();const c=structuredClone(value) as ScoutingCommand;
 if(Object.keys(c).some(k=>!['kind','id','playerId','expectedRevision','content'].includes(k)))return fail();
 if(!['watchlist','observation','report','case'].includes(c.kind)||!/^PLY_\d{6}$/.test(c.playerId)||!(c.id===null||typeof c.id==='string'&&/^[a-f0-9-]{36}$/i.test(c.id))||!(c.expectedRevision===null||Number.isInteger(c.expectedRevision)&&c.expectedRevision>0)||((c.id===null)!==(c.expectedRevision===null)))return fail();
 const v=c.content;if(!v||typeof v!=='object'||Array.isArray(v)||JSON.stringify(v).length>30000)return fail();
 const keys:Record<RecordKind,string[]>={watchlist:['priority','status','reason','targetRole','nextDate','notes'],observation:['type','observedAt','reference','matchId','notes','confidence'],report:['strengths','risks','roleFit','projection','recommendation','confidence','notes','ratings','evidence'],case:['priority','stage','reason','targetRole','nextAction','nextDate','decision','notes','reports']};
 if(Object.keys(v).some(k=>!keys[c.kind].includes(k)))return fail();
 for(const [k,x] of Object.entries(v)){if(['ratings','evidence','reports'].includes(k))continue;if(x!==null&&(typeof x!=='string'||x.length>4000))return fail();}
 for(const x of [v.nextDate,v.observedAt])if(x&&(!/^\d{4}-\d{2}-\d{2}$/.test(x)||Number.isNaN(Date.parse(x))||new Date(x).toISOString().slice(0,10)!==x))return fail();
 if(v.reference){try{if(!['http:','https:'].includes(new URL(v.reference).protocol))return fail();}catch{return fail();}}
 if(v.matchId&&!/^MCH_[A-Z0-9_]+$/.test(v.matchId))return fail();
 if(v.confidence&&!['Unknown','Low','Medium','High'].includes(v.confidence))return fail();
 if(c.kind==='watchlist'&&(!priorities.includes(v.priority as never)||!monitoring.includes(v.status as never)||!v.reason?.trim()))return fail();
 if(c.kind==='observation'&&(!observationTypes.includes(v.type as never)||!v.observedAt||!v.notes?.trim()||!v.confidence))return fail();
 if(c.kind==='report'&&(!recommendations.includes(v.recommendation as never)||!v.confidence||!Array.isArray(v.ratings)||v.ratings.length>40||!Array.isArray(v.evidence)))return fail();
 if(c.kind==='case'&&(!priorities.includes(v.priority as never)||!stages.includes(v.stage as never)||!v.reason?.trim()||!Array.isArray(v.reports)||(['AGREED','REJECTED','CLOSED'].includes(v.stage!)&&!v.decision?.trim())))return fail();
 for(const refs of [v.evidence,v.reports])if(refs){if(!Array.isArray(refs)||refs.length>20||refs.some(r=>!r||typeof r!=='object')||new Set(refs.map(r=>r.id)).size!==refs.length)return fail();for(const r of refs)if(Object.keys(r).some(k=>!['id','revision'].includes(k))||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(r.id)||!Number.isInteger(r.revision)||r.revision<1)return fail();}
 if(c.kind==='report'){
  if((v.recommendation!=='INSUFFICIENT EVIDENCE'||[v.strengths,v.risks,v.roleFit,v.projection].some(x=>x?.trim())||v.ratings!.length)&&!v.evidence!.length)return fail();
  const seen=new Set<string>();for(const r of v.ratings!){if(!r||typeof r!=='object'||Object.keys(r).some(k=>!['domain','aspect','value','evidenceIds'].includes(k)))return fail();const key=r.domain+':'+r.aspect;if(!assessmentDomains.includes(r.domain as never)||!r.aspect?.trim()||r.aspect.length>100||seen.has(key)||!(r.value===null||Number.isInteger(r.value)&&r.value>=1&&r.value<=5)||!Array.isArray(r.evidenceIds)||r.evidenceIds.some(id=>!v.evidence!.some(e=>e.id===id))||(r.value!==null&&!r.evidenceIds.length))return fail();seen.add(key);}
 }
 return c;
}
export interface ScoutingRepository{load(context:AuthorizationContext,scope:ClubSeasonScope):Promise<ScoutingState>;save(context:AuthorizationContext,scope:ClubSeasonScope,command:ScoutingCommand):Promise<ScoutingRecord>}
export class ScoutingService{
 constructor(private repository:ScoutingRepository){}
 save(context:AuthorizationContext,scope:ClubSeasonScope,value:unknown){const c=validateScouting(value);for(const a of [c.kind==='case'?'recruitment:read':'scouting:read',c.kind==='case'?'recruitment:write':'scouting:write'] as const)requireClubAction(context,scope.clubId,a);return this.repository.save(context,scope,c);}
}
export function comparePlayers(state:ScoutingState,ids:string[]){if(ids.length>3||new Set(ids).size!==ids.length)throw new ScoutingInvalid('Compare up to three distinct canonical Players.');return ids.map(id=>{const player=state.players.find(p=>p.id===id);if(!player)throw new ScoutingInvalid('Unknown Player.');return {player,reports:state.records.report.filter(r=>r.player_id===id)};});}
