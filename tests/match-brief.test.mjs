import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';

// Match brief (owner, 4–5 Nov 2026): the pure pieces of the one-page brief, checked on the published official data for
// Police Tero's next league match (away at Uttaradit FC, 7 Nov 2026).
// The module's one import (application/formation-slots.ts, no imports of its own) is handed in as a data URL.
const esm=path=>ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const slotsUrl='data:text/javascript;base64,'+Buffer.from(esm('../application/formation-slots.ts')).toString('base64');
const code=esm('../application/match-brief.ts').replace(/(['"])\.\/formation-slots\1/,JSON.stringify(slotsUrl));
const B=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const t2=json('../data/public/thaileague-226.json');
const reports=Object.values(json('../data/public/thaileague-226-lineups.json'));
const formations=json('../data/formations/thaileague-226.json').matches;
const goalFiles=readdirSync(new URL('../data/goal-videos/',import.meta.url)).filter(f=>/^thaileague-226-\d+\.json$/.test(f)).map(f=>json('../data/goal-videos/'+f));
const US='Police Tero FC',THEM='UTTARADIT FC';
// The data moves on after each sync (the 7 Nov match was played on the day); these tests read it as it stood on
// 5 Nov 2026, so they keep checking the same brief (8 Nov 2026).
const AS_OF='2026-11-05';
const asOf=ms=>ms.map(m=>m.date&&m.date>AS_OF?{...m,homeScore:null,awayScore:null,homePenalties:null,awayPenalties:null,eventStatus:'SCHEDULED'}:m);
const t2m=asOf(t2.matches);
const reportsAsOf=reports.filter(r=>r.date<=AS_OF);
const goalFilesAsOf=goalFiles.filter(m=>m.date<=AS_OF);

test('the brief opens on the next meeting: away at Uttaradit, 7 Nov 2026, matchday 10, with the official venue', ()=>{
 const f=B.nextMeeting(t2m,US,THEM,'2026-11-05');
 assert.deepEqual({date:f.date,kickoff:f.kickoff,round:f.round,home:f.home,away:f.away,weAreHome:f.weAreHome,venueTh:f.venueTh},
  {date:'2026-11-07',kickoff:'18:30',round:10,home:THEM,away:US,weAreHome:false,venueTh:'สนามกีฬากลางจังหวัดอุตรดิตถ์ (หมอนไม้)'});
 // After that match the next meeting is the return fixture, at home.
 const back=B.nextMeeting(t2.matches,US,THEM,'2026-11-08');
 assert.equal(back.date,'2027-02-28');assert.equal(back.weAreHome,true);
 assert.equal(B.nextMeeting(t2m,US,'No Such Club','2026-11-05'),null);
 assert.equal(B.upcomingOpponents(t2m,US,'2026-11-05')[0].opponent,THEM);
});

test('form: last five finished matches, oldest to newest, with W/D/L from the club’s side', ()=>{
 const form=B.recentForm(t2m,THEM,5);
 assert.deepEqual(form.map(g=>`${g.date} ${g.result} ${g.scored}-${g.conceded}`),
  ['2026-10-11 W 3-2','2026-10-15 D 1-1','2026-10-18 L 2-3','2026-10-24 W 2-0','2026-11-01 D 1-1']);
 assert.equal(form.at(-1).home,false);
});

test('formations from the highlight graphics: counted, most used first; matches without a graphic are not guessed', ()=>{
 const games=t2m.filter(m=>(m.home===THEM||m.away===THEM)&&m.homeScore!==null).map(m=>{
  const f=formations.find(x=>x.date===m.date&&x.home===m.home&&x.away===m.away);const side=f?(f.home===THEM?f.sides.home:f.sides.away):null;
  return {date:m.date,formation:side?.formation??null};});
 const s=B.formationSummary(games);
 // 13 Nov 2026: the graphic of their 1 Nov match (Chiangmai United 1-1 Uttaradit, 4-3-3) was read, so all 9 are.
 assert.equal(s.matches,9);assert.equal(s.read,9);
 assert.deepEqual(s.uses.map(u=>[u.formation,u.n]),[['4-3-3',5],['4-4-2',2],['3-4-3',1],['4-2-3-1',1]]);
 assert.deepEqual(s.latest,{date:'2026-11-01',formation:'4-3-3'});
 // A match whose highlight showed no graphic is counted as played, not guessed.
 const unread=B.formationSummary([...games,{date:'2026-11-20',formation:null}]);
 assert.deepEqual([unread.matches,unread.read,unread.latest],[10,9,{date:'2026-11-01',formation:'4-3-3'}]);
 assert.deepEqual(B.formationSummary([]),{uses:[],read:0,matches:0,latest:null});
});

test('how they score and concede, from the goal readings; unread readings are counted as unseen', ()=>{
 const goals=goalFilesAsOf.filter(m=>m.home===THEM||m.away===THEM).flatMap(m=>m.goals.map(g=>({forClub:(g.team==='home'?m.home:m.away)===THEM,situation:g.situation,flank:g.flank,finalAction:g.finalAction})));
 const scored=B.goalSide(goals,true),conceded=B.goalSide(goals,false);
 // Every goal of their season is read: 17 scored, 12 conceded (the official results).
 assert.equal(scored.total,17);assert.equal(conceded.total,12);
 for(const s of [scored,conceded]){
  assert.equal(s.situations.reduce((n,x)=>n+x.n,0)+s.situationUnseen,s.total);
  assert.equal(s.flanks.left+s.flanks.centre+s.flanks.right+s.flankUnseen,s.total);
  assert.ok(s.openPlay+s.setPieces<=s.total);
 }
 // A tie for the most-used flank names no flank.
 assert.equal(B.goalSide([{forClub:true,situation:'corner',flank:'left',finalAction:null},{forClub:true,situation:null,flank:'right',finalAction:null}],true).topFlank,null);
 const one=B.goalSide([{forClub:true,situation:'corner',flank:'left',finalAction:'cross'},{forClub:true,situation:'open-play',flank:'left',finalAction:null},{forClub:true,situation:null,flank:null,finalAction:null}],true);
 assert.deepEqual([one.topFlank,one.setPieces,one.openPlay,one.situationUnseen,one.flankUnseen],['left',1,1,1,1]);
 // Two of three goals seen down one side, versus a lead of one with most goals unseen.
 assert.equal(B.goalSide([{forClub:false,situation:null,flank:'right',finalAction:null},{forClub:false,situation:null,flank:'right',finalAction:null},{forClub:false,situation:null,flank:'left',finalAction:null},...Array(4).fill({forClub:false,situation:null,flank:null,finalAction:null})],false).topFlank,null);
 assert.equal(B.defendingSide('left'),'right');assert.equal(B.defendingSide('centre'),'centre');
});

test('peak periods keep ties together and stay silent without goals', ()=>{
 const periods=['1–15','16–30','31–45+','46–60','61–75','76–90+'].map((label,i)=>({label,scored:[1,0,3,0,3,1][i],conceded:0}));
 assert.deepEqual(B.peakPeriods(periods,'scored'),{labels:['31–45+','61–75'],n:3,total:8});
 assert.equal(B.peakPeriods(periods,'conceded'),null);
});

test('last starting XI from the latest official team sheet, in sheet-position rows when no graphic was shown', ()=>{
 const xi=B.lastStartingXI(reportsAsOf,THEM,'2026/27');
 assert.equal(xi.date,'2026-11-01');assert.equal(xi.opponent,'Chiangmai United');assert.equal(xi.home,false);
 assert.deepEqual([xi.scored,xi.conceded],[1,1]);
 assert.equal(xi.starters.length,11);
 const lines=B.xiLines(xi.starters,null);
 assert.deepEqual(lines.map(l=>l.label),lines.map(l=>l.label).filter(Boolean));
 assert.equal(lines[0].label,'GK');
 assert.equal(lines.reduce((n,l)=>n+l.players.length,0),11);
 for(const l of lines)assert.deepEqual(l.players.map(p=>p.number),[...l.players.map(p=>p.number)].sort((a,b)=>a-b));
 // With a graphic, the rows follow it; a wrong slot (null) keeps its place and takes the starter the graphic left out
 // (marked fromSheet); anyone still left over comes last.
 const s=[1,2,3,4,5].map(n=>({number:n,name:'P'+n,nameTh:null,position:n===1?'GK':'DF',captain:false}));
 const drawn=B.xiLines(s,[[1],[3,null,2]]);
 assert.deepEqual(drawn.map(l=>l.players.map(p=>p.number)),[[1],[3,4,2],[5]]);
 assert.deepEqual(drawn.flatMap(l=>l.players).filter(p=>p.fromSheet).map(p=>p.number),[4]);
 assert.equal(B.lastStartingXI(reports,'No Such Club'),null);
});

test('key players by minutes and goals; unknown minutes are not ranked', ()=>{
 const squad=Object.values(t2.squads).flat().filter(p=>p.team===THEM||t2.teams.find(t=>t.id===p.teamId)?.name===THEM);
 assert.ok(squad.length>15);
 const k=B.keyPlayers(squad,5,3);
 assert.equal(k.byMinutes.length,5);
 for(let i=1;i<k.byMinutes.length;i++)assert.ok(k.byMinutes[i-1].stats.minutes>=k.byMinutes[i].stats.minutes);
 assert.ok(k.scorers.length>0&&k.scorers.every(p=>p.stats.goals>0));
 // The card's list: the four most-used outfield players, plus the leading scorer(s) when not among them, marked.
 // (Season totals move with every match, so the expected rows are worked out from the data rather than written down.)
 const rows=B.keyPlayerRows(squad,4);
 assert.ok(rows.every(r=>r.player.position!=='GK'),'no goalkeeper among the players to watch');
 const byMin=[...squad].filter(p=>p.stats.minutes!=null&&p.position!=='GK').sort((a,b)=>b.stats.minutes-a.stats.minutes);
 assert.deepEqual(rows.slice(0,4).map(r=>r.player.stats.minutes),byMin.slice(0,4).map(p=>p.stats.minutes));
 const top=Math.max(...squad.map(p=>p.stats.goals??0));
 assert.ok(rows.length>=4&&rows.length<=7);
 assert.ok(rows.some(r=>r.topScorer&&r.player.stats.goals===top));
 assert.ok(rows.every(r=>r.topScorer===(r.player.stats.goals===top)));
 for(let i=1;i<rows.length;i++)assert.ok((rows[i-1].player.stats.minutes??-1)>=(rows[i].player.stats.minutes??-1));
 const synthetic=[{shirtNumber:9,name:'A',nameTh:null,position:'FW',stats:{minutes:null,goals:2}},{shirtNumber:10,name:'B',nameTh:null,position:'MF',stats:{minutes:300,goals:2}}];
 const s=B.keyPlayers(synthetic);
 assert.deepEqual(s.byMinutes.map(p=>p.name),['B']);
 assert.deepEqual(s.scorers.map(p=>p.name),['B','A']);
});

test('substitution line, brief address and file name', ()=>{
 assert.equal(B.subsSummary(null),null);
 assert.equal(B.subsSummary({matches:[],avgSubs:0,firstSub:{avg:null},onMost:[]}),null);
 assert.deepEqual(B.subsSummary({matches:[1,2,3],avgSubs:4.333,firstSub:{avg:57.6},onMost:[{number:19,name:'X',nameTh:null,times:3,of:3}]}),
  {matches:3,firstAvg:58,perMatch:4.3,topSub:{number:19,name:'X',nameTh:null,times:3,of:3}});
 assert.equal(B.subsSummary({matches:[1],avgSubs:1,firstSub:{avg:null},onMost:[{number:7,name:'Y',nameTh:null,times:1,of:1}]}).topSub,null);
 assert.equal(B.briefUrl('https://x.test/?mainClub=94&season=2026%2F27&opponent=Other#opposition','UTTARADIT FC'),'/brief?mainClub=94&season=2026%2F27&opponent=UTTARADIT+FC');
 assert.equal(B.briefUrl(null,'UTTARADIT FC'),'/brief?opponent=UTTARADIT+FC');
 assert.equal(B.briefFileName('UTTARADIT FC','2026-11-07'),'match-brief-uttaradit-fc-2026-11-07.png');
 assert.equal(B.briefFileName('อุตรดิตถ์',null,'pdf'),'match-brief-opponent.pdf');
});
