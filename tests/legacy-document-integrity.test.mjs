import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../application/ingestion.mjs';
test('recording legacy PDF hashes did not alter any football facts',()=>{
 const expected={29:'59f0ce84becb05499e49684e1cd783f1956ea00ceac55b0c088893d8f5067832',36:'442669ae0a9f9ce7e2e782d08b807483f243f3205541b4001b532558d5ca19e4'};
 for(const [number,hash] of Object.entries(expected)){
  const report=JSON.parse(readFileSync(new URL(`../data-staging/thai-league-2/2026-27/match-${number}/report.json`,import.meta.url)));
  assert.equal(report.lineage.integrityBaselineOn,'2026-09-29');delete report.lineage;assert.equal(fingerprint(report),hash);
 }
});
