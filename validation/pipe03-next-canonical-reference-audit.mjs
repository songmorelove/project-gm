import {createValidationClient} from './pipe03-validation-client.mjs';
import {fingerprint} from '../application/ingestion.mjs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Fixed validation target and four explicitly scoped private fixture references.
// No auth, memberships, coaching documents or player-private fields are selected.
export async function readNextCanonicalReferences(client){
 const fixtures=(await client.query(`select id,competition_season_id,home_club_id,away_club_id,
 to_char(kickoff_at at time zone 'Asia/Bangkok','YYYY-MM-DD') as date,
 to_char(kickoff_at at time zone 'Asia/Bangkok','HH24:MI:SS') as kickoff,
 venue_name,status,home_score,away_score from public.project_gm_matches
 where id = any($1::text[]) order by id`,[['MCH_ENG008_001','MCH_ENG008_002','MCH_ENG008_003','MCH_ENG008_004']])).rows;
 const clubIds=[...new Set(fixtures.flatMap(v=>[v.home_club_id,v.away_club_id]))];
 const editionIds=[...new Set(fixtures.map(v=>v.competition_season_id))];
 const clubs=(await client.query(`select c.id,c.name,d.official_name,d.evidence_id
 from public.project_gm_clubs c left join public.project_gm_club_details d on d.club_id=c.id
 where c.id=any($1::text[]) order by c.id`,[clubIds])).rows;
 const aliases=(await client.query(`select club_id,name,locale,provider_namespace,source_entity_id,evidence_id
 from public.project_gm_club_aliases where club_id=any($1::text[]) order by club_id,locale,name`,[clubIds])).rows;
 const editions=(await client.query(`select d.edition_id,d.competition_id,d.football_season_id,d.sponsored_name,d.evidence_id,s.label,s.start_year,s.end_year
 from public.project_gm_competition_edition_details d join public.project_gm_football_seasons s on s.id=d.football_season_id
 where d.edition_id=any($1::text[]) order by d.edition_id`,[editionIds])).rows;
 const participants=(await client.query(`select p.competition_season_id,p.club_id,p.source_record_id,e.evidence_id
 from public.project_gm_competition_participants p left join public.project_gm_participant_evidence e on e.edition_id=p.competition_season_id and e.club_id=p.club_id
 where p.competition_season_id=any($1::text[]) and p.club_id=any($2::text[]) order by p.competition_season_id,p.club_id`,[editionIds,clubIds])).rows;
 const evidenceIds=[...new Set([...clubs,...aliases,...editions,...participants].map(v=>v.evidence_id).filter(Boolean))];
 const evidence=(await client.query(`select id,source_record_id,source_entity_id,reference,category,verification
 from public.project_gm_foundation_evidence where id=any($1::text[]) order by id`,[evidenceIds])).rows;
 const data={fixtures,clubs,aliases,editions,participants,evidence};
 return {fingerprint:fingerprint(data),...data};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const client=createValidationClient();
 try{
  await client.connect();
  await client.query('begin isolation level repeatable read read only');
  const data=await readNextCanonicalReferences(client);
  await client.query('rollback');
  console.log(JSON.stringify({status:'READ_ONLY_REFERENCE_AUDIT_NOT_IMPORT_APPROVAL',canImport:false,writesPerformed:0,...data},null,2));
 }finally{await client.end();}
}
