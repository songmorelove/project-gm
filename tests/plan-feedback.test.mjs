import assert from 'node:assert/strict';
import test,{after} from 'node:test';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const vite=await createServer({configFile:false,appType:'custom',root,resolve:{alias:{'@':root}},server:{hmr:false,middlewareMode:true}});
after(()=>vite.close());
const {planSaveFailure,planLoadFailure}=await vite.ssrLoadModule('/application/plan-feedback.ts');
const {createPlanTransport}=await vite.ssrLoadModule('/validation/p1-plans/transport.ts');

test('conflict offers copy or list refresh, never browser reload',()=>{
 const text=planSaveFailure(409);assert.match(text,/draft is still in this editor/);assert.match(text,/Save a copy/);assert.match(text,/Refresh library/);assert.doesNotMatch(text,/Reload|saved successfully/i);
});
test('unknown save outcome does not claim the write failed or succeeded',()=>{
 assert.match(planSaveFailure(503),/Could not confirm/);assert.match(planSaveFailure(503),/Check Plans before retrying/);
});
test('load failures are distinguished from valid empty/read-only lists',()=>{
 assert.match(planLoadFailure(503),/Could not load/);assert.match(planLoadFailure(401),/session/);assert.match(planSaveFailure(403),/not been saved/);assert.match(planSaveFailure(400),/name and selections/);
});

const post=(transport,path,command)=>transport.fetch(path,{method:'POST',body:JSON.stringify(command)});
const boardCommand=(doc)=>({id:doc.id,expectedRevision:doc.revision,kind:'board',payload:{...doc.payload,name:'Changed synthetic draft'}});
test('fixture is fail-closed: no external or unrecognized API requests',async()=>{
 const t=createPlanTransport();
 await assert.rejects(()=>t.fetch('https://example.com/api/tactics'),/blocked/);
 await assert.rejects(()=>t.fetch('/api/auth/login'),/blocked/);
 assert.equal(t.requests.length,0);
});
test('fixture models recoverable read failure without modifying stored records',async()=>{
 const t=createPlanTransport('load-failure'),before=t.snapshot();
 assert.equal((await t.fetch('/api/coaching-documents?kind=board')).status,503);
 t.healthy();assert.equal((await t.fetch('/api/coaching-documents?kind=board')).status,200);
 assert.deepEqual(t.snapshot(),before);
});
test('fixture models reader and transient save errors without writes',async()=>{
 for(const [mode,status] of [['read-only',403],['save-failure',503]]){
  const t=createPlanTransport(mode),before=t.snapshot();
  assert.equal((await post(t,'/api/coaching-documents',boardCommand(before.documents[0]))).status,status);
  assert.deepEqual(t.snapshot(),before);
 }
});
test('fixture enforces Board revisions and saves recovery copies separately',async()=>{
 const t=createPlanTransport(),command=boardCommand(t.snapshot().documents[0]);
 t.otherWriter();const other=t.snapshot();
 assert.equal((await post(t,'/api/coaching-documents',command)).status,409);
 assert.deepEqual(t.snapshot(),other);
 assert.equal((await post(t,'/api/coaching-documents',{...command,id:'00000000-0000-4000-8000-000000000003',expectedRevision:0})).status,200);
 assert.equal(t.snapshot().documents.length,3);assert.deepEqual(t.snapshot().documents.slice(1),other.documents);
});
test('fixture enforces Line Up revisions without overwriting another writer',async()=>{
 const t=createPlanTransport(),old=t.snapshot().tactics[0];
 t.otherWriter();const before=t.snapshot();
 assert.equal((await post(t,'/api/tactics',{id:old.id,expectedRevision:old.revision,tactic:old,isActive:true,isDefault:false})).status,409);
 assert.deepEqual(t.snapshot(),before);
});
test('lost response can follow a committed write; a read reveals the saved revision',async()=>{
 const t=createPlanTransport(),command=boardCommand(t.snapshot().documents[0]);
 t.loseNextResponse();await assert.rejects(()=>post(t,'/api/coaching-documents',command),/response lost/);
 const read=await (await t.fetch('/api/coaching-documents?kind=board')).json();
 assert.equal(read.documents[0].revision,2);assert.equal(read.documents[0].payload.name,command.payload.name);
 assert.equal(t.requests.filter(r=>r.method==='POST').length,1);
 assert.equal((await post(t,'/api/coaching-documents',command)).status,409);
 assert.equal(t.snapshot().documents.length,2);
});
