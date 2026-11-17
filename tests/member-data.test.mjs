// What a signed-in person keeps in free mode (owner 17–18 Nov 2026; launch 1 Dec 2026): dream teams, favourite club and
// followed schools, each change checked with its limits; and the launch's push rules (a daily cap on visit pushes).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const tr=f=>ts.transpileModule(readFileSync(new URL(f,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const url=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
const dreamUrl=url(tr('../application/dream-team.ts'));
const D=await import(url(tr('../application/member-data.ts').replace(/from '\.\/dream-team'/,`from '${dreamUrl}'`)));
const dream=await import(dreamUrl);

const q=dream.encodeTeam({...dream.emptyTeam('4-4-2'),picks:['p1',null,'p3',null,null,null,null,null,null,null,null],name:'ทีมผม'});
const T0=Date.UTC(2026,10,18);

test('a stored team is re-encoded through the dream-team decoder; junk is never kept', ()=>{
 assert.equal(D.cleanTeamQuery(q),q);
 assert.equal(D.cleanTeamQuery('?'+q),q);
 assert.equal(D.cleanTeamQuery('f=4-3-3'),null,'no players: nothing to keep');
 assert.equal(D.cleanTeamQuery('f=4-3-3&p=<script>~x'),D.cleanTeamQuery('f=4-3-3&p=~x'),'bad ids dropped');
 assert.equal(D.cleanTeamQuery('x'.repeat(2000)),null);
 assert.equal(D.cleanTeamQuery(42),null);
});

test('saving, replacing, deleting and the list limit', ()=>{
 let d=D.emptyData();
 let r=D.applyChange(d,{action:'save-team',id:'team-001',name:'  A  ',q},T0);assert.ok(r.ok);d=r.data;
 assert.deepEqual(d.teams,[{id:'team-001',name:'A',q,savedAt:T0}]);
 r=D.applyChange(d,{action:'save-team',id:'team-002',name:'',q},T0+1);d=r.data;
 assert.deepEqual(d.teams.map(t=>t.id),['team-002','team-001'],'a new team goes first');
 assert.equal(d.teams[0].name,'ทีมผม','no name given: the team\'s own name');
 r=D.applyChange(d,{action:'save-team',id:'team-001',name:'B',q},T0+2);d=r.data;
 assert.deepEqual(d.teams.map(t=>[t.id,t.name]),[['team-002','ทีมผม'],['team-001','B']],'same id replaces in place');
 assert.deepEqual(D.applyChange(d,{action:'save-team',id:'team-003',q:'f=4-3-3'},T0),{ok:false,error:'team'});
 d=D.applyChange(d,{action:'delete-team',id:'team-002'},T0).data;assert.deepEqual(d.teams.map(t=>t.id),['team-001']);
 let full=D.emptyData();for(let i=0;i<D.TEAMS_MAX;i++)full=D.applyChange(full,{action:'save-team',id:`team-${String(i).padStart(3,'0')}`,q},T0).data;
 assert.equal(full.teams.length,D.TEAMS_MAX);
 assert.deepEqual(D.applyChange(full,{action:'save-team',id:'team-new',q},T0),{ok:false,error:'full'},'a full list refuses, never drops an old team');
 assert.ok(D.applyChange(full,{action:'save-team',id:'team-005',q},T0).ok,'replacing still works when full');
});

test('club and schools', ()=>{
 let d=D.applyChange(D.emptyData(),{action:'club',club:'police-tero'},T0).data;assert.equal(d.club,'police-tero');
 assert.deepEqual(D.parseChange({action:'club',club:'thaileague:club:1234'}),{action:'club',club:'thaileague:club:1234'},'the site\'s own club ids');
 d=D.applyChange(d,{action:'club',club:null},T0).data;assert.equal(d.club,null);
 d=D.applyChange(d,{action:'school',school:'ภัทรบพิตร',follow:true},T0).data;
 d=D.applyChange(d,{action:'school',school:'สุรศักดิ์มนตรี',follow:true},T0).data;
 d=D.applyChange(d,{action:'school',school:'ภัทรบพิตร',follow:true},T0).data;
 assert.deepEqual(d.schools,['ภัทรบพิตร','สุรศักดิ์มนตรี'],'following again moves it first, no duplicate');
 d=D.applyChange(d,{action:'school',school:'ภัทรบพิตร',follow:false},T0).data;assert.deepEqual(d.schools,['สุรศักดิ์มนตรี']);
});

test('a change from a page is checked before anything happens', ()=>{
 assert.equal(D.parseChange(null),null);
 assert.equal(D.parseChange({action:'drop-table'}),null);
 assert.equal(D.parseChange({action:'save-team',id:'x',q}),null,'id too short');
 assert.equal(D.parseChange({action:'save-team',id:'../../etc',q}),null);
 assert.deepEqual(D.parseChange({action:'delete-team',id:'team-001',extra:1}),{action:'delete-team',id:'team-001'});
 assert.equal(D.parseChange({action:'club',club:'a b'}),null);
 assert.deepEqual(D.parseChange({action:'club',club:null}),{action:'club',club:null});
 assert.deepEqual(D.parseChange({action:'school',school:' <b>ภัทร</b>บพิตร ',follow:true}),{action:'school',school:'bภัทร/bบพิตร',follow:true});
 assert.equal(D.parseChange({action:'school',school:'x',follow:'yes'}),null);
});

test('stored data is read back defensively', ()=>{
 assert.deepEqual(D.parseData(null),D.emptyData());
 assert.deepEqual(D.parseData('{oops'),D.emptyData());
 const raw=JSON.stringify({teams:[{id:'team-001',name:'A',q,savedAt:1},{id:'team-001',name:'dup',q},{id:'bad id',q},{id:'team-002',q:'f=4-3-3'}],club:'a/b',schools:['ก','ก','',7]});
 const d=D.parseData(raw);
 assert.deepEqual(d.teams.map(t=>t.id),['team-001']);assert.equal(d.club,null);assert.deepEqual(d.schools,['ก']);
});
