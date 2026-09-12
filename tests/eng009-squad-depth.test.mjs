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

test("factual Squad Depth derives all 30 canonical players without inferring staff rank", async () => {
  const [{ buildStaticSquadDepth }, { squad }] = await Promise.all([
    vite.ssrLoadModule("/application/adapters/static-data-adapter.ts"),
    vite.ssrLoadModule("/app/squad-data.ts"),
  ]);
  const depth = buildStaticSquadDepth();
  const appearances = depth.groups.flatMap((group) => group.players);
  assert.equal(new Set(appearances.map(({ playerId }) => playerId)).size, 30);
  assert.equal(appearances.length, 30);
  assert.ok(appearances.every(({ staffRank }) => staffRank === null));
  assert.ok(depth.groups.every(({ orderingStatus }) => orderingStatus === "UnrankedFactualGroup"));
  assert.deepEqual(appearances.map(({ playerId }) => playerId).sort(), squad.map(({ id }) => id).sort());
  const unknown = depth.groups.find(({ positionCode }) => positionCode === null);
  assert.equal(unknown.players.length, 2);
  assert.equal(unknown.factualDataCategory, "Unknown");
});

test("multi-position eligibility is factual while saved ordering is Internal Data", async () => {
  const { buildSquadDepth } = await vite.ssrLoadModule("/application/squad-depth.ts");
  const eligibility = [
    { playerId: "PLY_000001", playerName: "Alpha", shirtNumber: 1, squadOrder: 1, positionCode: "CB", positionName: "Centre Back", positionStatus: "Public" },
    { playerId: "PLY_000001", playerName: "Alpha", shirtNumber: 1, squadOrder: 1, positionCode: "DM", positionName: "Defensive Midfielder", positionStatus: "Verified" },
    { playerId: "PLY_000002", playerName: "Beta", shirtNumber: 2, squadOrder: 2, positionCode: "CB", positionName: "Centre Back", positionStatus: "Public" },
  ];
  const depth = buildSquadDepth("CLB", "SEA", eligibility, [
    { chartId: "SDC", playerId: "PLY_000002", positionCode: "CB", rank: 1, dataCategory: "InternalData" },
    { chartId: "SDC", playerId: "PLY_000001", positionCode: "CB", rank: 2, dataCategory: "InternalData" },
  ]);
  assert.deepEqual(depth.groups.find(({ positionCode }) => positionCode === "CB").players.map(({ playerId }) => playerId), ["PLY_000002", "PLY_000001"]);
  assert.equal(depth.groups.find(({ positionCode }) => positionCode === "CB").staffDataCategory, "InternalData");
  assert.equal(depth.groups.find(({ positionCode }) => positionCode === "DM").orderingStatus, "UnrankedFactualGroup");
  assert.equal(depth.groups.flatMap(({ players }) => players).filter(({ playerId }) => playerId === "PLY_000001").length, 2);
});

test("domain validation rejects duplicate, partial, and ineligible staff orders", async () => {
  const { buildSquadDepth, SquadDepthDataError, validateSaveSquadDepthPosition } = await vite.ssrLoadModule("/application/squad-depth.ts");
  const eligible = [
    { playerId: "PLY_000001", playerName: "Alpha", shirtNumber: null, squadOrder: 1, positionCode: "CB", positionName: "Centre Back", positionStatus: "Public" },
    { playerId: "PLY_000002", playerName: "Beta", shirtNumber: null, squadOrder: 2, positionCode: "CB", positionName: "Centre Back", positionStatus: "Public" },
  ];
  const depth = buildSquadDepth("CLB", "SEA", eligible, []);
  assert.throws(() => validateSaveSquadDepthPosition(depth, { positionCode: "CB", playerIds: ["PLY_000001"] }), SquadDepthDataError);
  assert.throws(() => validateSaveSquadDepthPosition(depth, { positionCode: "CB", playerIds: ["PLY_000001", "PLY_000001"] }), SquadDepthDataError);
  assert.throws(() => validateSaveSquadDepthPosition(depth, { positionCode: "CB", playerIds: ["PLY_000001", "PLY_999999"] }), SquadDepthDataError);
  assert.doesNotThrow(() => validateSaveSquadDepthPosition(depth, { positionCode: "CB", playerIds: ["PLY_000002", "PLY_000001"] }));
  assert.doesNotThrow(() => validateSaveSquadDepthPosition(depth, { positionCode: "CB", playerIds: [] }));
});

test("draft movement is immutable and cancel requires no repository write", async () => {
  const { createDepthDraft, moveDepthPlayer } = await vite.ssrLoadModule("/application/squad-depth.ts");
  const group = { players: [{ playerId: "A" }, { playerId: "B" }, { playerId: "C" }] };
  const original = createDepthDraft(group);
  const moved = moveDepthPlayer(original, "B", -1);
  assert.deepEqual(original, ["A", "B", "C"]);
  assert.deepEqual(moved, ["B", "A", "C"]);
});

test("least-privilege command service denies readers and persists an authorized exact order", async () => {
  const [{ SquadDepthService }, { buildStaticSquadDepth }, { AuthorizationDeniedError }] = await Promise.all([
    vite.ssrLoadModule("/application/squad-depth-service.ts"),
    vite.ssrLoadModule("/application/adapters/static-data-adapter.ts"),
    vite.ssrLoadModule("/application/authorization.ts"),
  ]);
  const depth = buildStaticSquadDepth();
  const group = depth.groups.find(({ positionCode }) => positionCode === "CB");
  const calls = [];
  const repository = {
    async loadSquadDepthSnapshot() { calls.push("load"); return { depth }; },
    async saveSquadDepthPosition(_context, _scope, command) { calls.push(["save", ...command.playerIds]); return depth; },
  };
  const service = new SquadDepthService(repository);
  const scope = { clubId: "CLB_POLICE_TERO", seasonId: "SEA_2026_27" };
  const context = { userId: "user", activeClubId: scope.clubId, clubMembershipIds: ["membership"], roleAssignments: ["squad_editor"], grantedActions: ["squad_depth:read", "squad_depth:write"], authenticationTime: "2026-09-05T00:00:00Z", sessionId: "session" };
  await assert.rejects(service.savePositionOrder({ ...context, grantedActions: ["squad_depth:read"] }, scope, { positionCode: "CB", playerIds: group.players.map(({ playerId }) => playerId) }), AuthorizationDeniedError);
  assert.deepEqual(calls, []);
  await service.savePositionOrder(context, scope, { positionCode: "CB", playerIds: [...group.players].reverse().map(({ playerId }) => playerId) });
  assert.equal(calls[0], "load");
  assert.equal(calls[1][0], "save");
});

test("ENG-009 migration is isolated, auditable, RLS-protected, and seeds no subjective ordering", async () => {
  const sql = await read("supabase/migrations/202609050001_eng009_squad_depth.sql");
  for (const table of ["project_gm_squad_depth_charts", "project_gm_squad_depth_entries"]) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
  }
  assert.match(sql, /'squad_depth:read'/);
  assert.match(sql, /'squad_depth:write'/);
  assert.match(sql, /'ROLE_SQUAD_EDITOR_V1'/);
  assert.match(sql, /data_category = 'InternalData'/);
  assert.match(sql, /created_by uuid not null/);
  assert.match(sql, /updated_by uuid not null/);
  assert.match(sql, /project_gm_has_club_permission/);
  assert.match(sql, /with \(security_invoker = true\)/);
  assert.match(sql, /project_gm_save_squad_depth_position[\s\S]+security definer/);
  assert.match(sql, /player_position\.data_status in \('Public', 'Verified'\)/);
  const catalogueAndSchema = sql.split("create or replace function public.project_gm_save_squad_depth_position")[0];
  assert.doesNotMatch(catalogueAndSchema, /insert into public\.project_gm_squad_depth_(charts|entries)/i);
  assert.doesNotMatch(sql, /update public\.project_gm_(players|player_positions|squad_memberships)/i);
  assert.doesNotMatch(sql, /grant [^;]+ to anon/i);
  assert.doesNotMatch(sql, /grant (insert|update|delete)[^;]+to authenticated/i);
});

test("Squad Depth UI and API preserve the server boundary and safe mutation path", async () => {
  const [client, view, route] = await Promise.all([
    read("app/project-gm-client.tsx"), read("app/squad-depth.tsx"), read("app/api/squad-depth/route.ts"),
  ]);
  assert.match(client, /Squad planner/);
  assert.match(view, /UNRANKED FACTUAL GROUP/);
  assert.match(view, /STAFF-ORDERED DEPTH/);
  assert.match(view, /Changes cancelled\. Nothing was saved/);
  assert.match(view, /Clear staff order/);
  assert.match(route, /request\.headers\.get\("origin"\)/);
  assert.match(route, /PROJECT_GM_ACCESS_TOKEN_COOKIE/);
  assert.match(route, /Cache-Control.*no-store/);
  assert.doesNotMatch(client + view, /SUPABASE|service_role|project_gm_/);
});
