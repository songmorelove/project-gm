import {Client} from 'pg';
import {readFileSync} from 'node:fs';
import {reviewPlayerObservations} from '../application/player-identity-review.mjs';
import {reviewBilingualMatch} from '../application/bilingual-match-review.mjs';
const observations=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/identity-observations.json',import.meta.url)));
const root=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const load=p=>JSON.parse(readFileSync(new URL(p,root)));
const local=load('round4-card-1/identity-observations-th.json');
const bilingual=reviewBilingualMatch({report:load('round4-card-1/report.json'),english:observations,local,rosters:{home:load('pattaya-players.json'),away:load('phrae-players.json')}});
if(bilingual.status!=='BILINGUAL_CORROBORATED_NOT_CANONICAL')throw Error('BILINGUAL_EVIDENCE_REVIEW_REQUIRED');
if(!process.env.PIPE03_DATABASE_PASSWORD)throw Error('LOCAL_PASSWORD_REQUIRED');
const c=new Client({host:'aws-0-ap-southeast-1.pooler.supabase.com',port:5432,user:'postgres.fkfzuvuiqlvioamcnyqe',database:'postgres',password:process.env.PIPE03_DATABASE_PASSWORD,ssl:{rejectUnauthorized:true,ca:readFileSync(new URL('./supabase-prod-ca-2021.crt',import.meta.url),'utf8')},connectionTimeoutMillis:10000});
try{
 await c.connect();await c.query('BEGIN READ ONLY');await c.query("SET LOCAL statement_timeout='10s'");
 const {rows}=await c.query('SELECT id,name,full_name,date_of_birth::text FROM public.project_gm_players ORDER BY id');
 await c.query('COMMIT');
 const reviewed=reviewPlayerObservations(observations,rows);
 const localReviewed=reviewPlayerObservations(local,rows);
 const bilingualCandidates=reviewed.map((r,index)=>({...r,candidates:[...new Map([...r.candidates,...localReviewed[index].candidates].map(p=>[p.playerId,p])).values()]}));
 // Both observation artifacts are selection ordered; reject accidental drift.
 if(reviewed.some((r,i)=>r.side!==localReviewed[i].side||r.shirtNumber!==localReviewed[i].shirtNumber))throw Error('OBSERVATION_ORDER_MISMATCH');
 console.log(JSON.stringify({status:'BILINGUAL_READ_ONLY_SCREENING',corroborated:bilingual.rows.length,inventoryCount:rows.length,existingCandidates:bilingualCandidates.filter(r=>r.candidates.length).length,noInventoryCandidate:bilingualCandidates.filter(r=>!r.candidates.length).length,localNameOnlyCandidates:localReviewed.filter((r,i)=>r.candidates.some(p=>!reviewed[i].candidates.some(e=>e.playerId===p.playerId))).length,writesPerformed:0},null,2));
 console.log(JSON.stringify({status:'READ_ONLY_NO_IDENTITY_ALLOCATION',inventoryCount:rows.length,selected:reviewed.length,existingCandidates:reviewed.filter(r=>r.candidates.length).length,noExactCollision:reviewed.filter(r=>r.state==='NO_EXACT_INVENTORY_COLLISION').length,batchCollisions:reviewed.filter(r=>r.batchConflicts.length).map(r=>({side:r.side,shirtNumber:r.shirtNumber,conflicts:r.batchConflicts})),writesPerformed:0},null,2));
}finally{await c.end();}
