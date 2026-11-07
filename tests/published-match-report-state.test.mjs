import test from 'node:test';
import {i18nStub,publicDatasetStub,footballStoreStub} from './helpers/ui-stubs.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as reader from '../application/match-report-read.mjs';
import * as catalog from '../application/matchday-catalog.mjs';
import * as eventCatalog from '../application/matchday-event-catalog.mjs';
import * as reviewedProjection from '../application/reviewed-event-projection.mjs';
import * as fixtureState from '../application/matchday-fixture-state.mjs';
import {loadCorrectionFixture} from '../validation/pipe03-correction-fixture.mjs';
const f=loadCorrectionFixture(),archive=f.original.reportPublication.report;
const reference=r=>JSON.stringify(['thaileague',r.season,r.tournament,r.sourceMatchNumber]);
const published=(report=archive,revision=1)=>({status:'published',sourceReference:reference(report),revision,report});
const unavailable={status:'unavailable',sourceReference:reference(archive),revision:null,report:null};
function fixture(){
 const source=readFileSync(new URL('../app/published-match-report.tsx',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,jsxFactory:'h',target:ts.ScriptTarget.ES2022}}).outputText;
 const states=[],pending=[],effects=[],exports={},timers=new Map();let cursor=0,refreshListener=null,timerId=0;
 const require=name=>{
  if(name==='react')return {Fragment:'fragment',useState:init=>{const i=cursor++;if(!(i in states))states[i]=init;return [states[i],next=>{states[i]=typeof next==='function'?next(states[i]):next}]},useEffect:fn=>effects.push(fn)};
  if(name.endsWith('match-report-read.mjs'))return reader;
  if(name.endsWith('actual-match-report'))return {ActualMatchReport:function ActualMatchReport(){}};
  if(name.endsWith('read-refresh.mjs'))return {subscribeReadRefresh:fn=>{refreshListener=fn;return ()=>{refreshListener=null}}};
  if(name.endsWith('demo-mode'))return {isDemoWorkspace:w=>w?.clubId==='DEMO_PUBLIC_POLICE_TERO'};
  if(name.endsWith('club-workspace'))return {useClubWorkspace:()=>null};
  if(name==='./i18n')return i18nStub;
  throw Error(name);
 };
 const h=(tag,props,...children)=>({tag:typeof tag==='function'?tag.name:tag,props,children});
 const fetch=(url,options)=>new Promise(resolve=>pending.push({url,options,resolve}));
 new Function('require','exports','h','fetch','React','setTimeout','clearTimeout',code)(require,exports,h,fetch,{Fragment:'fragment'},(fn,ms)=>{assert.equal(ms,15000);timers.set(++timerId,fn);return timerId},id=>timers.delete(id));
 return {pending,timers,refresh:()=>refreshListener?.(),timeout:()=>{for(const fn of timers.values())fn()},render:(report=archive,onReport,target,renderReport)=>{cursor=0;effects.length=0;return exports.PublishedMatchReport({archive:report,onReport,target,renderReport})},effect:(i=0)=>effects[i]()};
}
const settle=async(p,body,ok=true)=>{p.resolve({ok,json:async()=>body});await new Promise(resolve=>setImmediate(resolve));};
const find=(tree,label)=>{if(!tree||typeof tree!=='object')return null;if(tree.tag==='button'&&tree.children.includes(label))return tree;
 for(const child of (tree.children??[]).flat(Infinity)){const found=find(child,label);if(found)return found}return null;};
test('loading never flashes archive; published revision and callback use current corrected facts',async()=>{
 const q=fixture();assert.match(JSON.stringify(q.render()),/Loading match report/);const cleanup=q.effect();
 assert.equal(q.pending[0].options.cache,'no-store');assert.equal(new URL(q.pending[0].url,'http://local').searchParams.get('reference'),reference(archive));
 const corrected=f.correction.reportPublication.report;
 await settle(q.pending[0],published(corrected,2));let observed;
 const tree=q.render(archive,r=>{observed=r});assert.equal(tree.tag,'ActualMatchReport');assert.equal(tree.props.report,corrected);q.effect(1);assert.equal(observed,corrected);cleanup();
});
test('provider/auth error cannot silently fallback; retry performs a new uncached request',async()=>{
 const q=fixture();q.render();q.effect();await settle(q.pending[0],{ok:false},false);
 const tree=q.render();assert.ok(find(tree,'Try again'));assert.equal(find(tree,'View saved report'),null);
 find(tree,'Try again').props.onClick();assert.match(JSON.stringify(q.render()),/Loading match report/);q.effect();
 await settle(q.pending[1],published());assert.equal(q.render().tag,'ActualMatchReport');
});
test('empty readable result offers explicit saved copy, labelled as saved and recheckable',async()=>{
 const q=fixture();q.render();q.effect();await settle(q.pending[0],unavailable);
 const tree=q.render();assert.ok(find(tree,'View saved report'));assert.equal(tree.tag,'section');
 find(tree,'View saved report').props.onClick();const saved=q.render();assert.match(JSON.stringify(saved),/Saved report/);
 find(saved,'Check for updates').props.onClick();assert.match(JSON.stringify(q.render()),/Loading match report/);
});
test('switching matches hides prior facts immediately and late responses cannot replace the current match',async()=>{
 const q=fixture(),other=structuredClone(archive);other.sourceMatchNumber=4;other.home='TEST OTHER';
 q.render();const cleanup=q.effect();cleanup();q.render(other);q.effect();
 await settle(q.pending[1],published(other));assert.equal(q.render(other).props.report.home,'TEST OTHER');
 await settle(q.pending[0],published());assert.equal(q.render(other).props.report.home,'TEST OTHER');
 assert.match(JSON.stringify(q.render(archive)),/Loading match report/);
});
test('wrong match/club/revision response fails closed; remount starts fresh instead of reusing cached facts',async()=>{
 for(const body of [{...published(),sourceReference:'wrong'},{...published(),revision:0},{...published(),report:{...archive,home:'OTHER'}}]){
  const q=fixture();q.render();q.effect();await settle(q.pending[0],body);assert.ok(find(q.render(),'Try again'));
 }
 assert.match(JSON.stringify(fixture().render()),/Loading match report/);
});

test('corrected score/date/venue update selected header and fixture list without changing identity or another selected match',()=>{
 const source=readFileSync(new URL('../app/matchday-hub.tsx',import.meta.url),'utf8');
 const code=ts.transpileModule(source+'\nexport {MatchdayContent};',{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,jsxFactory:'h',target:ts.ScriptTarget.ES2022}}).outputText;
 const schedule=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/matches-normalized.json',import.meta.url),'utf8'));
 const snapshot=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/official-snapshot.json',import.meta.url),'utf8'));
 const states=[],exports={};let cursor=0;
 const require=name=>{
  if(name==='react')return {useState:init=>{const i=cursor++;if(!(i in states))states[i]=typeof init==='function'?init():init;return [states[i],next=>{states[i]=typeof next==='function'?next(states[i]):next}]},useLayoutEffect:()=>{},useEffect:()=>{},useMemo:fn=>fn(),useCallback:fn=>fn,useRef:()=>({current:null})};
  if(name.endsWith('official-snapshot.json'))return {default:snapshot};
  if(name.endsWith('matches-normalized.json'))return {default:schedule};
  if(name.endsWith('public-dataset'))return publicDatasetStub({matches:schedule.matches,table:snapshot.standings});
  if(name.endsWith('football-store'))return footballStoreStub({matches:schedule.matches,table:snapshot.standings});
  if(name.endsWith('use-fixture-catalog'))return {seasonGames:()=>catalog.createFixtureCatalog(schedule.matches,[archive])};
  if(name==='./i18n')return i18nStub;
  if(name.endsWith('team-overview'))return {useTeamRoute:()=>({name:null,open:()=>{}})};
  if(name.endsWith('app-links'))return {TeamLink:'TeamLink',SheetPlayerLink:'SheetPlayerLink',CompetitionLink:'CompetitionLink',MatchLink:'MatchLink',PlayerLink:'PlayerLink',CoachLink:'CoachLink',CoachesLink:'CoachesLink',fixtureKeyOf:()=>null,sheetPlayer:()=>null};
  if(name.endsWith('nav-trail'))return {goBack:()=>{},useCanGoBack:()=>false,navigate:()=>{}};if(name.endsWith('coaches-page'))return {CoachesSideBySide:'CoachesSideBySide',ClubCoaches:'ClubCoaches',CoachLine:'CoachLine',CoachMoves:'CoachMoves'};if(name.endsWith('team-tabs'))return {TeamTabs:'TeamTabs',OppositionTabLink:'OppositionTabLink',TeamTabLink:'TeamTabLink'};if(name.endsWith('scroll-row'))return {ScrollRow:'ScrollRow'};
  if(name.endsWith('club-crest'))return {ClubCrest:'crest'};
  if(name.endsWith('round-label'))return {roundText:r=>typeof r==='number'?'MD '+r:String(r??'')};
  if(name.endsWith('use-shrink-rows'))return {useShrinkRows:()=>{},useFitCount:()=>null};
  if(name.endsWith('league-stats'))return {LeagueStats:'LeagueStats'};
  if(name.endsWith('youth-league-view'))return {YouthLeagueView:'YouthLeagueView'};
  if(name.endsWith('league-zones'))return {zonesOf:()=>[],zoneOfClub:()=>null,zoneName:z=>z,hasZones:()=>false,isNationalStage:()=>false};
  if(name.endsWith('published-match-report'))return {PublishedMatchReport:'PublishedMatchReport'};
  if(name.endsWith('application/formations'))return {matchFormation:()=>null};
  if(name.endsWith('application/goal-videos'))return {goalVideosForMatch:()=>[]};
  if(name==='./goal-videos')return {SituationChip:'SituationChip',WatchGoal:'WatchGoal',goalKey:()=>''};
  if(name.endsWith('match-report'))return {archivedMatchReports:[archive],getMatchReport:()=>null,getArchivedReportByReference:()=>archive};
  if(name.endsWith('matchday-catalog.mjs'))return catalog;
  if(name.endsWith('matchday-event-catalog.mjs'))return eventCatalog;
  if(name.endsWith('reviewed-event-projection.mjs'))return reviewedProjection;
  if(name.endsWith('matchday-fixture-state.mjs'))return fixtureState;
  if(name.endsWith('reviewed-event-fixtures.json'))return {default:JSON.parse(readFileSync(new URL('../application/reviewed-event-fixtures.json',import.meta.url),'utf8'))};
  if(name.endsWith('use-event-catalog'))return {useEventCatalog:()=>({status:'unavailable',count:0})};
  if(name.endsWith('public-football-context'))return {usePublicFootballContext:()=>null};
  if(name==='lucide-react'||name.endsWith('.css'))return {};
  throw Error(name);
 };
 const h=(tag,props,...children)=>({tag:typeof tag==='function'?tag.name:tag,props,children});
 new Function('require','exports','h','React',code)(require,exports,h,{Fragment:'fragment'});
 const render=()=>{cursor=0;return exports.MatchdayContent({mode:'fixtures',clubName:'PATTAYA UNITED'})};
 const flatten=node=>node&&typeof node==='object'?[node,...(node.children??[]).flat(Infinity).flatMap(flatten)]:[];
 let nodes=flatten(render());
 // Results opens on every club's latest matchweek; follow Pattaya's season list.
 nodes.find(n=>n.props?.['aria-label']==='Filter competition').props.onChange({target:{value:'all'}});
 nodes.find(n=>n.props?.['aria-label']==='Filter club').props.onChange({target:{value:'PATTAYA UNITED'}});
 nodes=flatten(render());
 const buttons=nodes.filter(n=>n.tag==='button'&&n.children.flat().some(c=>c?.tag==='Score'));
 const selected=buttons.find(n=>n.children.flat().some(c=>c?.tag==='Score'&&c.props.game.date===archive.date));assert.ok(selected);
 selected.props.onClick();nodes=flatten(render());
 const detail=nodes.find(n=>n.tag==='MatchDetail'),locator=detail.props.game;
 const updated={...archive,date:'2026-09-06',awayScore:2,venue:null,events:[...archive.events,{minute:89,side:'away',type:'goal',player:archive.events.find(e=>e.type==='goal').player}]};detail.props.onReport(updated,2);
 nodes=flatten(render());
 const board=nodes.find(n=>n.props?.className==='md-scoreboard');
 const score=flatten(board).find(n=>n.tag==='Score').props.game;
 assert.equal(score.awayScore,2);assert.equal(score.date,'2026-09-06');assert.equal(score.venue,null);
 const currentDetail=nodes.find(n=>n.tag==='MatchDetail').props.game;
 assert.equal(currentDetail.fixtureKey,locator.fixtureKey,'selection retains immutable fixture anchor');
 assert.equal(currentDetail.sourceReference,locator.sourceReference,'report requests retain the reviewed reference');
 assert.equal(currentDetail.awayScore,2,'selected detail follows the current projection, not the clicked stale object');
 const revisedButton=nodes.find(n=>n.tag==='button'&&n.children.flat().some(c=>c?.tag==='Score'&&c.props.game.fixtureKey===locator.fixtureKey));
 assert.equal(revisedButton.children.flat().find(c=>c?.tag==='Score').props.game.awayScore,2);
 revisedButton.props.onClick();nodes=flatten(render());
 assert.equal(nodes.find(n=>n.tag==='MatchDetail').props.game.sourceReference,locator.sourceReference,'reopening corrected fixture must use the same report reference');
 const other=buttons.find(n=>n!==selected);other.props.onClick();nodes=flatten(render());
 const nextScore=flatten(nodes.find(n=>n.props?.className==='md-scoreboard')).find(n=>n.tag==='Score').props.game;
 assert.notEqual(nextScore.date,'2026-09-06');
});

test('a bound report needs no archived copy; pending report can be rechecked without offering unrelated saved data',async()=>{
 const q=fixture(),target={reference:reference(archive),home:archive.home,away:archive.away};
 q.render(null,undefined,target);q.effect();await settle(q.pending[0],unavailable);
 assert.equal(find(q.render(null,undefined,target),'View saved report'),null);
 find(q.render(null,undefined,target),'Check for updates').props.onClick();q.render(null,undefined,target);q.effect();
 await settle(q.pending[1],published());assert.equal(q.render(null,undefined,target).props.report,archive);
 const other={...archive,sourceMatchNumber:99};
 const mismatch=fixture();mismatch.render(other,undefined,target);mismatch.effect();await settle(mismatch.pending[0],unavailable);
 assert.equal(find(mismatch.render(other,undefined,target),'View saved report'),null);
});

test('refresh keeps same revision mounted and busy, then removes it on unavailable without reusing saved consent',async()=>{
 const q=fixture();q.render();let cleanup=q.effect();await settle(q.pending[0],published());
 const before=q.render();q.refresh();assert.equal(q.pending[0].options.signal.aborted,true);
 const checking=q.render();assert.equal(checking.props.key,before.props.key);assert.equal(checking.props.refreshing,true);
 let callbacks=0;q.render(archive,()=>callbacks++);q.effect(1);assert.equal(callbacks,0,'checking data is not accepted as fresh');
 cleanup();cleanup=q.effect();await settle(q.pending[1],unavailable);
 assert.equal(q.render().tag,'section');find(q.render(),'View saved report').props.onClick();assert.match(JSON.stringify(q.render()),/Saved report/);
 q.refresh();cleanup();assert.match(JSON.stringify(q.render()),/Loading match report/);cleanup=q.effect();await settle(q.pending[2],unavailable);
 assert.equal(q.render().tag,'section','saved consent cannot automatically survive a new availability check');cleanup();
});

test('manual refresh preserves stable revision key, corrected revision replaces it; errors never reuse current or archived facts',async()=>{
 const q=fixture();q.render();let cleanup=q.effect();await settle(q.pending[0],published());
 let tree=q.render();const key=tree.props.key;tree.props.onRefresh();cleanup();q.render();cleanup=q.effect();
 await settle(q.pending[1],published());tree=q.render();assert.equal(tree.props.key,key);assert.equal(tree.props.refreshing,false);
 tree.props.onRefresh();cleanup();q.render();cleanup=q.effect();await settle(q.pending[2],published(f.correction.reportPublication.report,2));
 tree=q.render();assert.notEqual(tree.props.key,key);assert.equal(tree.props.report,f.correction.reportPublication.report);
 tree.props.onRefresh();cleanup();q.render();cleanup=q.effect();await settle(q.pending[3],{},false);
 tree=q.render();assert.ok(find(tree,'Try again'));assert.equal(find(tree,'View saved report'),null);cleanup();
});

test('refresh aborts superseded reads synchronously; timeout fails closed and a late success cannot resurrect the report',async()=>{
 const q=fixture();q.render();let cleanup=q.effect();q.refresh();
 await settle(q.pending[0],published());assert.match(JSON.stringify(q.render()),/Loading match report/);
 cleanup();cleanup=q.effect();q.timeout();assert.equal(q.pending[1].options.signal.aborted,true);assert.ok(find(q.render(),'Try again'));
 await settle(q.pending[1],published());assert.ok(find(q.render(),'Try again'));cleanup();assert.equal(q.timers.size,0);
});

test('a changed ordered-team scope hides the previous report even if the reference was accidentally reused',async()=>{
 const q=fixture();q.render();const cleanup=q.effect();await settle(q.pending[0],published());assert.equal(q.render().tag,'ActualMatchReport');
 const wrong={reference:reference(archive),home:'OTHER CLUB',away:archive.away};let calls=0;
 assert.match(JSON.stringify(q.render(null,()=>calls++,wrong)),/Loading match report/);q.effect(1);assert.equal(calls,0);cleanup();
 const stop=q.effect();await settle(q.pending[1],published());assert.ok(find(q.render(null,undefined,wrong),'Try again'));stop();
});

test('new catalog report revision hides an older open report and rejects a lagging response until the required revision arrives',async()=>{
 const q=fixture(),target={reference:reference(archive),home:archive.home,away:archive.away,minimumRevision:2};
 q.render();let cleanup=q.effect();await settle(q.pending[0],published());assert.equal(q.render().tag,'ActualMatchReport');
 let calls=0;assert.match(JSON.stringify(q.render(archive,()=>calls++,target)),/Loading match report/);q.effect(1);assert.equal(calls,0);
 cleanup();cleanup=q.effect();await settle(q.pending[1],published());assert.ok(find(q.render(archive,undefined,target),'Try again'));
 find(q.render(archive,undefined,target),'Try again').props.onClick();cleanup();q.render(archive,undefined,target);cleanup=q.effect();
 await settle(q.pending[2],published(f.correction.reportPublication.report,2));assert.equal(q.render(archive,undefined,target).props.report,f.correction.reportPublication.report);cleanup();
});

test('custom report view receives validated facts, refresh state and the stable revision key',async()=>{
 const q=fixture(),calls=[];
 const custom=(report,options)=>{calls.push({report,options});return {tag:'CustomReport',props:{report},children:[]}};
 const render=()=>q.render(archive,undefined,undefined,custom);
 assert.match(JSON.stringify(render()),/Loading match report/);assert.equal(calls.length,0);
 let cleanup=q.effect();await settle(q.pending[0],published());
 const accepted=render();assert.equal(accepted.tag,'fragment');assert.equal(accepted.children[0].tag,'CustomReport');
 assert.equal(calls.at(-1).report,archive);assert.equal(calls.at(-1).options.refreshing,false);
 calls.at(-1).options.onRefresh();cleanup();const refreshing=render();
 assert.equal(refreshing.props.key,accepted.props.key);assert.equal(calls.at(-1).options.refreshing,true);
 cleanup=q.effect();await settle(q.pending[1],published(f.correction.reportPublication.report,2));
 const corrected=render();assert.notEqual(corrected.props.key,accepted.props.key);
 assert.equal(calls.at(-1).report,f.correction.reportPublication.report);assert.equal(calls.at(-1).options.refreshing,false);cleanup();
});

test('custom saved report rendering requires the explicit saved-copy choice and retains its label',async()=>{
 const q=fixture(),calls=[];
 const custom=(report,options)=>{calls.push({report,options});return {tag:'CustomSaved',props:{report},children:[]}};
 const render=()=>q.render(archive,undefined,undefined,custom);
 render();let cleanup=q.effect();await settle(q.pending[0],unavailable);
 const unavailableTree=render();assert.equal(calls.length,0);find(unavailableTree,'View saved report').props.onClick();
 const saved=render();assert.equal(calls.length,1);assert.equal(calls[0].report,archive);
 assert.deepEqual(calls[0].options,{refreshing:false});assert.match(JSON.stringify(saved),/Saved report/);
 find(saved,'Check for updates').props.onClick();cleanup();assert.match(JSON.stringify(render()),/Loading match report/);
 cleanup=q.effect();await settle(q.pending[1],unavailable);render();assert.equal(calls.length,1,'a recheck clears saved-copy consent');cleanup();
});

test('custom rendering cannot bypass errors, ordered-team validation, or minimum revision',async()=>{
 const target={reference:reference(archive),home:archive.home,away:archive.away,minimumRevision:2};
 for(const [body,ok] of [[{},false],[{...published(archive,2),report:{...archive,home:'OTHER'}},true],[published(archive,1),true]]) {
  const q=fixture();let calls=0;const custom=()=>{calls++;return null};
  q.render(archive,undefined,target,custom);const cleanup=q.effect();await settle(q.pending[0],body,ok);
  assert.ok(find(q.render(archive,undefined,target,custom),'Try again'));assert.equal(calls,0);cleanup();
 }
});
