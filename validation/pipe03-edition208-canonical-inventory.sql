-- Fixed validation target: fkfzuvuiqlvioamcnyqe. Football reference SELECT only.
-- Captures current rows; it does not approve provider/canonical mappings.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '10s';
SELECT jsonb_build_object(
  'observedAt', to_char(current_timestamp AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'transactionReadOnly', current_setting('transaction_read_only'),
  'transactionIsolation', current_setting('transaction_isolation'),
  'competitions', (SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY id),'[]') FROM public.project_gm_competitions c),
  'footballSeasons', (SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY id),'[]') FROM public.project_gm_football_seasons s),
  'competitionSeasons', (SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY id),'[]') FROM public.project_gm_competition_seasons s),
  'editionDetails', (SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY edition_id),'[]') FROM public.project_gm_competition_edition_details e),
  'clubs', (SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY id),'[]') FROM public.project_gm_clubs c),
  'providerClubAliases', (SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY id),'[]') FROM public.project_gm_club_aliases a WHERE provider_namespace IS NOT NULL),
  'participantsByEdition', (SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY competition_season_id),'[]') FROM (SELECT competition_season_id,count(*) AS count FROM public.project_gm_competition_participants GROUP BY competition_season_id)p),
  'privateMatchesByEdition', (SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY competition_season_id),'[]') FROM (SELECT competition_season_id,count(*) AS count FROM public.project_gm_matches GROUP BY competition_season_id)m),
  'events', (SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY id),'[]') FROM public.project_gm_competition_events e),
  'people', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'full_name',full_name,'date_of_birth',date_of_birth) ORDER BY id),'[]') FROM public.project_gm_players),
  'candidateSourceIdentities', (SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY source_id,source_player_id),'[]') FROM public.project_gm_player_source_identities i WHERE player_id IN ('PLY_000018','PLY_000041','PLY_000013','PLY_000046','PLY_000035')),
  'candidateAliases', (SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY player_id,ordinal),'[]') FROM public.project_gm_player_aliases a WHERE player_id IN ('PLY_000018','PLY_000041','PLY_000013','PLY_000046','PLY_000035'))
) AS observation;
ROLLBACK;

