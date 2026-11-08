import test from 'node:test';
import {i18nStub,publicDatasetStub,footballStoreStub} from './helpers/ui-stubs.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as projection from '../application/reviewed-event-projection.mjs';
import * as catalog from '../application/matchday-catalog.mjs';
import * as presentation from '../application/matchday-fixture-state.mjs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8'),json=p=>JSON.parse(read(p));
const schedule=json('data-staging/thai-league-2/2026-27/matches-normalized.json'),snapshot=json('data-staging/thai-league-2/2026-27/official-snapshot.json');
const registry=json('application/reviewed-event-fixtures.json');
const reports=[...read('application/match-report.ts').matchAll(/import \w+ from '(\.\.\/data-staging\/[^']+\.json)'/g)].map(m=>json(m[1].slice(3)));
const baseline=catalog.createFixtureCatalog(schedule.matches,reports),binding=registry.bindings[0];
const row=baseline.find(m=>m.fixtureKey===binding.target.fixtureKey);
const event={...binding,revision:2,reportState:'not-readable',sourceReference:null,reportRevision:null,
 facts:{status:'POSTPONED',localDate:null,kickoffAt:null,venueName:null,homeScore:null,awayScore:null}};
const payload=e=>({status:'available',editionId:registry.editionId,readerClubId:registry.readerClubId,readableEventCount:1,events:[e]});
const flatten=node=>node&&typeof node==='object'?[node,...(node.children??[]).flat(Infinity).flatMap(flatten)]:[];

function fixture(){
 const source=read('app/matchday-hub.tsx')+'\nexport {MatchdayContent,MatchDetail,Score};';
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,jsxFactory:'h',target:ts.ScriptTarget.ES2022}}).outputText;
 const states=[],exports={};let ownList=false,cursor=0,data=null,workspaceId='CLB_POLICE_TERO:SEA_2026_27',context=null,catalogReads=0,mountedKey=null;
 const require=name=>{
  if(name==='react')return {useState:init=>{const i=cursor++;if(!(i in states))states[i]=typeof init==='function'?init():init;
   return [states[i],next=>{states[i]=typeof next==='function'?next(states[i]):next}]},useEffect:()=>{},useLayoutEffect:()=>{},useMemo:fn=>fn(),useCallback:fn=>fn,useRef:()=>({current:null})};
  if(name.endsWith('official-snapshot.json'))return {default:snapshot};
  if(name.endsWith('matches-normalized.json'))return {default:schedule};
  if(name.endsWith('public-dataset'))return publicDatasetStub({matches:schedule.matches,table:snapshot.standings});
  if(name.endsWith('football-store'))return footballStoreStub({matches:schedule.matches,table:snapshot.standings});
  if(name.endsWith('use-fixture-catalog'))return {seasonGames:()=>catalog.createFixtureCatalog(schedule.matches,reports)};
  if(name==='./i18n')return i18nStub;
  if(name.endsWith('reviewed-event-fixtures.json'))return {default:registry};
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
  if(name.endsWith('match-report'))return {archivedMatchReports:reports,getMatchReport:()=>null,getArchivedReportByReference:reference=>reports.find(r=>catalog.reportReference(r)===reference)};
  if(name.endsWith('matchday-catalog.mjs'))return catalog;
  if(name.endsWith('reviewed-event-projection.mjs'))return projection;
  if(name.endsWith('matchday-fixture-state.mjs'))return presentation;
  if(name.endsWith('use-event-catalog'))return {useEventCatalog:()=>{catalogReads++;return {data,workspaceId,readerClubId:registry.readerClubId,status:data?data.status:'loading',count:data?.readableEventCount??0}}};
  if(name.endsWith('public-football-context'))return {usePublicFootballContext:()=>context};
  if(name==='lucide-react'||name.endsWith('.css'))return {};
  throw Error(name);
 };
 const h=(tag,props,...children)=>({tag:typeof tag==='function'?tag.name:tag,props,children});
 new Function('require','exports','h','React',code)(require,exports,h,{Fragment:'fragment'});
 return {setEvent:e=>{data=payload(e)},setData:d=>{data=d},setWorkspace:id=>{workspaceId=id;data=null},render:(mode='fixtures')=>{cursor=0;let nodes=flatten(exports.MatchdayContent({mode}));
   // Results opens on the league's latest matchweek for every club; these tests follow one club's season list.
   if(mode==='fixtures'&&!ownList){ownList=true;nodes.find(n=>n.props?.['aria-label']==='Filter competition').props.onChange({target:{value:'all'}});
    nodes.find(n=>n.props?.['aria-label']==='Filter club').props.onChange({target:{value:'Police Tero FC'}});cursor=0;nodes=flatten(exports.MatchdayContent({mode}));}
   return nodes;},
  detail:game=>{cursor=100;return exports.MatchDetail({game})},score:game=>exports.Score({game}),
  setContext:value=>{context=value},catalogReads:()=>catalogReads,
  hub:props=>flatten(exports.MatchdayHub(props)),mount:props=>{
   const hub=flatten(exports.MatchdayHub(props)),content=hub.find(node=>node.tag==='MatchdayContent');
   if(!content){states.length=0;mountedKey=null;return hub;}
   if(content.props.key!==mountedKey){states.length=0;mountedKey=content.props.key;}
   cursor=0;return flatten(exports.MatchdayContent(content.props));
  }};
}
const selectedDetail=nodes=>nodes.find(n=>n.tag==='MatchDetail');
function chooseReviewed(q){
 const nodes=q.render(),button=nodes.find(n=>n.tag==='button'&&n.children.flat().some(c=>c?.tag==='Score'&&c.props.game.fixtureKey===row.fixtureKey));
 assert.ok(button);button.props.onClick();return selectedDetail(q.render()).props.game;
}

test('selected fixture, scoreboard and report target follow no-report/status changes instead of the stale clicked object',()=>{
 const q=fixture(),selected=chooseReviewed(q);assert.equal(selected.sourceReference,binding.sourceReference);
 q.setEvent(event);const nodes=q.render(),current=selectedDetail(nodes).props.game;
 assert.equal(current.fixtureKey,selected.fixtureKey);assert.equal(current.sourceReference,null);assert.equal(current.date,null);
 const score=flatten(nodes.find(n=>n.props?.className==='md-scoreboard')).find(n=>n.tag==='Score').props.game;
 assert.equal(score,current);assert.equal(presentation.fixtureScoreLabel(score),'Postponed');
 const detail=q.detail(current);assert.notEqual(detail.tag,'PublishedMatchReport');
 assert.match(JSON.stringify(detail),/Date to be confirmed/);assert.doesNotMatch(JSON.stringify(detail),/Open Line Up/);
 assert.match(JSON.stringify(q.score(current)),/Postponed/);
});

test('late readable report returns to the same selection without adding another row',()=>{
 const q=fixture();chooseReviewed(q);q.setEvent(event);q.render();
 const report=reports.find(r=>catalog.reportReference(r)===binding.sourceReference);
 q.setEvent({...event,revision:3,reportState:'published',sourceReference:binding.sourceReference,reportRevision:3,
  facts:{status:'FINISHED',localDate:report.date,kickoffAt:null,venueName:report.venue,homeScore:report.homeScore,awayScore:report.awayScore}});
 const nodes=q.render(),current=selectedDetail(nodes).props.game;
 assert.equal(current.fixtureKey,row.fixtureKey);assert.equal(q.detail(current).tag,'PublishedMatchReport');
 assert.equal(q.detail(current).props.target.reference,binding.sourceReference);
 assert.equal(nodes.filter(n=>n.tag==='button'&&n.children.flat().some(c=>c?.tag==='Score')).length,34);
});

test('upcoming excludes postponed/cancelled events; other-status filter can still select them',()=>{
 for(const status of ['POSTPONED','CANCELLED','ABANDONED']){
  const q=fixture();q.setEvent({...event,facts:{...event.facts,status}});
  let nodes=q.render();nodes.find(n=>n.props?.['aria-label']==='Filter match status').props.onChange({target:{value:'Upcoming'}});
  nodes=q.render();assert.ok(!nodes.some(n=>n.tag==='Score'&&n.props.game.fixtureKey===row.fixtureKey));
  nodes.find(n=>n.props?.['aria-label']==='Filter match status').props.onChange({target:{value:'Other statuses'}});
  // Other past fixtures without an official score now also count as 'Result pending' (another status).
  nodes=q.render();const games=nodes.filter(n=>n.tag==='button'&&n.children.flat().some(c=>c?.tag==='Score'&&c.props.game.fixtureKey===row.fixtureKey));
  assert.equal(games.length,1);assert.equal(games[0].children.flat().find(n=>n.tag==='Score').props.game.eventStatus,status);
 }
});

test('calendar exposes undated fixture outside date cells, preserving selection and no empty-date crash',()=>{
 const q=fixture();q.setEvent(event);const nodes=q.render('calendar');
 const undated=nodes.find(n=>n.props?.['aria-label']==='Undated fixtures');assert.ok(undated);
 const button=flatten(undated).find(n=>n.tag==='button');button.props.onClick();
 assert.equal(selectedDetail(q.render('calendar')).props.game.fixtureKey,row.fixtureKey);
});

test('league selected report uses current event projection as well',()=>{
 const q=fixture();chooseReviewed(q);q.setEvent(event);
 assert.equal(selectedDetail(q.render('competitions')).props.game.sourceReference,null);
});

test('unknown registry event displays refresh error instead of rendering unreviewed facts',()=>{
 const q=fixture();q.setEvent({...event,providerEventKey:'UNREVIEWED'});const nodes=q.render();
 assert.equal(nodes.find(n=>n.props?.['data-catalog-state']).props['data-catalog-state'],'error');
 assert.ok(nodes.some(n=>n.tag==='button'&&n.children.includes('Retry')));
 assert.ok(!nodes.some(n=>n.tag==='Score'&&n.props.game.eventStatus==='POSTPONED'));
});

test('catalog disappearance preserves current selection and facts without reopening an old report or accepting an old callback',()=>{
 const q=fixture();chooseReviewed(q);
 const report=reports.find(r=>catalog.reportReference(r)===binding.sourceReference);
 const readable={...event,revision:2,reportState:'published',sourceReference:binding.sourceReference,reportRevision:2,
  facts:{status:'FINISHED',localDate:report.date,kickoffAt:null,venueName:report.venue,homeScore:report.homeScore,awayScore:report.awayScore}};
 q.setEvent(readable);let nodes=q.render();const prior=selectedDetail(nodes),staleCallback=prior.props.onReport;
 nodes.find(n=>n.props?.['aria-label']==='Filter match status').props.onChange({target:{value:'Results'}});
 q.setData({status:'unavailable',editionId:registry.editionId,readerClubId:registry.readerClubId,readableEventCount:0,events:[]});
 nodes=q.render();let game=selectedDetail(nodes).props.game;assert.equal(game.fixtureKey,row.fixtureKey);assert.equal(game.eventAvailability,'unavailable');
 assert.equal(game.homeScore,report.homeScore);assert.match(JSON.stringify(q.detail(game)),/Current match details unavailable/);
 assert.equal(nodes.find(n=>n.props?.['aria-label']==='Filter match status').props.value,'Results');
 staleCallback({...report,date:'2026-10-01'},99);game=selectedDetail(q.render()).props.game;assert.equal(game.date,report.date);
 q.setEvent(readable);game=selectedDetail(q.render()).props.game;assert.equal(q.detail(game).tag,'PublishedMatchReport');assert.equal(q.detail(game).props.target.minimumRevision,2);
});

test('accepted event facts do not roll back to archive between reads and do not carry into a different workspace',()=>{
 const q=fixture();chooseReviewed(q);q.setEvent(event);q.render();q.setData(null);
 assert.equal(selectedDetail(q.render()).props.game.eventStatus,'POSTPONED');
 q.setWorkspace('CLB_POLICE_TERO:OTHER_SEASON');const game=selectedDetail(q.render()).props.game;
 assert.equal(game.eventStatus,undefined);assert.equal(game.sourceReference,row.sourceReference);
});

test('a season whose data is not loaded never mounts the match reader or shows current-season fixtures',()=>{
 const q=fixture();
 for(const mode of ['calendar','fixtures','competitions']) {
  const nodes=q.mount({mode,clubName:'Phrae United',season:'2025/26'});
  assert.equal(q.catalogReads(),0);
  assert.ok(!nodes.some(node=>['MatchdayContent','MatchDetail','Score'].includes(node.tag)));
  assert.match(JSON.stringify(nodes),/Loading 2025\/26/);
  assert.match(JSON.stringify(nodes),/2025\/26/);
 }
});

test('public club changes remount Matchday filters and the selected fixture for the new club',()=>{
 const q=fixture(),tero={mode:'fixtures',clubName:'Police Tero FC',season:'2026/27'},pattaya={...tero,clubName:'PATTAYA UNITED'};
 let nodes=q.mount(tero),previous=selectedDetail(nodes).props.game;
 nodes.find(node=>node.props?.['aria-label']==='Filter club').props.onChange({target:{value:'All clubs'}});
 nodes.find(node=>node.props?.['aria-label']==='Filter match status').props.onChange({target:{value:'Results'}});
 assert.equal(q.mount(tero).find(node=>node.props?.['aria-label']==='Filter match status').props.value,'Results');
 nodes=q.mount(pattaya);
 // Results opens on every club's latest matchweek; the selected match still follows the viewed club.
 assert.equal(nodes.find(node=>node.props?.['aria-label']==='Filter club').props.value,'All clubs');
 assert.equal(nodes.find(node=>node.props?.['aria-label']==='Filter match status').props.value,'All matches');
 const current=selectedDetail(nodes).props.game;
 assert.ok([current.home,current.away].includes('PATTAYA UNITED'));
 assert.notEqual(current.fixtureKey,previous.fixtureKey);
 assert.notEqual(q.hub(tero).find(node=>node.tag==='MatchdayContent').props.key,q.hub(pattaya).find(node=>node.tag==='MatchdayContent').props.key);
});

test('match preparation tactics link preserves public context with legacy fallback outside the provider',()=>{
 const q=fixture(),upcoming=baseline.find(game=>presentation.isFixtureUpcoming(game));
 assert.equal(flatten(q.detail(upcoming)).find(node=>node.tag==='a').props.href,'/tactics');
 const href=target=>{const url=new URL(target,'https://workspace.test');url.searchParams.set('viewClub','PHRAE');url.searchParams.set('season','2026/27');return url.pathname+url.search+url.hash;};
 q.setContext({href});
 assert.equal(flatten(q.detail(upcoming)).find(node=>node.tag==='a').props.href,href('/tactics'));
});
