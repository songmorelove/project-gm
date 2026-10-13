BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '10s';
SELECT jsonb_build_object(
  'observedAt', to_char(current_timestamp AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'transactionReadOnly', current_setting('transaction_read_only'),
  'transactionIsolation', current_setting('transaction_isolation'),
  'people', (SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY id), '[]') FROM public.project_gm_players p),
  'aliases', (SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY player_id, ordinal), '[]') FROM public.project_gm_player_aliases a),
  'sourceIdentities', (SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY source_id, source_player_id), '[]') FROM public.project_gm_player_source_identities i),
  'observations', (SELECT coalesce(jsonb_agg(to_jsonb(o) ORDER BY id), '[]') FROM public.project_gm_player_observations o),
  'aliasEvidence', (SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY id), '[]') FROM public.project_gm_player_alias_evidence a),
  'sourceRecords', (SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY id), '[]') FROM public.project_gm_source_records s),
  'sourcePolicies', (SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY id), '[]') FROM public.project_gm_source_identity_policies p),
  'facts', (SELECT coalesce(jsonb_agg(to_jsonb(f) ORDER BY id), '[]') FROM public.project_gm_player_fact_evidence f)
) AS observation;
ROLLBACK;

