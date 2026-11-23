import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';

// Fewer requests per visit (owner, 23 Nov 2026: "ลุยได้เลยครับผม" after the capacity check: Vercel's free plan counts
// every request, 1 million a month, and a first visit made 70–115). One stylesheet, one variable font file per script,
// the season in one file, every small crest in one file, lazy crests, one member-status read a minute.
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');

test('the public pages share one stylesheet; no component imports a file it already holds',()=>{
 const site=read('app/site.css');
 const inSite=[...site.matchAll(/@import "\.\/([a-z0-9-]+\.css)";/g)].map(m=>m[1]);
 assert.ok(inSite.length>=60,`${inSite.length} files`);
 assert.equal(new Set(inSite).size,inSite.length,'each file once');
 for(const f of inSite)assert.ok(existsSync(new URL(`app/${f}`,root)),f);
 // the order the pages used: the shared base first, page files after
 assert.ok(inSite.indexOf('globals.css')<inSite.indexOf('ux-cleanup.css')&&inSite.indexOf('ux-cleanup.css')<inSite.indexOf('product-theme.css'));
 assert.ok(inSite.indexOf('responsive-layout.css')<inSite.indexOf('founder-workspace-review.css')&&inSite.indexOf('founder-workspace-review.css')<inSite.indexOf('fm-workspace.css'));
 assert.ok(inSite.indexOf('a4-fit.css')<inSite.indexOf('dream-team-page.css'));
 const layout=read('app/layout.tsx');
 assert.match(layout,/import "\.\/site\.css";/);
 assert.equal([...layout.matchAll(/^import ".*\.css";$/gm)].length,1,'the layout imports site.css only');
 const tsx=dir=>readdirSync(new URL(dir,root),{withFileTypes:true}).flatMap(e=>e.isDirectory()?tsx(`${dir}${e.name}/`):e.name.endsWith('.tsx')?[`${dir}${e.name}`]:[]);
 for(const f of tsx('app/')){if(f==='app/layout.tsx')continue;
  for(const m of read(f).matchAll(/^import ['"](\.{1,2}\/[a-z0-9./-]+\.css)['"];$/gm)){
   const file=new URL(m[1],new URL(f,root)).pathname,inApp=new URL('app/',root).pathname;
   const name=file.slice(inApp.length);
   assert.ok(!(file.startsWith(inApp)&&inSite.includes(name)),`${f} imports ${m[1]}, which app/site.css already holds`);
  }}
 assert.match(read('app/match-report-page.css'),/\.ms-team>\.gm-link>\.md-crest/,'report header crests keep their size inside the club link');
});

test('Anuphan is one variable font file per script, under the same family name',()=>{
 const css=read('app/anuphan.css');
 assert.match(css,/font-family: 'Anuphan';/);assert.match(css,/font-weight: 100 700;/);
 assert.match(css,/@fontsource-variable\/anuphan\/files\/anuphan-thai-wght-normal\.woff2/);
 assert.match(read('app/site.css'),/@import "\.\/anuphan\.css";/);
 const pkg=JSON.parse(read('package.json'));assert.equal(pkg.dependencies['@fontsource-variable/anuphan'],'5.3.0');
 for(const f of ['app/club-workspace.tsx','app/matchday-mode.tsx'])assert.doesNotMatch(read(f),/@fontsource\/anuphan\/\d00\.css/,f);
});

test('the build writes one file per season and one crest pack; the page falls back to single files',()=>{
 execFileSync(process.execPath,['scripts/copy-public-data.mjs'],{cwd:new URL('.',root),stdio:'pipe'});
 const index=JSON.parse(read('data/public/index.json'));
 const season=JSON.parse(read('public/data/season-2026-27.json'));
 const want=index.datasets.filter(d=>d.seasonLabel==='2026/27'&&d.kind!=='U21');
 assert.deepEqual(season.datasets.map(d=>d.id),want.map(d=>d.id));
 for(const d of want)for(const f of [d.file,d.lineupsFile].filter(Boolean)){
  if(/^thaileague-226(-lineups)?\.json$/.test(f))assert.ok(!(f in season.files),`${f} is in the page's JavaScript already`);
  else assert.deepEqual(season.files[f],JSON.parse(read(`data/public/${f}`)),f);
 }
 assert.ok(!Object.keys(season.files).some(f=>f.startsWith('thaileague-229')),'U-21 stays apart');
 const pack=JSON.parse(read('public/assets/crest-pack.json'));
 const thumbs=Object.values(JSON.parse(read('data/public/crest-thumbs.json')).thumbs).map(t=>t.thumb);
 assert.ok(Object.keys(pack).length>=Math.min(150,new Set(thumbs).size));
 for(const [k,v] of Object.entries(pack).slice(0,5)){assert.ok(thumbs.includes(k),k);assert.match(v,/^data:image\/webp;base64,/)}
 const fd=read('app/football-data.tsx');
 assert.match(fd,/getSeasonBundle\(seasonLabel\)/);assert.match(fd,/:await get<\{generatedAt\?:string;datasets:IndexEntry\[\]\}>\('index\.json'\)/,'no season file: the index and single files');
 assert.match(fd,/setCrestPack\(crestPack\?\?null\)/);assert.match(fd,/\.catch\(\(\)=>\{\/\* keep the bundled Thai League 2 data \*\/setCrestPack\(null\)/);
 assert.match(read('vercel.json'),/"source": "\/data\/\(\.\*\)"[\s\S]*?max-age=300/);
 assert.match(read('.gitignore'),/\/public\/assets\/crest-pack\.json/);
});

test('small crests come from the pack once it is in; big ones keep the 256 px copy',async()=>{
 const json=p=>JSON.parse(read(p.replace(/^\.\.\//,'')));
 const m={exports:{}};
 const js=ts.transpileModule(read('application/club-crests.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,resolveJsonModule:true,esModuleInterop:true}}).outputText;
 new Function('require','exports','module',js)(p=>({default:json(p),...json(p)}),m.exports,m);
 const C=m.exports;
 const name=json('../data/public/club-crests.json').clubs.find(c=>c.src)?.name;
 const thumb=C.crestSrc(name);assert.match(thumb,/^\/assets\/clubs\/.*\.webp$/);
 assert.equal(C.crestPackState(),'idle');
 const seen=[];const off=C.subscribeCrestPack(()=>seen.push(C.crestPackState()));
 C.crestPackPending();C.setCrestPack({[thumb]:'data:image/webp;base64,AAAA'});
 assert.deepEqual(seen,['pending','ready']);
 assert.equal(C.crestSrc(name),'data:image/webp;base64,AAAA');assert.equal(C.crestThumb(name),thumb);
 C.setCrestPack(null);assert.equal(C.crestPackState(),'none');assert.equal(C.crestSrc(name),thumb);off();
 const crest=read('app/club-crest.tsx');
 assert.match(crest,/offsetWidth \?\? 0\) >= 30\) setLarge\(true\)/);assert.match(crest,/loading="lazy"/);assert.match(crest,/setTimeout\(\(\) => setGaveUp\(true\), 4000\)/);
 assert.match(read('app/match-brief.tsx'),/crestThumb\(b\.opponent\)/);
});

test('one member-status read a minute; scripts merged into fewer chunks',()=>{
 assert.match(read('app/membership.tsx'),/if\(!force&&status&&Date\.now\(\)-received<60_000\)return Promise\.resolve\(\);/);
 assert.match(read('next.config.mjs'),/turbopackChunking: \{ requestCost: 1000000, minChunkSize: 200000, maxChunkCountPerGroup: 8 \}/);
});
