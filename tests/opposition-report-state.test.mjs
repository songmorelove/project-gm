import test from 'node:test';
import {i18nStub,publicDatasetStub} from './helpers/ui-stubs.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as fixtureState from '../application/matchday-fixture-state.mjs';
import * as observations from '../application/team-player-observation.mjs';
import {createFixtureCatalog} from '../application/matchday-catalog.mjs';

const root=new URL('../',import.meta.url);
const json=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'));
const compile=path=>ts.transpileModule(readFileSync(new URL(path,root),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,jsxFactory:'h'},
}).outputText;
function load(path,require){const exports={};new Function('require','exports',compile(path))(require,exports);return exports;}
const route=load('application/opposition-route.ts',()=>{throw Error('Unexpected route import');});
const model=load('application/opposition-report.ts',name=>{
  if(name.endsWith('matchday-fixture-state.mjs'))return fixtureState;
  throw Error(name);
});
const teamOverview=load('application/team-overview.ts',()=>fixtureState);
const publicDataset=load('application/public-dataset.ts',name=>({default:json(name.replace(/^(\.\.\/)+/,''))}));
const footballStore=load('application/football-store.ts',name=>name.endsWith('public-dataset')?publicDataset:({default:json(name.replace(/^(\.\.\/)+/,''))}));
const teamPlayers=load('application/team-players.ts',name=>name.endsWith('video-assists')?{videoAssists:()=>({complete:false})}:name.endsWith('football-store')?footballStore:name.endsWith('public-dataset')?publicDataset:name.endsWith('team-player-observation.mjs')?observations:{default:json(name.replace('../',''))});
// This suite replays the 25 Sep fixture snapshot, so only the reviewed archive applies.
const matchReports=load('application/match-report.ts',name=>name.endsWith('-lineups.json')?{default:{}}:({default:json(name.replace('../',''))}));
const formations=load('application/formations.ts',name=>name.endsWith('formation-slots')?load('application/formation-slots.ts',()=>{throw Error(name);}):({default:json(name.replace('../',''))}));
const games=createFixtureCatalog(json('data-staging/thai-league-2/2026-27/matches-normalized.json').matches,matchReports.archivedMatchReports);
const snapshot=json('data-staging/thai-league-2/2026-27/official-snapshot.json');
const mainClub='Police Tero FC',asOf='2026-10-07';
const initial=model.buildOppositionReport({mainClub,matches:games,asOf});
const nextOpponent=initial.opponentName,latest=initial.latestResult;
const baseUrl='https://workspace.test/?mainClub=Police+Tero+FC&season=2026%2F27#opposition';

const nodes=tree=>tree&&typeof tree==='object'?[tree,...(tree.children??[]).flat(Infinity).flatMap(nodes)]:[];
const find=(tree,predicate)=>nodes(tree).find(predicate);
const byTag=(tree,tag)=>find(tree,node=>node.tag===tag);
const byClass=(tree,name)=>find(tree,node=>(node.props?.className??'').split(' ').includes(name));
const visibleText=tree=>tree===null||tree===undefined||typeof tree==='boolean'?'':typeof tree!=='object'?String(tree):(tree.children??[]).flat(Infinity).map(visibleText).join(' ');
const button=(tree,label)=>find(tree,node=>node.tag==='button'&&visibleText(node).trim()===label);
// The opponent chooser is a searchable picker (26 Oct); it is driven here through its onChoose like the old select.
const select=(tree,label)=>{if(label==='Choose opponent'){const picker=find(tree,node=>node.tag==='OpponentPicker');if(picker)return {props:{...picker.props,onChange:e=>picker.props.onChoose(e.target.value)}};}return find(tree,node=>node.tag==='select'&&node.props?.['aria-label']===label);};

function browserFixture(href=baseUrl){
  const entries=[new URL(href)],listeners=new Map(),notifications=[];let position=0;
  const browser={get location(){return entries[position]},document:{activeElement:null},
    addEventListener(type,fn){const group=listeners.get(type)??new Set();group.add(fn);listeners.set(type,group)},
    removeEventListener(type,fn){listeners.get(type)?.delete(fn)},
    dispatchEvent(event){notifications.push(event.type);for(const fn of listeners.get(event.type)??[])fn(event);return true},
    history:{pushState(state,title,url){assert.equal(state,null);entries.splice(position+1);entries.push(new URL(url,entries[position]));position++;},
      replaceState(state,title,url){assert.equal(state,null);entries[position]=new URL(url,entries[position]);},
      back(){if(position>0){position--;browser.dispatchEvent(new Event('popstate'))}},
      forward(){if(position<entries.length-1){position++;browser.dispatchEvent(new Event('popstate'))}}},
    notifications,listeners,
  };
  return browser;
}

// A tiny hook harness follows the repository's module-stub tests. Network readers
// stay as boundary components; all football records are the checked-in public fixtures.
function viewHarness(path,exportName,imports,browser){
  const slots=[];let cursor=0,changed=false,pending=[];
  const effect=(fn,deps)=>{
    const i=cursor++,old=slots[i],same=old&&deps&&old.deps?.length===deps.length&&deps.every((value,index)=>Object.is(value,old.deps[index]));
    if(!same){pending.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()}})}
  };
  const react={useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;
    return [slots[i],next=>{const value=typeof next==='function'?next(slots[i]):next;if(!Object.is(value,slots[i])){slots[i]=value;changed=true}}]},
    useEffect:effect,useLayoutEffect:effect,useMemo:fn=>fn(),useCallback:fn=>fn,useRef(initial){const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i]},Fragment:'fragment'};
  const require=name=>name==='./i18n'?{tr:(t,v)=>v?t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k])):t,teamTr:n=>n,venueTr:v=>v??null,personTr:n=>n,callName:n=>String(n).split(' ')[0],displayLocale:()=>'en-GB',useI18n:()=>({locale:'en',t:(t,v)=>v?t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k])):t,teamName:n=>n,personName:n=>n})}:name==='react'?react:name==='lucide-react'||name.endsWith('.css')?{}:imports(name);
  const h=(tag,props,...children)=>typeof tag==='function'&&['ResultList','OpponentLineup'].includes(tag.name)?tag({...props,children}):({tag:typeof tag==='function'?tag.name:tag,props:props??{},children});
  class TestButton {focus(){browser.document.activeElement=this}}
  class TestDate extends Date {constructor(...args){super(...(args.length?args:['2026-10-07T05:00:00Z']))}}
  const exports={};
  new Function('require','exports','h','React','window','location','history','document','addEventListener','removeEventListener','dispatchEvent','Event','requestAnimationFrame','HTMLButtonElement','Date',compile(path))(
    require,exports,h,{Fragment:'fragment'},browser,{get href(){return browser.location.href},get search(){return browser.location.search}},browser.history,browser.document,
    browser.addEventListener,browser.removeEventListener,browser.dispatchEvent,Event,fn=>fn(),TestButton,TestDate);
  return {render(props,onCommit){let tree,remaining=10;do{assert.ok(remaining--,'hook updates must settle');changed=false;cursor=0;pending=[];tree=exports[exportName](props);onCommit?.(tree);for(const fn of pending)fn()}while(changed);return tree},
    cleanup(){for(const slot of slots)slot?.cleanup?.()},TestButton};
}

function fixture({href=baseUrl,status='available',catalogGames=games,season='2026/27',club=mainClub}={}){
  const browser=browserFixture(href),catalog={games:catalogGames,status,retries:0,acceptReport(){},retry(){catalog.retries++}};
  const view=viewHarness('app/opposition-report.tsx','OppositionReport',name=>{
    if(name.endsWith('application/opposition-report'))return model;
    if(name.endsWith('opposition-route'))return route;
    if(name.endsWith('use-shrink-rows'))return {useShrinkRows:()=>{},useFitCount:()=>null};
    if(name.endsWith('goal-videos'))return {OpponentGoals:'OpponentGoals'};
    if(name.endsWith('goal-analysis'))return {GoalAnalysis:'GoalAnalysis'};
    if(name.endsWith('opponent-picker'))return {OpponentPicker:'OpponentPicker'};
    if(name.endsWith('substitution-habits'))return {SubstitutionHabitsView:'SubstitutionHabitsView',substitutionLine:()=>null,useSubstitutionHabits:()=>null};
    if(name.endsWith('team-players'))return name.startsWith('../application')?teamPlayers:{TeamPlayers:'TeamPlayers'};
    if(name.endsWith('match-report'))return name.endsWith('published-match-report')?{PublishedMatchReport:'PublishedMatchReport'}:matchReports;
    if(name.endsWith('team-overview'))return teamOverview;
    if(name.endsWith('application/formations'))return formations;
    if(name.endsWith('matchday-fixture-state.mjs'))return fixtureState;
    if(name.endsWith('official-snapshot.json'))return {default:snapshot};
    if(name.endsWith('public-dataset'))return publicDatasetStub({table:snapshot.standings});
    if(name.endsWith('football-store'))return {...footballStore,seasonLoadState:()=>'loaded',clubNames:()=>snapshot.standings.map(r=>String(r[1]))};
    if(name.endsWith('opponent-patterns-card'))return {OpponentPatternsCard:'OpponentPatternsCard'};
    if(name.endsWith('application/discipline'))return {clubDiscipline:()=>null};
    if(name.endsWith('opposition-briefing'))return {Takeaways:'Takeaways',TaleOfTheTape:'TaleOfTheTape',countdownLabel:()=>null,daysUntil:()=>null,standingOf:()=>null,FormChips:'FormChips',headCoachOf:()=>null,useReportScope:()=>'all'};
    if(name.endsWith('app-links'))return {TeamLink:'TeamLink',SheetPlayerLink:'SheetPlayerLink',CompetitionLink:'CompetitionLink',MatchLink:'MatchLink',PlayerLink:'PlayerLink',CoachLink:'CoachLink',CoachesLink:'CoachesLink',fixtureKeyOf:()=>null,sheetPlayer:()=>null};
    if(name.endsWith('nav-trail'))return {goBack:()=>{},useCanGoBack:()=>false,navigate:()=>{}};if(name.endsWith('coaches-page'))return {CoachesSideBySide:'CoachesSideBySide',ClubCoaches:'ClubCoaches',CoachLine:'CoachLine',CoachMoves:'CoachMoves'};if(name.endsWith('team-tabs'))return {TeamTabs:'TeamTabs',OppositionTabLink:'OppositionTabLink',TeamTabLink:'TeamTabLink'};if(name.endsWith('scroll-row'))return {ScrollRow:'ScrollRow'};
    if(name.endsWith('club-crest'))return {ClubCrest:'ClubCrest'};
    if(name.endsWith('application/match-brief'))return {briefUrl:(_,club)=>'/brief?opponent='+encodeURIComponent(club)};
    if(name.endsWith('use-fixture-catalog'))return {useFixtureCatalog:()=>catalog};
    throw Error(name);
  },browser);
  return {browser,catalog,render:onCommit=>view.render({mainClub:club,season},onCommit),view,
    playerView(){return viewHarness('app/team-players.tsx','TeamPlayers',name=>{
      if(name.endsWith('application/team-players'))return teamPlayers;
      if(name.endsWith('opponent-player-profile'))return {OpponentPlayerProfile:'OpponentPlayerProfile'};
      if(name.endsWith('football-store'))return {leagueOf:()=>null,competitionShort:()=>'',seasonData:()=>({seasonLabel:'2026/27',lineups:[]})};
      if(name.endsWith('squad-involvement'))return {recentInvolvement:()=>({matches:[],roles:{}})};
      if(name.endsWith('squad-side-panel'))return {SquadSidePanel:'SquadSidePanel'};
      if(name.endsWith('opposition-briefing'))return {useReportScope:()=>'league'};
      if(name.endsWith('application/report-scope'))return {setReportScope:()=>{}};
      if(name.endsWith('application/departed-players'))return {departedFor:()=>[],isDeparted:()=>false};
      // Detailed position and playing time (13 Nov 2026) are tested in tests/player-positions.test.mjs.
      if(name.endsWith('application/player-positions'))return {clubSheets:()=>({positions:new Map(),named:new Map()})};
      if(name.endsWith('application/squad-roles'))return {squadRoles:()=>({positions:new Map(),playingTime:new Map()})};
      if(name.endsWith('application/playing-time'))return {PLAYING_TIME_ORDER:[]};
      if(name==='./flag')return {Nation:'Nation'};
      if(name==='./position-chip')return {PositionChip:'PositionChip',PlayingTimeTag:'PlayingTimeTag'};
      if(name.endsWith('app-links'))return {playerTarget:()=>null};
      if(name.endsWith('nav-trail'))return {navigate:()=>{}};
      throw Error(name);
    },browser)}};
}

test('Next shows the real fixture, Explore retains main club and removes fixture date/venue until returning',()=>{
  const f=fixture();let tree=f.render(),hero=byClass(tree,'or-hero');
  assert.match(visibleText(hero),/NEXT SCHEDULED MATCH/);assert.ok(visibleText(hero).includes(nextOpponent));
  assert.ok(visibleText(hero).includes(initial.nextFixture.venue));
  // The kickoff shown is the official listing's HH:MM time; anything else reads "to be confirmed".
  const kickoff=initial.nextFixture.kickoffAsDisplayed;
  assert.ok(/^\d{2}:\d{2}$/.test(kickoff)?visibleText(hero).includes(kickoff):/Kick-off to be confirmed/.test(visibleText(hero)));
  select(tree,'Choose opponent').props.onChange({target:{value:'Phrae United'}});
  tree=f.render();hero=byClass(tree,'or-hero');
  assert.equal(button(tree,'Next opponent').props['aria-pressed'],false);
  assert.ok(visibleText(hero).includes(mainClub));assert.ok(visibleText(hero).includes('Phrae United'));
  assert.doesNotMatch(visibleText(hero),/NEXT SCHEDULED MATCH/);assert.ok(!visibleText(hero).includes(initial.nextFixture.venue));
  assert.equal(byClass(tree,'or-fixture-meta').children.flat(Infinity).some(node=>visibleText(node).includes(fixtureState.fixtureDateLabel(initial.nextFixture.date,{day:'numeric',month:'long',year:'numeric'}))),false);
  button(tree,'Next opponent').props.onClick();tree=f.render();
  assert.equal(button(tree,'Next opponent').props['aria-pressed'],true);assert.ok(visibleText(byClass(tree,'or-hero')).includes(nextOpponent));
  assert.equal(f.browser.location.searchParams.get('mainClub'),mainClub);
});

test('known roster profile navigation notifies the parent and Back restores Next without stale selection',()=>{
  // Players is no longer a report tab (it is the team page's Squad, 3 Nov); old addresses still open it.
  const f=fixture({href:route.oppositionUrl(baseUrl,{panel:'players'}).href});let tree=f.render();
  const playerPanel=byTag(tree,'TeamPlayers');assert.equal(playerPanel.props.club,nextOpponent);
  const roster=teamPlayers.getTeamPlayers(nextOpponent);assert.deepEqual(playerPanel.props.players,roster);
  const child=f.playerView();let childTree=child.render(playerPanel.props);
  const playerButton=byClass(childTree,'tp-player-link');assert.ok(playerButton);
  playerButton.props.onClick({currentTarget:new child.TestButton()});
  assert.ok(f.browser.notifications.includes('gm-opposition-navigation'));
  // The next opponent stays the next opponent while one of its players is open (3 Nov: its match against us still shows).
  tree=f.render();assert.equal(button(tree,'Next opponent').props['aria-pressed'],true);
  assert.match(visibleText(byClass(tree,'or-hero')),/NEXT SCHEDULED MATCH/);
  assert.equal(f.browser.location.searchParams.get('opponent'),nextOpponent);assert.equal(f.browser.location.searchParams.get('reportTab'),'players');
  childTree=child.render(playerPanel.props);assert.equal(byTag(childTree,'OpponentPlayerProfile').props.club,nextOpponent);
  f.browser.history.back();tree=f.render();childTree=child.render(playerPanel.props);
  assert.equal(button(tree,'Next opponent').props['aria-pressed'],true);assert.equal(byTag(childTree,'OpponentPlayerProfile'),undefined);
  assert.equal(f.browser.location.searchParams.has('opponentPlayer'),false);
});

test('Phrae can explore Tero observations and return from their profile without changing main club',()=>{
  const f=fixture({club:'Phrae United',href:'https://workspace.test/?mainClub=thaileague%3Aclub%3A42&season=2026%2F27#opposition'});
  let tree=f.render();select(tree,'Choose opponent').props.onChange({target:{value:'Police Tero FC'}});
  tree=f.render();f.browser.history.pushState(null,'',route.oppositionUrl(f.browser.location.href,{panel:'players'}).href);f.browser.dispatchEvent(new Event('popstate'));tree=f.render();
  const panel=byTag(tree,'TeamPlayers');assert.ok(panel,'Tero must have an observed roster in the public Players tab');
  assert.equal(panel.props.club,'Police Tero FC');assert.equal(panel.props.players.length,teamPlayers.getTeamPlayers('Police Tero FC').length);
  const child=f.playerView();let childTree=child.render(panel.props);
  const playerButton=byClass(childTree,'tp-player-link');playerButton.props.onClick({currentTarget:new child.TestButton()});
  childTree=child.render(panel.props);
  const profile=byTag(childTree,'OpponentPlayerProfile');assert.equal(profile.props.club,'Police Tero FC');
  assert.equal(profile.props.player.name,'Rattanai Songsangchan');assert.equal(profile.props.player.shirtNumber,1);
  assert.equal(f.browser.location.searchParams.get('mainClub'),'thaileague:club:42');
  assert.equal(f.browser.location.searchParams.get('opponent'),'Police Tero FC');
  byClass(childTree,'to-back').props.onClick();tree=f.render();childTree=child.render(panel.props);
  assert.equal(byTag(childTree,'OpponentPlayerProfile'),undefined);assert.equal(byTag(tree,'TeamPlayers').props.club,'Police Tero FC');
  assert.equal(f.browser.location.searchParams.get('mainClub'),'thaileague:club:42');
});

test('Profile Back and Forward preserve roster filters, scroll and return focus',()=>{
  const href=route.oppositionUrl('https://workspace.test/?mainClub=thaileague%3Aclub%3A42&season=2026%2F27#opposition',{selectedOpponent:'Police Tero FC',panel:'players'}).href;
  const f=fixture({club:'Phrae United',href}),panel=byTag(f.render(),'TeamPlayers'),child=f.playerView();
  const table={scrollTop:0,scrollTo({top}){this.scrollTop=top}};
  const profileTitle={focus(options){assert.equal(options.preventScroll,true);f.browser.document.activeElement=this}};
  const commit=tree=>{
    byClass(tree,'tp-scroll').props.ref.current=table;
    const profile=byTag(tree,'OpponentPlayerProfile');if(profile)profile.props.titleRef.current=profileTitle;
  };
  const search=tree=>find(tree,node=>node.tag==='input'&&node.props['aria-label']==='Search team players');
  const links=tree=>nodes(tree).filter(node=>node.props.className==='tp-player-link');
  const render=()=>{
    const current=byTag(f.render(),'TeamPlayers');assert.equal(current.props.key,panel.props.key,'opening a profile retains the roster component key');
    return child.render(current.props,commit);
  };
  let tree=render();search(tree).props.onChange({target:{value:'a'}});tree=render();
  select(tree,'Player position').props.onChange({target:{value:'MF'}});tree=render();
  select(tree,'Sort players').props.onChange({target:{value:'name'}});tree=render();
  const names=links(tree).map(visibleText);assert.ok(names.length>1);
  assert.equal(table.scrollTop,0,'filter changes reset the table before the user scrolls');
  table.scrollTop=240;
  const initiatingButton=new child.TestButton();f.browser.document.activeElement=initiatingButton;
  links(tree)[1].props.onClick({currentTarget:initiatingButton});tree=render();
  assert.equal(byTag(tree,'OpponentPlayerProfile').props.player.name,names[1]);
  assert.equal(f.browser.document.activeElement,profileTitle);
  const profileUrl=f.browser.location.href;
  const assertRestored=()=>{
    assert.equal(byClass(tree,'tp-profile-shell'),undefined);
    assert.equal(search(tree).props.value,'a');assert.equal(select(tree,'Player position').props.value,'MF');
    assert.equal(select(tree,'Sort players').props.value,'name');assert.deepEqual(links(tree).map(visibleText),names);
    assert.equal(table.scrollTop,240);assert.equal(f.browser.document.activeElement,initiatingButton);
    assert.equal(f.browser.location.searchParams.get('mainClub'),'thaileague:club:42');
    assert.equal(f.browser.location.searchParams.get('opponent'),'Police Tero FC');
    assert.equal(f.browser.location.searchParams.get('season'),'2026/27');
    assert.equal(f.browser.location.searchParams.has('opponentPlayer'),false);
  };
  // Simulate the hidden table losing its native scroll offset; the saved offset
  // must be restored by navigation, not merely survive in this mock element.
  table.scrollTop=0;byClass(tree,'to-back').props.onClick();tree=render();assertRestored();
  f.browser.history.forward();tree=render();
  assert.equal(f.browser.location.href,profileUrl);assert.equal(f.browser.document.activeElement,profileTitle);
  assert.equal(byTag(tree,'OpponentPlayerProfile').props.player.name,names[1]);
  table.scrollTop=0;f.browser.history.back();tree=render();assertRestored();
  child.cleanup();f.view.cleanup();
});

test('a player deep link stays in the selected opponent and clears its profile through the nested return action',()=>{
  const club='Phrae United',player=teamPlayers.getTeamPlayers(club)[0];
  const url=teamPlayers.teamPlayerUrl(baseUrl,club,player),f=fixture({href:url.href});
  let tree=f.render();assert.equal(button(tree,'Next opponent').props['aria-pressed'],false);
  const panel=byTag(tree,'TeamPlayers'),child=f.playerView();let childTree=child.render(panel.props);
  assert.deepEqual(byTag(childTree,'OpponentPlayerProfile').props.player,player);
  byClass(childTree,'to-back').props.onClick();tree=f.render();childTree=child.render(panel.props);
  assert.equal(f.browser.location.searchParams.has('opponentPlayer'),false);assert.ok(f.browser.notifications.includes('gm-opposition-navigation'));
  assert.equal(byTag(childTree,'OpponentPlayerProfile'),undefined);assert.equal(button(tree,'Next opponent').props['aria-pressed'],false);
  assert.equal(f.browser.location.searchParams.get('opponent'),club);
});

test('empty and invalid player deep links recover to the same opponent roster',()=>{
  const foreign=teamPlayers.teamPlayerReference(teamPlayers.getTeamPlayers('Phrae United')[0]);
  for(const reference of ['', 'invalid-player-reference',foreign]){
    const url=route.oppositionUrl('https://workspace.test/?mainClub=thaileague%3Aclub%3A42&season=2026%2F27#opposition',{selectedOpponent:'Police Tero FC',panel:'players'});
    url.searchParams.set('opponentPlayer',reference);
    const f=fixture({club:'Phrae United',href:url.href}),panel=byTag(f.render(),'TeamPlayers'),child=f.playerView();
    let tree=child.render(panel.props);
    assert.ok(byClass(tree,'tp-profile-shell'),'a present but unresolved reference has a recoverable detail state');
    assert.equal(byTag(tree,'OpponentPlayerProfile'),undefined);assert.match(visibleText(tree),/Player unavailable/);
    byClass(tree,'to-back').props.onClick();const parent=f.render();tree=child.render(byTag(parent,'TeamPlayers').props);
    assert.equal(byClass(tree,'tp-profile-shell'),undefined);assert.equal(byClass(tree,'tp-panel').props.style,undefined);
    assert.equal(byTag(parent,'TeamPlayers').props.club,'Police Tero FC');assert.equal(byTag(parent,'TeamPlayers').props.players.length,33);
    assert.equal(f.browser.location.searchParams.has('opponentPlayer'),false);
    assert.equal(f.browser.location.searchParams.get('mainClub'),'thaileague:club:42');
    assert.equal(f.browser.location.searchParams.get('opponent'),'Police Tero FC');assert.equal(f.browser.location.searchParams.get('reportTab'),'players');
    assert.equal(f.browser.location.searchParams.get('season'),'2026/27');assert.ok(f.browser.notifications.includes('gm-opposition-navigation'));
    child.cleanup();f.view.cleanup();
  }
});

test('unknown or own-club URL selections never fall back to a real opponent or expose another roster',()=>{
  for(const name of ['Unknown club',mainClub,'']){
    const url=new URL(baseUrl);url.searchParams.set('opponent',name);url.searchParams.set('reportTab','players');
    const tree=fixture({href:url.href}).render();
    assert.equal(byClass(tree,'or-hero'),undefined);assert.equal(byTag(tree,'TeamPlayers'),undefined);assert.equal(byTag(tree,'PublishedMatchReport'),undefined);
    assert.equal(button(tree,'Next opponent').props['aria-pressed'],false);
    if(name===mainClub)assert.match(visibleText(tree),/Choose a different club/);
  }
});

test('loading, read failure and confirmed empty fixture list have distinct neutral states',()=>{
  for(const [status,expected] of [['loading','Checking the next match'],['error','Next match could not be confirmed'],['unavailable','No upcoming fixture available']]){
    const f=fixture({catalogGames:[],status}),tree=f.render();
    assert.ok(visibleText(tree).includes(expected));assert.equal(byClass(tree,'or-hero'),undefined);
    if(status!=='unavailable')assert.doesNotMatch(visibleText(tree),/No upcoming fixture available/);
    const refresh=find(tree,node=>node.props?.['aria-label']==='Refresh opposition report');
    assert.equal(refresh.props.disabled,status==='loading');
    if(status==='error'){button(tree,'Try again').props.onClick();assert.equal(f.catalog.retries,1)}
  }
});

test('the sub-bar links to the one-page brief of the opponent shown (Match brief, 5 Nov)',()=>{
  const url=route.oppositionUrl(baseUrl,{selectedOpponent:'Phrae United'}),tree=fixture({href:url.href}).render();
  const link=byClass(tree,'or-brief-link');
  assert.equal(link.tag,'a');assert.equal(link.props.href,'/brief?opponent=Phrae%20United');
  assert.match(visibleText(link),/Send as image \/ PDF/);
});

test('no opponent results produces unknown goal totals and no fabricated latest lineup',()=>{
  const url=route.oppositionUrl(baseUrl,{selectedOpponent:'Phrae United'}),f=fixture({href:url.href,catalogGames:[]});
  let tree=f.render();const stats=byClass(tree,'or-stats');
  assert.match(visibleText(stats),/—/);assert.equal(byClass(tree,'or-latest'),undefined);
  button(tree,'Lineups').props.onClick();tree=f.render();
  assert.match(visibleText(tree),/No completed match lineup available/);assert.equal(byTag(tree,'PublishedMatchReport'),undefined);
});

test('season mismatch hides current-season fixture, roster, results and report content',()=>{
  for(const panel of ['briefing','players','lineups','matches']){
    const url=route.oppositionUrl(baseUrl,{selectedOpponent:nextOpponent,panel,matchKey:latest.fixtureKey});
    const tree=fixture({href:url.href,season:'2025/26'}).render();
    assert.match(visibleText(tree),/Loading\s+2025\/26/);
    for(const tag of ['TeamPlayers','PublishedMatchReport'])assert.equal(byTag(tree,tag),undefined);
    for(const name of ['or-hero','or-results','or-stats'])assert.equal(byClass(tree,name),undefined);
  }
});

test('lineup and match readers use the selected reviewed reference and minimum revision',()=>{
  for(const panel of ['lineups','matches']){
    const url=route.oppositionUrl(baseUrl,{panel,matchKey:panel==='matches'?latest.fixtureKey:null});
    const revised=games.map(game=>game.fixtureKey===latest.fixtureKey?{...game,reportRevision:4}:game);
    const f=fixture({href:url.href,catalogGames:revised}),tree=f.render(),reader=byTag(tree,'PublishedMatchReport');
    assert.deepEqual(reader.props.target,{reference:latest.sourceReference,home:latest.home,away:latest.away,minimumRevision:4});
    assert.equal(reader.props.onReport,f.catalog.acceptReport);
    assert.equal(typeof reader.props.renderReport,panel==='lineups'?'function':'undefined');
    if(panel==='lineups'){
      const report=matchReports.getArchivedReportByReference(latest.sourceReference);
      const lineup=reader.props.renderReport(report,{refreshing:false});
      assert.match(visibleText(lineup),/ACTUAL MATCH LINEUP/);assert.ok(visibleText(lineup).includes(fixtureState.fixtureDateLabel(report.date)));
      assert.equal(lineup.props['aria-label'],'Opponent match lineup');
      assert.doesNotMatch(visibleText(lineup),/LATEST COMPLETED MATCH/);
    }
  }
});

test('missing or withdrawn report gates never mount the report reader, and foreign match links cannot cross opponent scope',()=>{
  const url=route.oppositionUrl(baseUrl,{panel:'lineups'});
  for(const change of [{sourceReference:null,reportRevision:null},{eventAvailability:'unavailable'}]){
    const catalogGames=games.map(game=>game.fixtureKey===latest.fixtureKey?{...game,...change}:game);
    const tree=fixture({href:url.href,catalogGames}).render();
    assert.equal(byTag(tree,'PublishedMatchReport'),undefined);
    assert.match(visibleText(tree),change.eventAvailability?/Match details temporarily unavailable/:/Lineup\s+not available yet/);
  }
  const other=games.find(game=>fixtureState.isFixtureResult(game)&&game.home!==nextOpponent&&game.away!==nextOpponent);
  const foreign=fixture({href:route.oppositionUrl(baseUrl,{panel:'matches',matchKey:other.fixtureKey}).href}).render();
  assert.match(visibleText(foreign),/This match is not in this opponent’s completed matches/);
  assert.equal(byTag(foreign,'PublishedMatchReport'),undefined);
});

test('an explicitly chosen earlier lineup uses its own report and returns to latest for a different opponent',()=>{
  const f=fixture({href:route.oppositionUrl(baseUrl,{panel:'lineups'}).href});let tree=f.render();
  const chooser=find(tree,node=>node.tag==='select'&&node.props?.['aria-label']!=='Choose opponent');assert.ok(chooser,'Lineups offers a match selector');
  const earlier=initial.recentResults.find(game=>game.fixtureKey!==latest.fixtureKey&&game.sourceReference);assert.ok(earlier);
  chooser.props.onChange({target:{value:earlier.fixtureKey}});tree=f.render();
  assert.equal(byTag(tree,'PublishedMatchReport').props.target.reference,earlier.sourceReference);
  select(tree,'Choose opponent').props.onChange({target:{value:'Phrae United'}});tree=f.render();button(tree,'Lineups').props.onClick();tree=f.render();
  const phraeLatest=model.buildOppositionReport({mainClub,selectedOpponent:'Phrae United',matches:games,asOf}).latestResult;
  assert.equal(byTag(tree,'PublishedMatchReport').props.target.reference,phraeLatest.sourceReference);
});

test('View latest lineup resets an earlier lineup selection when returning through Briefing',()=>{
  const f=fixture({href:route.oppositionUrl(baseUrl,{panel:'lineups'}).href});let tree=f.render();
  const earlier=initial.recentResults.find(game=>game.fixtureKey!==latest.fixtureKey&&game.sourceReference);
  select(tree,'Lineup match').props.onChange({target:{value:earlier.fixtureKey}});tree=f.render();
  const earlierReader=byTag(tree,'PublishedMatchReport');assert.equal(earlierReader.props.target.reference,earlier.sourceReference);
  const earlierLineup=earlierReader.props.renderReport(matchReports.getArchivedReportByReference(earlier.sourceReference),{refreshing:false});
  assert.equal(earlierLineup.props['aria-label'],'Opponent match lineup');
  button(tree,'Briefing').props.onClick();tree=f.render();
  button(tree,'View latest lineup').props.onClick();tree=f.render();
  assert.equal(select(tree,'Lineup match').props.value,latest.fixtureKey);
  assert.equal(byTag(tree,'PublishedMatchReport').props.target.reference,latest.sourceReference);
});

test('Back to opponent matches focuses the remounted row with the requested fixture key',()=>{
  const f=fixture({href:route.oppositionUrl(baseUrl,{panel:'matches'}).href});let mounted=new Map();
  const commit=tree=>{
    for(const element of mounted.values()){element.isConnected=false;if(f.browser.document.activeElement===element)f.browser.document.activeElement=null}
    mounted=new Map(nodes(tree).filter(node=>node.tag==='button'&&node.props['data-report-key']).map(node=>{
      const element=new f.view.TestButton();element.dataset={reportKey:node.props['data-report-key']};element.isConnected=true;
      return [element.dataset.reportKey,element];
    }));
    const region=byClass(tree,'or-content');
    if(region)region.props.ref.current={scrollTo(){},querySelectorAll(selector){assert.equal(selector,'button[data-report-key]');return [...mounted.values()]}};
  };
  let tree=f.render(commit);
  const requested=initial.recentResults[1],oldButton=mounted.get(requested.fixtureKey);assert.ok(oldButton);
  f.browser.document.activeElement=oldButton;
  find(tree,node=>node.props?.['data-report-key']===requested.fixtureKey).props.onClick();tree=f.render(commit);
  assert.equal(oldButton.isConnected,false);assert.equal(mounted.size,0);assert.equal(f.browser.document.activeElement,null);
  button(tree,'Back to opponent matches').props.onClick();f.render(commit);
  const focused=f.browser.document.activeElement;
  assert.notEqual(focused,oldButton);assert.equal(focused,mounted.get(requested.fixtureKey));
  assert.equal(focused.isConnected,true);assert.equal(focused.dataset.reportKey,requested.fixtureKey);
});
