import { authenticatedProviderHeaders } from './database-data-adapter.server';
import { requireClubAction, type AuthorizationContext, type ClubSeasonScope } from '../authorization';
import { OpponentConflictError, OpponentValidationError, validateOpponentContent, type OpponentDocument, type OpponentIntelligenceRepository, type SaveOpponentDocument } from '../opponent-intelligence';
export type OpponentOverview={opponentId:string;opponentName:string;coverage:string;players:{id:string;name:string;season_id:string;verification:string;source_id:string}[];matches:{id:string;kickoff_at:string;status:string;home_score:number|null;away_score:number|null}[]};
export class OpponentIntelligenceDatabaseAdapter implements OpponentIntelligenceRepository {
 constructor(private token:string,private url=process.env.SUPABASE_URL??'',private key=process.env.SUPABASE_PUBLISHABLE_KEY??''){}
 private async request(path:string,body?:unknown){
  if(!this.token||!this.url||!this.key)throw new Error('Authenticated opponent configuration unavailable.');
  const response=await fetch(this.url.replace(/\/$/,'')+'/rest/v1/'+path,{method:body?'POST':'GET',cache:'no-store',headers:{...authenticatedProviderHeaders(this.key,this.token),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  if(!response.ok){const error=await response.json().catch(()=>({}));if(error.code==='40001'||response.status===409)throw new OpponentConflictError('Changed since load. Reload before saving.');if(response.status===400||response.status===422)throw new OpponentValidationError('Invalid opponent document.');throw new Error('Opponent access unavailable.');}
  return response.json();
 }
 async overview(context:AuthorizationContext,scope:ClubSeasonScope,opponentId:string|null,matchId:string|null):Promise<OpponentOverview>{requireClubAction(context,scope.clubId,'opponent_intelligence:read');return this.request('rpc/project_gm_opponent_context',{p_club_id:scope.clubId,p_season_id:scope.seasonId,p_opponent_id:opponentId,p_match_id:matchId});}
 private map(r:Record<string,unknown>,scope:ClubSeasonScope,opponent:string,match:string|null):OpponentDocument {
  if(r.owner_club_id!==scope.clubId||r.opponent_club_id!==opponent||r.data_category!=='InternalData'||(match&&(r.match_id!==match||r.season_id!==scope.seasonId)))throw new Error('Invalid returned scope.');
  return {id:String(r.id),ownerClubId:scope.clubId,opponentClubId:opponent,seasonId:match?scope.seasonId:null,matchId:match,revision:Number(r.revision),content:validateOpponentContent(r.content),sourceKnowledgeId:r.source_knowledge_id?String(r.source_knowledge_id):null,sourceKnowledgeRevision:r.source_knowledge_revision?Number(r.source_knowledge_revision):null,sourceSnapshot:r.source_snapshot?validateOpponentContent(r.source_snapshot):null,updatedAt:String(r.updated_at),updatedBy:String(r.updated_by),dataCategory:'InternalData'};
 }
 async read(context:AuthorizationContext,scope:ClubSeasonScope,opponent:string,match:string|null){
  requireClubAction(context,scope.clubId,'opponent_intelligence:read');
  const q='owner_club_id=eq.'+encodeURIComponent(scope.clubId)+'&opponent_club_id=eq.'+encodeURIComponent(opponent)+(match?'&season_id=eq.'+encodeURIComponent(scope.seasonId)+'&match_id=eq.'+encodeURIComponent(match):'');
  const rows=await this.request((match?'project_gm_opponent_reports':'project_gm_opponent_knowledge')+'?'+q);
  if(!Array.isArray(rows)||rows.length>1)throw new Error('Invalid document result.');return rows.length?this.map(rows[0],scope,opponent,match):null;
 }
 async save(context:AuthorizationContext,scope:ClubSeasonScope,opponent:string,match:string|null,command:SaveOpponentDocument){requireClubAction(context,scope.clubId,'opponent_intelligence:write');return this.map(await this.request('rpc/project_gm_save_opponent_document',{p_club_id:scope.clubId,p_season_id:scope.seasonId,p_opponent_id:opponent,p_match_id:match,p_command:command}),scope,opponent,match);}
}
import {boundedFetch as fetch} from '../request';
