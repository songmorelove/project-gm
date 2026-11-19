// บอล 7 สี page logic (16 Nov 2026) and the "แจ้งปัญหา / เสนอแนะ" message check: who won (score, then the shoot-out after
// a draw), each school's path and where it stands, the schools still in, and plain counts. Nothing guessed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import ts from 'typescript';

const load=file=>{const js=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={};new Function('require','exports',js)(n=>{throw Error(n)},m);return m};
const c=load('../application/champ7.ts');
const fb=load('../application/feedback.ts');

const m=(no,round,line,date,a,sa,b,sb,pens)=>({no,round,line,date,time:'08:30',session:1,venue:144,a,b,sa,sb,...(pens?{pa:pens[0],pb:pens[1]}:{})});
const rounds=['R1','R2','R3','R4'].map(name=>({name,stage:null,first:null,last:null,matches:0,played:0}));
const data={rounds,matches:[
 m(1,'R1',1,'2026-11-04','A',3,'B',0),
 m(2,'R1',1,'2026-11-04','C',1,'D',1,[3,4]),
 m(3,'R1',2,'2026-11-05','E',0,'F',2),
 m(4,'R1',2,'2026-11-05','G',2,'H',2,[5,3]),
 m(5,'R2',1,'2026-11-12','A',2,'D',1),
 m(6,'R2',2,'2026-11-12','F',0,'G',1),
 m(7,'R3',1,'2026-11-16','A',null,'G',null),
 m(8,'R1',3,'2026-11-05','Typo',2,'I',0),
]};

test('the winner comes from the score, then from the shoot-out after a draw',()=>{
 assert.equal(c.winnerOf(data.matches[0]),'a');
 assert.equal(c.winnerOf(data.matches[1]),'b','D won the shoot-out 4–3');
 assert.equal(c.winnerOf(data.matches[6]),null,'not played');
 assert.equal(c.winnerOf(m(9,'R1',1,'2026-11-04','X',1,'Y',1)),null,'a draw with no shoot-out published has no winner');
 assert.equal(c.resultFor(data.matches[1],'C'),'L');assert.equal(c.resultFor(data.matches[1],'D'),'W');
 assert.equal(c.hasShootout(data.matches[0]),false);assert.equal(c.hasShootout(data.matches[1]),true);
});

test('school paths: matches in order, totals, and where each school stands',()=>{
 const p=c.schoolPaths(data);
 const A=p.get('A');
 assert.deepEqual(A.matches.map(x=>x.no),[1,5,7]);
 assert.deepEqual([A.played,A.won,A.lost,A.goalsFor,A.goalsAgainst],[2,2,0,5,1]);
 assert.equal(A.status.kind,'next');assert.equal(A.status.match.no,7);
 const D=p.get('D');
 assert.deepEqual([D.shootouts,D.shootoutsWon],[1,1]);
 assert.equal(D.status.kind,'out');assert.equal(D.status.round,'R2');
 assert.equal(p.get('B').status.kind,'out');
 // Won in R1 but the name is not in R2, which has matches: said as such, not "through".
 assert.deepEqual(p.get('Typo').status,{kind:'not-in-next',round:'R2'});
 // Won the last round that has matches and the next one has none yet: through to it.
 const q={rounds,matches:[m(1,'R1',1,'2026-11-04','A',1,'B',0)]};
 assert.deepEqual(c.schoolPaths(q).get('A').status,{kind:'through',round:'R2'});
 const last={rounds:rounds.slice(0,1),matches:[m(1,'R1',1,'2026-11-04','A',1,'B',0)]};
 assert.equal(c.schoolPaths(last).get('A').status.kind,'won-last','no "champion" claim from the last row');
});

test('still in, lines, days and counts',()=>{
 assert.equal(c.currentRound(data).name,'R3');
 assert.deepEqual(c.schoolsStillIn(data),['A','G']);
 const lines=c.linesOf(data);
 assert.deepEqual(lines.map(l=>l.line),[1,2,3]);
 assert.deepEqual(lines[0].rounds.map(r=>r.round),['R3','R2','R1'],'latest round first');
 assert.deepEqual(c.matchDays(data,'2026-11-12'),{days:['2026-11-04','2026-11-05','2026-11-12','2026-11-16'],open:'2026-11-12'});
 assert.equal(c.matchDays(data,'2026-11-13').open,'2026-11-16','the next day with matches');
 assert.equal(c.matchDays(data,'2026-12-01').open,'2026-11-16','after the last day: the last day');
 const t=c.totals(data.matches);
 assert.deepEqual([t.matches,t.played,t.goals,t.shootouts],[8,7,17,2]);
 assert.deepEqual(t.biggest.map(x=>x.no),[1]);
 assert.deepEqual(t.mostGoals.map(x=>x.no),[4],'2–2 is the most goals (4)');
 assert.equal(c.searchKey('โรงเรียนมหาวชิราวุธ จังหวัดสงขลา'),c.searchKey('มหาวชิราวุธจังหวัดสงขลา'));
});

test('round names in English; unknown names stay as published',()=>{
 assert.equal(c.roundLabel('รอบคัดเลือก 2','en'),'Qualifying round 2');
 assert.equal(c.roundLabel('รอบสาม (64 ทีม)','en'),'Round 3 (64 teams)');
 assert.equal(c.roundLabel('รอบ 16 ทีม','en'),'Last 16');
 assert.equal(c.roundLabel('รอบ 8 ทีม','en'),'Quarter-finals');
 assert.equal(c.roundLabel('รอบรองชนะเลิศ','en'),'Semi-finals');
 assert.equal(c.roundLabel('รอบชิงชนะเลิศ และชิงอันดับที่ 3','en'),'Final and third-place match');
 assert.equal(c.roundLabel('รอบพิเศษ','en'),'รอบพิเศษ');
 assert.equal(c.roundLabel('รอบสาม (64 ทีม)','th'),'รอบสาม (64 ทีม)');
});

test('the published file, when present, holds consistent rows',{skip:!existsSync(new URL('../data/public/champ7-football2026.json',import.meta.url))},()=>{
 const d=JSON.parse(readFileSync(new URL('../data/public/champ7-football2026.json',import.meta.url),'utf8'));
 const nos=d.matches.map(x=>x.no);assert.equal(new Set(nos).size,nos.length,'one row per match number');
 for(const x of d.matches){
  assert.ok(x.a&&x.b&&x.a!==x.b,`match ${x.no}: two different schools`);
  assert.equal(x.sa===null,x.sb===null,`match ${x.no}: both scores or neither`);
  if('pa' in x)assert.equal(x.sa,x.sb,`match ${x.no}: shoot-out only after a draw`);
  assert.match(x.date,/^\d{4}-\d{2}-\d{2}$/);
  if(x.time)assert.match(x.time,/^\d{2}:\d{2}$/);
  assert.ok(d.sessions.some(s=>s.id===x.session),`match ${x.no}: its session exists`);
 }
 for(const s of d.sessions)if(s.watch)assert.match(s.watch,/^https:\/\//);
 for(const x of d.scorers)assert.ok(x.name&&x.school&&x.goals>0);
 assert.ok(d.sources.length>=4&&d.sources.every(s=>/^https:\/\//.test(s.url)&&/^[0-9a-f]{64}$/.test(s.sha256)));
 const t=c.totals(d.matches);
 for(const x of d.matches.filter(c.isPlayed))assert.notEqual(c.winnerOf(x),null,`match ${x.no}: a played knockout match has a winner`);
 assert.ok(t.played<=t.matches);
});

test('feedback: only a usable message is kept, trimmed; contact details never go in the push',()=>{
 assert.equal(fb.cleanFeedback(null),null);
 assert.equal(fb.cleanFeedback({kind:'spam',message:'hello there'}),null);
 assert.equal(fb.cleanFeedback({kind:'idea',message:'  a '}),null,'too short');
 const ok=fb.cleanFeedback({kind:'problem',message:' The table\r\nis cut off\u0007 ',contact:'  line: abc   123 ',page:'/champ7?school=x',visitor:'abc-123-def',
  device:{mobile:true,width:390.4,browser:'Safari',os:'iOS',extra:'x'},lang:'th',secret:'x'});
 assert.deepEqual(ok,{kind:'problem',message:'The table\nis cut off',contact:'line: abc 123',page:'/champ7?school=x',visitor:'abc-123-def',
  device:{mobile:true,width:390,browser:'Safari',os:'iOS'},lang:'th'});
 assert.equal(fb.cleanFeedback({kind:'idea',message:'x'.repeat(5000)}).message.length,fb.MESSAGE_MAX);
 assert.equal(fb.cleanFeedback({kind:'idea',message:'hello',page:'/admin/usage'}).page,'/','no back-office pages');
 assert.equal(fb.cleanFeedback({kind:'idea',message:'hello',visitor:'<script>'}).visitor,null);
 const push=fb.feedbackAlert({kind:'problem',message:'x'.repeat(300),page:'/home',device:null},'https://example.test/admin/feedback');
 assert.ok(push.message.length<200);assert.equal(push.click,'https://example.test/admin/feedback');assert.doesNotMatch(push.title,/DEV/);
 assert.match(fb.feedbackAlert({kind:'idea',message:'hello',page:'/home',device:null},'x',true).title,/^\[DEV\] /,'a message from the dev link says so');
 assert.doesNotMatch(JSON.stringify(fb.feedbackAlert({...ok},'https://e.test/admin/feedback')),/abc 123/,'the contact is not in the push');
});

test('road to the final: rounds from the last 32 on, match counts from the round names, no invented pairings',()=>{
 assert.equal(c.expectedMatches('รอบสี่ (32 ทีม)'),16);assert.equal(c.expectedMatches('รอบ 16 ทีม'),8);assert.equal(c.expectedMatches('รอบ 8 ทีม'),4);
 assert.equal(c.expectedMatches('รอบรองชนะเลิศ'),2);assert.equal(c.expectedMatches('รอบชิงชนะเลิศ และชิงอันดับที่ 3'),2);assert.equal(c.expectedMatches('รอบชิงชนะเลิศ'),1);
 assert.equal(c.expectedMatches('รอบคัดเลือก 1'),null);
 const rs=['รอบคัดเลือก 1','รอบสาม (64 ทีม)','รอบสี่ (32 ทีม)','รอบ 16 ทีม','รอบ 8 ทีม','รอบรองชนะเลิศ','รอบชิงชนะเลิศ และชิงอันดับที่ 3'].map(name=>({name,stage:null,first:null,last:null,matches:0,played:0}));
 const ko=c.knockoutRounds({rounds:rs,matches:[m(1,'รอบสี่ (32 ทีม)',2,'2026-11-18','A',null,'B',null),m(2,'รอบสี่ (32 ทีม)',1,'2026-11-18','C',null,'D',null),m(3,'รอบสาม (64 ทีม)',1,'2026-11-16','E',1,'F',0)]});
 assert.deepEqual(ko.map(k=>k.round.name),['รอบสี่ (32 ทีม)','รอบ 16 ทีม','รอบ 8 ทีม','รอบรองชนะเลิศ','รอบชิงชนะเลิศ และชิงอันดับที่ 3']);
 assert.deepEqual(ko.map(k=>k.expected),[16,8,4,2,2]);
 assert.deepEqual(ko[0].matches.map(x=>x.line),[1,2],'by line');
 assert.deepEqual(c.knockoutRounds({rounds:rs.slice(0,2),matches:[]}),[],'no knockout rounds yet');
});

test('the next round published before this one ends: "now" stays on this round and every unbeaten school is still in (live 19 Nov 2026)',()=>{
 const live={rounds,matches:[
  m(1,'R1',1,'2026-11-18','A',3,'B',0),m(2,'R1',2,'2026-11-18','C',2,'D',1),
  m(3,'R1',3,'2026-11-19','E',null,'F',null),m(4,'R1',4,'2026-11-19','G',null,'H',null),
  m(5,'R2',1,'2026-11-20','A',null,'C',null)]};
 assert.equal(c.currentRound(live).name,'R1');
 assert.deepEqual(c.schoolsStillIn(live).sort(),['A','C','E','F','G','H']);
 // once R1 is done, "now" moves on to R2
 const done={rounds,matches:live.matches.map(x=>x.round==='R1'&&x.sa===null?{...x,sa:1,sb:0}:x)};
 assert.equal(c.currentRound(done).name,'R2');
 assert.deepEqual(c.schoolsStillIn(done).sort(),['A','C','E','G'],'E and G won R1 too: still in though not drawn in R2 yet');
 // the round is done but only some of the next ties are drawn: the winners not drawn yet are still in (live 20 Nov 2026)
 const part={rounds,matches:[...done.matches.filter(x=>x.round==='R1')]};
 assert.equal(c.currentRound(part).name,'R1');assert.deepEqual(c.schoolsStillIn(part).sort(),['A','C','E','G']);
 const partNext={rounds,matches:[...part.matches,m(5,'R2',1,'2026-11-20','A',null,'C',null)]};
 assert.equal(c.currentRound(partNext).name,'R2');assert.deepEqual(c.schoolsStillIn(partNext).sort(),['A','C','E','G']);
 // a score missing in an early round does not hold "now" there
 const gap={rounds,matches:[m(1,'R1',1,'2026-11-04','A',null,'B',null),m(2,'R2',1,'2026-11-12','C',2,'D',0),m(3,'R3',1,'2026-11-16','C',null,'E',null)]};
 assert.equal(c.currentRound(gap).name,'R3');
});
