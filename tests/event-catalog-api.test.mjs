import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as scopes from '../application/event-catalog-scope.server.mjs';
import * as transport from '../application/event-catalog-transport.server.mjs';
import {prepareNextPublicationCandidate} from '../scripts/prepare-next-publication-candidate.mjs';
import {prepareExpansionCandidate} from '../scripts/prepare-expansion-candidate.mjs';
import {prepareCombinedMatchPublication} from '../application/combined-match-publication.mjs';

const providerUrl='https://fkfzuvuiqlvioamcnyqe.supabase.co';
const workspace={clubId:'CLB_POLICE_TERO',seasonId:'SEA_2026_27'};
const candidates=[prepareNextPublicationCandidate(),prepareExpansionCandidate()];
const scope=scopes.resolveEventCatalogScope(workspace,providerUrl);
const commands=candidates.flatMap(c=>c.inputs.map(input=>{
 const prepared=prepareCombinedMatchPublication(input,undefined,input.reportPublication.bindings.map(b=>b.canonicalPlayerId));
 assert.equal(prepared.status,'READY');return prepared.command;
}));
function row(c){
 const e=c.event,f=c.facts;
 return {id:e.id,edition_id:e.editionId,provider_namespace:e.providerNamespace,provider_event_key:e.providerEventKey,
  home_club_id:e.homeClubId,away_club_id:e.awayClubId,published:true,review_reference:e.reviewReference,evidence_sha256:e.evidenceSha256,
  edition:{edition_id:e.editionId,audiences:[{edition_id:e.editionId,reader_club_id:c.readerClubId,active:true}]},
  current_revisions:[{event_id:e.id,revision:c.eventRevision,published:true,local_date:f.localDate,kickoff_at:f.kickoffAt,
   venue_name:f.venueName,status:f.status,home_score:f.homeScore,away_score:f.awayScore,content_sha256:c.eventHash,
   report_link:{event_id:e.id,event_revision:c.eventRevision,source_reference:c.sourceReference,report_revision:c.reportRevision,
    report:{source_reference:c.sourceReference,revision:c.reportRevision,reader_club_id:c.readerClubId,published:true,report_hash:c.reportHash,report:c.report}}}]};
}
test('runtime scope exactly matches both committed manifests, not candidate-only league mappings',()=>{
 assert.deepEqual(candidates.map(c=>c.manifestHash),[
  '0d4aae1a5c8ed3e89bdca65a23cc1baf88ecebcf8e4f92767e3d29063c4d350a',
  '1102c98bc4b9aca1bbf1ba43f3cae0addcfd9b61572ced9f30731b60fbb5a5bf']);
 const names=new Map();
 for(const c of candidates)for(const {mapping:m} of c.inputs){
  assert.equal(m.editionId,scope.editionId);
  for(const [id,name] of [[m.homeClubId,m.reportHome],[m.awayClubId,m.reportAway]]){
   if(names.has(id))assert.equal(names.get(id),name);
   names.set(id,name);
  }
 }
 assert.equal(scope.participants.length,9);
 assert.deepEqual(new Map(scope.participants.map(p=>[p.clubId,p.reportName])),names);
 assert.ok(scope.participants.every(p=>p.editionId===scope.editionId));
});
test('scope is exact to workspace and validation project; callers cannot mutate the registry',()=>{
 for(const w of [null,{}, {...workspace,clubId:'CLB_OTHER'},{...workspace,seasonId:'SEA_2025_26'}])assert.equal(scopes.resolveEventCatalogScope(w,providerUrl),null);
 for(const url of ['https://other.supabase.co',providerUrl+'/rest/v1',providerUrl+'?x=1',providerUrl+'#x','https://user@fkfzuvuiqlvioamcnyqe.supabase.co'])assert.equal(scopes.resolveEventCatalogScope(workspace,url),null);
 const changed=scopes.resolveEventCatalogScope(workspace,providerUrl);changed.participants[0].reportName='Changed';
 assert.deepEqual(scopes.resolveEventCatalogScope(workspace,providerUrl),scope);
});

const code=ts.transpileModule(readFileSync(new URL('../app/api/event-catalog/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
class AuthenticationRequiredError extends Error{}
class AuthorizationDeniedError extends Error{}
function route({denial,permissionDenial,active=workspace,rows=commands.map(row),range='0-7/8',ok=true,env={SUPABASE_URL:providerUrl,SUPABASE_PUBLISHABLE_KEY:'PUBLIC_KEY'},networkError=false}={}){
 const calls=[],exports={},order=[];
 const require=name=>{
  if(name==='next/server')return {NextResponse:{json:(body,options)=>({body,...options})}};
  if(name.endsWith('server-application'))return {authorizeProjectGmAccess:async(token,options)=>{order.push('authenticate');assert.equal(token,'TEST_TOKEN');assert.deepEqual(options,{renderedWorkspace:'active'});if(denial)throw denial;return {context:{},scope:active};}};
  if(name.endsWith('request-workspace.server'))return {requestWorkspaceOptions:()=>({renderedWorkspace:'active'})};
  if(name.endsWith('/session'))return {PROJECT_GM_ACCESS_TOKEN_COOKIE:'session'};
  if(name.endsWith('database-data-adapter.server'))return {authenticatedProviderHeaders:(key,token)=>({apikey:key,Authorization:'Bearer '+token})};
  if(name.endsWith('/authorization'))return {AuthenticationRequiredError,AuthorizationDeniedError,requireClubAction:(_c,club,action)=>{order.push('permission');assert.equal(club,active.clubId);assert.equal(action,'fixtures:read');if(permissionDenial)throw new AuthorizationDeniedError();}};
  if(name.endsWith('/request'))return {boundedFetch:async(url,init)=>{order.push('fetch');calls.push({url,init});if(networkError)throw Error('private upstream details');return {ok,json:async()=>rows,headers:new Headers(range===null?{}:{'content-range':range})};}};
  if(name.endsWith('event-catalog-scope.server.mjs'))return scopes;
  if(name.endsWith('event-catalog-transport.server.mjs'))return transport;
  throw Error(name);
 };
 new Function('require','exports','process',code)(require,exports,{env});
 return {calls,order,get:(query='')=>exports.GET({cookies:{get:()=>({value:'TEST_TOKEN'})},nextUrl:new URL('https://app.example/api/event-catalog'+query)})};
}
test('API verifies session and fixtures permission before any catalog IO',async()=>{
 for(const [options,status] of [[{denial:new AuthenticationRequiredError()},401],[{denial:new AuthorizationDeniedError()},403],[{permissionDenial:true},403]]){
  const r=route(options),result=await r.get();assert.equal(result.status,status);assert.equal(r.calls.length,0);assert.equal(result.headers['Cache-Control'],'no-store');
 }
});
test('API rejects all client scope/filter/duplicate parameters without provider IO',async()=>{
 for(const query of ['?readerClubId=CLB_OTHER','?editionId=CPS_OTHER','?limit=1','?season=2026%2F27&season=x']){
  const r=route();assert.equal((await r.get(query)).status,400);assert.deepEqual(r.order,['authenticate','permission']);assert.equal(r.calls.length,0);
 }
});
test('unsupported workspace/project is unavailable, never an invented grant or a default-club read',async()=>{
 for(const options of [{active:{...workspace,clubId:'CLB_OTHER'}},{active:{...workspace,seasonId:'SEA_2025_26'}},{env:{SUPABASE_URL:'https://other.supabase.co',SUPABASE_PUBLISHABLE_KEY:'PUBLIC_KEY'}}]){
  const r=route(options),result=await r.get();assert.equal(result.status,200);assert.equal(result.body.status,'unavailable');assert.equal(result.body.editionId,null);assert.deepEqual(result.body.events,[]);assert.equal(r.calls.length,0);
 }
});
test('API reads eight reviewed events in one scoped user-token request and whitelists output',async()=>{
 const r=route(),result=await r.get();assert.equal(result.status,200);assert.equal(result.body.status,'available');assert.equal(result.body.readableEventCount,8);
 assert.deepEqual(r.order,['authenticate','permission','fetch']);assert.equal(r.calls.length,1);
 const {url,init}=r.calls[0];assert.equal(new URL(url).searchParams.get('edition_id'),'eq.CPS_ENG008_001');
 assert.deepEqual(init.headers,{Authorization:'Bearer TEST_TOKEN',apikey:'PUBLIC_KEY',Prefer:'count=exact'});
 assert.equal(init.method,'GET');assert.equal(init.cache,'no-store');assert.equal(init.redirect,'error');
 assert.equal(result.headers['Cache-Control'],'no-store');assert.match(result.headers.Vary,/Cookie/);
 for(const name of ['review_reference','report_hash','evidence_sha256','TEST_TOKEN','PUBLIC_KEY'])assert.ok(!JSON.stringify(result.body).includes(name));
 assert.equal(result.body.events.find(e=>e.providerEventKey==='37654').away,'Phrae United');
});
test('API rejects invalid, partial, hidden-child and failed upstream reads, without retry/fallback',async()=>{
 const hidden=commands.map(row);hidden[0].edition.audiences=[];
 for(const options of [{ok:false},{networkError:true},{range:null},{range:'0-7/9'},{rows:hidden},{rows:[...commands.map(row),row(commands[0])],range:'0-8/9'},{env:{}}]){
  const r=route(options),result=await r.get();assert.equal(result.status,503);assert.deepEqual(result.body,{ok:false});assert.ok(r.calls.length<=1);
 }
});
test('no visible roots does not assert deletions or complete season coverage',async()=>{
 const r=route({rows:[],range:'*/0'}),result=await r.get();assert.equal(result.status,200);assert.equal(result.body.status,'unavailable');assert.deepEqual(result.body.events,[]);
});
