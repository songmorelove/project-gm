import {
  AuthorizationDeniedError,
  FIXTURES_READ_ACTION,
  requireClubAction,
  SQUAD_DEPTH_READ_ACTION,
  SQUAD_READ_ACTION,
  type AuthorizationContext,
  type ClubSeasonScope,
} from "./authorization";
import type {
  AuthorizedFixtureRepository,
  AuthorizedSquadDepthRepository,
  AuthorizedSquadRepository,
} from "./authorization-ports";
import { DatabaseDataAdapter } from "./adapters/database-data-adapter.server";
import { ProjectGmQueryService } from "./query-service";

type AuthorizedReadRepository = AuthorizedSquadRepository & AuthorizedFixtureRepository & AuthorizedSquadDepthRepository;

export class AuthorizedSquadService {
  constructor(private readonly repository: AuthorizedReadRepository) {}

  async loadQueries(context: AuthorizationContext | null, scope: ClubSeasonScope) {
    if (!context) throw new AuthorizationDeniedError();
    requireClubAction(context, scope.clubId, SQUAD_READ_ACTION);
    requireClubAction(context, scope.clubId, FIXTURES_READ_ACTION);
    requireClubAction(context, scope.clubId, SQUAD_DEPTH_READ_ACTION);
    const [snapshot, fixtureSnapshot, squadDepthSnapshot] = await Promise.all([
      this.repository.loadSquadSnapshot(context, scope),
      this.repository.loadFixtureSnapshot(context, scope),
      this.repository.loadSquadDepthSnapshot(context, scope),
    ]);
    return new ProjectGmQueryService(new DatabaseDataAdapter(snapshot, fixtureSnapshot, squadDepthSnapshot));
  }
}
