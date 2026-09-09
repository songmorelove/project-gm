select 'project_gm_club_aliases' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_club_aliases t
union all
select 'project_gm_club_details' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_club_details t
union all
select 'project_gm_clubs' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_clubs t
union all
select 'project_gm_competition_details' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_competition_details t
union all
select 'project_gm_competition_edition_details' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_competition_edition_details t
union all
select 'project_gm_competition_groups' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_competition_groups t
union all
select 'project_gm_competition_participants' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_competition_participants t
union all
select 'project_gm_competition_seasons' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_competition_seasons t
union all
select 'project_gm_competition_stages' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_competition_stages t
union all
select 'project_gm_competitions' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_competitions t
union all
select 'project_gm_contracts' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_contracts t
union all
select 'project_gm_countries' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_countries t
union all
select 'project_gm_fixture_import_runs' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_fixture_import_runs t
union all
select 'project_gm_fixture_plan_phases' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_fixture_plan_phases t
union all
select 'project_gm_fixture_plan_roster' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_fixture_plan_roster t
union all
select 'project_gm_fixture_tactical_plans' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_fixture_tactical_plans t
union all
select 'project_gm_football_seasons' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_football_seasons t
union all
select 'project_gm_foundation_evidence' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_foundation_evidence t
union all
select 'project_gm_group_memberships' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_group_memberships t
union all
select 'project_gm_import_runs' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_import_runs t
union all
select 'project_gm_matches' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_matches t
union all
select 'project_gm_participant_evidence' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_participant_evidence t
union all
select 'project_gm_permissions' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_permissions t
union all
select 'project_gm_player_alias_evidence' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_player_alias_evidence t
union all
select 'project_gm_player_aliases' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_player_aliases t
union all
select 'project_gm_player_fact_evidence' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_player_fact_evidence t
union all
select 'project_gm_player_membership_evidence' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_player_membership_evidence t
union all
select 'project_gm_player_observations' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_player_observations t
union all
select 'project_gm_player_position_evidence' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_player_position_evidence t
union all
select 'project_gm_player_positions' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_player_positions t
union all
select 'project_gm_player_source_identities' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_player_source_identities t
union all
select 'project_gm_players' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_players t
union all
select 'project_gm_positions' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_positions t
union all
select 'project_gm_role_permissions' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_role_permissions t
union all
select 'project_gm_roles' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_roles t
union all
select 'project_gm_seasons' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_seasons t
union all
select 'project_gm_source_identity_policies' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_source_identity_policies t
union all
select 'project_gm_source_records' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_source_records t
union all
select 'project_gm_squad_depth_charts' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_squad_depth_charts t
union all
select 'project_gm_squad_depth_entries' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_squad_depth_entries t
union all
select 'project_gm_squad_memberships' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_squad_memberships t
union all
select 'project_gm_tactic_phases' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_tactic_phases t
union all
select 'project_gm_tactic_roster' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_tactic_roster t
union all
select 'project_gm_tactic_slot_templates' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_tactic_slot_templates t
union all
select 'project_gm_tactical_board_frames' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_tactical_board_frames t
union all
select 'project_gm_tactical_board_objects' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_tactical_board_objects t
union all
select 'project_gm_tactical_boards' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_tactical_boards t
union all
select 'project_gm_tactics' table_name,count(*)::int row_count,md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C"),'[]'::jsonb)::text) row_hash from public.project_gm_tactics t order by table_name;
