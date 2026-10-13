import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const json=path=>JSON.parse(readFileSync(new URL(path,root)));
const preview=json('data-staging/thai-league-2/2026-27/club-mapping-preview.json');
const snapshot=json('data-staging/thai-league-2/2026-27/official-snapshot.json');
const reviewed=json('supabase/seeds/eng013-participants.review.json').participants.filter(p=>p.tier===2);
test('preview covers all 18 snapshot clubs and existing review observations once',()=>{
 assert.deepEqual(preview.entries.map(e=>e.displayName).sort(),snapshot.standings.map(r=>r[1]).sort());
 assert.equal(new Set(preview.entries.map(e=>e.observationId)).size,18);
 for(const e of preview.entries)assert.equal(e.candidateClubId,reviewed.find(p=>p.id===e.observationId)?.clubId,e.displayName);
});
test('no duplicated canonical candidates or accidental CC/SBT merge',()=>{
 const ids=preview.entries.map(e=>e.candidateClubId).filter(Boolean);
 assert.equal(ids.length,17);assert.equal(new Set(ids).size,17);
 const cc=preview.entries.find(e=>e.displayName==='MAHASARAKHAM CC FC');
 assert.equal(cc.candidateClubId,null);assert.equal(cc.status,'unresolved');
 assert.ok(!ids.includes('CLB_ENG008_014'));
});
test('spelling differences require review, preview is not an import',()=>{
 assert.equal(preview.entries.filter(e=>e.status==='spelling_review').length,2);
 assert.equal(preview.status,'LOCAL_PREVIEW_NOT_IMPORT_AUTHORIZATION');
 assert.equal(preview.liveDatabaseChecked,false);
});
