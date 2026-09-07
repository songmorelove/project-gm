import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const rootUrl = new URL("..", import.meta.url);
const root = fileURLToPath(rootUrl);
const read = (path) => readFile(new URL(path, rootUrl), "utf8");
const vite = await createServer({
  appType: "custom",
  configFile: false,
  root,
  resolve: { alias: { "@": root } },
  server: { hmr: false, middlewareMode: true },
});

after(async () => vite.close());

const identity = {
  userId: "00000000-0000-4000-8000-000000000001",
  authenticationTime: "2026-09-04T00:00:00.000Z",
  sessionId: "synthetic-session-a",
};

const authorizedContext = {
  userId: identity.userId,
  activeClubId: "CLB_POLICE_TERO",
  clubMembershipIds: ["MEM_ENG007_A_POLICE_TERO"],
  roleAssignments: ["squad_reader"],
  grantedActions: ["squad:read", "fixtures:read", "squad_depth:read"],
  authenticationTime: identity.authenticationTime,
  sessionId: identity.sessionId,
};

// Explicit historical parity workspace; production never defaults to this club.
const workspaceRepository = { async listAuthorizedWorkspaces() { return [{
  clubId: 'CLB_POLICE_TERO', seasonId: 'SEA_2026_27', clubName: 'Police Tero',
  seasonLabel: '2026/27', badgeUrl: null, membershipIds: ['MEM_ENG007_A_POLICE_TERO'],
}]; } };

async function fixtureBoundary(context = authorizedContext) {
  const [{ squad, squadSeason }, { competition, fixtureSource, matches }, { buildStaticSquadDepth }] = await Promise.all([
    vite.ssrLoadModule("/app/squad-data.ts"),
    vite.ssrLoadModule("/app/fixture-data.ts"),
    vite.ssrLoadModule("/application/adapters/static-data-adapter.ts"),
  ]);
  const calls = [];
  return {
    calls,
    boundary: {
      async verifyAccessToken(token) {
        calls.push(["identity", token]);
        return token === "valid-user-token" ? identity : null;
      },
      async readAuthorizationContext(receivedIdentity, clubId) {
        calls.push(["authorization", receivedIdentity.userId, clubId]);
        return context;
      },
      async loadSquadSnapshot(receivedContext, scope) {
        calls.push(["squad", receivedContext.userId, scope.clubId, scope.seasonId]);
        return { squad, squadSeason };
      },
      async loadFixtureSnapshot(receivedContext, scope) {
        calls.push(["fixtures", receivedContext.userId, scope.clubId, scope.seasonId]);
        return { matches, fixtureSource, competitions: [competition] };
      },
      async loadSquadDepthSnapshot(receivedContext, scope) {
        calls.push(["depth", receivedContext.userId, scope.clubId, scope.seasonId]);
        return { depth: buildStaticSquadDepth() };
      },
      async saveSquadDepthPosition() { throw new Error("unexpected write"); },
    },
  };
}

test("authorized Police Tero member reads the 30-player Squad and Player Profile contract", async () => {
  const { loadProjectGmQueries } = await vite.ssrLoadModule("/application/server-application.ts");
  const { boundary, calls } = await fixtureBoundary();
  const queries = await loadProjectGmQueries("valid-user-token", {
    accessBoundary: boundary,
    workspaceRepository,
    adapterName: "database",
  });
  assert.equal(queries.getSquad().length, 30);
  assert.equal(queries.getPlayer("PLY_000001")?.name, "Anipong Kijkam");
  assert.ok(calls.some((call) => call.join(":") === `squad:${identity.userId}:CLB_POLICE_TERO:SEA_2026_27`));
  assert.ok(calls.some((call) => call.join(":") === `fixtures:${identity.userId}:CLB_POLICE_TERO:SEA_2026_27`));
  assert.equal(queries.getFixtures().length, 17);
});

test("authenticated user without a Police Tero membership is denied before repository access", async () => {
  const { loadProjectGmQueries } = await vite.ssrLoadModule("/application/server-application.ts");
  const { AuthorizationDeniedError } = await vite.ssrLoadModule("/application/authorization.ts");
  const { boundary, calls } = await fixtureBoundary(null);
  await assert.rejects(
    loadProjectGmQueries("valid-user-token", { accessBoundary: boundary, workspaceRepository, adapterName: "database" }),
    AuthorizationDeniedError,
  );
  assert.equal(calls.some(([kind]) => kind === "squad" || kind === "fixtures"), false);
});

test("cross-club authorization context cannot read Police Tero data", async () => {
  const { loadProjectGmQueries } = await vite.ssrLoadModule("/application/server-application.ts");
  const { AuthorizationDeniedError } = await vite.ssrLoadModule("/application/authorization.ts");
  const { boundary, calls } = await fixtureBoundary({
    ...authorizedContext,
    activeClubId: "CLB_OTHER",
  });
  await assert.rejects(
    loadProjectGmQueries("valid-user-token", { accessBoundary: boundary, workspaceRepository, adapterName: "database" }),
    AuthorizationDeniedError,
  );
  assert.equal(calls.some(([kind]) => kind === "squad" || kind === "fixtures"), false);
});

test("anonymous and invalid sessions fail closed before membership or Squad access", async () => {
  const { loadProjectGmQueries } = await vite.ssrLoadModule("/application/server-application.ts");
  const { AuthenticationRequiredError } = await vite.ssrLoadModule("/application/authorization.ts");
  const { boundary, calls } = await fixtureBoundary();
  await assert.rejects(
    loadProjectGmQueries(undefined, { accessBoundary: boundary }),
    AuthenticationRequiredError,
  );
  await assert.rejects(
    loadProjectGmQueries("invalid-user-token", { accessBoundary: boundary }),
    AuthenticationRequiredError,
  );
  assert.equal(calls.some(([kind]) => kind === "authorization" || kind === "squad" || kind === "fixtures"), false);
});

test("static parity reference remains behind the same server authorization boundary", async () => {
  const { loadProjectGmQueries } = await vite.ssrLoadModule("/application/server-application.ts");
  const { boundary, calls } = await fixtureBoundary();
  const queries = await loadProjectGmQueries("valid-user-token", {
    accessBoundary: boundary,
    workspaceRepository,
    adapterName: "static",
  });
  assert.equal(queries.getSquad().length, 30);
  assert.equal(calls.some(([kind]) => kind === "squad"), false);
  assert.equal(calls.some(([kind]) => kind === "fixtures"), false);
  assert.equal(calls.some(([kind]) => kind === "authorization"), true);
});

test("ordinary database requests use a publishable key and the verified user token", async () => {
  const { authenticatedProviderHeaders } = await vite.ssrLoadModule(
    "/application/adapters/database-data-adapter.server.ts",
  );
  const headers = authenticatedProviderHeaders("synthetic-publishable-key", "synthetic-user-jwt");
  assert.deepEqual(headers, {
    apikey: "synthetic-publishable-key",
    Authorization: "Bearer synthetic-user-jwt",
  });
  assert.equal(JSON.stringify(headers).includes("SUPABASE_SECRET_KEY"), false);
});

test("Supabase boundary derives club authorization only from the verified user and RLS view", async () => {
  const previous = {
    url: process.env.SUPABASE_URL,
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY,
    fetch: globalThis.fetch,
  };
  process.env.SUPABASE_URL = "https://synthetic-project.supabase.co";
  process.env.SUPABASE_PUBLISHABLE_KEY = "synthetic-publishable-key";
  const payload = Buffer.from(JSON.stringify({ iat: 1788451200, session_id: "synthetic-session-a" })).toString("base64url");
  const token = `header.${payload}.signature`;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), headers: options.headers });
    if (String(url).endsWith("/auth/v1/user")) {
      return Response.json({ id: identity.userId });
    }
    return Response.json([
      {
        auth_user_id: identity.userId,
        user_active: true,
        membership_id: "MEM_ENG007_A_POLICE_TERO",
        club_id: "CLB_POLICE_TERO",
        membership_status: "active",
        role_code: "squad_reader",
        permission_code: "squad:read",
      },
      {
        auth_user_id: identity.userId,
        user_active: true,
        membership_id: "MEM_ENG007_A_POLICE_TERO",
        club_id: "CLB_POLICE_TERO",
        membership_status: "active",
        role_code: "squad_reader",
        permission_code: "fixtures:read",
      },
      {
        auth_user_id: identity.userId,
        user_active: true,
        membership_id: "MEM_ENG007_A_POLICE_TERO",
        club_id: "CLB_POLICE_TERO",
        membership_status: "active",
        role_code: "squad_reader",
        permission_code: "squad_depth:read",
      },
    ]);
  };
  try {
    const { SupabaseUserAccessAdapter } = await vite.ssrLoadModule(
      "/application/adapters/supabase-user-access.server.ts",
    );
    const adapter = new SupabaseUserAccessAdapter(token);
    const verified = await adapter.verifyAccessToken(token);
    const context = await adapter.readAuthorizationContext(verified, "CLB_POLICE_TERO");
    assert.equal(verified.userId, identity.userId);
    assert.deepEqual(context.grantedActions, ["squad:read", "fixtures:read", "squad_depth:read"]);
    assert.deepEqual(context.clubMembershipIds, ["MEM_ENG007_A_POLICE_TERO"]);
    assert.ok(requests.every(({ headers }) => headers.apikey === "synthetic-publishable-key"));
    assert.ok(requests.every(({ headers }) => headers.Authorization === `Bearer ${token}`));
  } finally {
    globalThis.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previous.url;
    if (previous.publishableKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
    else process.env.SUPABASE_PUBLISHABLE_KEY = previous.publishableKey;
  }
});

test("ENG-007 migration defines normalized membership, action, and RLS enforcement", async () => {
  const sql = await read("supabase/migrations/202609040004_eng007_club_authorization.sql");
  for (const table of [
    "project_gm_users",
    "project_gm_roles",
    "project_gm_permissions",
    "project_gm_role_permissions",
    "project_gm_club_memberships",
    "project_gm_role_assignments",
  ]) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
  }
  assert.match(sql, /references auth\.users\(id\)/);
  assert.match(sql, /project_gm_has_club_permission/);
  assert.match(sql, /with \(security_invoker = true\)/);
  assert.match(sql, /'squad:read'/);
  assert.match(sql, /to authenticated/);
  assert.doesNotMatch(sql, /grant select[\s\S]+to anon/);
  assert.doesNotMatch(sql, /eng005_validation_runs/);
});

test("session parsing and client source do not expose provider or authorization internals", async () => {
  const { readBearerAccessToken } = await vite.ssrLoadModule("/application/session.ts");
  assert.equal(readBearerAccessToken("Bearer synthetic-user-jwt"), "synthetic-user-jwt");
  assert.equal(readBearerAccessToken("Basic synthetic"), null);
  assert.equal(readBearerAccessToken("Bearer token with spaces"), null);
  const client = await read("app/project-gm-client.tsx");
  assert.doesNotMatch(client, /SUPABASE|project_gm_|squad:read|access_token|service_role/);
});
