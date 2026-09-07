import assert from 'node:assert/strict';
import test,{after} from 'node:test';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
const root=fileURLToPath(new URL('..',import.meta.url));
const vite=await createServer({root,configFile:false,appType:'custom',resolve:{alias:{'@':root}},server:{middlewareMode:true,hmr:false}});
after(()=>vite.close());
const domain=await vite.ssrLoadModule('/application/club-context.ts');
const a={clubId:'CLB_POLICE_TERO',seasonId:'SEA_2026_27',clubName:'Police Tero',seasonLabel:'2026/27',badgeUrl:null,membershipIds:['A']};
const b={...a,clubId:'CLB_ENG012_DEV',seasonId:'SEA_ENG012_DEV',clubName:'Synthetic DEV workspace',membershipIds:['B']};
test('ENG012 zero/one/multiple workspaces fail closed or require explicit selection',()=>{
 assert.throws(()=>domain.selectClubWorkspace([]));
 assert.equal(domain.selectClubWorkspace([a]),a);
 assert.throws(()=>domain.selectClubWorkspace([a,b]),domain.ClubSelectionRequiredError);
 assert.equal(domain.selectClubWorkspace([a,b],domain.workspaceKey(b)),b);
});
test('ENG012 tampered, removed membership, public opponent and stale season cannot select',()=>{
 for(const key of ['CLB_OPPONENT:SEA_2026_27',domain.workspaceKey(b),'CLB_POLICE_TERO:OLD',''])assert.throws(()=>domain.selectClubWorkspace([a],key));
 assert.throws(()=>domain.selectClubWorkspace([],domain.workspaceKey(a)));
});
test('ENG012 old-tab writes require the exact rendered Club and Season',()=>{
 domain.requireRenderedScope(a,domain.workspaceKey(a));
 for(const key of [null,undefined,domain.workspaceKey(b),'CLB_POLICE_TERO:OLD'])assert.throws(()=>domain.requireRenderedScope(a,key));
});
test('ENG012 application rechecks membership before repository reads and guards writes',async()=>{
 const app=await vite.ssrLoadModule('/application/server-application.ts');
 let list=[a,b],reads=0,writes=0;
 const accessBoundary={verifyAccessToken:async()=>({userId:'U'}),readAuthorizationContext:async(_u,clubId)=>({userId:'U',activeClubId:clubId,clubMembershipIds:['M'],roleAssignments:['editor'],grantedActions:['squad:read','fixtures:read','squad_depth:read','squad_depth:write'],authenticationTime:'test',sessionId:'test'}),
 loadSquadSnapshot:async()=>{reads++;return {squad:[],squadSeason:{label:'DEV'}};},loadFixtureSnapshot:async()=>({matches:[],competitions:[],fixtureSource:{label:'No source',url:''}}),loadSquadDepthSnapshot:async(_c,s)=>({depth:{...s,chartId:null,groups:[]}}),saveSquadDepthPosition:async()=>{writes++;}};
 const options={accessBoundary,adapterName:'database',workspaceRepository:{listAuthorizedWorkspaces:async()=>list},selectedWorkspace:domain.workspaceKey(b)};
 const result=await app.loadProjectGmApplication('synthetic',options);
 assert.equal(result.workspace.clubId,b.clubId);assert.equal(result.queries.getSquad().length,0);assert.equal(result.queries.getFixtures().length,0);
 await assert.rejects(app.saveSquadDepthPosition('synthetic',{}, {...options,renderedWorkspace:domain.workspaceKey(a)}));assert.equal(writes,0);
 list=[a];const before=reads;await assert.rejects(app.loadProjectGmApplication('synthetic',options));assert.equal(reads,before);
});

test('ENG012 database adapters allow truthful empty data and reject foreign response scope',async()=>{
 const adapter=await vite.ssrLoadModule('/application/adapters/database-data-adapter.server.ts');
 const previousFetch=globalThis.fetch,previousUrl=process.env.SUPABASE_URL;
 process.env.SUPABASE_URL='https://synthetic.invalid';
 let foreign=false;
 globalThis.fetch=async url=>Response.json(String(url).includes('squad_season')?[{club_id:foreign?'FOREIGN':b.clubId,season_id:b.seasonId,label:'DEV',cutoff_label:'07 Sep 2026',competitive_matches_played:0,stats_source_name:'Synthetic',stats_source_url:''}]:[]);
 try{
 const squad=await adapter.loadDatabaseSnapshotWithHeaders({},b.clubId,b.seasonId);assert.deepEqual(squad.squad,[]);
 const fixtures=await adapter.loadFixtureDatabaseSnapshotWithHeaders({},b.clubId,b.seasonId);assert.deepEqual(fixtures.matches,[]);assert.deepEqual(fixtures.competitions,[]);
 const depth=await adapter.loadSquadDepthDatabaseSnapshotWithHeaders({},b.clubId,b.seasonId);assert.equal(depth.depth.clubId,b.clubId);assert.deepEqual(depth.depth.groups,[]);
 foreign=true;await assert.rejects(adapter.loadDatabaseSnapshotWithHeaders({},b.clubId,b.seasonId),/scope mismatch/);
 }finally{globalThis.fetch=previousFetch;if(previousUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=previousUrl;}
});
