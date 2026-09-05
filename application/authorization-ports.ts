import type {
  AuthenticatedIdentity,
  AuthorizationContext,
  ClubSeasonScope,
} from "./authorization";
import type {
  DatabaseSnapshot,
  FixtureDatabaseSnapshot,
  SquadDepthDatabaseSnapshot,
} from "./adapters/database-data-adapter.server";
import type { SaveSquadDepthPositionCommand, SquadDepth } from "./contracts";

export interface IdentityPort {
  verifyAccessToken(accessToken: string): Promise<AuthenticatedIdentity | null>;
}

export interface AuthorizationRepository {
  readAuthorizationContext(
    identity: AuthenticatedIdentity,
    activeClubId: string,
  ): Promise<AuthorizationContext | null>;
}

export interface AuthorizedSquadRepository {
  loadSquadSnapshot(
    context: AuthorizationContext,
    scope: ClubSeasonScope,
  ): Promise<DatabaseSnapshot>;
}

export interface AuthorizedFixtureRepository {
  loadFixtureSnapshot(
    context: AuthorizationContext,
    scope: ClubSeasonScope,
  ): Promise<FixtureDatabaseSnapshot>;
}

export interface AuthorizedSquadDepthRepository {
  loadSquadDepthSnapshot(
    context: AuthorizationContext,
    scope: ClubSeasonScope,
  ): Promise<SquadDepthDatabaseSnapshot>;
}

export interface SquadDepthCommandRepository {
  saveSquadDepthPosition(
    context: AuthorizationContext,
    scope: ClubSeasonScope,
    command: SaveSquadDepthPositionCommand,
  ): Promise<SquadDepth>;
}
