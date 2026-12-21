// The shared dream-team picture (22 Nov 2026, owner: the share button should make a picture people post, that brings
// people to the site): names from the official data, plain sums, text that fits, Thai that renders, and the route wired
// so link previews and the share sheet can fetch it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import ts from 'typescript';

const mods={};
function load(name){
 const key=name.replace(/^\.\//,'');if(mods[key])return mods[key].exports;
 const m={exports:{}};mods[key]=m;
 const js=ts.transpileModule(readFileSync(new URL(`../application/${key}.ts`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','exports','module',js)(n=>load(n),m.exports,m);return m.exports;
}
const D=load('dream-team'),P=load('dream-team-picture');

const raw=(id,teamId,extra={})=>({providerPersonId:id,teamId,shirtNumber:id%99,name:`Player ${id}`,nameTh:null,position:'MF',nationality:'Thailand',nationalityCode:'TH',dateOfBirth:'2000-01-01',stats:{minutes:90,goals:1},...extra});
const set=(tournament,kind,teams,squads)=>({tournament,kind,teams,squads});

test('one row per person: the league row with the most minutes; cups and youth leagues are not used',()=>{
 const people=P.peopleOf([
  set(1,'T1',[{id:10,name:'BURIRAM UNITED',nameTh:'บุรีรัมย์ ยูไนเต็ด'}],{10:[raw(5,10,{stats:{minutes:100,goals:2}})]}),
  set(2,'T2',[{id:20,name:'Other FC',nameTh:'Other FC'}],{20:[raw(5,20,{stats:{minutes:900,goals:7}}),raw(6,20,{nationality:'Brazil',nationalityCode:'BR'})]}),
  set(3,'cup',[{id:30,name:'Cup FC'}],{30:[raw(5,30,{stats:{minutes:5000,goals:40}})]}),
  set(4,'U21',[{id:40,name:'Youth FC'}],{40:[raw(7,40)]}),
 ]);
 assert.equal(people.get('5').club,'Other FC');assert.equal(people.get('5').goals,7);assert.equal(people.get('5').league,'T2');
 assert.equal(people.get('6').thai,false);assert.ok(!people.has('7'),'U-21 only: not in the dream team');
 assert.equal(P.personId({providerPersonId:null,teamId:3,shirtNumber:9,name:'A b'}),'tl-lineup-3-9-A-b');
});

test('the picture says the team’s own figures: names in Thai when the data has them, sums, captain, the maker',()=>{
 const people=P.peopleOf([set(1,'T1',[{id:10,name:'PORT FC',nameTh:'การท่าเรือ เอฟซี'},{id:11,name:'Chonburi FC',nameTh:'ชลบุรี เอฟซี'}],{
  10:[raw(1,10,{position:'GK',nameTh:'กิตติพงษ์ พุทธเจริญ',dateOfBirth:'1996-11-23',stats:{minutes:900,goals:0}}),raw(2,10,{name:'BRUNO da SILVA SANTOS',nationalityCode:'BR',nationality:'Brazil',dateOfBirth:'1990-01-01',stats:{minutes:800,goals:5}})],
  11:[raw(3,11,{nameTh:'ธีราทร บุญมาทัน',dateOfBirth:null,stats:{minutes:10,goals:null}})]})]);
 let team=D.place(D.place(D.place(D.emptyTeam('4-3-3'),0,'1'),9,'2'),5,'3');team=D.setCaptain({...team,name:'ทีมเทพ',by:'WingZab',kit:'blue'},'2');
 const m=P.pictureModel(team,people,{size:'post',lang:'th',host:'www.projectgmdata.com',season:'2026/27',today:'2026-11-22'});
 assert.equal(m.title,'ทีมเทพ');assert.equal(m.byline,'โดย WingZab · ไทยลีก 2026/27');assert.equal(m.url,'projectgmdata.com/dream-team');
 assert.deepEqual(m.facts.map(f=>f.value),['32.5 ปี','2 / 1','5','2 สโมสร'],'ages 29 and 36 (one unknown), Thai/foreign, goals, clubs');
 assert.equal(m.slots[0].name,'กิตติพงษ์ พุทธเจริญ');assert.equal(m.slots[0].club,'การท่าเรือ เอฟซี');
 assert.equal(m.slots[9].name,'Bruno da Silva','foreign names as the pages show them');assert.equal(m.slots[9].captain,true);
 assert.equal(m.slots[1].name,null,'an empty place stays empty');
 assert.equal(m.kit.id,'blue');assert.notEqual(m.keeper.shirt,m.kit.shirt);
 const og=P.pictureModel(team,people,{size:'og',lang:'en',host:'x.test',season:'2026/27',today:'2026-11-22'});
 assert.equal(og.slots[0].name,'Player','link preview: the name a player is called by');assert.equal(og.slots[0].club,'Port FC');
 assert.equal(og.facts[1].label,'Thai / foreign');
 const unknown=P.pictureModel(D.place(D.emptyTeam(),0,'999'),people,{size:'og',lang:'th',host:'x',season:'2026/27',today:'2026-11-22'});
 assert.equal(unknown.empty,true,'a player not in the data is never guessed');assert.equal(unknown.title,'สร้างทีมในฝันไทยลีก');
});

test('text fits its space; Thai renders; anything the font lacks is dropped; names are escaped',()=>{
 assert.ok(P.textWidth('สรานนท์ อนุอินทร์',24,700)>100);
 const long=P.fitText('ศศลักษณ์ ไหประโคน ไหประโคน ไหประโคน',150,24,16,700);
 assert.ok(P.textWidth(long.text,long.size,700)<=150);assert.match(long.text,/…$/);assert.doesNotMatch(long.text,/[ัิ-ฺ็-๎]…$/,'never cut inside a mark');
 assert.deepEqual(P.fitText('Short',150,24,16,700),{text:'Short',size:24});
 assert.equal(P.forRender('น้ำ ฉ่ำ ทำ'),'นํ้า ฉํ่า ทํา','SARA AM split for the renderer');
 assert.equal(P.drawable('ทีม 🔥 เทพ'),'ทีม เทพ');
 const people=P.peopleOf([set(1,'T1',[{id:1,name:'A&B <FC>'}],{1:[raw(1,1,{name:'Tom "The <Wall>"',position:'GK'})]})]);
 const svg=P.pictureSvg(P.pictureModel({...D.place(D.emptyTeam(),0,'1'),name:'<script>&'},people,{size:'story',lang:'en',host:'x',season:'2026/27',today:'2026-11-22'}));
 assert.doesNotMatch(svg,/<script|<Wall>|<FC>/);assert.match(svg,/^<svg [^>]*width="1080" height="1920"/);
 for(const size of ['og','post','story']){const s=P.pictureSvg(P.pictureModel(D.emptyTeam(),new Map(),{size,lang:'th',host:'x',season:'2026/27',today:'2026-11-22'}));
  assert.equal((s.match(/<text /g)??[]).length,(s.match(/<\/text>/g)??[]).length,size)}
});

test('the picture route is wired: fonts and renderer shipped, data traced, not under /api/, page previews use it',()=>{
 for(const f of ['anuphan-thai-500','anuphan-thai-700','anuphan-latin-500','anuphan-latin-700'])assert.ok(existsSync(new URL(`../assets/fonts/${f}.ttf`,import.meta.url)),f);
 const cfg=readFileSync(new URL('../next.config.mjs',import.meta.url),'utf8');
 assert.match(cfg,/"\/dream-team\/og":\s*\[[^\]]*data\/public\/thaileague-\*\.json[^\]]*assets\/fonts[^\]]*resvg-wasm\/index_bg\.wasm/);
 const route=readFileSync(new URL('../app/dream-team/og/route.ts',import.meta.url),'utf8');
 assert.match(route,/runtime = "nodejs"/);assert.match(route,/svgToPng/);
 assert.match(readFileSync(new URL('../application/picture-render.server.ts',import.meta.url),'utf8'),/fontBuffers/);
 const page=readFileSync(new URL('../app/dream-team/page.tsx',import.meta.url),'utf8');
 assert.match(page,/generateMetadata/);assert.match(page,/\/dream-team\/og\?/);
 const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
 assert.equal(pkg.dependencies['@resvg/resvg-wasm'],'2.6.2','font loading needs 2.6');
});

test('Thailand mode’s squad of 23 (28 Nov 2026): the substitutes under the pitch, the numbers over the whole squad',()=>{
 const people=P.peopleOf([set(1,'T1',[{id:10,name:'PORT FC',nameTh:'การท่าเรือ เอฟซี'}],{10:[raw(1,10,{position:'GK',nameTh:'กิตติพงษ์ พุทธเจริญ'}),raw(2,10,{position:'DF',nameTh:'สุพรรณ ทองสงค์'}),raw(3,10,{position:'FW'})]})]);
 let team=D.place(D.emptyTeam('4-3-3',{mode:'th'}),0,'1');team=D.place(D.place(team,11,'2'),12,'3');
 const m=P.pictureModel(team,people,{size:'post',lang:'th',host:'x.test',season:'2026/27',today:'2026-11-28',squad:new Set(['2'])});
 assert.deepEqual(m.bench,[{role:'DF',name:'สุพรรณ ทองสงค์'},{role:'FW',name:'Player 3'}]);assert.equal(m.benchTitle,'ตัวสำรอง');
 assert.equal(m.facts[1].value,'1 / 3','the eleven and the substitutes count');
 for(const size of ['post','story']){const svg=P.pictureSvg({...m,size});assert.ok(svg.includes(P.forRender('ตัวสำรอง · 2')),'the heading, as the renderer needs Thai');assert.match(svg,/สุพรรณ ทองสงค์/);}
 assert.doesNotMatch(P.pictureSvg(P.pictureModel(D.place(D.emptyTeam(),0,'1'),people,{size:'post',lang:'th',host:'x',season:'2026/27',today:'2026-11-28'})),new RegExp(P.forRender('ตัวสำรอง')),'no bench outside Thailand mode');
});
