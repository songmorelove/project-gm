import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

export async function readEng013Publication() {
 const read=async name=>JSON.parse(await readFile(new URL('../supabase/seeds/'+name,import.meta.url),'utf8'));
 return buildEng013Publication(await read('eng013-participants.review.json'),await read('eng013-structure.review.json'));
}

/** Bounded reviewed input only. No network access, scraping or identity inference. */
export function buildEng013Publication(candidate,structure) {
 const observations=candidate.participants, resolved=observations.filter(p=>p.clubId!==null), unresolved=observations.filter(p=>p.clubId===null);
 assert.equal(observations.length,103);assert.equal(resolved.length,102);assert.equal(unresolved.length,1);
 assert.equal(unresolved[0].identityDecision,'unresolved');assert.equal(unresolved[0].tier,2);
 assert.equal(new Set(resolved.map(p=>p.clubId)).size,102,'Duplicate canonical Club');
 assert.equal(new Set(observations.map(p=>p.id)).size,103,'Duplicate observation');
 assert.equal(resolved.filter(p=>p.clubId==='CLB_POLICE_TERO').length,1);
 assert.equal(resolved.some(p=>p.clubId==='CLB_ENG008_014'),false,'Mahasarakham identity remains unresolved');
 assert.deepEqual([1,2,3].map(t=>observations.filter(p=>p.tier===t).length),[16,18,69]);
 assert.deepEqual([1,2,3].map(t=>resolved.filter(p=>p.tier===t).length),[16,17,69]);
 const sourceById=new Map(candidate.sources.map(s=>[s.id,s]));
 for(const p of observations){
  assert.ok(sourceById.has(p.sourceId),'Orphan source');assert.ok(p.reference&&p.identityEvidence&&p.sourceName.trim());
  assert.equal(p.dataCategory,'VerifiedFact');assert.ok(Number.isFinite(Date.parse(p.verifiedAt)));
  assert.equal(p.sourceEntityId,null,'No invented provider Club identifier');
  if(p.clubId!==null)assert.ok(['existing-reviewed','new-reviewed'].includes(p.identityDecision));
 }
 const tables=[];
 const add=(name,columns,rows)=>tables.push({name:'project_gm_'+name,columns,rows});
 const structuralEvidence=s=>'EVD_ENG013_'+s.replace('SRC_ENG013_','');
 const participantEvidence=p=>'EVD_'+p.id;
 const sourceRows=candidate.sources.map(s=>[s.id,s.name,s.url,'VerifiedFact',s.retrievedAt]);
 add('source_records',['id','source_name','source_url','data_category','retrieved_at'],sourceRows);
 add('foundation_evidence',['id','source_record_id','source_entity_id','reference','retrieved_at','verified_at','category','verification'],[
  ...candidate.sources.map(s=>[structuralEvidence(s.id),s.id,null,s.url,s.retrievedAt,s.retrievedAt,'VerifiedFact','Verified']),
  ...resolved.map(p=>[participantEvidence(p),p.sourceId,null,p.reference,sourceById.get(p.sourceId).retrievedAt,p.verifiedAt,'VerifiedFact','Verified'])
 ]);
 add('countries',['id','name','evidence_id'],[['CTY_TH','Thailand',structuralEvidence('SRC_ENG013_T3')]]);
 add('football_seasons',['id','label','start_year','end_year','evidence_id'],[[candidate.season.id,candidate.season.label,candidate.season.startYear,candidate.season.endYear,structuralEvidence('SRC_ENG013_T3')]]);
 add('competitions',['id','name','source_record_id'],structure.editions.filter(e=>e.tier!==2).map(e=>[e.competitionId,e.name,e.sourceId]));
 add('competition_details',['competition_id','country_id','tier','evidence_id'],structure.editions.map(e=>[e.competitionId,'CTY_TH',e.tier,structuralEvidence(e.sourceId)]));
 add('competition_seasons',['id','competition_id','season_id','source_record_id'],structure.editions.filter(e=>e.tier!==2).map(e=>[e.id,e.competitionId,null,e.sourceId]));
 add('competition_edition_details',['edition_id','competition_id','football_season_id','sponsored_name','expected_participants','unresolved_count','evidence_id'],structure.editions.map(e=>[e.id,e.competitionId,candidate.season.id,null,e.expectedParticipants,unresolved.filter(p=>p.tier===e.tier).length,structuralEvidence(e.sourceId)]));
 add('clubs',['id','name','source_record_id'],resolved.filter(p=>p.identityDecision==='new-reviewed').map(p=>[p.clubId,p.sourceName,p.sourceId]));
 add('club_details',['club_id','country_id','official_name','short_name','evidence_id'],resolved.map(p=>[p.clubId,'CTY_TH',p.sourceName,null,participantEvidence(p)]));
 add('club_aliases',['id','club_id','name','locale','provider_namespace','source_entity_id','evidence_id'],resolved.map(p=>['ALS_'+p.id,p.clubId,p.sourceName,'th',null,null,participantEvidence(p)]));
 const editionFor=p=>structure.editions.find(e=>e.tier===p.tier);
 add('competition_participants',['competition_season_id','club_id','ordinal','data_status','source_record_id'],resolved.filter(p=>p.tier!==2).map(p=>[editionFor(p).id,p.clubId,observations.filter(o=>o.tier===p.tier).findIndex(o=>o.id===p.id)+1,'Verified',p.sourceId]));
 add('participant_evidence',['edition_id','club_id','evidence_id'],resolved.map(p=>[editionFor(p).id,p.clubId,participantEvidence(p)]));
 const stageSource=s=>structure.editions.find(e=>e.id===s.editionId).sourceId;
 add('competition_stages',['id','edition_id','parent_id','kind','sequence','expected_participants','evidence_id'],structure.stages.map(s=>[s.id,s.editionId,s.parentId,s.kind,s.sequence,s.expectedParticipants,structuralEvidence(stageSource(s))]));
 add('competition_groups',['id','edition_id','stage_id','name','ordinal','expected_participants','evidence_id'],structure.groups.map(g=>[g.id,g.editionId,g.stageId,g.name,g.ordinal,g.expectedParticipants,structuralEvidence('SRC_ENG013_T3')]));
 const memberships=resolved.filter(p=>p.tier===3).map(p=>{
  const g=structure.groups.find(g=>g.stageId==='STG_ENG013_REGIONAL'&&g.name===p.group);
  assert.ok(g,'Orphan group');return [g.editionId,g.stageId,g.id,p.clubId,participantEvidence(p)];
 });
 add('group_memberships',['edition_id','stage_id','group_id','club_id','evidence_id'],memberships);
 for(const g of structure.groups.filter(g=>g.stageId==='STG_ENG013_REGIONAL'))assert.equal(memberships.filter(m=>m[2]===g.id).length,g.expectedParticipants);
 return {tables,coverage:structure.editions.map(e=>({editionId:e.id,officialParticipantCount:e.expectedParticipants,canonicalResolvedCount:resolved.filter(p=>p.tier===e.tier).length,unresolvedCount:unresolved.filter(p=>p.tier===e.tier).length})),unresolvedObservationIds:unresolved.map(p=>p.id)};
}

const quote=value=>value===null?'null':typeof value==='number'?String(value):"'"+String(value).replaceAll("'","''")+"'";
export function renderEng013Seed(publication) {
 const inserts=publication.tables.map(t=>`insert into public.${t.name} (${t.columns.join(',')}) values\n${t.rows.map(row=>'('+row.map(quote).join(',')+')').join(',\n')};`).join('\n\n');
 return `-- ENG-013 PARTIAL VERIFIED PUBLICATION. Gate B approval required.\n-- 103 official observations = 102 resolved + 1 unresolved (local manifest).\n-- INSERT ONLY. No CC-to-SBT mapping. No updates to the ENG-008 baseline.\nbegin;\ncreate temporary table eng013_seed_guard on commit drop as\nselect (select jsonb_agg(t order by id) from public.project_gm_players t) players,\n(select jsonb_agg(t order by player_id) from public.project_gm_player_positions t) positions,\n(select jsonb_agg(t order by id) from public.project_gm_matches t) matches;\ndo $$ begin\nif (select count(*) from public.project_gm_matches) <> 17 or\n(select count(*) from public.project_gm_players) <> 30 or\nnot exists(select 1 from public.project_gm_fixture_import_runs where content_sha256 = '9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607') then\nraise exception 'ENG-008 baseline guard failed'; end if;\nend $$;\n\n${inserts}\n\ndo $$ begin\nif exists(select 1 from eng013_seed_guard g where\ng.players is distinct from (select jsonb_agg(t order by id) from public.project_gm_players t) or\ng.positions is distinct from (select jsonb_agg(t order by player_id) from public.project_gm_player_positions t) or\ng.matches is distinct from (select jsonb_agg(t order by id) from public.project_gm_matches t)) then\nraise exception 'Canonical data changed'; end if;\nend $$;\nset constraints all immediate;\ncommit;\n`;
}

/** Exact row-image guards plus incoming-FK checks prevent accidental CASCADE cleanup. */
export function renderEng013SeedRollback(publication) {
 const steps=[];
 for(const table of [...publication.tables].reverse()){
  const batches=table.name==='project_gm_competition_stages'?[...table.rows].reverse().map(row=>[row]):[table.rows];
  for(const rows of batches){
   const records=rows.map(row=>Object.fromEntries(table.columns.map((c,i)=>[c,row[i]])));
   const data=quote(JSON.stringify(records))+'::jsonb', target='public.'+table.name;
   steps.push(`do $$\ndeclare payload jsonb := ${data}; fk record; joins text; referenced boolean;\nbegin\nif (select count(*) from ${target} a join jsonb_populate_recordset(null::${target},payload) e on a is not distinct from e) <> ${rows.length} then\nraise exception 'Seed rollback row-image guard failed: ${table.name}'; end if;\nfor fk in select * from pg_constraint where contype='f' and confrelid='${target}'::regclass loop\nselect string_agg(format('c.%I = p.%I',ca.attname,pa.attname),' and ' order by k.ordinality) into joins\nfrom unnest(fk.conkey,fk.confkey) with ordinality k(child,parent,ordinality)\njoin pg_attribute ca on ca.attrelid=fk.conrelid and ca.attnum=k.child\njoin pg_attribute pa on pa.attrelid=fk.confrelid and pa.attnum=k.parent;\nexecute format('select exists(select 1 from %s c join jsonb_populate_recordset(null::%s,$1) p on %s)',fk.conrelid::regclass,fk.confrelid::regclass,joins) into referenced using payload;\nif referenced then raise exception 'Seed rollback blocked by dependency: %',fk.conname; end if;\nend loop;\ndelete from ${target} a using jsonb_populate_recordset(null::${target},payload) e where a is not distinct from e;\nend $$;`);
  }
 }
 return '-- ENG-013 seed rollback PREPARATION ONLY. Separate destructive approval required.\n-- Exact row images; refuses any additional dependency, including ON DELETE CASCADE.\nbegin;\n'+steps.join('\n\n')+'\nset constraints all immediate;\ncommit;\n';
}
