import {
  AuthorizationDeniedError,
  FIXTURES_READ_ACTION,
  requireClubAction,
  SQUAD_READ_ACTION,
  type AuthorizationContext,
  type ClubSeasonScope,
} from "./authorization";
import type {
  AuthorizedFixtureRepository,
  AuthorizedSquadRepository,
} from "./authorization-ports";
import { DatabaseDataAdapter } from "./adapters/database-data-adapter.server";
import { ProjectGmQueryService } from "./query-service";

type AuthorizedReadRepository = AuthorizedSquadRepository & AuthorizedFixtureRepository;

export class AuthorizedSquadService {
  constructor(private readonly repository: AuthorizedReadRepository) {}

  async loadQueries(context: AuthorizationContext | null, scope: ClubSeasonScope) {
    if (!context) throw new AuthorizationDeniedError();
    requireClubAction(context, scope.clubId, SQUAD_READ_ACTION);
    requireClubAction(context, scope.clubId, FIXTURES_READ_ACTION);
    const [snapshot, fixtureSnapshot] = await Promise.all([
      this.repository.loadSquadSnapshot(context, scope),
      this.repository.loadFixtureSnapshot(context, scope),
    ]);
    return new ProjectGmQueryService(new DatabaseDataAdapter(snapshot, fixtureSnapshot));
  }
}
