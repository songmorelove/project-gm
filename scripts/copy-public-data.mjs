// Copies the published official data (data/public/*.json) to public/data/ before a hosted build, so pages load it as
// static files from the CDN instead of through a serverless function (26 Oct: hosted loads failed now and then,
// leaving pages on the bundled Thai League 2 file). The copy is a build artefact and is not committed.
import {mkdirSync,readdirSync,copyFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
const from=join(process.cwd(),'data','public'),to=join(process.cwd(),'public','data');
rmSync(to,{recursive:true,force:true});mkdirSync(to,{recursive:true});
let n=0;for(const f of readdirSync(from))if(/^(index|transfers|coaches|thaileague-\d{1,6}(-lineups)?|people-\d{2}|champ7-[a-z0-9-]{3,40}|asia-[a-z0-9-]{3,40})\.json$/.test(f)){copyFileSync(join(from,f),join(to,f));n++;}
console.log(`copied ${n} public data files to public/data`);
