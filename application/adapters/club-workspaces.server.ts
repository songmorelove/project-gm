import type { ClubWorkspace, ClubWorkspaceRepository } from '../club-context';
import { authenticatedProviderHeaders, DatabaseDataError } from './database-data-adapter.server';

export class ClubWorkspacesDatabaseAdapter implements ClubWorkspaceRepository {
  constructor(private readonly token: string) {}
  async listAuthorizedWorkspaces(userId: string): Promise<ClubWorkspace[]> {
    const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_PUBLISHABLE_KEY;
    if(!url||!key)throw new DatabaseDataError('Workspace configuration unavailable.');
    const response=await fetch(`${url.replace(/\/$/,'')}/rest/v1/project_gm_my_workspaces_v1?order=club_id.asc,season_id.asc`,{cache:'no-store',headers:authenticatedProviderHeaders(key,this.token)});
    if(!response.ok)throw new DatabaseDataError('Workspace lookup unavailable.');
    const rows=await response.json() as Array<{auth_user_id:string;club_id:string;season_id:string;club_name:string;season_label:string;membership_id:string}>;
    if(!Array.isArray(rows))throw new DatabaseDataError('Invalid workspace response.');
    const result=new Map<string,ClubWorkspace>();
    for(const r of rows){
      if(!r||r.auth_user_id!==userId||[r.club_id,r.season_id,r.club_name,r.season_label,r.membership_id].some(v=>typeof v!=='string'||!v))throw new DatabaseDataError('Invalid workspace response.');
      const id=r.club_id+':'+r.season_id;
      const workspace=result.get(id)??{clubId:r.club_id,seasonId:r.season_id,clubName:r.club_name,seasonLabel:r.season_label,badgeUrl:r.club_id==='CLB_POLICE_TERO'?'/assets/clubs/police-tero.png':null,membershipIds:[]};
      workspace.membershipIds.push(r.membership_id);result.set(id,workspace);
    }
    return [...result.values()];
  }
}
import {boundedFetch as fetch} from '../request';
