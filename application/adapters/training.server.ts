import {authenticatedProviderHeaders} from './database-data-adapter.server';
import {requireClubAction,type AuthorizationContext,type ClubSeasonScope} from '../authorization';
import {TrainingConflict,TrainingInvalid,validateTraining,type TrainingRepository,type TrainingState,type TrainingCommand,type TrainingRecord,type OperationRecord} from '../training';
export class TrainingDatabaseAdapter implements TrainingRepository{
 constructor(private token:string,private url=process.env.SUPABASE_URL??'',private key=process.env.SUPABASE_PUBLISHABLE_KEY??''){}
 private async rpc(name:string,body:unknown){
  if(!this.token||!this.url||!this.key)throw new Error('Authenticated training configuration unavailable.');
  const r=await fetch(this.url.replace(/\/$/,'')+'/rest/v1/rpc/'+name,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{...authenticatedProviderHeaders(this.key,this.token),'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(r.status===409)throw new TrainingConflict('Changed since load. Reload before saving.');
  if(r.status===400||r.status===422)throw new TrainingInvalid('Invalid schedule or participation.');
  if(!r.ok)throw new Error('Training access unavailable.');return r.json();
 }
 async load(context:AuthorizationContext,scope:ClubSeasonScope):Promise<TrainingState>{
  requireClubAction(context,scope.clubId,context.grantedActions.includes('training:read')?'training:read':'football_operations:read');
  const state=await this.rpc('project_gm_training_context',{p_club_id:scope.clubId,p_season_id:scope.seasonId});
  if(state.clubId!==scope.clubId||state.seasonId!==scope.seasonId)throw new Error('Invalid returned workspace.');return state;
 }
 async save(context:AuthorizationContext,scope:ClubSeasonScope,command:TrainingCommand):Promise<TrainingRecord|OperationRecord>{
  requireClubAction(context,scope.clubId,command.kind==='session'?'training:write':'football_operations:write');
  const r=await this.rpc('project_gm_save_training_record',{p_club_id:scope.clubId,p_season_id:scope.seasonId,p_command:command});
  if(r.owner_club_id!==scope.clubId||r.season_id!==scope.seasonId||r.data_category!=='InternalData')throw new Error('Invalid returned scope.');
  validateTraining({...command,id:r.id,expectedRevision:r.revision,content:r.content});return r;
 }
}
