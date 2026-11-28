// ทีมชาติไทย (owner, 28 Nov 2026): the page, its menu button, the helpers it counts with, and its Thai text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const th = read('app/i18n-th.ts');

test('a button of its own in the menu, after Asia, with an icon; in the sitemap; the club bar names the page', () => {
  const nav = read('app/product-navigation.ts');
  assert.match(nav, /\{id:'thailand',label:'Thailand national team',href:'\/thailand'\}/);
  assert.ok(nav.indexOf("primary:'thailand'") > nav.indexOf("primary:'asia'"), 'after Asia');
  const shell = read('app/club-workspace.tsx');
  assert.match(shell, /thailand:FlagIcon/); assert.match(shell, /current==='thailand'\?\{icon:FlagIcon,title:'Thailand national team'/);
  assert.match(read('application/site-indexing.ts'), /"\/thailand"/);
  assert.match(read('app/champ7-shell.css'), /max-width:1679px\)\{\.gm-product-shell\.gm-shell nav\.gm-topnav a svg\{display:none\}/, 'fifteen items fit: text only up to 1679 px');
  assert.ok(th.includes("'Thailand national team':'ทีมชาติไทย'"));
});

test('the page: the same pieces as the rest of the site for the same kind of data (owner: "ใช้รูปแบบเดียวกันทั้งเว็บ")',()=>{
 const page=read('app/thailand-page.tsx');
 // League & Stats: header, team chips, section tabs, the navy numbers, the group table.
 assert.match(page,/<section className="ls nt"/);assert.match(page,/<header className="ls-head nt-head">/);assert.match(page,/className="md-competitions ls-comps"/);
 assert.match(page,/<nav className="ls-tabs"/);assert.match(page,/<dl className="ls-kpis nt-kpis">/);assert.match(page,/<table className="ls-table">/);
 assert.doesNotMatch(page,/data-tab=\{tab\}/,'League & Stats hides its numbers on short screens for data-tab=table: not here');
 // Match results: the list by competition, the match panel with events and line-ups; phones stacked (md-compact).
 assert.match(page,/className="md-hub md2 nt-md" data-mode="fixtures"/);assert.match(page,/<div className="md-fixture-list md2-fixtures">/);
 assert.match(page,/<aside className="md-detail"/);assert.match(page,/<div className="md-scoreboard">/);assert.match(page,/className="md2-ctabs"/);assert.match(page,/<span className="md2-scorers">/);
 assert.match(page,/compact\?<div className="md-compact">\{hub\}<\/div>:hub/);
 assert.doesNotMatch(page+read('app/asia-page.tsx'),/has not published the (scorers|line-ups)|No scorers published/,'no "not published" notes (owner, 28 Nov 2026: "คำนี้เอาออก")');
 assert.match(page,/const hasEvents=played&&\(m\.goals\.length>0\|\|m\.score!\[0\]\+m\.score!\[1\]===0\)/,'a 3–0 without scorers shows no events tab, never "no goals"');
 // Squad: the sortable table with the player panel and the last-five squares.
 assert.match(page,/<article className="to-panel tp-panel nt-sq"/);assert.match(page,/className="tp-posbar"/);assert.match(page,/<div className="tp-table-layout">/);
 assert.match(page,/className="tp-sort"/);assert.match(page,/<aside className="tp-side nt-side"/);assert.match(page,/<span className="tp-last"/);
 assert.match(page,/x\.p\.abroad&&x\.p\.slug\?<button type="button" className="tp-player-link" title=\{body\} onClick=\{\(\)=>onAbroad\(x\.p\.slug!\)\}>/,'abroad: our own profile');
 assert.match(page,/x\.row\?<a className="tp-player-link" href=\{profileHref\(x\.row\)\}/,'Thai League: the player’s profile');
 assert.doesNotMatch(page,/nt-player|nt-m-score|nt-cards/,'no page-only squad cards, match rows or cards left');
 assert.match(page,/href="\/dream-team\?m=th"/,'the squad leads to the Thailand dream team');
 assert.doesNotMatch(page,/The groups stay/,'nothing said that the sources do not say');
 for (const k of [...page.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1])) assert.ok(th.includes(`'${k}':`), `Thai for "${k}"`);
 for (const k of [...read('app/dream-team-page.tsx').matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1])) assert.ok(th.includes(`'${k}':`), `Thai for "${k}"`);
});

test('every team Thailand plays has its flag (else its FIFA code)',()=>{
 const map=read('application/thailand.ts').match(/const FIFA_ISO2:Record<string,string>=\{([^}]*)\}/)[1];
 const flags=read('app/flag-codes.ts');
 for(const [,iso] of map.matchAll(/:'([A-Z]{2})'/g)){assert.ok(flags.includes(`"${iso}"`),iso);assert.ok(existsSync(new URL(`../public/flags/${iso.toLowerCase()}.svg`,import.meta.url)),iso)}
 assert.match(read('app/thailand-page.tsx'),/iso&&FLAG_CODES\.has\(iso\)\?<Flag code=\{iso\}\/>:<span className="nt-cc"/);
});

test('helpers: a shoot-out is a draw in the record; two-legged knock-out ties get an aggregate, friendlies never', async () => {
  const ts = read('application/thailand.ts');
  assert.match(ts, /return a>b\?'W':a<b\?'L':'D';/);
  assert.match(ts, /m\.competition\.startsWith\('friendlies'\)\|\|!\/semi\|final\|quarter\|round of\|play-\?off\|leg\/i\.test\(m\.stage\)/);
  const css = read('app/thailand-page.css');
  assert.match(css, /:root \.gm-product-shell \.nt \.nt-sq \.tp-table-scroll :is\(th,td\):is\(:nth-child\(4\),:nth-child\(7\)\)\{display:table-cell\}/, 'phones keep every squad column, as Squad does');
  assert.match(css, /\.md-compact \.md-hub\.md2\.nt-md \.md2-fixtures>section>button\{/, 'phones: the stacked match list of Match results');
});

test('Asia, coaches and บอล 7 สี use the same pieces (owner: "ให้ uxui ไปทิศทางเดียวกัน")', () => {
  const asia = read('app/asia-page.tsx');
  assert.match(asia, /<section className="ls nt as"/); assert.match(asia, /<header className="ls-head nt-head">/); assert.match(asia, /className="md-competitions ls-comps"/);
  assert.match(asia, /className="md-hub md2 nt-md" data-mode="fixtures"/); assert.match(asia, /<aside className="md-detail"/); assert.match(asia, /<table className="ls-table">/);
  assert.doesNotMatch(asia, /as-m-score|as-nc-|className="as-ms"/, 'no page-only match rows or cards left');
  for (const k of [...asia.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1])) assert.ok(th.includes(`'${k}':`), `Thai for "${k}"`);
  assert.match(read('app/coaches-page.css'), /\.gm-product-shell \.co-views a\[aria-current=page\]\{background:#193047/);
  assert.match(read('app/champ7-page.css'), /\.gm-product-shell \.c7-tabs button\[aria-pressed=true\]\{background:#193047!important/);
});
