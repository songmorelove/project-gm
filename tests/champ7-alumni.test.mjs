// บอล 7 สี alumni in the Thai League (20 Nov 2026): who the roll of honour names, and when a Thai League player counts
// as one of them — exact Thai name, school age in the award year, and adults only (minors are never listed).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const js=ts.transpileModule(readFileSync(new URL('../application/champ7-alumni.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const A={};new Function('require','exports',js)(()=>({}),A);

const champions=[
 {year:2023,school:'X',highlights:[{label:'นักฟุตบอลยอดเยี่ยม',value:'ทนงศักดิ์ ครุฑทะสาร'},{label:'ดาวซัลโว',value:'ศาสตราวุธ อุปชัย (กีฬาเทศบาลนครนครสวรรค์) , ภควัฒน์ สัพโส (หมอนทองวิทยา) จำนวน 14 ประตู'}]},
 {year:2019,school:'Y',highlights:[{label:'ดาวซัลโว',value:'ธีรศักดิ์ เผยพิมาย (สุรศักดิ์มนตรี) จำนวน 13 ประตู'}]},
 {year:2013,school:'Z',highlights:[{label:'ดาวซัลโว',value:'ณัฐวุฒิ นามทิพย์ (วัดสุทธิวราราม) และ เกรียรติศักดิ์ ธูปขุนทด (ราชวินิตบางแก้ว) จำนวน 12 ประตู'}]},
 {year:2006,school:'W',highlights:[{label:'ดาวซัลโว',value:'ฉัตรชัย นาควิจิตร (ราชวินิตบางแก้ว) จำนวน 16 ประตู'}]},
 {year:2005,school:'W',highlights:[{label:'ดาวซัลโว',value:'ฉัตรชัย นาควิจิตร (ราชวินิตบางแก้ว) จำนวน 18 ประตู'}]},
 {year:2025,school:'V',highlights:[{label:'นักฟุตบอลยอดเยี่ยม',value:'เด็ก หนุ่มน้อย (โรงเรียนหนึ่ง)'}]},
];
const reg=(nameTh,dateOfBirth,club='CLUB',league='T2')=>({nameTh,dateOfBirth,club,league,tournament:league==='cup'?2:1,searchKey:league==='cup'?null:`1|${club}|k`});

test('the roll of honour: one row per person and award, shared awards split, school and goals read',()=>{
 const a=A.awardsOf(champions);
 assert.equal(a.length,9);
 assert.deepEqual(a.filter(x=>x.year===2023).map(x=>[x.name,x.school,x.goals]),[['ทนงศักดิ์ ครุฑทะสาร',null,null],['ศาสตราวุธ อุปชัย','กีฬาเทศบาลนครนครสวรรค์',14],['ภควัฒน์ สัพโส','หมอนทองวิทยา',14]]);
 assert.deepEqual(a.filter(x=>x.year===2013).map(x=>x.name),['ณัฐวุฒิ นามทิพย์','เกรียรติศักดิ์ ธูปขุนทด'],'"และ" splits a shared award');
 assert.equal(A.awardWinners(a),8,'one person with two awards counts once');
});

test('a match needs the exact Thai name (spaces ignored) and school age in the award year',()=>{
 const a=A.awardsOf(champions),today='2026-11-20';
 assert.equal(A.matchAlumni(a,[reg('ธีรศักดิ์  เผยพิมาย','2002-09-21','Port FC','T1')],today).length,1,'extra space is fine');
 assert.equal(A.matchAlumni(a,[reg('ธีรศักดิ์ เผยพิมาญ','2002-09-21')],today).length,0,'one letter off: not him');
 assert.equal(A.matchAlumni(a,[reg('ธีรศักดิ์ เผยพิมาย','1980-01-01')],today).length,0,'a namesake who was 39 in 2019 is not the school player');
 assert.equal(A.matchAlumni(a,[reg('ธีรศักดิ์ เผยพิมาย',null)],today).length,0,'no birth date, no match');
});

test('minors are never listed, and one person with two awards and two registrations is one row',()=>{
 const a=A.awardsOf(champions),today='2026-11-20';
 assert.equal(A.matchAlumni(a,[reg('เด็ก หนุ่มน้อย','2009-03-01')],today).length,0,'17 today: not shown');
 assert.equal(A.matchAlumni(a,[reg('เด็ก หนุ่มน้อย','2008-03-01')],today).length,1,'18 today: shown');
 const two=A.matchAlumni(a,[reg('ฉัตรชัย นาควิจิตร','1988-09-13','CHIANGRAI TSC','T3'),reg('ฉัตรชัย นาควิจิตร','1988-09-13','CHIANGRAI TSC','cup')],today);
 assert.equal(two.length,1);assert.deepEqual(two[0].awards.map(x=>x.year),[2006,2005]);assert.deepEqual(two[0].clubs.map(c=>c.league),['T3','cup']);
});

test('real files: the 16 adults found on 17 Nov are found again',()=>{
 const c7=JSON.parse(readFileSync(new URL('../data/public/champ7-football2026.json',import.meta.url),'utf8'));
 const index=JSON.parse(readFileSync(new URL('../data/public/index.json',import.meta.url),'utf8'));
 const regs=[];
 for(const d of index.datasets.filter(d=>d.seasonLabel==='2026/27'&&d.kind!=='U21')){const ds=JSON.parse(readFileSync(new URL(`../data/public/${d.file}`,import.meta.url),'utf8'));
  for(const t of ds.teams)for(const p of ds.squads[String(t.id)]??[])regs.push({nameTh:p.nameTh,dateOfBirth:p.dateOfBirth,club:t.name,league:['T1','T2','T3'].includes(d.kind)?d.kind:'cup',tournament:ds.tournament,searchKey:null});}
 const out=A.matchAlumni(A.awardsOf(c7.champions),regs,'2026-11-20');
 assert.ok(out.length>=16,`found ${out.length}`);
 for(const name of ['อิคลาศ สันหรน','ธีรศักดิ์ เผยพิมาย','วิศรุต อิ่มอุระ','ฉัตรชัย นาควิจิตร'])assert.ok(out.some(a=>a.name===name),name);
 assert.ok(out.every(a=>A.ageAt(a.dateOfBirth,'2026-11-20')>=18),'adults only');
});
