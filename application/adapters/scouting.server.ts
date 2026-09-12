import {authenticatedProviderHeaders} from './database-data-adapter.server';
import {requireClubAction,type AuthorizationContext,type ClubSeasonScope} from '../authorization';
import {ScoutingConflict,ScoutingInvalid,validateScouting,type ScoutingRepository,type ScoutingState,type ScoutingCommand,type ScoutingRecord} from '../scouting';
export class ScoutingDatabaseAdapter implements ScoutingRepository{
 constructor(private token:string,private url=process.env.SUPABASE_URL??'',private key=process.env.SUPABASE_PUBLISHABLE_KEY??''){}
 private async rpc(name:string,body:unknown){
  if(!this.token||!this.url||!this.key)throw new Error('Authenticated scouting configuration unavailable.');
  const r=await fetch(this.url.replace(/\/$/,'')+'/rest/v1/rpc/'+name,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{...authenticatedProviderHeaders(this.key,this.token),'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(r.status===409)throw new ScoutingConflict('Changed since load. Reload before saving.');
  if(r.status===400||r.status===422)throw new ScoutingInvalid('Invalid record or evidence.');
  if(!r.ok)throw new Error('Scouting access unavailable.');return r.json();
 }
 async load(context:AuthorizationContext,scope:ClubSeasonScope):Promise<ScoutingState>{
  const read=context.grantedActions.includes('scouting:read')?'scouting:read':'recruitment:read';requireClubAction(context,scope.clubId,read);
  const state=await this.rpc('project_gm_scouting_context',{p_club_id:scope.clubId,p_season_id:scope.seasonId});
  if(state.clubId!==scope.clubId||state.seasonId!==scope.seasonId)throw new Error('Invalid returned workspace.');return state;
 }
 async save(context:AuthorizationContext,scope:ClubSeasonScope,command:ScoutingCommand):Promise<ScoutingRecord>{
  requireClubAction(context,scope.clubId,command.kind==='case'?'recruitment:write':'scouting:write');
  const r=await this.rpc('project_gm_save_scouting_record',{p_club_id:scope.clubId,p_season_id:scope.seasonId,p_command:command});
  if(r.owner_club_id!==scope.clubId||r.season_id!==scope.seasonId||r.player_id!==command.playerId||r.data_category!=='InternalData')throw new Error('Invalid returned record scope.');
  validateScouting({...command,id:r.id,expectedRevision:r.revision,content:r.content});return r;
 }
}
import {boundedFetch as fetch} from '../request';
