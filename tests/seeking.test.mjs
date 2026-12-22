// หาทีม / นักเตะหาทีม (owner, 16 Dec 2026): a footballer's profile, cleaned and checked; what anyone sees (no contact
// details, no date of birth); under-18s only through a parent or club; flags for the owner's later clean-up.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const tr=f=>ts.transpileModule(readFileSync(new URL(f,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const data=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
const S=await import(data(tr('../application/seeking.ts').replace(/from ["']\.\/thai-provinces["']/,`from "${data(tr('../application/thai-provinces.ts'))}"`)));
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const TODAY='2026-12-16';
const adult=(over={})=>({name:'  ธนพล   ใจดี ',dob:'2001-02-14',position:'MF',contract:'free',leagues:['T2','T3','XX'],regions:['EAST','EAST'],
 videos:['youtu.be/abc','javascript:alert(1)','https://user:pw@x.com/'],contacts:{phone:{value:'0812345678',show:true},line:{value:'tp8',show:false}},consent:true,...over});

test('a profile is cleaned: names trimmed, lists de-duplicated, unknown values dropped, only plain web links kept',()=>{
 const r=S.parseInput(adult(),TODAY);
 assert.equal(r.ok,true);
 assert.equal(r.input.name,'ธนพล ใจดี');
 assert.deepEqual(r.input.leagues,['T2','T3']);
 assert.deepEqual(r.input.regions,['EAST']);
 assert.deepEqual(r.input.videos,['https://youtu.be/abc']);
 assert.equal(r.input.official,null);
 assert.equal(r.input.dobMatches,null,'no official record, nothing to match');
});

test('what a profile must have: name, a real date of birth, a position, one shown contact for adults, consent',()=>{
 assert.deepEqual(S.parseInput(adult({name:'x'}),TODAY),{ok:false,error:'name'});
 assert.deepEqual(S.parseInput(adult({dob:'2030-01-01'}),TODAY),{ok:false,error:'dob'});
 assert.deepEqual(S.parseInput(adult({position:'ST'}),TODAY),{ok:false,error:'position'});
 assert.deepEqual(S.parseInput(adult({contacts:{phone:{value:'081',show:false}}}),TODAY),{ok:false,error:'contact'});
 assert.deepEqual(S.parseInput(adult({consent:false}),TODAY),{ok:false,error:'consent'});
});

test('under 18: a parent or club contact and consent are required; contact goes through them; pay shows (limits off 20 Dec 2026)',()=>{
 const kid=adult({dob:'2010-06-01',fee:'50,000'});
 assert.deepEqual(S.parseInput(kid,TODAY),{ok:false,error:'guardian'});
 const r=S.parseInput({...kid,guardian:{name:'คุณแม่',relation:'แม่',contact:'0899999999',consent:true}},TODAY);
 assert.equal(r.ok,true);
 assert.equal(r.input.contacts.phone.value,'');
 assert.equal(r.input.fee,'50,000'); // MINOR_PRIVACY off: shown like an adult's
 const p={...r.input,id:'abcdefgh',owner:'g_owner123',status:'active',createdAt:1,updatedAt:1,expiresAt:Date.now()+1e9};
 const pub=S.publicView(p,TODAY);
 assert.equal(pub.minor,true);
 assert.equal(pub.age,16);
 const c=S.contactView(p,TODAY);
 assert.deepEqual(c.items.map(i=>i.kind),['guardian']);
 assert.equal(c.items[0].value,'0899999999');
});

test('anyone sees a profile without the owner, contact details or date of birth; contacts only the shown ones, after sign-in',()=>{
 const r=S.parseInput(adult(),TODAY);
 const p={...r.input,id:'abcdefgh',owner:'g_owner123',status:'active',createdAt:1,updatedAt:1,expiresAt:Date.now()+1e9};
 const pub=S.publicView(p,TODAY);
 for(const k of ['owner','contacts','dob','guardian','dobMatches','consent'])assert.equal(k in pub,false,k);
 assert.equal(pub.age,25);
 assert.deepEqual(pub.contactKinds,['phone']);
 assert.deepEqual(S.contactView(p,TODAY).items.map(i=>[i.kind,i.value]),[['phone','0812345678']]);
});

test('flags for the owner: two people claiming one official player, a date of birth said not to match, ended, reported',()=>{
 const base=S.parseInput(adult({official:{personId:57205,club:'Suphanburi FC',league:'T3'},dobMatches:false}),TODAY).input;
 const now=Date.now();
 const a={...base,id:'aaaaaaaa',owner:'g_a12345',status:'active',createdAt:1,updatedAt:1,expiresAt:now-1};
 const b={...base,id:'bbbbbbbb',owner:'g_b12345',status:'active',createdAt:1,updatedAt:1,expiresAt:now+1e9,dobMatches:true};
 assert.deepEqual(S.flagsOf(a,[a,b],2,TODAY,now),['reported','duplicate','dob','expired']);
 assert.deepEqual(S.flagsOf(b,[a,b],0,TODAY,now),['duplicate']);
 assert.equal(S.isListed(a,now),false);
 assert.equal(S.isListed(b,now),true);
});

test('reports need a known reason; profile ids are short random tokens',()=>{
 assert.equal(S.parseReport({id:'abcdefgh',kind:'nope'}),null);
 assert.deepEqual(S.parseReport({id:'abcdefgh',kind:'fee',note:' asked 2,000 baht '}),{id:'abcdefgh',reason:'fee: asked 2,000 baht'});
 assert.equal(S.isSeekId('../x'),false);
});

test('the routes: contact details need a signed-in member, the list hides them, deleting an account deletes the profile',()=>{
 const contact=read('app/api/seeking/contact/route.ts');
 assert.match(contact,/if \(!member\) return seekJson\(\{ ok: false, error: "signin" \}, 401\);/);
 assert.match(contact,/LOOKS_PER_DAY = 40/);
 const list=read('app/api/seeking/route.ts');
 assert.match(list,/publicView\(p, today\)/);
 assert.doesNotMatch(list,/contactView/);
 assert.match(read('app/api/member/delete/route.ts'),/deleteProfileOf\(member\.id\)/);
 const store=read('application/seeking-store.server.ts');
 assert.match(store,/gm:seek:\$\{memberSpace\(env\)\}:/,'dev and live never mix');
 const nav=read('app/product-navigation.ts');
 assert.match(nav,/\{id:'seeking',label:'Players seeking a team',href:'\/players-seeking'\}/);
 assert.match(nav,/if\(u\.pathname==='\/find-team'\)return 'seeking';/);
});

test("parents can list a child; the full name shows (MINOR_PRIVACY off, owner 20 Dec 2026); ages 6–70", () => {
  const today = "2026-12-16";
  const kid = { name: "ภูมิ สมมติ", dob: "2019-01-20", position: "FW", filledBy: "parent", consent: true,
    guardian: { name: "คุณแม่ตัวอย่าง", relation: "แม่", contact: "0811111111", consent: true } };
  const r = S.parseInput(kid, today);
  assert.equal(r.ok, true);
  assert.equal(r.input.filledBy, "parent");
  const prof = { ...r.input, id: "abcdef12", owner: "g_x", status: "active", createdAt: 0, updatedAt: 0, expiresAt: 9e15 };
  assert.equal(S.publicView(prof, today).name, "ภูมิ สมมติ");
  assert.equal(S.contactView(prof, today).name, "ภูมิ สมมติ");
  assert.equal(S.shortName("วนา เชื้อเมือง"), "วนา ช.");
  assert.equal(S.parseInput({ ...kid, dob: "2021-01-01" }, today).ok, false); // 5 years old
  const uncle = { name: "สมชาย ลุงตัวอย่าง", dob: "1960-03-01", position: "DF", consent: true, contacts: { phone: { value: "0800000000", show: true } } };
  assert.equal(S.parseInput(uncle, today).ok, true); // 66
  assert.equal(S.parseInput({ ...uncle, dob: "1950-03-01" }, today).ok, false); // 76
  assert.equal(S.parseInput({ ...uncle, filledBy: "boss" }, today).input.filledBy, "self");
});
