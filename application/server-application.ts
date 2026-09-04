import { StaticDataAdapter } from "./adapters/static-data-adapter";
import { SupabaseUserAccessAdapter } from "./adapters/supabase-user-access.server";
import { AuthorizedSquadService } from "./authorized-squad-service";
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  requireClubAction,
  SQUAD_READ_ACTION,
} from "./authorization";
import type {
  AuthorizationRepository,
  AuthorizedFixtureRepository,
  AuthorizedSquadRepository,
  IdentityPort,
} from "./authorization-ports";
import { ProjectGmQueryService } from "./query-service";

export type ProjectGmDataAdapterName = "static" | "database";

export type UserAccessBoundary =
  & IdentityPort
  & AuthorizationRepository
  & AuthorizedFixtureRepository
  & AuthorizedSquadRepository;

type ServerApplicationOptions = {
  accessBoundary?: UserAccessBoundary;
  adapterName?: ProjectGmDataAdapterName;
  clubId?: string;
  seasonId?: string;
};

export async function loadProjectGmQueries(
  accessToken: string | undefined,
  options: ServerApplicationOptions = {},
) {
  if (!accessToken) throw new AuthenticationRequiredError();
  const access = options.accessBoundary ?? new SupabaseUserAccessAdapter(accessToken);
  const identity = await access.verifyAccessToken(accessToken);
  if (!identity) throw new AuthenticationRequiredError();

  const clubId = options.clubId ?? process.env.PROJECT_GM_CLUB_ID ?? "CLB_POLICE_TERO";
  const seasonId = options.seasonId ?? process.env.PROJECT_GM_SEASON_ID ?? "SEA_2026_27";
  const context = await access.readAuthorizationContext(identity, clubId);
  if (!context) throw new AuthorizationDeniedError();
  requireClubAction(context, clubId, SQUAD_READ_ACTION);

  const adapterName = options.adapterName ?? (process.env.PROJECT_GM_DATA_ADAPTER as ProjectGmDataAdapterName | undefined) ?? "database";
  if (adapterName === "static") return new ProjectGmQueryService(new StaticDataAdapter());
  if (adapterName !== "database") throw new Error(`Unsupported PROJECT_GM_DATA_ADAPTER: ${adapterName}`);

  return new AuthorizedSquadService(access).loadQueries(context, { clubId, seasonId });
}
