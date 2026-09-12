import {authorizeProjectGmAccess,type ServerApplicationOptions} from './server-application';
import {requireRenderedScope} from './club-context';
import {TrainingService} from './training';
import {TrainingDatabaseAdapter} from './adapters/training.server';
export async function trainingApplication(token:string|undefined,options:ServerApplicationOptions={}){
 const {context,scope,workspace,workspaces}=await authorizeProjectGmAccess(token,options);
 const repository=new TrainingDatabaseAdapter(token!);const service=new TrainingService(repository);
 return {workspace,workspaces,load:()=>repository.load(context,scope),save:(value:unknown)=>{requireRenderedScope(scope,options.renderedWorkspace??null);return service.save(context,scope,value);}};
}
