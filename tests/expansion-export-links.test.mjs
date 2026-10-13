import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkExpansionExportLinks,loadExpansionExportLinks} from '../scripts/check-expansion-export-links.mjs';
const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,base),'utf8'));
function fixture(){const review=read('expansion-evidence-review.json');return [read('expansion-export-observations.json'),review,review.entries.map(e=>read(e.folder+'/report.json'))];}
test('observed export references corroborate four archived documents, not canonical events',()=>{
 const result=loadExpansionExportLinks();
 assert.deepEqual(result.entries.map(e=>[e.sourceMatchNumber,e.providerMatchKey]),[[3,'37658'],[7,'37654'],[18,'37661'],[23,'37674']]);
 assert.equal(result.canImport,false);assert.equal(result.writesPerformed,0);
 assert.ok(result.entries.every(e=>e.canonicalEventId===null&&e.canonicalEditionId===null&&!e.freshDocumentBytesVerified));
});
test('missing or duplicated reports and provider keys fail closed',()=>{
 for(const mutate of [v=>v[0].entries.pop(),v=>v[0].entries[1]=v[0].entries[0],v=>v[0].entries[1].providerMatchKey=v[0].entries[0].providerMatchKey,v=>v[2].pop()]){
  const v=fixture();mutate(v);assert.throws(()=>checkExpansionExportLinks(...v),/SCOPE|CONFLICT/);
 }
});
test('report numbers, folders and provider IDs cannot be interchanged',()=>{
 for(const mutate of [e=>e.sourceMatchNumber=37658,e=>e.folder='round1-card-30',e=>e.providerMatchKey='3',e=>e.providerMatchKey=37658]){
  const v=fixture();mutate(v[0].entries[0]);assert.throws(()=>checkExpansionExportLinks(...v),/CONFLICT|URL/);
 }
});
test('wrong document or export URL is rejected',()=>{
 for(const mutate of [e=>e.resultDocumentUrl='https://example.org/wrong.pdf',e=>e.document='match-report-en.pdf',e=>e.exportUrl=e.exportUrl.replace('37658','37654'),e=>e.exportUrl=e.exportUrl.replace('https:','http:'),e=>e.exportUrl+='&match_id=37658']){
  const v=fixture();mutate(v[0].entries[0]);assert.throws(()=>checkExpansionExportLinks(...v),/DOCUMENT|CONFLICT|URL/);
 }
});
test('observed legacy export parameter does not replace the report edition',()=>{
 let v=fixture();v[0].entries[0].exportUrl=v[0].entries[0].exportUrl.replace('tournament=224','tournament=226');assert.throws(()=>checkExpansionExportLinks(...v),/URL/);
 v=fixture();v[2][0].tournament=224;assert.throws(()=>checkExpansionExportLinks(...v),/EDITION/);
 v=fixture();v[0].selectedSeason='2025/2026';assert.throws(()=>checkExpansionExportLinks(...v),/SCOPE/);
});
test('evidence cannot grant import authority or invent a canonical event',()=>{
 let v=fixture();v[0].canImport=true;assert.throws(()=>checkExpansionExportLinks(...v),/SCOPE/);
 v=fixture();v[0].entries[0].canonicalEventId='EVT_37658';assert.throws(()=>checkExpansionExportLinks(...v),/CONFLICT/);
});
test('checker is deterministic and leaves all observations untouched',()=>{
 const v=fixture(),before=structuredClone(v),first=checkExpansionExportLinks(...v);
 assert.deepEqual(checkExpansionExportLinks(...v),first);assert.deepEqual(v,before);
});
