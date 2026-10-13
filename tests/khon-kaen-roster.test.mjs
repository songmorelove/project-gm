import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const data=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/khon-kaen-players.json',import.meta.url)));
test('both pages collected and selected field transcription matches browser checksum',()=>{
 assert.deepEqual(data.pageCounts,[40,10]);assert.equal(data.rows.length,50);
 assert.equal(new Set(data.rows.map(r=>r[0])).size,50);
 assert.equal([...JSON.stringify(data.rows)].reduce((n,c)=>(Math.imul(n,31)+c.codePointAt(0))|0,0),2016732849);
});
test('preserves source positions and flags unreconciled scoring instead of inventing data',()=>{
 assert.ok(data.rows.every(r=>['GK','DF','MF','FW'].includes(r[2])));
 assert.equal(data.rows.reduce((n,r)=>n+r[5],0),6);
 assert.ok(data.caveats.some(c=>c.includes('goalsFor 7')));
 assert.equal(data.playerProfileIdsAvailable,false);
 assert.equal(data.status,'LOCAL_OBSERVATION_NOT_CANONICAL_IMPORT');
});
