import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {premiumFeature,PREMIUM_FEATURES} from '../application/member-premium.mjs';

// Membership phase 1 (owner, 9 Nov 2026, dev only): Google sign-in, a 30-minute trial of the members-only views,
// pretend payments for the 7- and 30-day passes.
const base=new URL('../',import.meta.url);
const src=readFileSync(new URL('application/membership.ts',base),'utf8');
const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const M=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

const T0=Date.UTC(2026,10,9,3,0,0);
const member=(over={})=>({...M.newMember({id:'g_1234567890',provider:'google',email:'a@gmail.com',name:'A',now:T0}),...over});

test('members-only views; everything else stays free', ()=>{
 const premium={'/brief':'brief','/brief?opponent=X':'brief','/matchday':'matchday','/coaches?coach=Y':'coaches','/opponents':'opposition',
  '/#opposition':'opposition','/?opponent=Chanthaburi+FC#opposition':'opposition','/?competition=u21#competitions':'u21','/?u21Club=X&competition=u21#competitions':'u21',
  '/?compare=a,b#players':'compare','/?compare=a,b,c#players':'compare'};
 for(const [href,key] of Object.entries(premium))assert.equal(premiumFeature(href),key,href);
 for(const href of ['/','/home','/#squad','/#competitions','/?team=Buriram+United#competitions','/#fixtures','/#calendar','/#players','/?compare=a#players',
  '/?dbPlayer=x#players','/transfers','/about','/member','/tactics','/admin/members','/k/abc'])assert.equal(premiumFeature(href),null,href);
 assert.deepEqual(new Set(PREMIUM_FEATURES.map(f=>f.key)),new Set(Object.values(premium)));
 // The layout inlines the function as a script: it must not lean on anything outside itself.
 const inlined=new Function(`return (${premiumFeature.toString()})`)();
 assert.equal(inlined('/?competition=u21#competitions'),'u21');
});

test('off unless the host says MEMBERSHIP=on; trial length fixed on a host', ()=>{
 assert.equal(M.membershipEnabled({}),false);
 assert.equal(M.membershipEnabled({MEMBERSHIP:'on'}),true);
 assert.equal(M.statusOf({env:{},member:null,vip:null,now:T0,signIn:false}).state,'off');
 assert.equal(M.trialSeconds({}),1800);
 assert.equal(M.trialSeconds({MEMBER_TRIAL_SECONDS:'120'}),120);
 assert.equal(M.trialSeconds({VERCEL:'1',MEMBER_TRIAL_SECONDS:'120'}),1800);
 assert.equal(M.memberSpace({VERCEL:'1',VERCEL_ENV:'preview'}),'preview');
 assert.equal(M.memberSpace({}),'local');
 assert.equal(M.mockPayments({VERCEL:'1',VERCEL_ENV:'production'}),false);
 assert.equal(M.mockPayments({VERCEL:'1',VERCEL_ENV:'preview',MEMBERSHIP:'on'}),true);
 assert.equal(M.mockPayments({VERCEL:'1',VERCEL_ENV:'preview',MEMBERSHIP:'free'}),false,'no payments in free mode');
 assert.equal(M.testSignIn({MEMBERSHIP:'on'}),true);
 assert.equal(M.testSignIn({MEMBERSHIP:'on',VERCEL:'1'}),false);
 assert.equal(M.sessionSecret({VERCEL:'1'}),null);
 assert.ok(M.sessionSecret({VERCEL:'1',GOOGLE_CLIENT_ID:'id',GOOGLE_CLIENT_SECRET:'s'}));
});

test('the trial clock counts the time between beats, not gaps or a second tab', ()=>{
 let m=member();
 m=M.beat(m,T0);assert.equal(m.trialUsedMs,0,'the first beat starts a stretch');
 m=M.beat(m,T0+60_000);assert.equal(m.trialUsedMs,60_000);
 m=M.beat(m,T0+120_000);assert.equal(m.trialUsedMs,120_000);
 m=M.beat(m,T0+3_600_000);assert.equal(m.trialUsedMs,120_000,'an hour away costs nothing');
 // Two tabs beating every minute, half a minute apart: wall-clock time, not double.
 let t=T0+3_600_000;for(let i=0;i<10;i++){t+=30_000;m=M.beat(m,t)}
 assert.equal(m.trialUsedMs,120_000+300_000);
 assert.equal(M.beat(m,t-5_000).trialUsedMs,m.trialUsedMs,'a beat from the past adds nothing');
});

test('states: guest, trial, expired, member, free use', ()=>{
 const L=1800;
 assert.equal(M.stateOf(null,null,T0,L),'guest');
 assert.equal(M.stateOf(member(),null,T0,L),'trial');
 assert.equal(M.stateOf(member({trialUsedMs:1800_000}),null,T0,L),'expired');
 assert.equal(M.stateOf(member({trialUsedMs:1800_000,paidUntil:T0+1}),null,T0,L),'member');
 assert.equal(M.stateOf(member({trialUsedMs:1800_000,paidUntil:T0}),null,T0,L),'expired','a pass ends at its time');
 assert.equal(M.stateOf(null,{kind:'link',name:'Khun Kan'},T0,L),'vip');
 for(const s of ['off','vip','member','trial'])assert.ok(M.mayOpen(s),s);
 for(const s of ['guest','expired'])assert.ok(!M.mayOpen(s),s);
 const st=M.statusOf({env:{MEMBERSHIP:'on'},member:member({trialUsedMs:1_000_500}),vip:null,now:T0,signIn:true});
 assert.deepEqual(st.trial,{limit:1800,used:1000,left:800});
 assert.deepEqual(st.plans.map(p=>[p.id,p.days,p.price]),[['7d',7,29],['30d',30,99]]);
});

test('a pass adds its days after the current pass', ()=>{
 const day=86_400_000;
 const a=M.addPass(member(),'7d',T0,'mock','p1');
 assert.equal(a.member.paidUntil,T0+7*day);assert.equal(a.payment.amount,29);assert.equal(a.payment.kind,'mock');
 const b=M.addPass(a.member,'30d',T0+day,'mock','p2');
 assert.equal(b.member.paidUntil,T0+37*day,'30 days after the 7-day pass ends');
 assert.equal(b.payment.amount,99);
 const c=M.addPass(member({paidUntil:T0-day}),'7d',T0,'admin','p3');
 assert.equal(c.member.paidUntil,T0+7*day,'an ended pass starts from now');
 assert.equal(c.payment.amount,0,'an owner grant is free');
 assert.equal(M.endPass(b.member).paidUntil,null);
 assert.equal(M.resetTrial(member({trialUsedMs:5,lastBeat:T0})).trialUsedMs,0);
 assert.equal(M.planOf('1y'),null);
});

test('sessions are signed and expire', async()=>{
 const s=await M.signSession('g_1234567890','secret-1',T0);
 assert.equal(await M.readSession(s,'secret-1',T0+1000),'g_1234567890');
 assert.equal(await M.readSession(s,'secret-2',T0+1000),null,'another key');
 assert.equal(await M.readSession(s.replace('g_1234567890','g_1234567891'),'secret-1',T0),null,'another member');
 assert.equal(await M.readSession(s,'secret-1',T0+31*86_400_000),null,'30 days');
 assert.equal(await M.readSession('junk','secret-1',T0),null);
 assert.equal(await M.readSession(s,null,T0),null);
});

test('Google: PKCE round trip and the ID token checks', async()=>{
 const packed=M.packOauth({state:'s1',verifier:'v'.repeat(50),next:'/?competition=u21#competitions'});
 assert.deepEqual(M.unpackOauth(packed),{state:'s1',verifier:'v'.repeat(50),next:'/?competition=u21#competitions'});
 assert.equal(M.unpackOauth('%%%'),null);
 assert.match(await M.pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),/^E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM$/,'RFC 7636 example');
 const url=new URL(M.googleAuthUrl({clientId:'cid',redirectUri:'https://x.test/api/member/google/callback',state:'st',challenge:'ch'}));
 assert.equal(url.searchParams.get('scope'),'openid email profile');assert.equal(url.searchParams.get('code_challenge_method'),'S256');
 const tok=c=>'h.'+Buffer.from(JSON.stringify(c)).toString('base64url')+'.sig';
 const ok={iss:'https://accounts.google.com',aud:'cid',exp:T0/1000+3600,sub:'1234567890',email:'Pooh@Gmail.com',email_verified:true,name:'Pooh'};
 assert.deepEqual(M.googleProfile(tok(ok),'cid',T0),{sub:'1234567890',email:'pooh@gmail.com',name:'Pooh'});
 for(const bad of [{...ok,aud:'other'},{...ok,iss:'https://evil.test'},{...ok,exp:T0/1000-3600},{...ok,email_verified:false},{...ok,sub:'../x'}])
  assert.equal(M.googleProfile(tok(bad),'cid',T0),null,JSON.stringify(bad));
 assert.equal(M.googleMemberId('1234567890'),'g_1234567890');
 assert.ok(M.isMemberId(await M.localMemberId('a@b.co')));
 assert.equal(M.cleanEmail(' A@B.co '),'a@b.co');assert.equal(M.cleanEmail('nope'),null);
});

test('stored members are read back safely', ()=>{
 const m=member({trialUsedMs:5000,paidUntil:T0+1,plan:'7d'});
 assert.deepEqual(M.parseMember(JSON.stringify(m)),m);
 assert.equal(M.parseMember('{'),null);
 assert.equal(M.parseMember(JSON.stringify({id:1})),null);
 assert.equal(M.parseMember(JSON.stringify({...m,plan:'1y'})).plan,null);
});

test('free mode (launch 1 Dec 2026): everything open, signed in or not, no trial and no payments', ()=>{
 assert.equal(M.membershipMode({}),'off');assert.equal(M.membershipMode({MEMBERSHIP:'on'}),'paid');assert.equal(M.membershipMode({MEMBERSHIP:'free'}),'free');
 assert.equal(M.membershipEnabled({MEMBERSHIP:'free'}),true);
 const guest=M.statusOf({env:{MEMBERSHIP:'free'},member:null,vip:null,now:T0,signIn:true});
 assert.equal(guest.mode,'free');assert.equal(guest.state,'guest');
 const m=M.newMember({id:'g_123456789',provider:'google',email:'a@b.co',name:'A',now:T0});
 const used={...m,trialUsedMs:10*3600_000};
 assert.equal(M.statusOf({env:{MEMBERSHIP:'free'},member:used,vip:null,now:T0,signIn:true}).state,'member','a used-up trial means nothing in free mode');
 assert.equal(M.statusOf({env:{MEMBERSHIP:'free'},member:null,vip:{kind:'owner',name:null},now:T0,signIn:true}).state,'guest');
 assert.equal(M.statusOf({env:{MEMBERSHIP:'on'},member:used,vip:null,now:T0,signIn:true}).state,'expired','paid mode unchanged');
 assert.equal(M.testSignIn({MEMBERSHIP:'free'}),true);assert.equal(M.testSignIn({MEMBERSHIP:'free',VERCEL:'1'}),false);
});
