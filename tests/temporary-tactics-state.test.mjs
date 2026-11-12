import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as reportRead from '../application/match-report-read.mjs';
import * as fixtureState from '../application/matchday-fixture-state.mjs';

const root=new URL('../',import.meta.url);
const json=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'));
const compile=path=>ts.transpileModule(readFileSync(new URL(path,root),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,jsxFactory:'h'},
}).outputText;
function load(path,imports=()=>{throw Error('Unexpected import');}){
  const exports={};new Function('require','exports',compile(path))(imports,exports);return exports;
}
const shapes=load('application/tactic-shapes.ts');
const links=load('application/linked-shapes.ts',()=>shapes);
const edits=load('application/temporary-lineup.ts',name=>name==='./tactic-shapes'?shapes:links);
const seeds=load('application/temporary-tactics.ts',name=>name==='./tactic-shapes'?shapes:name==='./formation-slots'?load('application/formation-slots.ts',()=>{throw Error('no imports')}):reportRead);
const opposition=load('application/opposition-report.ts',()=>fixtureState);
const report=json('data-staging/thai-league-2/2026-27/match-29/report.json');
const reference=r=>JSON.stringify(['thaileague',r.season,r.tournament,r.sourceMatchNumber]);
const club=report.away,season=report.season;
const seed=()=>{const value=seeds.buildTemporaryTacticsSeed({report,club,season});assert.equal(value.status,'available');return value;};
const game=(r=report,update={})=>({fixtureKey:'fixture-'+r.sourceMatchNumber,date:r.date,round:4,kickoffAsDisplayed:r.kickoff??'—',
  home:r.home,away:r.away,homeScore:r.homeScore,awayScore:r.awayScore,sourceReference:reference(r),reportRevision:3,eventAvailability:'available',...update});
const flatten=node=>node&&typeof node==='object'?[node,...(node.children??[]).flat(Infinity).flatMap(flatten)]:[];
const node=(tree,tag)=>flatten(tree).find(value=>value.tag===tag);
const button=(tree,label)=>flatten(tree).find(value=>value.tag==='button'&&value.children.flat(Infinity).includes(label));
const select=tree=>flatten(tree).find(value=>value.props?.['aria-label']==='Starting match');
const description=tree=>JSON.stringify(tree);
const tick=()=>new Promise(resolve=>setImmediate(resolve));

// Hook-level interaction harness. Child rendering and network/auth readers are
// intentionally stubbed; actual seed, result ordering and edit reducers run.
// Effect dependencies/cleanup are retained so stale callbacks and remounts can
// be tested without browser globals, storage or requests.
function fixture(exportName='TemporaryTacticsWorkspace'){
  const hooks=[],listeners=new Map(),documentListeners=new Map(),confirmations=[];
  const catalog={games:[game()],status:'available',retries:0,retry:()=>{catalog.retries++;},acceptReport(){}};
  const state={catalog,dirty:false,confirmResult:true,confirmOptions:null,now:'2026-10-07T09:00:00Z'};
  let cursor=0,effects=[],currentProps={club,season};
  const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((value,i)=>Object.is(value,b[i]));
  const react={
    Fragment:'fragment',
    useState(initial){const index=cursor++;if(!hooks[index])hooks[index]={value:typeof initial==='function'?initial():initial};
      return [hooks[index].value,next=>{hooks[index].value=typeof next==='function'?next(hooks[index].value):next;}];},
    useRef(initial){const index=cursor++;if(!hooks[index])hooks[index]={value:{current:initial}};return hooks[index].value;},
    useMemo(fn,deps){const index=cursor++,prior=hooks[index];if(!prior||!same(prior.deps,deps))hooks[index]={value:fn(),deps};return hooks[index].value;},
    useCallback(fn,deps){return react.useMemo(()=>fn,deps);},
    useEffect(fn,deps){const index=cursor++,prior=hooks[index];if(!prior||!same(prior.deps,deps)){
      effects.push(()=>{prior?.cleanup?.();const cleanup=fn();hooks[index]={deps,cleanup};});
    }},
    useLayoutEffect(fn,deps){react.useEffect(fn,deps);},
  };
  const imports=name=>{
    if(name==='./i18n')return {tr:(t,v)=>v?t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k])):t,teamTr:n=>n,personTr:n=>n,displayLocale:()=>'en-GB',useI18n:()=>({locale:'en',t:(t,v)=>v?t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k])):t,teamName:n=>n,personName:n=>n})};
    if(name==='react')return react;
    if(name.endsWith('/temporary-tactics'))return seeds;
    if(name.endsWith('/temporary-lineup'))return edits;
    if(name.endsWith('/opposition-report'))return opposition;
    if(name.endsWith('/match-report'))return {getArchivedReportByReference:value=>value===reference(report)?report:null,archivedMatchReports:[]};
    if(name.endsWith('/opponent-board'))return {latestOpponentXI:()=>null};
    if(name.endsWith('/matchday-fixture-state.mjs'))return fixtureState;
    if(name==='./use-fixture-catalog')return {useFixtureCatalog:()=>catalog};
    if(name==='./club-workspace')return {useClubWorkspace:()=>({clubId:'reader-club',seasonId:'reader-season'})};
    if(name==='./published-match-report')return {PublishedMatchReport:'PublishedMatchReport'};
    if(name==='./tactic-selection-board')return {TacticSelectionBoard:'TacticSelectionBoard'};
    if(name==='./tactical-board')return {TacticalBoard:'TacticalBoard'};
    // Season numbers and the rest of the registered squad are presentation extras with their own data source.
    if(name.endsWith('/tactic-shapes'))return shapes;
    if(name==='./lineup-extras')return {lineupExtras:()=>({extra:[],info:{}})};
    // League / all-competitions switch for the season numbers (12 Nov 2026).
    if(name==='./opposition-briefing')return {ScopeSwitch:'ScopeSwitch',useReportScope:()=>'league'};
    // Line-up graphic readings (12 Nov 2026): none in this harness, so the default placement applies.
    if(name==='../application/formations')return {formationFor:()=>null};
    if(name==='./coaching-confirm')return {useCoachingConfirm:options=>{
      state.confirmOptions=options;return {dialog:null,confirm:async message=>{confirmations.push(message);return state.confirmResult;}};
    }};
    if(name==='./coaching-library')return {useUnsavedChanges:dirty=>{state.dirty=dirty;}};
    if(name.endsWith('.css'))return {};
    if(name==='@/application/football-store')return {competitionById:()=>null,competitionKind:()=>'T2',competitionShort:()=>'Thai League 2'};
    // Line Up names open the profile (27 Oct): only used on click.
    if(name==='@/application/team-players')return {getTeamPlayers:()=>null};
    throw Error('Unexpected import: '+name);
  };
  const h=(tag,props,...children)=>({tag:typeof tag==='function'?tag.name:tag,props:props??{},children});
  const exports={};
  const add=(collection,type,fn)=>{const list=collection.get(type)??new Set();list.add(fn);collection.set(type,list);};
  const remove=(collection,type,fn)=>collection.get(type)?.delete(fn);
  const document={addEventListener:(type,fn)=>add(documentListeners,type,fn),removeEventListener:(type,fn)=>remove(documentListeners,type,fn)};
  const forbidden=()=>{throw Error('Temporary UI must not fetch or persist directly');};
  class HarnessDate extends Date {constructor(...args){super(...(args.length?args:[state.now]));}}
  new Function('require','exports','h','React','addEventListener','removeEventListener','document','fetch','localStorage','sessionStorage','Date',compile('app/temporary-tactics.tsx'))(
    imports,exports,h,{Fragment:'fragment'},(type,fn)=>add(listeners,type,fn),(type,fn)=>remove(listeners,type,fn),document,forbidden,{getItem:forbidden,setItem:forbidden},{getItem:forbidden,setItem:forbidden},HarnessDate);
  return {state,confirmations,
    render(props=currentProps){currentProps=props;cursor=0;effects=[];const tree=exports[exportName](props);for(const effect of effects)effect();return tree;},
    emit(type,fields={}){for(const fn of listeners.get(type)??[])fn({type,...fields});},
    unmount(){for(const hook of hooks)hook?.cleanup?.();},
  };
}
const loader=tree=>node(tree,'PublishedMatchReport');
const editor=tree=>node(tree,'TemporaryTacticsEditor');
function loadSeed(f,value=seed()){
  const tree=f.render(),reader=loader(tree);assert.ok(reader,'expected guarded reader');
  reader.props.renderReport(report,{refreshing:false}).props.onReady(value);
  const loaded=f.render();assert.ok(editor(loaded));assert.equal(loader(loaded),undefined);return loaded;
}

test('bootstrap waits for catalog check; errors and unavailable visibility never mount a report reader',()=>{
  const f=fixture();
  for(const status of ['loading','error']){
    f.state.catalog.status=status;const tree=f.render();assert.equal(loader(tree),undefined);assert.equal(editor(tree),undefined);
    assert.match(description(tree),status==='loading'?/Checking latest matches/:/Could not check the match list/);
  }
  f.state.catalog.status='available';f.state.catalog.games=[game(report,{eventAvailability:'unavailable'})];
  const tree=f.render();assert.equal(loader(tree),undefined);assert.match(description(tree),/temporarily unavailable/);
  button(tree,'Check again').props.onClick();assert.equal(f.state.catalog.retries,1);
});

test('latest completed result is selected without silently falling back to an older available XI',()=>{
  const f=fixture(),newest=game(report,{fixtureKey:'latest-no-XI',date:'2026-10-02',sourceReference:null});
  f.state.catalog.games=[game(),newest,game(report,{fixtureKey:'cancelled',date:'2026-10-03',eventStatus:'CANCELLED'})];
  let tree=f.render();assert.equal(select(tree).props.value,'latest-no-XI');assert.equal(loader(tree),undefined);
  assert.match(description(tree),/XI for this match is not available yet/);
  select(tree).props.onChange({target:{value:game().fixtureKey}});tree=f.render();
  assert.equal(loader(tree).props.target.reference,reference(report));assert.equal(select(tree).props.value,game().fixtureKey);
});

test('reader receives exact reviewed scope, minimum revision and matching explicit archive fallback',()=>{
  const f=fixture(),tree=f.render(),reader=loader(tree);assert.ok(reader);
  assert.deepEqual(reader.props.target,{reference:reference(report),home:report.home,away:report.away,minimumRevision:3});
  assert.equal(reader.props.archive,report);assert.equal(reader.props.onReport,f.state.catalog.acceptReport);
  assert.equal(editor(tree),undefined);assert.equal(f.state.confirmOptions.temporary,true);
});

test('seed bridge cannot accept retained refreshing, wrong-club, wrong-season or incomplete data',()=>{
  const values=[];const f=fixture('PracticeSeedCandidate'),onReady=value=>values.push(value);
  const props={report,club,season,refreshing:true,onReady};f.render(props);assert.equal(values.length,0);
  f.render({...props,refreshing:false});assert.equal(values.length,1);
  f.render({...props,refreshing:false});assert.equal(values.length,1,'unchanged props do not reseed');
  for(const update of [{club:'Another club'},{season:'2025/26'},{report:{...report,lineups:{...report.lineups,away:[]}}}]){
    assert.match(description(f.render({...props,refreshing:false,...update})),/complete starting XI is not available/);
    assert.equal(values.length,1);
  }
});

test('loaded editor is independent from report refreshes and catalogue revisions',()=>{
  const f=fixture(),first=editor(loadSeed(f));
  f.state.catalog.status='loading';f.state.catalog.games=[game(report,{reportRevision:4})];
  let tree=f.render();assert.equal(loader(tree),undefined);assert.equal(editor(tree).props.seed,first.props.seed);assert.equal(editor(tree).props.key,first.props.key);
  f.state.catalog.status='error';tree=f.render();assert.equal(editor(tree).props.seed,first.props.seed);
  f.state.catalog.status='available';f.state.catalog.games=[game(report,{fixtureKey:'newer',date:'2026-10-02'})];
  assert.equal(editor(f.render()).props.seed,first.props.seed,'new report availability is not a reset action');
});

test('reset confirmation cancellation leaves the current editor mounted; loader cancellation restores it',async()=>{
  const f=fixture(),original=editor(loadSeed(f));f.state.confirmResult=false;
  original.props.onReset();await tick();let tree=f.render();assert.equal(loader(tree),undefined);assert.equal(editor(tree).props.key,original.props.key);
  f.state.confirmResult=true;editor(tree).props.onReset();await tick();tree=f.render();
  assert.ok(loader(tree));assert.equal(editor(tree).props.key,original.props.key);
  assert.ok(flatten(tree).some(value=>value.tag==='div'&&value.props.hidden===true),'old editor remains mounted but hidden');
  button(tree,'Keep current practice').props.onClick();tree=f.render();assert.equal(loader(tree),undefined);assert.equal(editor(tree).props.seed,original.props.seed);
  assert.equal(f.confirmations.length,2);
});

test('stale seed callbacks cannot replace a practice after reset cancellation or a changed match selection',async()=>{
  const f=fixture(),original=editor(loadSeed(f));original.props.onReset();await tick();
  let tree=f.render();const stale=loader(tree).props.renderReport(report,{refreshing:false}).props.onReady;
  button(tree,'Keep current practice').props.onClick();f.render();stale(seed());tree=f.render();
  assert.equal(editor(tree).props.key,original.props.key,'cancelled loader cannot overwrite the retained editor');
  editor(tree).props.onReset();await tick();tree=f.render();const previous=loader(tree).props.renderReport(report,{refreshing:false}).props.onReady;
  f.state.catalog.games=[game(),game(report,{fixtureKey:'another',sourceReference:'another-reference',date:'2026-09-01'})];
  tree=f.render();select(tree).props.onChange({target:{value:'another'}});f.render();previous(seed());tree=f.render();
  assert.ok(loader(tree),'superseded match callback must not close the current picker');assert.equal(editor(tree).props.seed,original.props.seed);
});

test('queued seed callback cannot initialize after unmount or a public club switch',()=>{
  for(const action of ['unmount','switch']){
    const f=fixture(),tree=f.render(),stale=loader(tree).props.renderReport(report,{refreshing:false}).props.onReady;
    if(action==='unmount')f.unmount();else f.render({club:report.home,season});
    stale(seed());assert.equal(editor(f.render(action==='switch'?{club:report.home,season}:{club,season})),undefined,action);
  }
});

test('queued candidate is invalidated when the catalog is checking, failed, hidden or revised before adoption',()=>{
  for(const update of [
    {status:'loading'},{status:'error'},
    {games:[game(report,{eventAvailability:'unavailable'})]},
    {games:[game(report,{reportRevision:4})]},
  ]){
    const f=fixture(),stale=loader(f.render()).props.renderReport(report,{refreshing:false}).props.onReady;
    Object.assign(f.state.catalog,update);f.render();stale(seed());
    assert.equal(editor(f.render()),undefined,JSON.stringify(update));
  }
});

test('reset replaces editor only when a validated next candidate becomes ready; fresh mount starts unseeded',async()=>{
  const f=fixture(),original=editor(loadSeed(f));original.props.onReset();await tick();let tree=f.render();
  const next=seed();loader(tree).props.renderReport(report,{refreshing:false}).props.onReady(next);tree=f.render();
  assert.equal(editor(tree).props.seed,next);assert.notEqual(editor(tree).props.key,original.props.key);assert.equal(loader(tree),undefined);
  f.unmount();const fresh=fixture().render();assert.equal(editor(fresh),undefined);assert.ok(loader(fresh));
});

test('BFCache restoration gates earlier practice until a user starts a new session',()=>{
  const f=fixture();loadSeed(f);f.emit('pageshow',{persisted:true});let tree=f.render();
  assert.equal(editor(tree),undefined);assert.equal(loader(tree),undefined);assert.ok(button(tree,'Start new practice'));
  button(tree,'Start new practice').props.onClick();tree=f.render();assert.equal(editor(tree),undefined);assert.ok(loader(tree));
  assert.equal(f.state.catalog.retries,1);f.unmount();
});

test('returning after Bangkok midnight gates old practice without treating auth lifetime as its session',()=>{
  const f=fixture();f.state.now='2026-10-07T16:59:00Z';loadSeed(f);f.emit('focus');assert.ok(editor(f.render()));
  f.state.now='2026-10-07T17:01:00Z';f.emit('focus');const tree=f.render();
  assert.equal(editor(tree),undefined);assert.ok(button(tree,'Start new practice'));f.unmount();
});

test('temporary editor exposes no library/save action and keeps its seed immutable through edits',()=>{
  const value=seed(),original=structuredClone(value),f=fixture('TemporaryTacticsEditor');
  let tree=f.render({seed:value,onReset(){}}),selection=node(tree,'TacticSelectionBoard');
  assert.equal(selection.props.temporary,true);assert.equal(selection.props.library,null);assert.equal(selection.props.disabled,false);
  assert.equal(selection.props.benchLimit,value.benchLimit);assert.equal(node(tree,'TacticalBoard'),undefined);assert.equal(f.state.dirty,false);
  assert.equal(flatten(tree).some(value=>value.tag==='button'&&/Save|Open|Library/i.test(value.children.join(' '))),false);
  selection.props.onSave();selection.props.onName('Should not save');tree=f.render();assert.equal(f.state.dirty,false);
  selection.props.onFormation('4-2-3-1');tree=f.render();selection=node(tree,'TacticSelectionBoard');
  assert.equal(selection.props.formation,'4-2-3-1');assert.equal(f.state.dirty,true);
  assert.deepEqual(value,original,'actual reported seed is never mutated');
  assert.deepEqual(new Set(Object.values(selection.props.places)),new Set(value.tactic.xiPlayerIds));
});

test('bench substitutions are one-for-one; selection toggles and removal update only the experiment',()=>{
  const value=seed(),f=fixture('TemporaryTacticsEditor');let tree=f.render({seed:value,onReset(){}}),selection=node(tree,'TacticSelectionBoard');
  const substitute=value.tactic.benchPlayerIds[0],occupant=selection.props.places.st;
  selection.props.onSelect(substitute);tree=f.render();assert.equal(node(tree,'TacticSelectionBoard').props.selected,substitute);
  node(tree,'TacticSelectionBoard').props.onPlace(substitute,'st');tree=f.render();selection=node(tree,'TacticSelectionBoard');
  assert.equal(selection.props.places.st,substitute);assert.equal(selection.props.xi.length,11);assert.equal(new Set(selection.props.xi).size,11);
  assert.ok(selection.props.bench.includes(occupant));assert.ok(!selection.props.bench.includes(substitute));assert.equal(selection.props.selected,null);
  selection.props.onRemove(substitute);tree=f.render();selection=node(tree,'TacticSelectionBoard');assert.equal(selection.props.xi.length,10);assert.equal(selection.props.places.st,null);
  assert.equal(value.tactic.xiPlayerIds.length,11,'seed stays actual XI');
});

test('Line Up and Board tabs keep the temporary board mounted and combine dirty navigation state',()=>{
  const value=seed(),f=fixture('TemporaryTacticsEditor');let tree=f.render({seed:value,onReset(){}});
  button(tree,'Tactical Board').props.onClick();tree=f.render();let board=node(tree,'TacticalBoard');
  assert.equal(board.props.temporary,true);assert.equal(board.props.visible,true);assert.equal(board.props.canLoadXI,true);
  board.props.onDirtyChange(true);tree=f.render();assert.equal(f.state.dirty,true);
  button(tree,'Line Up').props.onClick();tree=f.render();board=node(tree,'TacticalBoard');
  assert.ok(board,'hiding a tab does not unmount its drawing');assert.equal(board.props.visible,false);assert.equal(board.props.temporary,true);
  assert.ok(node(tree,'TacticSelectionBoard'));assert.equal(f.state.dirty,true);
  board.props.onDirtyChange(false);tree=f.render();assert.equal(f.state.dirty,false);
  node(tree,'TacticSelectionBoard').props.onFormation('4-4-2');tree=f.render();assert.equal(f.state.dirty,true);
  button(tree,'Tactical Board').props.onClick();tree=f.render();assert.equal(node(tree,'TacticalBoard').props.formation,'4-4-2');
});
