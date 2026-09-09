const snapshots={project_gm_import_runs:'ENG006_SQUAD_PLAYER_V1',project_gm_fixture_import_runs:'ENG008_FIXTURES_COMPETITION_V1'};
// Comparison-only; never persisted. Retain all identity, lineage, hash and count fields.
export function normalizeImportRecord(table,row){
 if(!snapshots[table]||row.snapshot_id!==snapshots[table]||!['applied','matched'].includes(row.result))throw Error('Unapproved operational variance');
 return {...row,result:'successful-seed-observation'};
}
export function normalizeSchemaRecord(row){
 if(row.kind!=='column'||!row.key.startsWith('project_gm_player_positions.'))return row;
 const value={...row.value};delete value.ordinal;
 return {...row,value};
}
