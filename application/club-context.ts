import { AuthorizationDeniedError, type AuthorizationContext, type ClubSeasonScope } from './authorization';

export const ACTIVE_CLUB_COOKIE = 'project_gm_active_club_v1';
export type ClubWorkspace = ClubSeasonScope & {
  clubName: string;
  seasonLabel: string;
  badgeUrl: string | null;
  membershipIds: string[];
};
export type ActiveClubContext = { workspace: ClubWorkspace; authorization: AuthorizationContext };
export interface ClubWorkspaceRepository {
  listAuthorizedWorkspaces(userId: string): Promise<ClubWorkspace[]>;
}
export class ClubSelectionRequiredError extends Error {}
export function workspaceKey(scope: ClubSeasonScope) { return `${scope.clubId}:${scope.seasonId}`; }
export function selectClubWorkspace(workspaces: readonly ClubWorkspace[], preference?: string): ClubWorkspace {
  if (preference !== undefined) {
    const selected = workspaces.find(w => workspaceKey(w) === preference);
    if (!selected) throw new AuthorizationDeniedError();
    return selected;
  }
  if (workspaces.length === 1) return workspaces[0];
  if (workspaces.length > 1) throw new ClubSelectionRequiredError('Select a club workspace.');
  throw new AuthorizationDeniedError();
}
// An old tab must never write its draft into a newly selected workspace.
export function requireRenderedScope(active: ClubSeasonScope, rendered: string | null) {
  if (rendered !== workspaceKey(active)) throw new AuthorizationDeniedError();
}
