// Copies the published official data (data/public/*.json) to public/data/ before a hosted build, so pages load it as
// static files from the CDN instead of through a serverless function (26 Oct: hosted loads failed now and then,
// leaving pages on the bundled Thai League 2 file). The copy is a build artefact and is not committed.
import {mkdirSync,readdirSync,copyFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
const from=join(process.cwd(),'data','public'),to=join(process.cwd(),'public','data');
rmSync(to,{recursive:true,force:true});mkdirSync(to,{recursive:true});
let n=0;for(const f of readdirSync(from))if(/^(index|transfers|coaches|thaileague-\d{1,6}(-lineups)?|people-\d{2}|champ7-[a-z0-9-]{3,40}|asia-[a-z0-9-]{3,40}|thailand)\.json$/.test(f)){copyFileSync(join(from,f),join(to,f));n++;}
console.log(`copied ${n} public data files to public/data`);

// One file per season (public launch, 23 Nov 2026): Home and the club pages load every competition of the season and
// its line-ups, nine requests on a first visit; Vercel's plan counts each one. public/data/season-<season>.json holds
// the season's index entries and those files (the senior competitions; U-21 is loaded apart), so the page makes one
// request (app/football-data.tsx falls back to the single files when it is missing). Thai League 2 2026/27 and its
// line-ups are left out: the page's JavaScript already carries them (app/football-data.tsx, same build).
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const IN_JS=new Set(['thaileague-226.json','thaileague-226-lineups.json']);
const index=JSON.parse(readFileSync(join(from,'index.json'),'utf8'));
let bundles=0;
for(const season of [...new Set(index.datasets.map(d=>d.seasonLabel).filter(Boolean))]){
 const entries=index.datasets.filter(d=>d.seasonLabel===season&&d.kind!=='U21');
 const files={};
 for(const d of entries)for(const f of [d.file,d.lineupsFile])if(f&&!IN_JS.has(f)&&/^thaileague-\d{1,6}(-lineups)?\.json$/.test(f))files[f]=JSON.parse(readFileSync(join(from,f),'utf8'));
 writeFileSync(join(to,`season-${season.replace(/[^0-9]+/g,'-')}.json`),JSON.stringify({generatedAt:index.generatedAt??null,season,datasets:entries,files}));
 bundles++;
}
console.log(`wrote ${bundles} season files to public/data`);

// Every small club crest in one file (public launch, 23 Nov 2026): a first visit loaded 20–40 crests one by one (the
// club picker, tables, fixtures), each a request on Vercel's plan. public/assets/crest-pack.json holds each 256 px copy
// (data/public/crest-thumbs.json) at 64 px as a data URL, ~420 KB for all of them, kept a day by the browser like the
// other assets; application/club-crests.ts uses it for crests shown under 30 px and the 256 px copy for bigger ones.
// Without sharp, or on any error, there is no pack and pages load the crests one by one as before.
try{
 const sharp=(await import('sharp')).default;
 const thumbs=JSON.parse(readFileSync(join(process.cwd(),'data','public','crest-thumbs.json'),'utf8')).thumbs??{};
 const pack={};
 for(const t of Object.values(thumbs).map(x=>x?.thumb).filter(Boolean).sort()){
  if(pack[t]||!/^\/assets\/clubs\/[a-z0-9/_-]+\.webp$/.test(t))continue;
  const file=join(process.cwd(),'public',t);if(!existsSync(file))continue;
  const buf=await sharp(file).resize(64,64,{fit:'inside'}).webp({quality:80,effort:6}).toBuffer();
  pack[t]=`data:image/webp;base64,${buf.toString('base64')}`;
 }
 writeFileSync(join(process.cwd(),'public','assets','crest-pack.json'),JSON.stringify(pack));
 console.log(`wrote ${Object.keys(pack).length} crests to public/assets/crest-pack.json`);
}catch(e){console.log(`crest pack skipped: ${e instanceof Error?e.message:e}`)}
