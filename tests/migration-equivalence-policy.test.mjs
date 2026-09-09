import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeImportRecord,normalizeSchemaRecord} from '../validation/migration-equivalence-policy.mjs';
test('operational variance is limited to known successful import statuses and exact snapshot IDs',()=>{
 const row={snapshot_id:'ENG006_SQUAD_PLAYER_V1',result:'applied',content_sha256:'original',source_commit:'lineage'};
 assert.deepEqual(normalizeImportRecord('project_gm_import_runs',row),normalizeImportRecord('project_gm_import_runs',{...row,result:'matched'}));
 assert.equal(row.result,'applied');
 assert.notDeepEqual(normalizeImportRecord('project_gm_import_runs',row),normalizeImportRecord('project_gm_import_runs',{...row,content_sha256:'changed'}));
 assert.throws(()=>normalizeImportRecord('project_gm_import_runs',{...row,result:'failed'}));
 assert.throws(()=>normalizeImportRecord('project_gm_import_runs',{...row,snapshot_id:'other'}));
 assert.throws(()=>normalizeImportRecord('other',row));
});
test('column-order normalization retains types/nullability/defaults and does not hide other objects',()=>{
 const row={kind:'column',key:'project_gm_player_positions.id',value:{ordinal:1,type:'text',not_null:true,default:null}};
 assert.deepEqual(normalizeSchemaRecord(row),normalizeSchemaRecord({...row,value:{...row.value,ordinal:6}}));
 assert.notDeepEqual(normalizeSchemaRecord(row),normalizeSchemaRecord({...row,value:{...row.value,not_null:false}}));
 assert.equal(normalizeSchemaRecord({...row,kind:'constraint'}).value.ordinal,1);
 assert.equal(row.value.ordinal,1);
});
