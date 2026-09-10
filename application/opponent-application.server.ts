import {authorizeProjectGmAccess,type ServerApplicationOptions} from './server-application';
import {requireRenderedScope} from './club-context';
import {OpponentIntelligenceService} from './opponent-intelligence';
import {OpponentIntelligenceDatabaseAdapter} from './adapters/opponent-intelligence.server';
export async function opponentApplication(token:string|undefined,opponentId:string|null,matchId:string|null,options:ServerApplicationOptions={}){
 const {context,scope,workspace,workspaces}=await authorizeProjectGmAccess(token,options);
 const repository=new OpponentIntelligenceDatabaseAdapter(token!);
 const overview=await repository.overview(context,scope,opponentId,matchId);
 const service=new OpponentIntelligenceService(repository);
 return {workspace,workspaces,overview,canWrite:context.grantedActions.includes('opponent_intelligence:write'),
  read:()=>service.read(context,scope,overview.opponentId,matchId),
  knowledge:()=>service.read(context,scope,overview.opponentId,null),
  save:(value:unknown)=>{requireRenderedScope(scope,options.renderedWorkspace??null);return service.save(context,scope,overview.opponentId,matchId,value);}};
}
