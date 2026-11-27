// ทีมชาติไทย (owner, 28 Nov 2026): the page, its menu button, the helpers it counts with, and its Thai text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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

test('the page: results, the current tournament, the latest squad with links, profiles for players abroad, the U-23s', () => {
  const page = read('app/thailand-page.tsx');
  assert.match(page, /team\.id==='senior'\?<Senior/); assert.match(page, /<U23 team=\{team\}/);
  assert.match(page, /p\.abroad&&p\.slug\?<button type="button" className="nt-player" onClick=\{\(\)=>onAbroad\(p\.slug!\)\}/, 'abroad: our own profile');
  assert.match(page, /row\?<a className="nt-player" href=\{profileHref\(row\)\}/, 'Thai League: the player’s profile');
  assert.match(page, /current\.status==='postponed'&&<p className="nt-note">/, 'a postponed tournament says so and shows no dates');
  assert.match(page, /href="\/dream-team\?m=th"/, 'the squad leads to the Thailand dream team');
  assert.doesNotMatch(page, /The groups stay/, 'nothing said that the sources do not say');
  for (const k of [...page.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1])) assert.ok(th.includes(`'${k}':`), `Thai for "${k}"`);
  for (const k of [...read('app/dream-team-page.tsx').matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1])) assert.ok(th.includes(`'${k}':`), `Thai for "${k}"`);
});

test('helpers: a shoot-out is a draw in the record; two-legged knock-out ties get an aggregate, friendlies never', async () => {
  const ts = read('application/thailand.ts');
  assert.match(ts, /return a>b\?'W':a<b\?'L':'D';/);
  assert.match(ts, /m\.competition\.startsWith\('friendlies'\)\|\|!\/semi\|final\|quarter\|round of\|play-\?off\|leg\/i\.test\(m\.stage\)/);
  const css = read('app/thailand-page.css');
  assert.match(css, /@media\(max-width:760px\)\{[^}]*\.nt-cards\{grid-template-columns:minmax\(0,1fr\)\}/, 'one column on a phone');
});
