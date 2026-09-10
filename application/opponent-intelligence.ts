import { requireClubAction, type AuthorizationContext, type ClubSeasonScope } from './authorization';

export const opponentSections = ['Strengths','Weaknesses','Key Players','Tactical / Match Notes','How We Can Hurt Them','What We Must Protect Against'] as const;
export const opponentCategories = ['build-up','progression','chance-creation','crossing','cutbacks','through-balls','direct-play','transitions','set-pieces','press','block-height','transition-defence','wide-defending','box-defending','set-piece-defence','turnovers','space-behind','weak-side','aerial','cross-defending','cutback-defending','second-balls','pressure-resistance','key-threat','creator','finisher','progression-outlet','defensive-target','recent-form','other'] as const;
export type Evidence = {id:string; source:string; observedAt:string; subjectType:'Club'|'Player'|'Match'; subjectId:string; kind:'CanonicalReference'|'ManualObservation'|'ExternalReference'|'VideoReference'|'StructuredPerformance'; classification:'FACT'|'INTERNAL STAFF ASSESSMENT'|'UNKNOWN'; verification:'Verified'|'Unverified'|'Unknown'; confidence:'High'|'Medium'|'Low'|'Unknown'; note:string; reference:string|null};
export type Conclusion = {id:string; section:typeof opponentSections[number]; category:typeof opponentCategories[number]; classification:'ANALYSIS'|'INTERNAL STAFF ASSESSMENT'; text:string; evidenceIds:string[]; playerId:string|null; keyRole:'Key Threat'|'Creator'|'Finisher'|'Progression Outlet'|'Defensive Target'|'Other'|null};
export type IntelligenceContent = {evidence:Evidence[]; conclusions:Conclusion[]};
export type OpponentDocument = {id:string; ownerClubId:string; opponentClubId:string; seasonId:string|null; matchId:string|null; revision:number; content:IntelligenceContent; sourceKnowledgeId:string|null; sourceKnowledgeRevision:number|null; sourceSnapshot:IntelligenceContent|null; updatedAt:string; updatedBy:string; dataCategory:'InternalData'};
export type SaveOpponentDocument = {expectedRevision:number|null; content:IntelligenceContent; snapshotKnowledgeRevision:number|null};
export class OpponentValidationError extends Error {}
export class OpponentConflictError extends Error {}
const identifier=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
export function validateOpponentContent(value:unknown):IntelligenceContent {
 const fail=():never=>{throw new OpponentValidationError('Invalid opponent evidence or analysis.');};
 if(!value||typeof value!=='object')return fail();
 const c=value as IntelligenceContent;
 if(!Array.isArray(c.evidence)||!Array.isArray(c.conclusions)||c.evidence.length>100||c.conclusions.length>100)return fail();
 const ids=new Set<string>();
 for(const e of c.evidence){
  if(!e||!identifier(e.id)||ids.has(e.id)||!text(e.source,240)||!/^\d{4}-\d{2}-\d{2}$/.test(e.observedAt)||!Number.isFinite(Date.parse(e.observedAt))||new Date(e.observedAt).toISOString().slice(0,10)!==e.observedAt||!['Club','Player','Match'].includes(e.subjectType)||!identifier(e.subjectId)||!['CanonicalReference','ManualObservation','ExternalReference','VideoReference','StructuredPerformance'].includes(e.kind)||!['FACT','INTERNAL STAFF ASSESSMENT','UNKNOWN'].includes(e.classification)||!['Verified','Unverified','Unknown'].includes(e.verification)||!['High','Medium','Low','Unknown'].includes(e.confidence)||!text(e.note,4000))return fail();
  if(e.classification==='FACT'&&(e.verification!=='Verified'||e.kind!=='CanonicalReference'))return fail();
  if(e.reference!==null){try{if(!['https:','http:'].includes(new URL(e.reference).protocol)||e.reference.length>2000)return fail();}catch{return fail();}}
  ids.add(e.id);
 }
 const conclusions=new Set<string>();
 for(const a of c.conclusions){
  if(!a||!identifier(a.id)||conclusions.has(a.id)||!opponentSections.includes(a.section)||!opponentCategories.includes(a.category)||!['ANALYSIS','INTERNAL STAFF ASSESSMENT'].includes(a.classification)||!text(a.text,4000)||!Array.isArray(a.evidenceIds)||!a.evidenceIds.length||new Set(a.evidenceIds).size!==a.evidenceIds.length||a.evidenceIds.some(id=>!ids.has(id)))return fail();
  if(a.section==='Key Players' ? !/^PLY_\d{6}$/.test(a.playerId??'')||!['Key Threat','Creator','Finisher','Progression Outlet','Defensive Target','Other'].includes(a.keyRole??'') : a.playerId!==null||a.keyRole!==null)return fail();
  conclusions.add(a.id);
 }
 return structuredClone({evidence:c.evidence,conclusions:c.conclusions});
}
export function validateOpponentSave(value:unknown):SaveOpponentDocument {
 if(!value||typeof value!=='object')throw new OpponentValidationError('Invalid save.');
 const c=value as SaveOpponentDocument;
 for(const n of [c.expectedRevision,c.snapshotKnowledgeRevision])if(n!==null&&(!Number.isSafeInteger(n)||n<1))throw new OpponentValidationError('Invalid revision.');
 return {expectedRevision:c.expectedRevision,snapshotKnowledgeRevision:c.snapshotKnowledgeRevision,content:validateOpponentContent(c.content)};
}
export interface OpponentIntelligenceRepository {
 read(context:AuthorizationContext,scope:ClubSeasonScope,opponentId:string,matchId:string|null):Promise<OpponentDocument|null>;
 save(context:AuthorizationContext,scope:ClubSeasonScope,opponentId:string,matchId:string|null,command:SaveOpponentDocument):Promise<OpponentDocument>;
}
export class OpponentIntelligenceService {
 constructor(private repository:OpponentIntelligenceRepository){}
 private authorize(context:AuthorizationContext,scope:ClubSeasonScope,opponentId:string){requireClubAction(context,scope.clubId,'opponent_intelligence:read');if(!identifier(opponentId)||opponentId===scope.clubId)throw new OpponentValidationError('Invalid opponent.');}
 read(context:AuthorizationContext,scope:ClubSeasonScope,opponentId:string,matchId:string|null){this.authorize(context,scope,opponentId);return this.repository.read(context,scope,opponentId,matchId);}
 save(context:AuthorizationContext,scope:ClubSeasonScope,opponentId:string,matchId:string|null,value:unknown){this.authorize(context,scope,opponentId);requireClubAction(context,scope.clubId,'opponent_intelligence:write');const c=validateOpponentSave(value);if(!matchId&&c.snapshotKnowledgeRevision!==null)throw new OpponentValidationError('Knowledge cannot snapshot itself.');return this.repository.save(context,scope,opponentId,matchId,c);}
}
