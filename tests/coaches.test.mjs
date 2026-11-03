import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {coachIndex,coachName,subSummary} from '../scripts/tl-sync/coaches.mjs';

// Head coaches (owner, 3 Nov 2026): official starting-list names; a match with no name is not counted; a name for one
// match between two matches of the same coach is a note, not a change of coach.
const code=ts.transpileModule(readFileSync(new URL('../application/coaches.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const C=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

const line=(number,name,starter=true)=>({number,name,starter});
let n=0;
const match=(date,home,away,hs,as,hc,ac,extra={})=>[String(1000+(++n)),{date,home,away,homeScore:hs,awayScore:as,headCoaches:{home:hc,away:ac},eventsAvailable:true,events:[],lineups:{home:[],away:[]},...extra}];
function build(){
 n=0;
 const t1=Object.fromEntries([
  match('2025-09-01','A FC','B FC',2,0,'Coach One','Coach Two'),
  match('2025-09-08','B FC','A FC',1,1,'COACH TWO',null),        // no name for A: not counted
  match('2025-09-15','A FC','C FC',0,1,'Stand In','Coach Three'), // one match between two of Coach One: a note
  match('2025-09-22','C FC','A FC',0,3,'Coach Three','Coach One'),
 ]);
 const t2=Object.fromEntries([
  match('2026-09-05','A FC','B FC',1,0,'Coach One','New Boss',{events:[{type:'substitution',side:'home',minute:46,player:12,out:9},{type:'substitution',side:'home',minute:'45+2',player:13,out:8},{type:'substitution',side:'home',minute:70,player:14,out:7}],
   lineups:{home:[line(10,'Somchai Dee'),line(12,'Late Sub',false)],away:[]}}),
  match('2026-09-12','B FC','C FC',2,2,'New Boss','Coach Three'),
  match('2026-10-01','C FC','A FC',1,1,'Coach Three','Coach One',{eventsAvailable:false}),
  match('2026-10-08','C FC','B FC',0,2,'Another','New Boss'),
 ]);
 return coachIndex([{id:208,kind:'T2',seasonLabel:'2025/26'},{id:226,kind:'T2',seasonLabel:'2026/27'}],{
  lineups:d=>d.id===208?t1:t2,formations:d=>d.id===226?{matches:[{providerMatchId:1005,sides:{home:{formation:'4-4-2'},away:{formation:'3-5-2'}}}]}:null,
  people:[{key:'p1',personId:1,name:'Somchai Dee',nameTh:null,position:'MF',entries:[{seasonLabel:'2025/26',tournament:208,team:'C FC',shirtNumber:10},{seasonLabel:'2026/27',tournament:226,team:'A FC',shirtNumber:10}]}]});
}

test('the index keeps the official spelling in capitals, formations and substitutions as read',()=>{
 assert.equal(coachName('  Santi   Chaiyaphuak '),'SANTI CHAIYAPHUAK');
 // Two printings of one coach, checked and joined with the owner's OK (3 Nov); stray PDF punctuation is dropped.
 assert.equal(coachName('Laksana Kamreun'),'LAKSANA KHAMRUEN');assert.equal(coachName('STEVEN THOMAS MCGARY'),'STEVEN THOMAS MCGARRY');
 assert.equal(coachName('NARONGTHANAPHON CHOEITHAISONGCHODOK ('),'NARONGTHANAPHON CHOEITHAISONGCHODOK');
 assert.equal(coachName(''),null);assert.equal(coachName(null),null);
 const f=build();
 assert.ok(f.names.includes('COACH TWO')&&!f.names.includes('Coach Two'),'one name per spelling, in capitals');
 const m=f.matches.find(r=>r[0]===1005);
 assert.equal(m[9],'4-4-2');assert.equal(m[10],'3-5-2');
 assert.deepEqual(m[11],[3,45,1],'three changes, first at 45+2 (45), one at half-time (46)');
 assert.equal(f.matches.find(r=>r[0]===1007)[11],null,'events not read: unknown, not 0');
 assert.deepEqual(subSummary({eventsAvailable:true,events:[]},'home'),[0,null,0]);
});

test('spells skip unnamed matches and treat a one-match name between two of the same coach as a note',()=>{
 const games=C.coachGames(build());
 const {spells,oneOffs}=C.clubSpells(games,'A FC');
 assert.deepEqual(spells.map(s=>[s.coach,s.games.length]),[['COACH ONE',4]]);
 assert.deepEqual(oneOffs.map(o=>[o.coach,o.game.date,o.between]),[['STAND IN','2025-09-15','COACH ONE']]);
 const b=C.clubSpells(games,'B FC').spells;
 assert.deepEqual(b.map(s=>[s.coach,s.from]),[['COACH TWO','2025-09-01'],['NEW BOSS','2026-09-05']]);
});

test('league table by points per match with shared ranks; changes of coach in the season',()=>{
 const games=C.coachGames(build()),{spells}=C.allSpells(games);
 const table=C.leagueCoachTable(games,spells,226,1);
 // C FC's coach now is ANOTHER (latest match), so COACH THREE is not in the table.
 assert.deepEqual(table.map(r=>[r.rank,r.coach,r.record.n,r.record.ppg.toFixed(2)]),[[1,'COACH ONE',2,'2.00'],[2,'NEW BOSS',3,'1.33'],[3,'ANOTHER',1,'0.00']]);
 assert.deepEqual(C.leagueCoachTable(games,spells,226,3).map(r=>r.rank),[1,null,null],'fewer than 3 league matches: unranked');
 const changes=C.seasonChanges(games,spells,226);
 assert.deepEqual(changes.map(c=>[c.club,c.from,c.to,c.preseason]),[['C FC','COACH THREE','ANOTHER',false],['B FC','COACH TWO','NEW BOSS',true]]);
 assert.deepEqual(C.headToHead(spells,'COACH ONE','COACH THREE').map(g=>g.result),['D','W']);
 const career=C.careerRows(spells,'COACH ONE');
 assert.deepEqual(career.map(r=>[r.season,r.record.n,r.record.ppg?.toFixed(2)]),[['2026/27',2,'2.00'],['2025/26',2,'3.00']]);
 assert.equal(C.coachDisplay('JOSE ALVES BORGES'),'Jose Alves Borges');assert.equal(C.coachInitials('SANTI CHAIYAPHUAK'),'SC');
});

test('players who followed a coach: appeared under him at two clubs, matched by shirt number and name',()=>{
 const f=build();
 // Somchai played for C FC under Coach Three? No line-up in 2025/26 here, so nobody followed anyone.
 assert.deepEqual(f.followers,{});
 const committed=JSON.parse(readFileSync(new URL('../data/public/coaches.json',import.meta.url),'utf8'));
 assert.equal(committed.kind,'head-coaches');assert.ok(committed.matches.length>1000);
 assert.ok(committed.names.every(x=>x===x.toUpperCase()));
 assert.ok(!committed.names.includes('LAKSANA KAMREUN')&&committed.spellings['LAKSANA KHAMRUEN'].includes('LAKSANA KAMREUN'));
});

test('the Coaches tab is in the menu and the data file is served',()=>{
 const nav=readFileSync(new URL('../app/product-navigation.ts',import.meta.url),'utf8');
 assert.match(nav,/\{id:'coaches',label:'Coaches',href:'\/coaches'\}/);
 assert.match(readFileSync(new URL('../app/api/public-data/route.ts',import.meta.url),'utf8'),/index\|transfers\|coaches\|/);
 assert.match(readFileSync(new URL('../scripts/copy-public-data.mjs',import.meta.url),'utf8'),/index\|transfers\|coaches\|/);
 assert.match(readFileSync(new URL('../.github/workflows/update-data.yml',import.meta.url),'utf8'),/node scripts\/tl-sync\/coaches\.mjs/);
});
