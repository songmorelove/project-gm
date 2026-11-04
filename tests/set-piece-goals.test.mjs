import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';

// Set pieces (5 Nov 2026): goals from corners, free kicks, penalties and throw-ins against open play, read only from
// the goal readings of the official highlight clips and, for penalty goals, the official events. Unread = unknown.
const code=ts.transpileModule(readFileSync(new URL('../application/set-piece-goals.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const S=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

const match=(date,home,away,score)=>({date,home,away,score,providerMatchId:Number(date.replace(/-/g,''))});
const goal=(m,forClub,o)=>({id:'g'+o.minute,minute:String(o.minute),team:'home',scorer:9,score:'1-0',assist:null,assistNote:null,assistNoteTh:null,
 situation:null,origin:null,flank:null,finalAction:null,shotZone:null,pattern:'',patternTh:'',bodyPart:null,clip:{from:0},how:'',howTh:'',
 match:m,forClub,scoringTeam:forClub?'A FC':'B FC',concedingTeam:forClub?'B FC':'A FC',scorerPerson:null,assistPerson:null,...o});

test('goal kind: the situation decides, the last action fills in only what it states itself', ()=>{
 assert.equal(S.goalKind({situation:'corner',finalAction:'scramble'}),'corner');
 assert.equal(S.goalKind({situation:'free-kick',finalAction:'direct-free-kick'}),'free-kick-direct');
 assert.equal(S.goalKind({situation:'free-kick',finalAction:'set-piece-delivery'}),'free-kick-played');
 assert.equal(S.goalKind({situation:'free-kick',finalAction:null}),'free-kick');
 assert.equal(S.goalKind({situation:'open-play',finalAction:'cross'}),'open-play');
 assert.equal(S.goalKind({situation:'own-goal',finalAction:'own-goal'}),'own-goal');
 // The clip starts after the restart: a penalty or a set-piece delivery is still seen; anything else is "not seen".
 assert.equal(S.goalKind({situation:null,finalAction:'penalty'}),'penalty');
 assert.equal(S.goalKind({situation:null,finalAction:'set-piece-delivery'}),'set-piece');
 assert.equal(S.goalKind({situation:null,finalAction:'cross'}),'unseen');
 assert.equal(S.periodOf('45+2'),2);assert.equal(S.periodOf('90+3'),5);assert.equal(S.periodOf(46),3);
});

test('a match without a read clip is unknown; a goalless match needs none', ()=>{
 const m1=match('2026-09-01','A FC','B FC','2-1'),m2=match('2026-09-08','C FC','A FC','0-0');
 const finished=[{date:m1.date,home:m1.home,away:m1.away,homeScore:2,awayScore:1},{date:m2.date,home:m2.home,away:m2.away,homeScore:0,awayScore:0},
  {date:'2026-09-15',home:'A FC',away:'D FC',homeScore:1,awayScore:1},{date:'2026-09-22',home:'A FC',away:'E FC',homeScore:null,awayScore:null}];
 const goals=[goal(m1,true,{minute:12,situation:'corner',finalAction:'set-piece-delivery',bodyPart:'head'}),
  goal(m1,true,{minute:'45+1',situation:'open-play',finalAction:'cross',bodyPart:'foot'}),
  goal(m1,false,{minute:80,situation:'penalty',finalAction:'penalty',bodyPart:'foot'})];
 const reports=[{season:'2026/27',date:'2026-09-15',home:'A FC',away:'D FC',eventsAvailable:true,events:[{type:'penalty_goal',side:'home',minute:30,player:9},{type:'goal',side:'away',minute:50,player:7}]}];
 const r=S.setPieceReport({club:'A FC',finished,goals,reports,season:'2026/27'});
 assert.equal(r.matches,3,'finished matches only');
 assert.deepEqual([r.read,r.goalless],[2,1],'one clip read, one goalless; the 1–1 has no clip');
 assert.equal(r.scored.setPieces,1);assert.equal(r.scored.openPlay,1);assert.equal(r.scored.byKind.corner,1);
 assert.equal(r.scored.share,0.5);assert.deepEqual(r.scored.finish,{head:1,foot:0,other:0,unseen:0});
 assert.deepEqual(r.scored.lastAction,[['set-piece-delivery',1]]);
 assert.equal(r.scored.periods[0],1);
 // A penalty is a set piece but its finish is not counted (always from the spot).
 assert.equal(r.conceded.byKind.penalty,1);assert.deepEqual(r.conceded.finish,{head:0,foot:0,other:0,unseen:0});
 // Penalty goals: clip where read, official events for the 1–1, none in the 0–0.
 assert.deepEqual(r.penalties,{scored:1,conceded:1,matches:3});
 assert.deepEqual(S.setPieceLine(r.scored),{n:1,of:2,top:'corner'});
});

test('nothing read: every figure stays unknown, never zero', ()=>{
 const finished=[{date:'2026-09-15',home:'A FC',away:'D FC',homeScore:1,awayScore:1}];
 const r=S.setPieceReport({club:'A FC',finished,goals:[],reports:[],season:'2026/27'});
 assert.equal(r.read,0);assert.equal(r.scored,null);assert.equal(r.conceded,null);
 assert.deepEqual(r.penalties,{scored:null,conceded:null,matches:0});
 assert.equal(S.setPieceLine(r.scored),null);
});

test('every reading in data/goal-videos has a kind; set-piece kinds agree with the official penalty events', ()=>{
 const dir=new URL('../data/goal-videos/',import.meta.url);
 let seen=0;
 for(const f of readdirSync(dir).filter(f=>/^thaileague-\d+-\d+\.json$/.test(f))){
  const m=JSON.parse(readFileSync(new URL(f,dir),'utf8'));
  for(const g of m.goals){const k=S.goalKind(g);assert.ok(k,f+' '+g.id);seen++;
   if(g.situation==='penalty')assert.equal(k,'penalty');
   if(g.situation==='corner')assert.equal(k,'corner');}
 }
 assert.ok(seen>500);
});
