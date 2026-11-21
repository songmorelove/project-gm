// Thai clubs in Asia (22 Nov 2026): results for a club (score, extra time, shoot-out), what is coming up, a club's
// place in its group, and the published file read through the same helpers the page uses.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import ts from 'typescript';

const js=ts.transpileModule(readFileSync(new URL('../application/asia.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const A={};new Function('require','exports',js)(()=>({}),A);

const team=(name,club=null,country=null)=>({id:name,name,country,club});
const BUR=team('Buriram United','Buriram United','THA'),PORT=team('Port','Port FC','THA'),KOB=team('Vissel Kobe',null,'JPN');
const m=(id,date,home,away,score=null,extra={})=>({id,competition:'acl-elite',stage:'LEAGUE STAGE',group:'East',date,time:'19:15',venue:null,home,away,
 status:score?'played':'scheduled',score,extraTime:null,penalties:null,goals:[],redCards:[],...extra});

test('a club’s result: the score, then extra time, then the shoot-out',()=>{
 assert.equal(A.outcome(m('1','2026-09-15',BUR,KOB,[2,1]),'Buriram United'),'W');
 assert.equal(A.outcome(m('2','2026-09-15',KOB,BUR,[2,1]),'Buriram United'),'L');
 assert.equal(A.outcome(m('3','2026-09-15',KOB,BUR,[1,1]),'Buriram United'),'D');
 const aet=m('4','2026-09-15',BUR,KOB,[1,1],{extraTime:[1,2]});
 assert.deepEqual(A.finalScore(aet),[1,2]);assert.equal(A.outcome(aet,'Buriram United'),'L');
 assert.equal(A.outcome(m('5','2026-09-15',KOB,BUR,[0,0],{penalties:[3,4]}),'Buriram United'),'W');
 assert.equal(A.outcome(m('6','2026-12-01',BUR,KOB),'Buriram United'),null,'not played yet');
 assert.equal(A.outcome(m('7','2026-09-15',KOB,PORT,[1,0]),'Buriram United'),null,'not this club');
});

test('coming up: today or later, not played, soonest first; results latest first',()=>{
 const list=[m('a','2026-11-24',KOB,BUR),m('b','2026-11-21',BUR,KOB),m('c','2026-12-01',BUR,PORT),m('d','2026-11-04',BUR,KOB,[0,0])];
 assert.deepEqual(A.upcoming(list,'2026-11-22').map(x=>x.id),['a','c']);
 assert.deepEqual(A.results(list).map(x=>x.id),['d']);
});

test('a club’s place is the source table’s, and every Thai club is listed once with its competitions',()=>{
 const row=(rank,t,points)=>({rank,team:t,played:4,won:0,drawn:points,lost:4-points,goalsFor:0,goalsAgainst:0,points});
 const c={id:'acl-elite',name:'x',short:'ACL Elite',organiser:'AFC',page:'',thaiClubs:['Buriram United','Port FC'],tables:[{stage:'LEAGUE STAGE',group:'East',rows:[row(1,KOB,4),row(12,BUR,3),row(13,PORT,3)]}],matches:[]};
 const d={generatedAt:'2026-11-22T00:00:00Z',season:'2026/27',competitions:[c,{...c,id:'shopee-cup',short:'Shopee Cup',thaiClubs:['Port FC'],tables:[]}]};
 assert.equal(A.clubRow(c,'Buriram United').row.rank,12);
 assert.equal(A.clubRow(c,'BG Pathum United'),null);
 assert.deepEqual(A.thaiClubs(d).map(x=>[x.club,x.competitions.map(c=>c.short)]),[['Buriram United',['ACL Elite']],['Port FC',['ACL Elite','Shopee Cup']]]);
});

// The published file through the page’s helpers: every Thai club has a place in each competition it is in, its
// matches add up to its table row where the group is complete in the file, and form letters come only from played matches.
const file=new URL('../data/public/asia-2026-27.json',import.meta.url);
test('the published Asia file reads cleanly through the page helpers',{skip:!existsSync(file)},()=>{
 const d=JSON.parse(readFileSync(file,'utf8'));
 for(const {club,competitions} of A.thaiClubs(d)){
  for(const c of competitions){
   const r=A.clubRow(c,club);assert.ok(r,`${club} has a row in ${c.id}`);
   const played=c.matches.filter(x=>A.sideOfClub(x,club)&&A.isPlayed(x)&&x.group===r.table.group);
   if(c.stale)continue;
   const sum=played.reduce((s,x)=>{const o=A.outcome(x,club);s[o]++;return s},{W:0,D:0,L:0});
   assert.deepEqual([sum.W,sum.D,sum.L],[r.row.won,r.row.drawn,r.row.lost],`${club} ${c.id}: matches agree with the table row`);
  }
  for(const x of A.results(A.clubMatches(d,club)))assert.ok(['W','D','L'].includes(A.outcome(x,club)));
 }
});
