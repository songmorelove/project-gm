import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {fingerprint} from '../application/ingestion.mjs';
import * as read from '../application/match-report-read.mjs';
import * as serverRead from '../application/published-match-report.server.mjs';
import {loadCorrectionFixture} from '../validation/pipe03-correction-fixture.mjs';
import {prepareCombinedMatchPublication} from '../application/combined-match-publication.mjs';
import {stateFromCommand} from '../validation/pipe03-correction-fixture.mjs';
import {readHistoryPage} from '../application/player-match-history-page.mjs';
const f=loadCorrectionFixture(),reference=f.receipt.sourceReference,report=f.original.reportPublication.report;
const row={source_reference:reference,revision:1,report,report_hash:fingerprint(report),reader_club_id:'CLB_POLICE_TERO',published:true};
const options={sourceReference:reference,readerClubId:'CLB_POLICE_TERO'};
test('published reader returns exactly one validated revision without internal review metadata',()=>{
 const data=serverRead.readPublishedMatchReport([row],'0-0/1',options);
 assert.deepEqual(Object.keys(data),['status','sourceReference','revision','report']);assert.equal(data.revision,1);
 assert.ok(read.validReportResponse(data,reference,report.home,report.away));
});
test('empty visibility is unavailable, not proof of absence; invalid/truncated/duplicate provider output fails closed',()=>{
 assert.deepEqual(serverRead.readPublishedMatchReport([],'*/0',options),{status:'unavailable',sourceReference:reference,revision:null,report:null});
 for(const [rows,range] of [[[],null],[[],'*/1'],[[row],null],[[row],'0-0/2'],[[row,row],'0-1/2']])assert.throws(()=>serverRead.readPublishedMatchReport(rows,range,options));
 for(const delta of [{reader_club_id:'CLB_OTHER'},{published:false},{revision:0},{source_reference:'wrong'},{report_hash:'a'.repeat(64)}])assert.throws(()=>serverRead.readPublishedMatchReport([{...row,...delta}],'0-0/1',options));
});
test('invalid football shape is rejected even if its hash is recomputed; nullable unknowns remain null',()=>{
 for(const alter of [r=>r.events=null,r=>r.events[0]=null,r=>r.homeScore=99,r=>r.lineups.home[0].name='',r=>r.lineups.home[0].starter='true',r=>r.date='2026-02-30',r=>r.attendance=-1,r=>r.events[0].side='other']){
  const r=structuredClone(report);alter(r);assert.throws(()=>serverRead.readPublishedMatchReport([{...row,report:r,report_hash:fingerprint(r)}],'0-0/1',options));
 }
 const r=structuredClone(report);for(const k of ['attendance','referee','kickoff','venue'])r[k]=null;r.lineups.home[0].position=null;
 assert.equal(serverRead.readPublishedMatchReport([{...row,report:r,report_hash:fingerprint(r)}],'0-0/1',options).report.attendance,null);
});
test('synthetic correction produces the same revision and goal attribution through Report and Profile readers',()=>{
 const corrected=prepareCombinedMatchPublication(f.correction,stateFromCommand(f.command),f.ids).command;
 const detail=serverRead.readPublishedMatchReport([{...row,report:corrected.report,revision:2,report_hash:corrected.reportHash}],'0-0/1',options);
 const p=corrected.performances.find(p=>p.canonicalPlayerId===f.newScorer);
 const history=readHistoryPage([{...row,report:corrected.report,revision:2,project_gm_public_match_performances:[{player_id:f.newScorer,performance:p}]}],'0-0/1',{playerId:f.newScorer,readerClubId:options.readerClubId,page:0});
 assert.equal(detail.revision,history.matches[0].revision);assert.equal(history.matches[0].goals,1);
 assert.equal(detail.report.events.find(e=>e.type==='goal').player,p.shirtNumber);
 assert.equal(history.matches[0].minutes,null);assert.equal(history.matches[0].assists,null);
});

const code=ts.transpileModule(readFileSync(new URL('../app/api/match-report/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
class AuthenticationRequiredError extends Error{}
class AuthorizationDeniedError extends Error{}
function route({denial,response=[row],range='0-0/1',providerOk=true}={}){
 const calls=[],exports={};
 const require=name=>{
  if(name==='next/server')return {NextResponse:{json:(body,options)=>({body,...options})}};
  if(name.endsWith('server-application'))return {authorizeProjectGmAccess:async token=>{assert.equal(token,'TEST_TOKEN');if(denial)throw denial;return {context:{},scope:{clubId:options.readerClubId}};}};
  if(name.endsWith('request-workspace.server'))return {requestWorkspaceOptions:()=>({})};
  if(name.endsWith('/session'))return {PROJECT_GM_ACCESS_TOKEN_COOKIE:'session'};
  if(name.endsWith('database-data-adapter.server'))return {authenticatedProviderHeaders:(key,token)=>({apikey:key,Authorization:'Bearer '+token})};
  if(name.endsWith('/authorization'))return {AuthenticationRequiredError,AuthorizationDeniedError,requireClubAction:(_c,club,action)=>{assert.equal(club,options.readerClubId);assert.equal(action,'fixtures:read');}};
  if(name.endsWith('/request'))return {boundedFetch:async(url,options)=>{calls.push({url,options});return {ok:providerOk,json:async()=>response,headers:new Headers({'content-range':range})};}};
  if(name.endsWith('match-report-read.mjs'))return read;
  if(name.endsWith('published-match-report.server.mjs'))return serverRead;
  throw Error(name);
 };
 new Function('require','exports','process',code)(require,exports,{env:{SUPABASE_URL:'https://test.example',SUPABASE_PUBLISHABLE_KEY:'PUBLIC_KEY'}});
 return {calls,get:query=>exports.GET({cookies:{get:()=>({value:'TEST_TOKEN'})},nextUrl:new URL('https://app.example/api/match-report?'+(query??new URLSearchParams({reference})))})};
}
test('API authenticates and enforces fixtures:read before provider access',async()=>{
 for(const [denial,status] of [[new AuthenticationRequiredError(),401],[new AuthorizationDeniedError(),403]]){
  const f=route({denial}),r=await f.get();assert.equal(r.status,status);assert.equal(f.calls.length,0);
 }
});
test('API validates bounded canonical reference and duplicate parameters without provider IO',async()=>{
 for(const query of ['', 'reference=x','reference='+encodeURIComponent('["thaileague","2026/27",226,-1]'),'reference='+encodeURIComponent(reference)+'&reference='+encodeURIComponent(reference)]){
  const f=route(),r=await f.get(query);assert.equal(r.status,400);assert.equal(f.calls.length,0);
 }
});
test('API is read-only, user-authorized, published-only, no-store and never trusts provider filters alone',async()=>{
 const f=route(),r=await f.get();assert.equal(r.status,200);assert.equal(r.headers['Cache-Control'],'no-store');
 const c=f.calls[0],url=new URL(c.url);
 assert.equal(url.searchParams.get('source_reference'),'eq.'+reference);assert.equal(url.searchParams.get('published'),'eq.true');
 assert.equal(url.searchParams.get('reader_club_id'),'eq.CLB_POLICE_TERO');assert.equal(url.searchParams.get('limit'),'2');
 assert.equal(c.options.headers.Authorization,'Bearer TEST_TOKEN');assert.equal(c.options.headers.Prefer,'count=exact');assert.equal(c.options.cache,'no-store');
 assert.equal((await route({providerOk:false}).get()).status,503);
 assert.equal((await route({response:[{...row,reader_club_id:'CLB_OTHER'}]}).get()).status,503);
 assert.equal((await route({response:[],range:'*/0'}).get()).body.status,'unavailable');
});
