-- Validation only: fkfzuvuiqlvioamcnyqe. Complete person collision inventory, no writes.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '10s';
SELECT jsonb_build_object(
  'observedAt', to_char(current_timestamp AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'transactionReadOnly', current_setting('transaction_read_only'),
  'transactionIsolation', current_setting('transaction_isolation'),
  'people', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'full_name',full_name,'date_of_birth',date_of_birth) ORDER BY id),'[]') FROM public.project_gm_players),
  'aliases', (SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY player_id,ordinal),'[]') FROM public.project_gm_player_aliases a),
  'sourceIdentities', (SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY source_id,source_player_id),'[]') FROM public.project_gm_player_source_identities i),
  'observations', (SELECT coalesce(jsonb_agg(to_jsonb(o) ORDER BY id),'[]') FROM public.project_gm_player_observations o),
  'aliasEvidence', (SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY id),'[]') FROM public.project_gm_player_alias_evidence a)
) AS observation;
ROLLBACK;

