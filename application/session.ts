export const PROJECT_GM_ACCESS_TOKEN_COOKIE = "project_gm_access_token";

export function readBearerAccessToken(authorizationHeader: string | null) {
  if (!authorizationHeader) return null;
  const match = /^Bearer ([^\s]+)$/.exec(authorizationHeader);
  return match?.[1] ?? null;
}
