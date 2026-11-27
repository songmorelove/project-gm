// สร้างทีมในฝัน (16 Nov 2026): formations, the link that carries a team, moving a player, and plain sums.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const js=ts.transpileModule(readFileSync(new URL('../application/dream-team.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const d={};new Function('require','exports',js)(n=>{throw Error(n)},d);

test('every formation has eleven places: one goalkeeper, then defence, midfield, attack, all on the pitch',()=>{
 assert.ok(d.FORMATION_NAMES.length>=18,'more formations (owner: "เพิ่มแผนให้มากกว่านี้")');
 assert.deepEqual([...d.FORMATION_NAMES].sort(),Object.keys(d.FORMATIONS).sort(),'every formation is in a group, once');
 for(const [name,slots] of Object.entries(d.FORMATIONS)){
  assert.equal(new Set(slots.map(x=>`${x.x},${x.y}`)).size,11,`${name}: no two places on top of each other`);
  assert.equal(slots.length,11,name);assert.equal(slots[0].role,'GK',name);
  const order={GK:0,DF:1,MF:2,FW:3};for(let i=1;i<11;i++)assert.ok(order[slots[i].role]>=order[slots[i-1].role],`${name}: places in role order`);
  const [df,mf,fw]=['DF','MF','FW'].map(r=>slots.filter(s=>s.role===r).length);
  assert.equal(name.split('-').map(Number).reduce((a,b)=>a+b,0),10,name);
  assert.equal(df,Number(name.split('-')[0]),`${name}: defenders`);assert.equal(df+mf+fw,10);
  for(const s of slots)assert.ok(s.x>=0&&s.x<=100&&s.y>=0&&s.y<=100);
 }
});

test('a team survives the link; bad parts are left out',()=>{
 const spots=Array(11).fill(null);spots[3]={x:40,y:60};
 const team={formation:'4-4-2',picks:['101',null,'202',...Array(8).fill(null)],spots,name:'  ทีมของ  ฉัน  ',captain:'202',by:' WingZab ',kit:'blue'};
 const back=d.decodeTeam('?'+d.encodeTeam(team));
 assert.deepEqual(back,{formation:'4-4-2',picks:team.picks,spots,name:'ทีมของ ฉัน',captain:'202',by:'WingZab',kit:'blue',mode:'club',bench:[]});
 assert.deepEqual(d.decodeTeam('?xy=999.5~1.200~x~50.50').spots.slice(0,4),[null,null,null,{x:50,y:50}],'positions off the pitch are dropped');
 assert.deepEqual(d.decodeTeam('?f=4-3-3').spots,Array(11).fill(null),'an old link without positions');
 assert.equal(d.decodeTeam('?f=9-9-9').formation,d.DEFAULT_FORMATION);
 assert.deepEqual(d.decodeTeam('?f=4-3-3&p=1~1~<x>~2').picks.slice(0,4),['1',null,null,'2'],'a repeat and a bad id are dropped');
 assert.equal(d.decodeTeam('?p='+Array(20).fill('7').map((x,i)=>x+i).join('~')).picks.length,11);
 assert.equal(d.decodeTeam('?n='+encodeURIComponent('x'.repeat(80)+'<b>')).name.length,d.TEAM_NAME_MAX);
 assert.doesNotMatch(d.encodeTeam(d.emptyTeam()),/p=/,'an empty team has no players in its link');
});

test('placing a player who is already in the team moves him (the two places swap)',()=>{
 let t=d.emptyTeam();t=d.place(t,1,'a');t=d.place(t,2,'b');
 t=d.place(t,2,'a');assert.deepEqual(t.picks.slice(0,3),[null,'b','a']);
 t=d.place(t,1,null);assert.deepEqual(t.picks.slice(0,3),[null,null,'a']);
 assert.equal(d.place(t,11,'x'),t,'no twelfth place');
});

test('team numbers are plain sums; unknown ages are left out',()=>{
 const f=d.teamFacts([{id:'1',club:'A',league:'T1',nationalityThai:true,age:20,goals:3,minutes:900},{id:'2',club:'A',league:'T2',nationalityThai:false,age:null,goals:null,minutes:null},{id:'3',club:'B',league:'T1',nationalityThai:true,age:25,goals:1,minutes:10}]);
 assert.deepEqual(f,{players:3,averageAge:22.5,thai:2,foreign:1,clubs:2,goals:4,leagues:{T1:2,T2:1}});
 assert.equal(d.teamFacts([]).averageAge,null);
});

test('dragging: a place moves inside the pitch, drops onto another swap the players, a new formation resets positions',()=>{
 let t=d.place(d.place(d.emptyTeam(),1,'a'),2,'b');
 t=d.moveSpot(t,1,{x:120,y:-5});assert.deepEqual(t.spots[1],{x:97,y:3},'kept on the pitch');
 assert.deepEqual(d.placesOf(t)[1],{role:'DF',x:97,y:3});assert.deepEqual(d.placesOf(t)[2],d.FORMATIONS['4-3-3'][2]);
 t=d.swapPlayers(t,1,2);assert.deepEqual(t.picks.slice(1,3),['b','a']);assert.deepEqual(t.spots[1],{x:97,y:3},'the places stay, the players swap');
 assert.equal(d.swapPlayers(t,1,1),t);
 const places=d.placesOf(t);
 assert.equal(d.dropTarget(places,1,{x:places[2].x+2,y:places[2].y+1}),2,'dropped on a neighbour');
 assert.equal(d.dropTarget(places,1,{x:50,y:40}),null,'dropped on empty grass');
 assert.equal(d.dropTarget(places,1,{x:places[1].x,y:places[1].y}),null,'not onto itself');
 t=d.withFormation(t,'3-5-2');assert.equal(t.formation,'3-5-2');assert.deepEqual(t.spots,Array(11).fill(null));assert.deepEqual(t.picks.slice(1,3),['b','a'],'players keep their order');
 assert.equal(d.withFormation(t,'9-9-9'),t,'unknown formation: no change');
 assert.deepEqual(d.moveSpot(t,4,null).spots[4],null,'back to the formation');
});

test('captain, the fan’s name and the shirt colour ride in the link; anything odd is dropped (22 Nov 2026)',()=>{
 let t=d.place(d.place(d.emptyTeam(),0,'g1'),5,'m1');
 t=d.setCaptain(t,'m1');assert.equal(t.captain,'m1');
 assert.match(d.encodeTeam(t),/(^|&)c=m1(&|$)/);
 assert.equal(d.setCaptain(t,'m1').captain,null,'the same player again takes the armband off');
 t=d.swapPlayers(t,0,5);assert.equal(t.captain,'m1','the armband follows the player');
 t=d.place(t,0,'x9');assert.equal(t.captain,null,'replaced: no captain');
 assert.equal(d.decodeTeam('?p=a~b&c=zz').captain,null,'a captain not in the team');
 assert.equal(d.decodeTeam('?p=a~b&c=b').captain,'b');
 assert.equal(d.decodeTeam('?by='+encodeURIComponent('<script>'+'ก'.repeat(40))).by.length,d.CREATOR_MAX);
 assert.equal(d.decodeTeam('?k=gold').kit,d.DEFAULT_KIT,'unknown colour');
 assert.doesNotMatch(d.encodeTeam(d.emptyTeam()),/k=|by=|c=/,'defaults stay out of the link');
 const kept=d.emptyTeam('4-4-2',{by:'Pooh',kit:'green'});assert.deepEqual([kept.by,kept.kit,kept.picks.filter(Boolean).length],['Pooh','green',0],'starting again keeps the fan’s name and colour');
 assert.notEqual(d.keeperKit(d.kitOf('yellow')).shirt,d.kitOf('yellow').shirt,'keeper stands apart');
 assert.notEqual(d.keeperKit(d.kitOf('red')).shirt,d.kitOf('red').shirt);
});

test('quick fill: most minutes per position into the empty places, or a random team of regulars; never twice, filters hold',()=>{
 const c=(id,role,minutes,thai=true,league='T1')=>({id,role,minutes,thai,league});
 const cands=[c('g1','GK',900),c('g2','GK',800),c('g3','GK',10,false),
  ...Array.from({length:8},(_,i)=>c('d'+i,'DF',900-i*10,i%2===0)),...Array.from({length:6},(_,i)=>c('m'+i,'MF',800-i*10,i!==0)),
  ...Array.from({length:5},(_,i)=>c('f'+i,'FW',700-i*10,i>1)),c('t2','FW',5000,true,'T2')];
 let t=d.place(d.emptyTeam('4-3-3'),1,'d5');
 const top=d.fillTeam(t,cands,'top',{leagues:['T1']});
 assert.equal(top.picks.filter(Boolean).length,11);assert.equal(new Set(top.picks).size,11);
 assert.equal(top.picks[0],'g1');assert.equal(top.picks[1],'d5','a chosen player stays');assert.deepEqual(top.picks.slice(2,5),['d0','d1','d2']);
 assert.deepEqual(top.picks.slice(8),['f0','f1','f2']);assert.ok(!top.picks.includes('t2'),'T1 only');
 const thai=d.fillTeam(d.emptyTeam('4-3-3'),cands,'top',{thaiOnly:true});
 assert.ok(['d1','d3','d5','d7','m0','f0','f1'].every(id=>!thai.picks.includes(id)),'Thai only');assert.equal(thai.picks[8],'t2','all leagues by default');
 let seq=0;const rnd=()=>((seq=(seq*9301+49297)%233280)/233280);
 const r=d.fillTeam(d.setCaptain(top,'g1'),cands,'random',{random:rnd});
 assert.equal(new Set(r.picks.filter(Boolean)).size,r.picks.filter(Boolean).length,'no repeats');
 assert.equal(r.picks.filter(Boolean).length,11);
 const roles=Object.fromEntries(cands.map(x=>[x.id,x.role]));assert.ok(d.placesOf(r).every((s,i)=>roles[r.picks[i]]===s.role),'each in his position');
 const few=d.fillTeam(d.emptyTeam(),[c('g1','GK',1)],'top');assert.deepEqual(few.picks.filter(Boolean),['g1'],'not enough players: the rest stay empty');
});

test('Thailand mode (28 Nov 2026): m=th in the link, Thailand blue by default, the latest squad first in a quick fill',()=>{
 const th=d.emptyTeam(undefined,{mode:'th'});
 assert.equal(th.mode,'th');assert.equal(th.kit,d.THAILAND_KIT);
 const qs=d.encodeTeam({...th,picks:['x-supachok-sarachat',...Array(10).fill(null)]});
 assert.match(qs,/^m=th&/);assert.doesNotMatch(qs,/k=/,'blue is Thailand mode’s own colour, not written');
 const back=d.decodeTeam('?'+qs);assert.equal(back.mode,'th');assert.equal(back.kit,'blue');assert.equal(back.picks[0],'x-supachok-sarachat');
 assert.equal(d.decodeTeam('?f=4-3-3').mode,'club','an old link is the Thai League dream team');
 assert.match(d.encodeTeam({...th,kit:'red'}),/k=red/,'red in Thailand mode is written');
 const c=(id,role,minutes,priority)=>({id,role,minutes,thai:true,league:'T1',priority});
 const filled=d.fillTeam(d.emptyTeam('4-3-3',{mode:'th'}),[c('busy','GK',2000,0),c('squad','GK',100,1003)],'top');
 assert.equal(filled.picks[0],'squad','a national squad keeper before a busier league keeper');
});

test('Thailand mode picks a squad of 23 (owner, 28 Nov 2026: "จัดเต็มทีม 23 คน"): twelve substitutes in the link, moves between bench and pitch, a quick fill with the squad’s mix',()=>{
 const th=d.emptyTeam('4-3-3',{mode:'th'});
 assert.equal(d.sizeOf(th),23);assert.equal(d.sizeOf(d.emptyTeam()),11);assert.equal(th.bench.length,d.BENCH_SIZE);assert.deepEqual(d.emptyTeam().bench,[],'the Thai League dream team has no bench');
 let t=d.place(th,0,'k1');t=d.place(t,11,'k2');t=d.place(t,22,'f9');
 assert.deepEqual([t.picks[0],t.bench[0],t.bench[11]],['k1','k2','f9']);
 const qs=d.encodeTeam(t);assert.match(qs,/&b=k2(%7E){11}f9/,'the substitutes ride in b=');
 const back=d.decodeTeam('?'+qs);assert.deepEqual(back.bench,t.bench);assert.deepEqual(back.picks,t.picks);
 assert.deepEqual(d.decodeTeam('?m=th&p=a&b=a~b~b~<x>~c').bench.slice(0,5),[null,'b',null,null,'c'],'never someone already in the eleven, never twice, no bad ids');
 assert.deepEqual(d.decodeTeam('?f=4-3-3&p=a&b=b~c').bench,[],'no bench outside Thailand mode');
 assert.doesNotMatch(d.encodeTeam(d.place(d.emptyTeam(),0,'a')),/b=/);
 // A substitute chosen for the pitch swaps with the player there; the armband stays on the pitch.
 t=d.setCaptain(t,'k1');t=d.place(t,11,'k1');assert.deepEqual([t.picks[0],t.bench[0],t.captain],['k2','k1',null]);
 assert.equal(d.place(t,23,'x'),t,'no 24th place');assert.equal(d.place(d.emptyTeam(),11,'x').bench.length,0,'no bench place outside Thailand mode');
 // Quick fill: the eleven, then a bench that brings the squad to the mix it is given (three keepers…), the squad first.
 const c=(id,role,minutes,priority=0)=>({id,role,minutes,thai:true,league:'T1',priority});
 const pool=[...['GK','DF','MF','FW'].flatMap(r=>Array.from({length:12},(_,i)=>c(`${r}${i}`,r,1000-i))),c('sq-mf','MF',10,1005)];
 const full=d.fillTeam(d.emptyTeam('4-3-3',{mode:'th'}),pool,'top',{shape:{GK:3,DF:7,MF:10,FW:3}});
 const all=[...full.picks,...full.bench];assert.equal(all.filter(Boolean).length,23);assert.equal(new Set(all).size,23,'never twice');
 const n=r=>all.filter(id=>id.startsWith(r)).length;
 assert.deepEqual([n('GK'),n('DF'),n('MF')+n('sq'),n('FW')],[3,7,10,3],'the squad’s mix');assert.ok(full.picks.includes('sq-mf'),'the national squad player starts');
 const rnd=d.fillTeam(d.emptyTeam('4-4-2',{mode:'th'}),pool,'random',{random:()=>0.5});assert.equal([...rnd.picks,...rnd.bench].filter(Boolean).length,23);
 assert.equal(new Set([...rnd.picks,...rnd.bench]).size,23);
});
