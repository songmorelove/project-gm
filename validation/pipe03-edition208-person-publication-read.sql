BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '10s';
SELECT jsonb_build_object(
 'observedAt',current_timestamp,
 'transactionReadOnly',current_setting('transaction_read_only'),
 'transactionIsolation',current_setting('transaction_isolation'),
 'reports',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY source_reference,revision),'[]')
   FROM public.project_gm_public_match_revisions r
   WHERE published AND source_reference IN ('["thaileague","2026/27",226,6]','["thaileague","2026/27",226,35]')),
 'performances',(SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY source_reference,revision,player_id),'[]')
   FROM public.project_gm_public_match_performances p
   JOIN public.project_gm_public_match_revisions r USING(source_reference,revision)
   WHERE r.published AND p.player_id IN ('PLY_000018','PLY_000041','PLY_000013','PLY_000046','PLY_000035')
    AND p.source_reference IN ('["thaileague","2026/27",226,6]','["thaileague","2026/27",226,35]'))
) AS observation;
ROLLBACK;
