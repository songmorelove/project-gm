-- LOCAL PREPARATION ONLY. Execution requires separate approval.
-- Revert the application to its prior version before removing this read contract.
begin;
drop view public.project_gm_my_workspaces_v1;
drop policy project_gm_seasons_workspace_metadata_read on public.project_gm_seasons;
drop policy project_gm_clubs_workspace_metadata_read on public.project_gm_clubs;
commit;
