import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// First visit (owner, 27 Nov 2026): sign in with Google or not → pick a club → the site; anyone who has been here
// before goes straight in. The layout's redirect runs before anything is drawn, so it is checked here in a sandbox.
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const layout=read('app/layout.tsx');
const script=(()=>{const m=/const welcomeScript = `([\s\S]*?)`;/.exec(layout);assert.ok(m,'welcomeScript in app/layout.tsx');return m[1].replace(/\\\\/g,'\\')})();

function visit(url,{stored={},ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Line/14.0'}={}){
 const u=new URL(url,'https://projectgmdata.com');let to=null;
 const location={pathname:u.pathname,search:u.search,hash:u.hash,replace:x=>{to=x}};
 vm.runInNewContext(script,{location,navigator:{userAgent:ua},localStorage:{getItem:k=>stored[k]??null}});
 return to;
}

test('a browser that has never been here goes from /home to the welcome',()=>{
 assert.equal(visit('/home'),'/welcome');
 assert.equal(visit('/home?lang=en'),'/welcome?lang=en');
 // A link from a Facebook post (?fbclid=…) or with utm_* is still the bare address (29 Nov 2026).
 assert.equal(visit('/home?utm_source=facebook&fbclid=x'),'/welcome');
 assert.equal(visit('/?fbclid=x&mainClub=y'),null,'a club in the address still goes straight in');
});

test('the bare address opens the players feed, for everyone (owner 20 Dec 2026: "ฟีดนักเตะเลย")',()=>{
 assert.equal(visit('/'),'/feed');
 assert.equal(visit('/?fbclid=IwAR0abc'),'/feed');
 assert.equal(visit('/?lang=en'),'/feed?lang=en');
 assert.equal(visit('/',{stored:{'gm-vid':'1'}}),'/feed');
 assert.equal(visit('/#fixtures'),null,'the Thai league pages under / keep working');
});

test('anyone who has been here before, shared links, a club in the address and crawlers go straight in',()=>{
 for(const k of ['gm-onboarded','gm-main-club','gm-fav-club','gm-club-asked','gm-vid','gm-no-track'])assert.equal(visit('/home',{stored:{[k]:'1'}}),null,k);
 for(const p of ['/dream-team?f=433','/match-report?match=x','/asia','/champ7','/about','/#fixtures','/?mainClub=x'])assert.equal(visit(p),null,p);
 assert.equal(visit('/home?mainClub=thaileague:club:128'),null);
 for(const ua of ['Googlebot/2.1','facebookexternalhit/1.1','Mozilla/5.0 HeadlessChrome/131'])assert.equal(visit('/home',{ua}),null,ua);
});

test('the welcome: no introduction, Google or not with nothing compared, then the club; the old box on Home is gone',()=>{
 const flow=read('app/welcome-flow.tsx');
 assert.match(flow,/type Step='start'\|'club'/);
 assert.match(flow,/\/api\/member\/google\?next=\$\{encodeURIComponent\('\/welcome\?step=club'\)\}/);
 assert.match(flow,/localStorage\.setItem\(ONBOARDED,'1'\)/);
 assert.match(flow,/location\.assign\(clubId\?`\/home\?mainClub=\$\{encodeURIComponent\(clubId\)\}`:'\/home'\)/);
 assert.doesNotMatch(flow,/Save up to|dream teams and open them|Follow schools/,'no list of what signing in adds');
 assert.match(read('app/welcome/page.tsx'),/export const dynamic = "force-dynamic"/,'the layout marks per visit whether sign-in is on');
 assert.match(flow,/const ready=marked===false\|\|!!status;/,'membership off for the host: no status is ever read, the step moves on at once');
 assert.match(flow,/signedIn\|\|\(!canSignIn&&!preview\)/,'no sign-in: the club next, except on the dev link');
 assert.match(read('app/welcome/page.tsx'),/preview=\{process\.env\.VERCEL_ENV === "preview"\}/);
 assert.doesNotMatch(read('app/home-portal.tsx'),/WelcomeClub/);
 const account=read('app/member-account.tsx');
 assert.doesNotMatch(account,/className="acc-gets"/,'the account page lists no differences during the beta');
 const th=read('app/i18n-th.ts');
 for(const k of [...flow.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map(m=>m[1]))assert.ok(th.includes(`'${k}':`),`Thai for "${k}"`);
});

test('1 Dec 2026: the welcome opens on the club, not the sign-in screen (kept behind ?step=start)',()=>{
 const flow=read('app/welcome-flow.tsx');
 assert.match(flow,/const readStep=\(\):Step=>new URLSearchParams\(location\.search\)\.get\('step'\)==='start'\?'start':'club';/);
 assert.match(flow,/const showStart=false;/,'no "step 2 of 2" and no back button on the club');
 assert.match(flow,/function Start\(/,'the sign-in screen is kept');
});
