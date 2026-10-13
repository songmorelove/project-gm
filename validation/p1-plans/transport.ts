// Synthetic, in-memory transport for the isolated UI fixture. Never imported by app/.
import {emptyTactic} from '../../application/master-tactics';
import type {TacticEditorRecord} from '../../app/tactics';
import type {CoachingDocument} from '../../application/coaching-documents';

export type Scenario='ready'|'empty'|'read-only'|'load-failure'|'save-failure';
export function createPlanTransport(scenario:Scenario='ready') {
 let failingLoad=scenario==='load-failure',failingSave=scenario==='save-failure',loseResponse=false;
 const readOnly=scenario==='read-only';
 let tactics:TacticEditorRecord[]=scenario==='empty'?[]:[1,2].map(n=>({...emptyTactic(),id:`TAC_synthetic_${n}`,name:'Synthetic Line Up',revision:1,isActive:true,isDefault:n===1}));
 let documents:CoachingDocument[]=scenario==='empty'?[]:[1,2].map(n=>({id:`00000000-0000-4000-8000-00000000000${n}`,kind:'board',revision:1,payload:{name:'Synthetic Board',half:false,items:[{id:'note',kind:'text',x:440,y:250,label:'Synthetic QC only'}]},updated_at:'2026-10-04T00:00:00Z',data_category:'InternalData'}));
 const requests:{method:string;path:string;status:number}[]=[];
 const response=(method:string,path:string,status:number,data:unknown)=>{requests.push({method,path,status});return Response.json(data,{status});};
 return {
  requests,
  healthy(){failingLoad=false;failingSave=false;},
  failLoads(){failingLoad=true;},
  loseNextResponse(){loseResponse=true;},
  otherWriter(){tactics=tactics.map(t=>({...t,revision:t.revision+1,name:t.name+' · other edit'}));documents=documents.map(d=>({...d,revision:d.revision+1,payload:{...d.payload,name:d.payload.name+' · other edit'}}));},
  snapshot(){return structuredClone({tactics,documents});},
  async fetch(input:RequestInfo|URL,init:RequestInit={}) {
   const raw=typeof input==='string'?input:input instanceof URL?input.href:input.url;
   const url=new URL(raw,'http://127.0.0.1:5217');
   const path=url.pathname,method=init.method??'GET';
   if(url.origin!=='http://127.0.0.1:5217'||!['/api/tactics','/api/coaching-documents'].includes(path))throw Error('Synthetic fixture blocked an unexpected request.');
   if(method==='GET') {
    if(failingLoad)return response(method,path,503,{error:'Synthetic load failure'});
    return response(method,path,200,path==='/api/tactics'?{tactics,canWrite:!readOnly}:{documents:url.searchParams.get('kind')==='board'?documents:[],canWrite:!readOnly});
   }
   if(method!=='POST')return response(method,path,405,{});
   if(readOnly)return response(method,path,403,{});
   if(failingSave)return response(method,path,503,{});
   const command=JSON.parse(String(init.body));
   let data:unknown;
   if(path==='/api/tactics') {
    const old=tactics.find(t=>t.id===command.id);
    if(command.id&&(!old||old.revision!==command.expectedRevision))return response(method,path,409,{});
    const tactic={...command.tactic,id:old?.id??'TAC_'+crypto.randomUUID(),revision:(old?.revision??0)+1,isActive:command.isActive,isDefault:command.isDefault};
    tactics=[...tactics.filter(t=>t.id!==tactic.id),tactic];data={tactic};
   } else {
    const old=documents.find(d=>d.id===command.id);
    if((old?.revision??0)!==command.expectedRevision)return response(method,path,409,{});
    const document:CoachingDocument={id:command.id,revision:(old?.revision??0)+1,kind:command.kind,payload:command.payload,updated_at:'2026-10-04T00:00:00Z',data_category:'InternalData'};
    documents=[document,...documents.filter(d=>d.id!==document.id)];data={document};
   }
   if(loseResponse){loseResponse=false;requests.push({method,path,status:0});throw Error('Synthetic response lost after commit');}
   return response(method,path,200,data);
  },
 };
}
