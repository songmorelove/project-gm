import {
  FIXTURES_READ_ACTION,
  SQUAD_READ_ACTION,
  type AuthenticatedIdentity,
  type AuthorizationContext,
  type ClubSeasonScope,
  type GrantedAction,
} from "../authorization";
import type {
  AuthorizationRepository,
  AuthorizedFixtureRepository,
  AuthorizedSquadRepository,
  IdentityPort,
} from "../authorization-ports";
import {
  authenticatedProviderHeaders,
  DatabaseDataError,
  loadDatabaseSnapshotWithHeaders,
  loadFixtureDatabaseSnapshotWithHeaders,
} from "./database-data-adapter.server";

type SupabaseUser = { id?: unknown };

type AuthorizationRow = {
  auth_user_id: string;
  user_active: boolean;
  membership_id: string;
  club_id: string;
  membership_status: string;
  role_code: string;
  permission_code: string;
};

function requiredEnvironment(name: "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY") {
  const value = process.env[name];
  if (!value) throw new DatabaseDataError(`${name} is required for authenticated database access.`);
  return value.replace(/\/$/, "");
}

function decodeVerifiedClaims(accessToken: string) {
  try {
    const payload = accessToken.split(".")[1];
    if (!payload) return {} as Record<string, unknown>;
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return {} as Record<string, unknown>;
  }
}

async function readResponseJson<T>(response: Response, errorMessage: string): Promise<T> {
  if (!response.ok) throw new DatabaseDataError(`${errorMessage} HTTP ${response.status}.`);
  return response.json() as Promise<T>;
}

export class SupabaseUserAccessAdapter
  implements IdentityPort, AuthorizationRepository, AuthorizedSquadRepository, AuthorizedFixtureRepository
{
  private readonly url = requiredEnvironment("SUPABASE_URL");
  private readonly publishableKey = requiredEnvironment("SUPABASE_PUBLISHABLE_KEY");

  constructor(private readonly accessToken: string) {}

  private headers() {
    return authenticatedProviderHeaders(this.publishableKey, this.accessToken);
  }

  async verifyAccessToken(accessToken: string): Promise<AuthenticatedIdentity | null> {
    if (accessToken !== this.accessToken || !accessToken) return null;
    let response: Response;
    try {
      response = await fetch(`${this.url}/auth/v1/user`, {
        cache: "no-store",
        headers: this.headers(),
      });
    } catch (error) {
      throw new DatabaseDataError("Authentication provider is unavailable.", { cause: error });
    }
    if (response.status === 401 || response.status === 403) return null;
    const user = await readResponseJson<SupabaseUser>(response, "Authentication verification failed with");
    if (typeof user.id !== "string") throw new DatabaseDataError("Authentication response has no valid user identity.");
    const claims = decodeVerifiedClaims(accessToken);
    const issuedAt = typeof claims.iat === "number" ? new Date(claims.iat * 1000) : new Date();
    return {
      userId: user.id,
      authenticationTime: issuedAt.toISOString(),
      sessionId: typeof claims.session_id === "string" ? claims.session_id : null,
    };
  }

  async readAuthorizationContext(
    identity: AuthenticatedIdentity,
    activeClubId: string,
  ): Promise<AuthorizationContext | null> {
    const encodedClub = encodeURIComponent(activeClubId);
    let response: Response;
    try {
      response = await fetch(
        `${this.url}/rest/v1/project_gm_my_authorization_v1?club_id=eq.${encodedClub}&order=membership_id.asc,role_code.asc,permission_code.asc`,
        { cache: "no-store", headers: this.headers() },
      );
    } catch (error) {
      throw new DatabaseDataError("Authorization database is unavailable.", { cause: error });
    }
    const rows = await readResponseJson<AuthorizationRow[]>(response, "Authorization lookup failed with");
    const validRows = rows.filter(
      (row) =>
        row.auth_user_id === identity.userId &&
        row.user_active &&
        row.membership_status === "active" &&
        row.club_id === activeClubId,
    );
    if (!validRows.length) return null;
    const actions = validRows
      .map((row) => row.permission_code)
      .filter((action): action is GrantedAction =>
        action === SQUAD_READ_ACTION || action === FIXTURES_READ_ACTION,
      );
    return {
      userId: identity.userId,
      activeClubId,
      clubMembershipIds: [...new Set(validRows.map((row) => row.membership_id))],
      roleAssignments: [...new Set(validRows.map((row) => row.role_code))],
      grantedActions: [...new Set(actions)],
      authenticationTime: identity.authenticationTime,
      sessionId: identity.sessionId,
    };
  }

  loadSquadSnapshot(context: AuthorizationContext, scope: ClubSeasonScope) {
    if (context.userId === "" || context.activeClubId !== scope.clubId) {
      throw new DatabaseDataError("Authorization context does not match the requested club scope.");
    }
    return loadDatabaseSnapshotWithHeaders(this.headers(), scope.clubId, scope.seasonId);
  }

  loadFixtureSnapshot(context: AuthorizationContext, scope: ClubSeasonScope) {
    if (context.userId === "" || context.activeClubId !== scope.clubId) {
      throw new DatabaseDataError("Authorization context does not match the requested club scope.");
    }
    return loadFixtureDatabaseSnapshotWithHeaders(this.headers(), scope.clubId, scope.seasonId);
  }
}
