// Fixed validation target, repeatable-read SELECT only; no publication path.
import {createValidationClient} from './pipe03-validation-client.mjs';
import {loadReadiness} from '../scripts/preview-league-readiness.mjs';
import {previewFixtureDatabaseReview} from '../application/fixture-database-review.mjs';
const client=createValidationClient();
try{
 await client.connect();await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 await client.query("SET LOCAL statement_timeout='10s'");
 const {rows}=await client.query("SELECT id,competition_season_id,club_scope_id,home_club_id,away_club_id,to_char(kickoff_at AT TIME ZONE 'Asia/Bangkok','YYYY-MM-DD') local_date FROM public.project_gm_matches ORDER BY id");
 const result=previewFixtureDatabaseReview(loadReadiness(),rows);
 await client.query('ROLLBACK');
 console.log(JSON.stringify(result,null,2));
}finally{await client.query('ROLLBACK').catch(()=>{});await client.end();}
