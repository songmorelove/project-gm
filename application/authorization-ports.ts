import type {
  AuthenticatedIdentity,
  AuthorizationContext,
  ClubSeasonScope,
} from "./authorization";
import type { DatabaseSnapshot } from "./adapters/database-data-adapter.server";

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
