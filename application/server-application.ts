import { StaticDataAdapter } from "./adapters/static-data-adapter";
import { SupabaseUserAccessAdapter } from "./adapters/supabase-user-access.server";
import { AuthorizedSquadService } from "./authorized-squad-service";
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  FIXTURES_READ_ACTION,
  requireClubAction,
  SQUAD_DEPTH_READ_ACTION,
  SQUAD_DEPTH_WRITE_ACTION,
  SQUAD_READ_ACTION,
} from "./authorization";
import type {
  AuthorizationRepository,
  AuthorizedFixtureRepository,
  AuthorizedSquadDepthRepository,
  AuthorizedSquadRepository,
  IdentityPort,
  SquadDepthCommandRepository,
} from "./authorization-ports";
import type { SaveSquadDepthPositionCommand } from "./contracts";
import { ProjectGmQueryService } from "./query-service";
import { SquadDepthService } from "./squad-depth-service";
import { MasterTacticsDatabaseAdapter } from "./adapters/master-tactics.server";
import { MasterTacticsService, type MasterTacticsRepository } from "./master-tactics-service";
import { FixturePlansService, type FixturePlansRepository } from "./fixture-plans";
import { FixturePlansDatabaseAdapter } from "./adapters/fixture-plans.server";
import { selectClubWorkspace, requireRenderedScope, type ClubWorkspaceRepository } from './club-context';
import { ClubWorkspacesDatabaseAdapter } from './adapters/club-workspaces.server';

export type ProjectGmDataAdapterName = "static" | "database";

export type UserAccessBoundary =
  & IdentityPort
  & AuthorizationRepository
  & AuthorizedFixtureRepository
  & AuthorizedSquadDepthRepository
  & AuthorizedSquadRepository
  & SquadDepthCommandRepository;

export type ServerApplicationOptions = {
  workspaceRepository?: ClubWorkspaceRepository;
  selectedWorkspace?: string;
  renderedWorkspace?: string | null;
  fixturePlansRepository?: FixturePlansRepository;
  tacticsRepository?: MasterTacticsRepository;
  accessBoundary?: UserAccessBoundary;
  adapterName?: ProjectGmDataAdapterName;
  clubId?: string;
  seasonId?: string;
};

export async function fixturePlanApplication(accessToken: string | undefined, matchId: string, options: ServerApplicationOptions = {}) {
  const {access,context,scope,workspace,workspaces} = await authorizeProjectGmAccess(accessToken,options);
  for (const action of ["squad:read","fixtures:read","match_plan:read"] as const) requireClubAction(context,scope.clubId,action);
  const service = new FixturePlansService(options.fixturePlansRepository ?? new FixturePlansDatabaseAdapter(accessToken!));
  return {
    workspace, workspaces,
    canWrite: context.grantedActions.includes("match_plan:write"),
    read: () => service.read(context,scope,matchId),
    save: (value: unknown) => { requireRenderedScope(scope,options.renderedWorkspace??null); return service.save(context,scope,matchId,value); },
    snapshot: async () => {
      const [squad,fixtures] = await Promise.all([access.loadSquadSnapshot(context,scope),access.loadFixtureSnapshot(context,scope)]);
      const match = fixtures.matches.find(m => m.id === matchId || m.fixture.id === matchId);
      if (!match) throw new Error("Match unavailable.");
      return {match,squad:squad.squad};
    }
  };
}

export async function masterTacticsApplication(accessToken: string | undefined, options: ServerApplicationOptions = {}) {
  const { context, scope, workspace, workspaces } = await authorizeProjectGmAccess(accessToken, options);
  requireClubAction(context, scope.clubId, "squad:read");
  requireClubAction(context, scope.clubId, "tactics:read");
  const service = new MasterTacticsService(options.tacticsRepository ?? new MasterTacticsDatabaseAdapter(accessToken!));
  return { workspace, workspaces, canWrite: context.grantedActions.includes("tactics:write"), read: () => service.read(context, scope), save: (value: unknown) => { requireRenderedScope(scope,options.renderedWorkspace??null); return service.save(context, scope, value); } };
}

export async function loadMasterTacticsSquad(accessToken: string | undefined, options: ServerApplicationOptions = {}) {
  const { access, context, scope } = await authorizeProjectGmAccess(accessToken, options);
  requireClubAction(context, scope.clubId, "squad:read");
  requireClubAction(context, scope.clubId, "tactics:read");
  return (await access.loadSquadSnapshot(context, scope)).squad;
}

export async function authorizeProjectGmAccess(
  accessToken: string | undefined,
  options: ServerApplicationOptions,
) {
  if (!accessToken) throw new AuthenticationRequiredError();
  const access = options.accessBoundary ?? new SupabaseUserAccessAdapter(accessToken);
  const identity = await access.verifyAccessToken(accessToken);
  if (!identity) throw new AuthenticationRequiredError();

  const workspaces = await (options.workspaceRepository ?? new ClubWorkspacesDatabaseAdapter(accessToken)).listAuthorizedWorkspaces(identity.userId);
  const workspace = selectClubWorkspace(workspaces, options.selectedWorkspace ?? (options.clubId && options.seasonId ? `${options.clubId}:${options.seasonId}` : undefined));
  const { clubId, seasonId } = workspace;
  if(options.renderedWorkspace!==undefined)requireRenderedScope(workspace,options.renderedWorkspace);
  const context = await access.readAuthorizationContext(identity, clubId);
  if (!context) throw new AuthorizationDeniedError();
  return { access, context, scope: { clubId, seasonId }, workspace, workspaces };
}

export async function listClubWorkspaces(accessToken: string | undefined, options: ServerApplicationOptions = {}) {
  if(!accessToken)throw new AuthenticationRequiredError();
  const access=options.accessBoundary??new SupabaseUserAccessAdapter(accessToken);
  const identity=await access.verifyAccessToken(accessToken);
  if(!identity)throw new AuthenticationRequiredError();
  return (options.workspaceRepository??new ClubWorkspacesDatabaseAdapter(accessToken)).listAuthorizedWorkspaces(identity.userId);
}

export async function loadProjectGmApplication(
  accessToken: string | undefined,
  options: ServerApplicationOptions = {},
) {
  const { access, context, scope, workspace, workspaces } = await authorizeProjectGmAccess(accessToken, options);
  requireClubAction(context, scope.clubId, SQUAD_READ_ACTION);
  requireClubAction(context, scope.clubId, FIXTURES_READ_ACTION);
  requireClubAction(context, scope.clubId, SQUAD_DEPTH_READ_ACTION);

  const adapterName = options.adapterName ?? (process.env.PROJECT_GM_DATA_ADAPTER as ProjectGmDataAdapterName | undefined) ?? "database";
  let queries: ProjectGmQueryService;
  if (adapterName === "static") {
    if (scope.clubId !== 'CLB_POLICE_TERO' || scope.seasonId !== 'SEA_2026_27') throw new AuthorizationDeniedError();
    queries = new ProjectGmQueryService(new StaticDataAdapter());
  }
  else if (adapterName === "database") queries = await new AuthorizedSquadService(access).loadQueries(context, scope);
  else throw new Error(`Unsupported PROJECT_GM_DATA_ADAPTER: ${adapterName}`);

  return {
    workspace, workspaces,
    queries,
    canWriteSquadDepth: context.grantedActions.includes(SQUAD_DEPTH_WRITE_ACTION),
    canReadTraining: context.grantedActions.includes('training:read') || context.grantedActions.includes('football_operations:read'),
  };
}

export async function loadProjectGmQueries(
  accessToken: string | undefined,
  options: ServerApplicationOptions = {},
) {
  return (await loadProjectGmApplication(accessToken, options)).queries;
}

export async function saveSquadDepthPosition(
  accessToken: string | undefined,
  command: SaveSquadDepthPositionCommand,
  options: ServerApplicationOptions = {},
) {
  const { access, context, scope } = await authorizeProjectGmAccess(accessToken, options);
  requireClubAction(context, scope.clubId, SQUAD_DEPTH_WRITE_ACTION);
  requireRenderedScope(scope,options.renderedWorkspace??null);
  const adapterName = options.adapterName ?? (process.env.PROJECT_GM_DATA_ADAPTER as ProjectGmDataAdapterName | undefined) ?? "database";
  if (adapterName !== "database") throw new Error("Squad Depth writes require the canonical database adapter.");
  return new SquadDepthService(access).savePositionOrder(context, scope, command);
}
