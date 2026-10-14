import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const root=new URL('../',import.meta.url);
const compile=path=>ts.transpileModule(readFileSync(new URL(path,root),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,jsxFactory:'h'},
}).outputText;
const ownClub={id:'thaileague:club:94',name:'Police Tero FC'};
const otherClub={id:'thaileague:club:42',name:'Phrae United'};
const ownWorkspace={clubId:'CLB_POLICE_TERO',clubName:ownClub.name,seasonId:'SEA_2026_27',seasonLabel:'2026/27'};
const ownSquad=Object.freeze([{id:'private-workspace-player'}]);
const selection=({club=ownClub,season='2026/27',error=null}={})=>({
  mainClubId:club?.id??'',club,season,error,available:error===null,key:JSON.stringify([club?.id??'',season]),
});
const context=update=>({ready:true,selection:selection(update)});

// Only inspect the presentation boundary. The private tactics component, API
// readers, authorization modules and browser are never loaded or invoked here.
function boundary(path,exportName){
  const state={context:context(),workspace:ownWorkspace},elements=[];
  function TacticsView(){throw Error('Private tactics must stay a stub');}
  function TemporaryTacticsWorkspace(){throw Error('Temporary tactics must stay a stub');}
  function PublicContextUnavailable(){throw Error('Empty state must stay a stub');}
  const h=(type,props,...children)=>{const node={type,props:props??{},children};elements.push(node);return node;};
  const imports=name=>{
    if(name==='./public-football-context')return {usePublicFootballContext:()=>state.context,PublicContextUnavailable};
    if(name==='./club-workspace')return {useClubWorkspace:()=>state.workspace};
    if(name==='./tactics')return {TacticsView};
    if(name.endsWith('football-store'))return {seasonData:()=>({seasonLabel:'2026/27'})};
    if(name==='./temporary-tactics')return {TemporaryTacticsWorkspace};
    // ProjectGmClient's wrapper must not execute hooks or descend into its
    // account-backed content while its public selection is unresolved.
    return {};
  };
  const exports={};new Function('require','exports','h',compile(path))(imports,exports,h);
  return {state,TacticsView,TemporaryTacticsWorkspace,PublicContextUnavailable,elements,render(props={squad:ownSquad}){elements.length=0;return exports[exportName](props);}};
}
const tactics=()=>boundary('app/presentation-tactics.tsx','PresentationTactics');
const client=()=>boundary('app/project-gm-client.tsx','default');
const clientProps=()=>({squad:ownSquad,canWriteSquadDepth:false,squadDepth:{groups:[]},squadSeason:{label:'2026/27'},fixtures:[],fixtureSource:{},competition:null});
const assertNoTactics=f=>assert.equal(f.elements.some(node=>node.type===f.TacticsView),false);
const assertNoClientContent=f=>assert.equal(f.elements.some(node=>node.type?.name==='ProjectGmContent'),false);

test('legacy tactics without a public context preserves its authorized workspace behavior',()=>{
  const f=tactics();f.state.context=null;
  const tree=f.render();assert.equal(tree.type,f.TacticsView);assert.equal(tree.props.squad,ownSquad);
});

test('tactics waits for the URL context before constructing its private component',()=>{
  const f=tactics();f.state.context={...context(),ready:false};
  const tree=f.render();assert.equal(tree.type,'p');assert.equal(tree.props.role,'status');
  assert.match(tree.children.join(''),/Loading club/);assertNoTactics(f);
});

test('every invalid or unavailable public selection blocks private tactics even when labels match',()=>{
  const f=tactics();
  for(const error of ['unknown-club','unknown-season','unavailable-season']){
    f.state.context=context({error});const tree=f.render();
    assert.equal(tree.type,f.PublicContextUnavailable,error);assert.equal(tree.props.title,'Tactics');assertNoTactics(f);
  }
  f.state.context=context({club:null,error:'unknown-club'});
  assert.equal(f.render().type,f.PublicContextUnavailable);assertNoTactics(f);
});

test('valid public clubs use their own temporary context without the private squad or saved-plan reader',()=>{
  const f=tactics();
  for(const update of [{club:ownClub},{club:otherClub}]){
    f.state.context=context(update);const tree=f.render();
    assert.equal(tree.type,f.TemporaryTacticsWorkspace);assertNoTactics(f);
    assert.equal(tree.props.club,update.club.name);assert.equal(tree.props.season,'2026/27');
    assert.equal(tree.props.key,`${f.state.context.selection.key}:${ownWorkspace.clubId}:${ownWorkspace.seasonId}`);
    assert.equal(Object.hasOwn(tree.props,'squad'),false);
  }
});

test('a public selection is not treated as an authorized private workspace',()=>{
  const f=tactics();f.state.workspace=null;
  assert.equal(f.render().type,f.PublicContextUnavailable);assertNoTactics(f);
});

test('changing the authorized reader also remounts temporary state without changing public context',()=>{
  const f=tactics(),before=f.render();f.state.workspace={...ownWorkspace,seasonId:'OTHER_READER_SEASON'};
  const after=f.render();assert.equal(after.type,f.TemporaryTacticsWorkspace);assert.notEqual(before.props.key,after.props.key);
  assert.equal(after.props.club,before.props.club);assert.equal(after.props.season,before.props.season);assertNoTactics(f);
});

test('matching own-club public selection also uses temporary tactics without forwarding private props',()=>{
  const f=tactics();const tree=f.render();
  assert.equal(tree.type,f.TemporaryTacticsWorkspace);assertNoTactics(f);
  assert.deepEqual(Object.keys(tree.props).sort(),['club','key','season']);
});

test('tactics rechecks the boundary on context changes instead of retaining the previous allowed view',()=>{
  const f=tactics(),own=f.render();assert.equal(own.type,f.TemporaryTacticsWorkspace);
  f.state.context=context({club:otherClub});const other=f.render();assert.equal(other.type,f.TemporaryTacticsWorkspace);assertNoTactics(f);assert.notEqual(other.props.key,own.props.key);
  f.state.context={...context(),ready:false};assert.equal(f.render().props.role,'status');assertNoTactics(f);
  f.state.context=context({season:'2025/26',error:'unavailable-season'});assert.equal(f.render().type,f.PublicContextUnavailable);assertNoTactics(f);
  f.state.context=context();assert.equal(f.render().type,f.TemporaryTacticsWorkspace);assertNoTactics(f);
});

test('client wrapper leaves the legacy no-provider path unchanged',()=>{
  const f=client(),props=clientProps();f.state.context=null;
  const tree=f.render(props);assert.equal(tree.type.name,'ProjectGmContent');assert.equal(tree.props.squad,ownSquad);
  assert.equal(Object.hasOwn(tree.props,'viewingClub'),false);assert.equal(Object.hasOwn(tree.props,'viewingSeason'),false);
});

test('client wrapper does not construct account-backed content during loading or invalid public selection',()=>{
  const f=client();f.state.context={...context({club:otherClub}),ready:false};
  assert.equal(f.render(clientProps()).props.role,'status');assertNoClientContent(f);
  for(const update of [{club:null,error:'unknown-club'},{error:'unknown-season'},{season:'2025/26',error:'unavailable-season'}]){
    f.state.context=context(update);assert.equal(f.render(clientProps()).type,f.PublicContextUnavailable);assertNoClientContent(f);
  }
});

test('client wrapper supplies exact public labels and a remount key without granting workspace permissions',()=>{
  const f=client(),props=clientProps(),own=f.render(props);
  f.state.context=context({club:otherClub});const other=f.render(props);
  assert.equal(other.type.name,'ProjectGmContent');assert.equal(other.props.viewingClub,otherClub.name);
  assert.equal(other.props.viewingSeason,'2026/27');assert.equal(other.props.key,f.state.context.selection.key);
  assert.notEqual(other.props.key,own.props.key,'club changes must clear local profile/report state');
  assert.equal(other.props.squad,ownSquad,'public selection must not replace the authorized server prop');
  assert.equal(other.props.canWriteSquadDepth,false,'URL viewing context must not grant write access');
  f.state.context=context({season:'2025/26'});assert.notEqual(f.render(props).props.key,own.props.key,'season changes must clear local state');
  f.state.context=context({club:null,error:'unknown-club'});assert.equal(f.render(props).type,f.PublicContextUnavailable);assertNoClientContent(f);
});

function profileFixture(publicPresentation){
  const player={id:'PLY_QC_PROFILE',name:'Profile QC Player',shirtNumber:1,positionCode:'GK',nationality:'Thailand',secondNationality:null,
    dateOfBirth:null,heightCm:null,preferredFoot:'Right',appearances:null,goals:null,assists:null,averageRating:null,recentForm:[],
    joinDate:null,contractEnd:null,contractDataStatus:'Unknown',loanStatus:'Unknown',squadSourceName:null,squadSourceUrl:null,contractSourceUrl:null};
  const props={...clientProps(),canWriteSquadDepth:true,squad:[player],squadSeason:{label:'2026/27',cutoff:'26 Aug 2026',competitiveMatchesPlayed:0}};
  const states=[],effects=[];let cursor=0;
  const h=(type,props,...children)=>({type,props:props??{},children});
  const imports=name=>{
    if(name==='react')return {
      useState:initial=>{const index=cursor++;if(!(index in states))states[index]=typeof initial==='function'?initial():initial;
        return [states[index],next=>{states[index]=typeof next==='function'?next(states[index]):next;}];},
      useRef:initial=>({current:initial}),useEffect:fn=>effects.push(fn),useCallback:fn=>fn,useMemo:fn=>fn(),
    };
    if(name==='./club-workspace')return {useClubWorkspace:()=>ownWorkspace};
    if(name==='./public-football-context')return {usePublicFootballContext:()=>publicPresentation?context():null};
    if(name==='./squad-filters')return {positionGroup:()=> 'GK'};
    return {};
  };
  const window={location:new URL('https://workspace.test/#squad/'+player.id),addEventListener(){},removeEventListener(){}};
  const exports={};new Function('require','exports','h','React','window','document','queueMicrotask',compile('app/project-gm-client.tsx'))(
    imports,exports,h,{Fragment:'fragment'},window,{},fn=>fn());
  const render=()=>{cursor=0;effects.length=0;const boundary=exports.default(props);return boundary.type(boundary.props);};
  render();for(const effect of effects)effect();const tree=render();
  const flatten=node=>node&&typeof node==='object'?[node,...(node.children??[]).flat(Infinity).flatMap(flatten)]:[];
  return {player,nodes:flatten(tree)};
}

test('own-club public profile remains readable but cannot link into parked durable-write modules',()=>{
  const f=profileFixture(true);
  assert.ok(f.nodes.some(node=>node.props['aria-label']==='Player profile'),'profile is actually open');
  assert.ok(f.nodes.some(node=>node.type==='h1'&&node.children.includes(f.player.name)));
  assert.ok(f.nodes.some(node=>node.props['aria-label']==='Back to Squad'),'presentation navigation remains available');
  assert.equal(f.nodes.some(node=>node.props.className==='dossier-actions'),false);
  assert.equal(f.nodes.some(node=>node.type==='a'&&/^\/(scouting|training)(\?|$)/.test(node.props.href??'')),false);
});

test('legacy no-provider own-club profile preserves its existing authorized module shortcuts',()=>{
  const f=profileFixture(false);
  assert.ok(f.nodes.some(node=>node.props['aria-label']==='Player profile'));
  assert.ok(f.nodes.some(node=>node.props.className==='dossier-actions'));
  const links=f.nodes.filter(node=>node.type==='a').map(node=>node.props.href);
  assert.ok(links.includes('/scouting?player='+f.player.id));assert.ok(links.includes('/training?player='+f.player.id));
});
