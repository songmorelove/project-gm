import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as historyPage from '../application/player-match-history-page.mjs';
const source=readFileSync(new URL('../app/api/player-match-history/route.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
class AuthenticationRequiredError extends Error{}
class AuthorizationDeniedError extends Error{}
function fixture({denial=null,response=[],providerOk=true,providerStatus=200,contentRange=Array.isArray(response)?(response.length?'0-'+(response.length-1)+'/'+response.length:'*/0'):null}={}){
 const calls=[];const exports={};
 const require=name=>{
  if(name==='next/server')return {NextResponse:{json:(body,options)=>({body,...options})}};
  if(name.endsWith('server-application'))return {authorizeProjectGmAccess:async token=>{assert.equal(token,'TEST_USER_TOKEN');if(denial)throw denial;return {context:{},scope:{clubId:'CLB_POLICE_TERO'}};}};
  if(name.endsWith('request-workspace.server'))return {requestWorkspaceOptions:()=>({})};
  if(name.endsWith('/session'))return {PROJECT_GM_ACCESS_TOKEN_COOKIE:'session'};
  if(name.endsWith('player-match-history-page.mjs'))return historyPage;
  if(name.endsWith('database-data-adapter.server'))return {authenticatedProviderHeaders:(key,token)=>({apikey:key,Authorization:'Bearer '+token})};
  if(name.endsWith('/authorization'))return {AuthenticationRequiredError,AuthorizationDeniedError,requireClubAction:(_context,club,action)=>{assert.equal(club,'CLB_POLICE_TERO');assert.equal(action,'fixtures:read');}};
  if(name.endsWith('/request'))return {boundedFetch:async(url,options)=>{calls.push({url,options});return {ok:providerOk,status:providerStatus,headers:{get:()=>contentRange},json:async()=>Array.isArray(response)?response.map(row=>({...row.project_gm_public_match_revisions,source_reference:row.source_reference,revision:row.revision,project_gm_public_match_performances:[{player_id:row.performance?.canonicalPlayerId,performance:row.performance}]})):response};}};
  throw Error('Unexpected import '+name);
 };
 new Function('require','exports','process',code)(require,exports,{env:{SUPABASE_URL:'https://validation.invalid',SUPABASE_PUBLISHABLE_KEY:'PUBLIC_TEST_KEY'}});
 const get=(player,page)=>exports.GET({cookies:{get:()=>({value:'TEST_USER_TOKEN'})},nextUrl:{searchParams:new URLSearchParams({...player===null?{}:{player},...page===undefined?{}:{page}})}});
 return {get,calls};
}
test('history API denies unauthenticated and unauthorized requests before provider reads',async()=>{
 for(const [denial,status] of [[new AuthenticationRequiredError(),401],[new AuthorizationDeniedError(),403]]){
  const f=fixture({denial});const r=await f.get('PLY_000039');assert.equal(r.status,status);assert.equal(f.calls.length,0);assert.equal(r.headers['Cache-Control'],'no-store');
 }
});
test('history API rejects malformed player IDs without interpolating query syntax',async()=>{
 for(const player of [null,'invalid','PLY_000039&player_id=neq.PLY_000001']){const f=fixture();assert.equal((await f.get(player)).status,400);assert.equal(f.calls.length,0);}
});
const reference='["thaileague","2026/27",226,35]';
const validRow={source_reference:reference,revision:1,performance:{fixtureReference:reference,revision:1,canonicalPlayerId:'PLY_000039',club:'PATTAYA UNITED',starter:true,appeared:true,goals:0,ownGoals:0,minutes:null,assists:null},project_gm_public_match_revisions:{reader_club_id:'CLB_POLICE_TERO',published:true,report:{season:'2026/27',tournament:226,sourceMatchNumber:35,date:'2026-09-20',home:'PATTAYA UNITED',away:'Phrae United',homeScore:0,awayScore:3}}};
const withMatch=(number,date='2026-09-20')=>{
 const row=structuredClone(validRow),ref=JSON.stringify(['thaileague','2026/27',226,number]);
 row.source_reference=ref;row.performance.fixtureReference=ref;row.project_gm_public_match_revisions.report.sourceMatchNumber=number;row.project_gm_public_match_revisions.report.date=date;return row;
};
test('history API uses user authorization, published revision and audience scope',async()=>{
 const f=fixture({response:[validRow]});
 const r=await f.get('PLY_000039');assert.equal(r.status,200);assert.equal(r.body.matches[0].selection,'Started');assert.equal(r.body.matches[0].opponent,'Phrae United');assert.equal(r.body.matches[0].minutes,null);
 const call=f.calls[0],url=new URL(call.url);assert.equal(url.pathname,'/rest/v1/project_gm_public_match_revisions');assert.equal(url.searchParams.get('project_gm_public_match_performances.player_id'),'eq.PLY_000039');assert.equal(url.searchParams.get('published'),'eq.true');assert.equal(url.searchParams.get('reader_club_id'),'eq.CLB_POLICE_TERO');assert.equal(call.options.headers.Authorization,'Bearer TEST_USER_TOKEN');assert.equal(call.options.headers.apikey,'PUBLIC_TEST_KEY');assert.equal(call.options.cache,'no-store');
 assert.equal(url.searchParams.get('limit'),'5');assert.equal(url.searchParams.get('offset'),'0');assert.equal(url.searchParams.get('order'),'report->>date.desc,source_reference.asc,revision.desc');assert.equal(call.options.headers.Prefer,'count=exact');assert.equal(r.body.matches[0].sourceReference,reference);assert.equal(r.body.matches[0].revision,1);
});

test('returned audience, publication, team and factual shape are verified independently of query filters',async()=>{
 const badRows=[
  {...validRow,project_gm_public_match_revisions:{...validRow.project_gm_public_match_revisions,reader_club_id:'OTHER'}},
  {...validRow,project_gm_public_match_revisions:{...validRow.project_gm_public_match_revisions,published:false}},
  ...[{club:'OTHER'},{starter:'false'},{starter:true,appeared:false},{goals:-1},{goals:'1'},{minutes:undefined},{assists:-1}].map(change=>({...validRow,performance:{...validRow.performance,...change}})),
  ...[{date:'2026-02-30'},{homeScore:-1},{away:null}].map(change=>({...validRow,project_gm_public_match_revisions:{...validRow.project_gm_public_match_revisions,report:{...validRow.project_gm_public_match_revisions.report,...change}}}))
 ];
 for(const bad of badRows){const r=await fixture({response:[bad]}).get('PLY_000039');assert.equal(r.status,503);assert.deepEqual(r.body,{ok:false});}
});

test('same-day matches retain separate stable identities and latest dates sort first',async()=>{
 const r=await fixture({response:[withMatch(36,'2026-09-21'),withMatch(34),withMatch(35)]}).get('PLY_000039');
 assert.equal(r.status,200);assert.deepEqual(r.body.matches.map(m=>JSON.parse(m.sourceReference)[3]),[36,34,35]);
});
test('duplicate match, wrong reference and mismatched revision reject the entire response',async()=>{
 for(const response of [[validRow,validRow],[{...validRow,revision:2}],[{...validRow,source_reference:'wrong'}]])assert.equal((await fixture({response}).get('PLY_000039')).status,503);
});
test('bounded pages and provider truncation never masquerade as complete history',async()=>{
 const response=Array.from({length:6},(_,i)=>withMatch(i+1));
 assert.equal((await fixture({response}).get('PLY_000039')).status,503);
 for(const contentRange of [null,'0-0/*','0-0/2','1-1/1','0-1/1'])assert.equal((await fixture({response:[validRow],contentRange}).get('PLY_000039')).status,503);
 assert.deepEqual((await fixture().get('PLY_000039')).body,{matches:[],page:0,pageSize:5,total:0,hasPrevious:false,hasNext:false});
});

test('page query is bounded, forwarded as offset and stale page is recoverable',async()=>{
 for(const page of ['-1','1.5','01','1&offset=0','100000','']){const f=fixture();assert.equal((await f.get('PLY_000039',page)).status,400);assert.equal(f.calls.length,0);}
 const f=fixture({response:[validRow],contentRange:'5-5/6'}),r=await f.get('PLY_000039','1');assert.equal(r.status,200);assert.equal(r.body.page,1);assert.equal(r.body.hasNext,false);assert.equal(new URL(f.calls[0].url).searchParams.get('offset'),'5');
 assert.equal((await fixture({providerOk:false,providerStatus:416}).get('PLY_000039','1')).status,409);
 assert.equal((await fixture().get('PLY_000039','1')).status,409);
});
test('provider failure or foreign identity never leaks a partial successful result',async()=>{
 for(const options of [{providerOk:false},{response:{}},{response:[{performance:{canonicalPlayerId:'PLY_000040'},project_gm_public_match_revisions:{report:{}}}]}]){
  const r=await fixture(options).get('PLY_000039');assert.equal(r.status,503);assert.deepEqual(r.body,{ok:false});
 }
});
