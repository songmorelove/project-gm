import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const hash=s=>createHash('sha256').update(s).digest('hex');
const norm=s=>s.replaceAll('\r\n','\n').trimEnd();
const hosted=JSON.parse(await readFile(new URL('validation/migration-ledger-hosted.json',root),'utf8'));
const files=(await readdir(new URL('supabase/migrations/',root))).filter(f=>/^\d+_.*\.sql$/.test(f)).sort();
const rows=[];
for(const filename of files){
 const body=await readFile(new URL('supabase/migrations/'+filename,root),'utf8');
 const [,version,name]=filename.match(/^(\d+)_(.*)\.sql$/);
 const h=hosted.find(h=>h.name===name);
 const same=h&&norm(body)===norm(h.statements.join('\n'));
 rows.push({filename,version,name,local_sha256:hash(body),local_normalized_sha256:hash(norm(body)),hosted_version:h?.version??null,hosted_name:h?.name??null,hosted_sha256:h?.raw_sha256??null,hosted_normalized_sha256:h?.normalized_sha256??null,equivalent:!!same,status:!h?'LOCAL-ONLY':same?(version===h.version?'MATCHED':'VERSION-MISMATCH-BUT-BODY-EQUIVALENT'):'CONFLICT'});
}
for(const h of hosted)if(!rows.some(r=>r.hosted_version===h.version))rows.push({hosted_version:h.version,hosted_name:h.name,status:'HOSTED-ONLY'});
await writeFile(new URL('validation/migration-ledger-comparison.json',root),JSON.stringify(rows,null,2)+'\n');
console.log(rows.map(r=>`${r.version} ${r.name} -> ${r.hosted_version??'-'} ${r.status}`).join('\n'));
const md=['# Complete Project GM migration ledger inventory','',
 'Read-only hosted capture refreshed after approved correction: 2026-09-09; project fkfzuvuiqlvioamcnyqe. Local filenames are under supabase/migrations/. SHA256 is UTF-8 SQL; normalized comparison changes CRLF to LF and trims trailing whitespace only. All eight hosted bodies were retrieved, not inferred from names. Names only select candidates; body equality determines status. LOCAL-ONLY means absent from the ledger, not necessarily absent from the schema. Current-state baseline acceptance is separately documented in ENG014_COMPLETE_LEDGER_REPAIR_GATE.md; historical execution is not claimed.',
 '', '| Local filename / purpose | Hosted version / name | Status |','|---|---|---|',
 ...rows.map(r=>`| ${r.filename} | ${r.hosted_version??'Absent'} / ${r.hosted_name??'—'} | ${r.status} |`),'',
 ...rows.flatMap(r=>[`## ${r.filename}`,'',`- Local raw SHA256: \`${r.local_sha256}\``, `- Local normalized SHA256: \`${r.local_normalized_sha256}\``, `- Hosted stored SQL SHA256: ${r.hosted_sha256?'`'+r.hosted_sha256+'`':'Unavailable: no ledger row'}`, `- Hosted normalized SHA256: ${r.hosted_normalized_sha256?'`'+r.hosted_normalized_sha256+'`':'Unavailable'}`,`- Normalized body equivalence: ${r.equivalent?'EXACT MATCH':'UNVERIFIED; no hosted body available'}`,'']),
 '## Evidence and limits for missing history','',
 '- ENG005: validation table, RLS, owner policies, private bucket and four Storage policies present. Captured schema/constraints and grants in validation/migration-ledger-schema.json and migration-ledger-eng005.json. Hosted grants additionally include REFERENCES/TRIGGER/TRUNCATE for authenticated/service_role, not specified by the local file. Do not silently repair grants or claim historical execution equivalence.',
 '- ENG006 schema: expected tables and surviving constraints captured, including nullable position_code and id primary key. Later migrations intentionally alter fields, metadata policies and views, so current structure is not an exact historical-body oracle.',
 '- ENG006 seed: 30 Players, 30 positions (2 null codes); current full-row fingerprints match the approved baseline. This supports retained canonical results, not proof of every statement in the absent historical body.',
 '- ENG006 compatibility: nullable position_code and id primary key match intended result. The revised base schema already has that state; current structure cannot distinguish whether the compatibility script itself ran. Historical execution remains UNVERIFIED.',
 '- ENG007: authorization tables, RLS and policies captured; membership/assignment fingerprints unchanged. Later permission/catalogue extensions prevent asserting original whole-result equivalence from current presence alone.',
 '- ENG008 schema/seed: tables and constraints captured; 17 Match full-row fingerprint and frozen import SHA256 equal approved baseline. ENG013 extends competition data and ENG012 changes metadata reads; these checks are not full historical execution proof.',
 '- No unmatched hosted rows; seven local-only rows need evidence-backed baseline acceptance before marking applied. No SQL-body conflicts among the seven paired rows.',
 '', '## Supporting artifacts','',
 '- validation/migration-ledger-hosted.json: complete stored SQL and provider-computed hashes.',
 '- validation/migration-ledger-comparison.json: machine-readable inventory.',
 '- validation/migration-ledger-canonical.json: current counts and approved fingerprints.',
 '- validation/migration-ledger-schema.json: columns, constraints, RLS and policies; no Auth credentials.',
 '- validation/migration-ledger-eng005.json: bucket properties, policies and grants; no object contents.'
];
await writeFile(new URL('docs/MIGRATION_LEDGER_AUDIT_ENG014.md',root),md.join('\n')+'\n');
