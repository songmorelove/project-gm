import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source=readFileSync(new URL('../app/product-navigation.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {productModules,navigationGroups,activeProductModule,navigationGroupForModule,usesMatchdayHubNavigation}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

test('presentation menu has Home and the four coach pages (Data status and the 90-day plan live in the back office), with working module targets',()=>{
 // Coaches tab added by the owner on 3 Nov 2026; บอล 7 สี last in the row on 16 Nov 2026 ("เอามาอยู่ bar เหมือนอันอื่น");
 // Scores (the day's matches, FotMob-style) after Home on 8 Dec 2026.
 // Asia after League & Stats on 22 Nov 2026 ("เพิ่ม รายการ asia ที่ทีมไทยไปแข่ง"); ทีมชาติไทย after Asia on 28 Nov 2026.
 assert.deepEqual(navigationGroups.map(g=>g.label),['Home','Scores','Squad','Line Up','Tactical Board','Opposition Report','Match calendar','Match results','League & Stats','Asia','Thailand national team','Player search','Players seeking a team','Coaches','Transfers','Schools 7-a-side','Dream team']);
 assert.deepEqual(navigationGroups.map(g=>productModules.find(m=>m.id===g.primary)?.href),['/home','/matches','/#squad','/tactics','/tactics?view=board','/#opposition','/#calendar','/#fixtures','/#competitions','/asia','/thailand','/#players','/players-seeking','/coaches','/transfers','/champ7','/dream-team']);
 // หาทีม (16 Dec 2026): the form and the list are one menu entry.
 assert.equal(activeProductModule('/find-team'),'seeking');
 assert.equal(activeProductModule('/players-seeking?p=abc123'),'seeking');
 assert.equal(activeProductModule('/champ7?tab=schools&school=x'),'champ7');
 assert.equal(activeProductModule('/dream-team?f=4-3-3&p=1~2'),'dream');
 assert.equal(activeProductModule('/asia?tab=acl-two&show=all'),'asia');
 assert.equal(activeProductModule('/thailand?team=u23'),'thailand');
 assert.equal(activeProductModule('/matches?day=2026-12-06'),'scores');
 assert.equal(activeProductModule('/matches/MCH_001'),'schedule');
 assert.equal(new Set(navigationGroups.flatMap(g=>g.members)).size,navigationGroups.flatMap(g=>g.members).length);
});

test('opposition report owns its hash route and keeps the legacy opponent page under the same menu',()=>{
 for(const route of ['/#opposition','/?opponent=Phrae+United#opposition','/opponents','/opponents?match=MCH_001','/brief?opponent=UTTARADIT+FC']) {
  assert.equal(activeProductModule(route),'opposition',route);
  assert.equal(navigationGroupForModule(activeProductModule(route)).label,'Opposition Report');
 }
});

test('Match calendar, Match results and League & Stats are separate pages (owner, 19 Oct 2026)',()=>{
 for(const route of ['/#calendar','/matches/MCH_001','/schedule/match-reports'])assert.equal(navigationGroupForModule(activeProductModule(route)).primary,'schedule',route);
 for(const route of ['/#fixtures','/?matchday=reports#fixtures'])assert.equal(navigationGroupForModule(activeProductModule(route)).primary,'fixtures',route);
 for(const route of ['/#competitions','/?team=Phrae+United#competitions','/?stats=teams#competitions'])assert.equal(navigationGroupForModule(activeProductModule(route)).primary,'competitions',route);
});

test('one team page keeps the menu on the section it was opened from (4 Nov 2026)',()=>{
 assert.equal(activeProductModule('/?opponent=Phrae+United&via=competitions#opposition'),'competitions');
 assert.equal(activeProductModule('/?team=Phrae+United&from=link&via=opposition#competitions'),'opposition');
 assert.equal(activeProductModule('/?opponent=Phrae+United#opposition'),'opposition');
 assert.equal(activeProductModule('/?team=Phrae+United&from=link#competitions'),'competitions');
});

test('Player search is its own page (owner, 21 Oct 2026)',()=>{
 for(const route of ['/#players','/?dbPlayer=228%7CX%7Ctl-person-1#players'])assert.equal(navigationGroupForModule(activeProductModule(route)).primary,'players',route);
 assert.equal(usesMatchdayHubNavigation('/#players'),false);
});

test('Home is a primary page at /home',()=>{
 assert.equal(activeProductModule('/home'),'home');
 assert.equal(navigationGroupForModule('home').primary,'home');
});

test('parked routes retain valid context without returning to the primary menu',()=>{
 const parked={
  '/squad-planner':'planner','/#squad-depth':'planner','/staff':'staff',
  '/training':'training','/medical':'medical','/scouting':'scouting',
  '/scouting?view=Pipeline':'recruitment','/finances':'finances','/development':'development',
 };
 for(const [route,id] of Object.entries(parked)) {
  assert.equal(activeProductModule(route),id,route);
  assert.equal(navigationGroups.some(g=>g.members.includes(id)),false,route);
  const group=navigationGroupForModule(id);
  assert.ok(group.members.includes(id),route);
  assert.ok(productModules.some(m=>m.id===group.primary),route);
 }
 for(const entry of productModules) assert.ok(navigationGroupForModule(entry.id).members.includes(entry.id));
});

test('Matchday hub uses its own tabs while legacy match pages retain shell navigation',()=>{
 for(const route of ['/#calendar','/#fixtures','/?matchday=reports#fixtures','/#competitions','/?team=Phrae+United#competitions']) assert.equal(usesMatchdayHubNavigation(route),true,route);
 for(const route of ['/matches/MCH_001','/schedule/match-reports','/opponents','/#opposition','/tactics#fixtures','']) assert.equal(usesMatchdayHubNavigation(route),false,route);
 const shell=readFileSync(new URL('../app/club-workspace.tsx',import.meta.url),'utf8');
 assert.match(shell,/const group=navigationGroupForModule\(current\)/);
 assert.match(shell,/group\.members\.length>1&&group\.primary!=='schedule'/);
 assert.match(shell,/current==='schedule'&&!usesMatchdayHubNavigation\(location\)&&<ScheduleNavigation/);
});

test('Squad and Tactics preserve deep links and safe default ownership',()=>{
 for(const route of ['','/','/#squad','/#squad/PLY_000002','/#unknown']) assert.equal(activeProductModule(route),'squad',route);
 for(const route of ['/tactics','/#tactics']) assert.equal(activeProductModule(route),'tactics',route);
 // Line Up and Tactical Board are separate menu items on the same page.
 assert.equal(activeProductModule('/tactics?view=board'),'board');
});

test('phone tab bar opens the day\'s matches second, FotMob-style (owner, 8 Dec 2026)',()=>{
 const shell=readFileSync(new URL('../app/club-workspace.tsx',import.meta.url),'utf8');
 assert.match(shell,/const TAB_BAR:readonly string\[\]=\['home','scores','squad','opposition'\];/);
 const feed=readFileSync(new URL('../app/matches-feed.tsx',import.meta.url),'utf8');
 assert.match(feed,/\/match-report\?match=\$\{encodeURIComponent\(g\.fixtureKey\)\}/,'a finished match opens its report');
 assert.match(feed,/:mine\?href\('\/#opposition'\):null;/,'before kick-off there is no report: the club\'s own match opens the opposition report, other rows link the clubs');
 assert.match(feed,/days\.find\(d=>d>=today\)\?\?days\[days\.length-1\]/,'opens on today or the next match day');
});
