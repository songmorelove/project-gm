export const SQUAD_READ_ACTION = "squad:read" as const;
export const FIXTURES_READ_ACTION = "fixtures:read" as const;
export const SQUAD_DEPTH_READ_ACTION = "squad_depth:read" as const;
export const SQUAD_DEPTH_WRITE_ACTION = "squad_depth:write" as const;

export type GrantedAction =
  | "training:read" | "training:write" | "football_operations:read" | "football_operations:write"
  | "scouting:read" | "scouting:write" | "recruitment:read" | "recruitment:write"
  | "opponent_intelligence:read"
  | "opponent_intelligence:write"
  | "match_plan:read"
  | "match_plan:write"
  | "tactics:read"
  | "tactics:write"
  | typeof SQUAD_READ_ACTION
  | typeof FIXTURES_READ_ACTION
  | typeof SQUAD_DEPTH_READ_ACTION
  | typeof SQUAD_DEPTH_WRITE_ACTION;

export type AuthenticatedIdentity = {
  userId: string;
  authenticationTime: string;
  sessionId: string | null;
};

export type AuthorizationContext = {
  userId: string;
  activeClubId: string;
  clubMembershipIds: readonly string[];
  roleAssignments: readonly string[];
  grantedActions: readonly GrantedAction[];
  authenticationTime: string;
  sessionId: string | null;
};

export type ClubSeasonScope = {
  clubId: string;
  seasonId: string;
};

export class AuthenticationRequiredError extends Error {
  constructor() {
    super("Authentication is required.");
    this.name = "AuthenticationRequiredError";
  }
}

export class AuthorizationDeniedError extends Error {
  constructor() {
    super("Access to this club is denied.");
    this.name = "AuthorizationDeniedError";
  }
}

export function requireClubAction(
  context: AuthorizationContext,
  clubId: string,
  action: GrantedAction,
) {
  if (context.activeClubId !== clubId || !context.grantedActions.includes(action)) {
    throw new AuthorizationDeniedError();
  }
}
