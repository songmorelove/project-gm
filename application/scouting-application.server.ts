import {authorizeProjectGmAccess,type ServerApplicationOptions} from './server-application';
import {requireRenderedScope} from './club-context';
import {ScoutingService} from './scouting';
import {ScoutingDatabaseAdapter} from './adapters/scouting.server';
export async function scoutingApplication(token:string|undefined,options:ServerApplicationOptions={}){
 const {context,scope,workspace,workspaces}=await authorizeProjectGmAccess(token,options);
 const repository=new ScoutingDatabaseAdapter(token!);const service=new ScoutingService(repository);
 return {workspace,workspaces,load:()=>repository.load(context,scope),save:(value:unknown)=>{requireRenderedScope(scope,options.renderedWorkspace??null);return service.save(context,scope,value);}};
}
