import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {readFile} from 'node:fs/promises';
import {createServer as createHttpServer} from 'node:http';
import {createHash} from 'node:crypto';
const vite=await createServer({configFile:false,appType:'custom',server:{middlewareMode:true,hmr:false}});after(()=>vite.close());
const d=await vite.ssrLoadModule('/application/opponent-intelligence.ts');
test('ENG015 PT409 native HTTP adapter makes one request, promptly maps conflict, and never retries',async()=>{
 const {OpponentIntelligenceDatabaseAdapter}=await vite.ssrLoadModule('/application/adapters/opponent-intelligence.server.ts');
 let calls=0;const server=createHttpServer((req,res)=>{calls++;assert.equal(req.method,'POST');assert.equal(req.url,'/rest/v1/rpc/project_gm_save_opponent_document');req.resume();res.writeHead(409,{'Content-Type':'application/json'});res.end(JSON.stringify({code:'PT409',message:'Stale revision'}));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{const adapter=new OpponentIntelligenceDatabaseAdapter('synthetic-non-jwt','http://127.0.0.1:'+server.address().port,'synthetic-public-key');
 const context={userId:'U',activeClubId:'A',grantedActions:['opponent_intelligence:read','opponent_intelligence:write']};
 const start=performance.now();await assert.rejects(adapter.save(context,{clubId:'A',seasonId:'S'},'B',null,{expectedRevision:1,snapshotKnowledgeRevision:null,content:{evidence:[],conclusions:[]}}),e=>e instanceof d.OpponentConflictError);
 assert.ok(performance.now()-start<2000,'409 should not incur a retry delay');await new Promise(r=>setTimeout(r,100));assert.equal(calls,1);
 const route=await readFile(new URL('../app/api/opponent-intelligence/route.ts',import.meta.url),'utf8');assert.match(route,/e instanceof OpponentConflictError\?409/);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
test('ENG015 additive correction preserves applied SQL and changes only the three audited business codes',async()=>{
 const original=await readFile(new URL('../supabase/migrations/20260909152338_eng015_opponent_intelligence.sql',import.meta.url),'utf8');
 // LF-normalized hash protects the immutable applied migration on Windows too.
 const forward=await readFile(new URL('../supabase/migrations/20260910011421_eng015_opponent_conflict_pt409.sql',import.meta.url),'utf8');
 const oldRpc=original.match(/create function public\.project_gm_save_opponent_document[\s\S]*?\$\$;/)[0];
 const newRpc=forward.match(/create or replace function public\.project_gm_save_opponent_document[\s\S]*?\$\$;/)[0];
 assert.equal((oldRpc.match(/errcode='40001'/g)||[]).length,3);assert.equal((newRpc.match(/errcode='PT409'/g)||[]).length,3);
 assert.equal(newRpc.replace('create or replace function','create function').replaceAll("errcode='PT409'","errcode='40001'").replaceAll('\r\n','\n'),oldRpc.replaceAll('\r\n','\n'));
 assert.match(forward,/differs from reviewed definition/);assert.doesNotMatch(forward,/create table|grant |revoke |create policy/i);
 assert.equal(createHash('sha256').update(original.replaceAll('\r\n','\n')).digest('hex'),'003ab5c4df2cc9cf24b41aacd6e44c871baa247dd9c13646dc776abd6827714f');
 const rollback=await readFile(new URL('../supabase/rollback/20260910011421_eng015_opponent_conflict_pt409.rollback.sql',import.meta.url),'utf8');assert.match(rollback,/differs from reviewed definition/);assert.doesNotMatch(rollback,/drop |delete from/i);
});
const content=()=>({evidence:[{id:'E1',source:'SYNTHETIC LOCAL ONLY',observedAt:'2026-09-09',subjectType:'Club',subjectId:'CLB_TEST',kind:'ManualObservation',classification:'INTERNAL STAFF ASSESSMENT',verification:'Unverified',confidence:'Unknown',note:'Disposable test observation; no public claim.',reference:null}],conclusions:[{id:'C1',section:'Weaknesses',category:'other',classification:'ANALYSIS',text:'Synthetic internal test only.',evidenceIds:['E1'],playerId:null,keyRole:null}]});
test('ENG015 evidence-backed content is cloned, never inferred or promoted',()=>{const original=content();const copy=d.validateOpponentContent(original);copy.evidence[0].note='edited';assert.notEqual(copy.evidence[0].note,original.evidence[0].note);assert.throws(()=>d.validateOpponentContent({...original,conclusions:[{...original.conclusions[0],evidenceIds:[]}]}));assert.throws(()=>d.validateOpponentContent({...original,evidence:[{...original.evidence[0],classification:'FACT'}]}));});
test('ENG015 rejects duplicate IDs, dangling evidence, invalid date/URL, fabricated key identity and revision',()=>{const c=content();for(const broken of [{...c,evidence:[...c.evidence,...c.evidence]},{...c,evidence:[{...c.evidence[0],observedAt:'2026-02-30'}]},{...c,evidence:[{...c.evidence[0],reference:'javascript:alert(1)'}]},{...c,conclusions:[{...c.conclusions[0],evidenceIds:['MISSING']}]},{...c,conclusions:[{...c.conclusions[0],section:'Key Players',playerId:'name only',keyRole:'Key Threat'}]}])assert.throws(()=>d.validateOpponentContent(broken));assert.throws(()=>d.validateOpponentSave({content:c,expectedRevision:0,snapshotKnowledgeRevision:null}));});
test('ENG015 service checks analyzing club permissions, reader deny, zero repository access on cross-club',async()=>{let calls=0;const repo={read:async()=>{calls++;return null;},save:async()=>{calls++;return {};}};const service=new d.OpponentIntelligenceService(repo);const scope={clubId:'A',seasonId:'S'};const reader={userId:'U',activeClubId:'A',grantedActions:['opponent_intelligence:read']};await service.read(reader,scope,'B',null);assert.equal(calls,1);assert.throws(()=>service.save(reader,scope,'B',null,{content:content(),expectedRevision:null,snapshotKnowledgeRevision:null}));assert.throws(()=>service.read({...reader,activeClubId:'B'},scope,'B',null));assert.equal(calls,1);});
test('ENG015 old-tab guard and authenticated JWT adapter remain used, with no service secret',async()=>{const source=await readFile(new URL('../application/opponent-application.server.ts',import.meta.url),'utf8');assert.match(source,/requireRenderedScope/);assert.match(source,/authorizeProjectGmAccess/);const adapter=await readFile(new URL('../application/adapters/opponent-intelligence.server.ts',import.meta.url),'utf8');assert.match(adapter,/authenticatedProviderHeaders/);assert.doesNotMatch(adapter,/SERVICE_ROLE|SECRET_KEY/);const ui=await readFile(new URL('../app/opponent-workspace.tsx',import.meta.url),'utf8');assert.match(ui,/Unknown \/ Insufficient/);assert.match(ui,/ANALYSIS/);assert.match(ui,/workspaceHeaders|useWorkspaceHeaders/);});
