import { fixtureSource, fixtures } from "@/app/fixture-data";
import {
  AuthorizationDeniedError,
  requireClubAction,
  SQUAD_READ_ACTION,
  type AuthorizationContext,
  type ClubSeasonScope,
} from "./authorization";
import type { AuthorizedSquadRepository } from "./authorization-ports";
import { DatabaseDataAdapter } from "./adapters/database-data-adapter.server";
import { ProjectGmQueryService } from "./query-service";

export class AuthorizedSquadService {
  constructor(private readonly repository: AuthorizedSquadRepository) {}

  async loadQueries(context: AuthorizationContext | null, scope: ClubSeasonScope) {
    if (!context) throw new AuthorizationDeniedError();
    requireClubAction(context, scope.clubId, SQUAD_READ_ACTION);
    const snapshot = await this.repository.loadSquadSnapshot(context, scope);
    return new ProjectGmQueryService(new DatabaseDataAdapter(snapshot, fixtures, fixtureSource));
  }
}
