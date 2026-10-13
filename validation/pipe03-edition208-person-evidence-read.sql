BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '10s';
SELECT jsonb_build_object(
 'observedAt',current_timestamp,
 'transactionReadOnly',current_setting('transaction_read_only'),
 'transactionIsolation',current_setting('transaction_isolation'),
 'people',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'full_name',full_name,'date_of_birth',date_of_birth) ORDER BY id),'[]') FROM public.project_gm_players),
 'observations',(SELECT coalesce(jsonb_agg(to_jsonb(o) ORDER BY id),'[]') FROM public.project_gm_player_observations o WHERE player_id IN ('PLY_000018','PLY_000041','PLY_000013','PLY_000046','PLY_000035')),
 'sourceIdentities',(SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY source_id,source_player_id),'[]') FROM public.project_gm_player_source_identities i WHERE player_id IN ('PLY_000018','PLY_000041','PLY_000013','PLY_000046','PLY_000035')),
 'aliases',(SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY player_id,ordinal),'[]') FROM public.project_gm_player_aliases a WHERE player_id IN ('PLY_000018','PLY_000041','PLY_000013','PLY_000046','PLY_000035')),
 'aliasEvidence',(SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY id),'[]') FROM public.project_gm_player_alias_evidence a WHERE player_id IN ('PLY_000018','PLY_000041','PLY_000013','PLY_000046','PLY_000035')),
 'facts',(SELECT coalesce(jsonb_agg(to_jsonb(f) ORDER BY id),'[]') FROM public.project_gm_player_fact_evidence f WHERE player_id IN ('PLY_000018','PLY_000041','PLY_000013','PLY_000046','PLY_000035')),
 'memberships',(SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY id),'[]') FROM public.project_gm_player_membership_evidence m WHERE player_id IN ('PLY_000018','PLY_000041','PLY_000013','PLY_000046','PLY_000035')),
 'historicalEvents',(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY id),'[]') FROM public.project_gm_competition_events e WHERE id IN ('EVT_PIPE03_TL208_37039','EVT_PIPE03_TL208_37038','EVT_PIPE03_TL208_37037'))
) AS observation;
ROLLBACK;
