import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
const root = fileURLToPath(new URL("..", import.meta.url));
const vite = await createServer({ configFile: false, appType: "custom", root, resolve: { alias: { "@": root } }, server: { hmr: false, middlewareMode: true } });
after(() => vite.close());
const domain = await vite.ssrLoadModule("/application/master-tactics.ts");
const { MasterTacticsService } = await vite.ssrLoadModule("/application/master-tactics-service.ts");
const { formations, tacticalPhases } = await vite.ssrLoadModule("/application/tactic-shapes.ts");
const scope = { clubId: "CLB_POLICE_TERO", seasonId: "SEA_2026_27" };
const context = { userId: "synthetic", activeClubId: scope.clubId, clubMembershipIds: ["member"], grantedActions: ["squad:read", "tactics:read", "tactics:write"], roleAssignments: ["tactics_editor"], sessionId: null, authenticationTime: "2026-09-05T00:00:00Z" };
const member = { ...scope, playerId: "PLY_000001", active: true };
function command() {
  const tactic = domain.emptyTactic();
  tactic.name = "Synthetic DEV tactic";
  tactic.xiPlayerIds = ["PLY_000001"];
  for (const { id } of tacticalPhases) tactic.placements[id].gk = "PLY_000001";
  return { id: null, expectedRevision: null, isActive: true, isDefault: false, tactic };
}
function stored(c, revision = 1) { return { ...c.tactic, ...scope, id: "TAC_00000000-0000-0000-0000-000000000001", isActive: c.isActive, isDefault: c.isDefault, revision, dataCategory: "InternalData", createdBy: "synthetic", updatedBy: "synthetic", createdAt: "2026-09-05T00:00:00Z", lastEdited: "2026-09-05T00:00:00Z", boards: domain.boardsForTactic(c.tactic) }; }
test("ENG-010 new tactic has no invented XI and stable identity/revision rules", () => {
  assert.deepEqual(domain.emptyTactic().xiPlayerIds, []);
  assert.equal(domain.emptyTactic().name, "Untitled Master Tactic");
  assert.equal(domain.validateMasterTactic(command()).id, null);
  assert.throws(() => domain.validateMasterTactic({ ...command(), id: "other-club" }));
  assert.throws(() => domain.validateMasterTactic({ ...command(), expectedRevision: 1 }));
  assert.doesNotThrow(() => domain.validateMasterTactic({ ...command(), id: stored(command()).id, expectedRevision: 1 }));
});
test("ENG-010 default requires active and no implicit default is seeded", () => {
  assert.equal(command().isDefault, false);
  assert.throws(() => domain.validateMasterTactic({ ...command(), isActive: false, isDefault: true }));
});
test("ENG-010 five phase formations preserve slot assignments and board geometry", () => {
  const c = command();
  c.tactic.phaseFormations["in-possession"] = "3-5-2";
  c.tactic.placements["in-possession"] = Object.fromEntries(formations["3-5-2"].map(s => [s.id, s.id === "gk" ? "PLY_000001" : null]));
  const validated = domain.validateMasterTactic(c);
  const boards = domain.boardsForTactic(validated.tactic);
  assert.equal(Object.keys(boards).length, 5);
  assert.deepEqual(Object.values(domain.phaseCodes), ["BASE","IN_POSSESSION","OUT_OF_POSSESSION","POSSESSION_WON","POSSESSION_LOST"]);
  for (const { id } of tacticalPhases) {
    assert.equal(boards[id].frames.length, 1);
    assert.equal(boards[id].frames[0].objects.length, 11);
    assert.equal(boards[id].frames[0].objects.find(o => o.slotId === "gk").playerId, "PLY_000001");
    assert.ok(boards[id].frames[0].objects.every(o => o.x >= 0 && o.x <= 100 && o.y >= 0 && o.y <= 100));
  }
});
test("ENG-010 duplicate slots, duplicate players, XI/bench overlaps and incomplete phases rejected", () => {
  for (const mutate of [
    c => { c.tactic.placements.formation.lb = "PLY_000001"; },
    c => { c.tactic.placements.formation.bogus = null; },
    c => { delete c.tactic.placements.formation.gk; },
    c => { c.tactic.benchPlayerIds.push("PLY_000001"); },
    c => { c.tactic.placements["possession-lost"].gk = null; },
    c => { c.tactic.phaseFormations.formation = "9-9-9"; },
  ]) { const c = command(); mutate(c); assert.throws(() => domain.validateMasterTactic(c)); }
});
test("ENG-010 active membership is club-season scoped without using canonical position eligibility", () => {
  const c = command();
  assert.doesNotThrow(() => domain.validateTacticMembers(c, scope.clubId, scope.seasonId, [member]));
  for (const changed of [{ active: false }, { clubId: "OTHER" }, { seasonId: "OTHER" }, { playerId: "PLY_999999" }]) {
    assert.throws(() => domain.validateTacticMembers(c, scope.clubId, scope.seasonId, [{ ...member, ...changed }]));
  }
});
test("ENG-010 reader reads and cannot write; cross-club and no-permission fail before access", async () => {
  const calls = [];
  const service = new MasterTacticsService({
    async readMasterTactics() { calls.push("read"); return []; },
    async readActiveTacticMembers() { calls.push("members"); return [member]; },
    async saveMasterTactic() { calls.push("save"); return stored(command()); },
  });
  const reader = { ...context, grantedActions: ["squad:read","tactics:read"] };
  assert.deepEqual(await service.read(reader, scope), []);
  calls.length = 0;
  await assert.rejects(service.save(reader, scope, command()));
  await assert.rejects(async () => service.read({ ...context, activeClubId: "OTHER" }, scope));
  await assert.rejects(async () => service.read({ ...context, grantedActions: [] }, scope));
  assert.deepEqual(calls, []);
});
test("ENG-010 editor saves then a new service reloads exact phases, formation, bench and boards", async () => {
  let saved = [];
  const facts = structuredClone(member);
  const repo = {
    async readMasterTactics() { return structuredClone(saved); },
    async readActiveTacticMembers() { return [member]; },
    async saveMasterTactic(_ctx, _scope, c) { const row = stored(c, (saved[0]?.revision ?? 0) + 1); saved = [row]; return structuredClone(row); },
  };
  const c = command();
  const first = await new MasterTacticsService(repo).save(context, scope, c);
  assert.deepEqual(await new MasterTacticsService(repo).read(context, scope), [first]);
  const changed = { ...c, id: first.id, expectedRevision: first.revision, tactic: { ...c.tactic, name: "Changed synthetic draft" } };
  const second = await new MasterTacticsService(repo).save(context, scope, changed);
  assert.equal(second.revision, 2);
  assert.equal((await new MasterTacticsService(repo).read(context, scope))[0].name, changed.tactic.name);
  assert.deepEqual(member, facts);
});
test("ENG-010 application rejects anonymous and missing membership before tactics repository", async () => {
  const { masterTacticsApplication } = await vite.ssrLoadModule("/application/server-application.ts");
  await assert.rejects(masterTacticsApplication(undefined));
  await assert.rejects(masterTacticsApplication("synthetic", { accessBoundary: { async verifyAccessToken() { return { userId: "synthetic" }; }, async readAuthorizationContext() { return null; } } }));
});
test("ENG-010 ordinary adapter uses user JWT and handles conflict without leaking provider body", async () => {
  const { MasterTacticsDatabaseAdapter } = await vite.ssrLoadModule("/application/adapters/master-tactics.server.ts");
  const previous = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (url.includes("/rpc/")) return new Response("sensitive provider detail", { status: 409 });
    return Response.json([{ payload: stored(command()) }]);
  };
  try {
    const adapter = new MasterTacticsDatabaseAdapter("user-jwt", "https://synthetic.invalid", "public-key");
    const rows = await adapter.readMasterTactics(context, scope);
    assert.equal(rows.length, 1);
    assert.equal(calls[0].options.headers.apikey, "public-key");
    assert.equal(calls[0].options.headers.Authorization, "Bearer user-jwt");
    assert.equal(calls[0].options.cache, "no-store");
    assert.match(calls[0].url, /club_id=eq.CLB_POLICE_TERO.*season_id=eq.SEA_2026_27/);
    await assert.rejects(adapter.saveMasterTactic(context, scope, command()), domain.TacticConflictError);
  } finally { globalThis.fetch = previous; }
});
test("ENG-010 SQL protects all tables, atomic revisions/default, canonical facts and seeds zero tactics", async () => {
  const sql = await readFile(new URL("../supabase/migrations/202609050002_eng010_master_tactics.sql", import.meta.url), "utf8");
  const tables = [...sql.matchAll(/create table public\.(\w+)/g)].map(m => m[1]);
  assert.equal(tables.length, 7);
  for (const table of tables) assert.ok(sql.includes("alter table public." + table + " enable row level security"));
  assert.match(sql, /security_invoker=true/);
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /expectedRevision/);
  assert.match(sql, /where is_default/);
  assert.match(sql, /auth.uid\(\) is null/);
  assert.doesNotMatch(sql, /grant (insert|update|delete)[^;]+to authenticated/);
  assert.doesNotMatch(sql, /(?:update|delete from|insert into) public\.project_gm_(players|player_positions|squad_memberships|matches|squad_depth)/);
  const seed = sql.split("create or replace function")[0];
  assert.doesNotMatch(seed, /insert into public\.project_gm_tactics\(/);
  assert.doesNotMatch(seed, /ROLE_SQUAD_READER_V1/);
});
test("ENG-010 browser no longer reads or writes localStorage football state and retains cancel", async () => {
  const ui = await readFile(new URL("../app/tactics.tsx", import.meta.url), "utf8");
  const route = await readFile(new URL("../app/api/tactics/route.ts", import.meta.url), "utf8");
  assert.doesNotMatch(ui, /localStorage|SUPABASE|service_role|project_gm_/);
  assert.match(ui, /Cancel changes/);
  assert.match(ui, /Select tactic/);
  assert.match(ui, /New tactic/);
  assert.match(ui, /\/api\/tactics/);
  assert.match(route, /loginOriginStatus\(request\)/);
  const origin = await readFile(new URL('../application/login-origin.server.ts',import.meta.url),'utf8');
  assert.match(origin,/request.headers.get\('origin'\) === configured/);
  assert.match(route, /no-store/);
});
