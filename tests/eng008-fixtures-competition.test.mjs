import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const rootUrl = new URL("..", import.meta.url);
const root = fileURLToPath(rootUrl);
const read = (path) => readFile(new URL(path, rootUrl), "utf8");
const readJson = async (path) => JSON.parse(await read(path));
const vite = await createServer({
  appType: "custom",
  configFile: false,
  root,
  resolve: { alias: { "@": root } },
  server: { hmr: false, middlewareMode: true },
});

after(async () => vite.close());

test("approved fixtures map to stable canonical Match identities without enriching results", async () => {
  const { competition, fixtures, matches } = await vite.ssrLoadModule("/app/fixture-data.ts");
  assert.equal(fixtures.length, 17);
  assert.equal(matches.length, 17);
  assert.deepEqual(fixtures.map(({ id }) => id), Array.from({ length: 17 }, (_, index) => `md${String(index + 1).padStart(2, "0")}`));
  assert.deepEqual(matches.map(({ id }) => id), Array.from({ length: 17 }, (_, index) => `MCH_ENG008_${String(index + 1).padStart(3, "0")}`));
  assert.ok(matches.every(({ status, homeScore, awayScore }) => status === "Scheduled" && homeScore === null && awayScore === null));
  assert.ok(matches.every(({ fixture }, index) => fixture === fixtures[index]));
  assert.equal(competition.id, "CMP_ENG008_001");
  assert.equal(competition.seasonId, "CPS_ENG008_001");
  assert.equal(competition.clubNames.length, 18);
});

test("database row mappers preserve fixture ordering, nulls, relationships, source, and Competition context", async () => {
  const [{ competition, fixtureSource, matches }, mapper] = await Promise.all([
    vite.ssrLoadModule("/app/fixture-data.ts"),
    vite.ssrLoadModule("/application/adapters/database-data-adapter.server.ts"),
  ]);
  const rows = matches.map((match, index) => ({
    match_id: match.id,
    fixture_id: match.fixture.id,
    sort_order: index + 1,
    matchday: match.fixture.matchday,
    match_date: match.fixture.date,
    kickoff_time: match.fixture.time,
    opponent_name: match.fixture.opponent,
    home_away: match.fixture.homeAway,
    venue_name: match.fixture.venue,
    competition_name: match.fixture.competition,
    match_status: "SCHEDULED",
    home_club_name: match.homeClubName,
    away_club_name: match.awayClubName,
    home_score: null,
    away_score: null,
    source_name: fixtureSource.label,
    source_url: fixtureSource.url,
    source_verified_date: "2026-08-27",
  }));
  assert.deepEqual(rows.map(mapper.mapDatabaseMatchRow), matches);
  assert.deepEqual(mapper.mapDatabaseCompetitionRow({
    competition_id: competition.id,
    competition_name: competition.name,
    competition_season_id: competition.seasonId,
    season_label: competition.seasonLabel,
    club_names: competition.clubNames,
  }), competition);
});

test("ENG-008 schema defines the minimum canonical model and authenticated RLS only", async () => {
  const sql = await read("supabase/migrations/202609040005_eng008_fixtures_competition_schema.sql");
  for (const table of [
    "project_gm_competitions",
    "project_gm_competition_seasons",
    "project_gm_competition_participants",
    "project_gm_matches",
    "project_gm_fixture_import_runs",
  ]) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
  }
  assert.match(sql, /status in \('SCHEDULED', 'FINISHED', 'POSTPONED', 'CANCELLED'\)/);
  assert.match(sql, /legacy_fixture_id text not null unique/);
  assert.match(sql, /'fixtures:read'/);
  assert.match(sql, /with \(security_invoker = true\)/g);
  assert.match(sql, /to authenticated/);
  assert.doesNotMatch(sql, /grant select[\s\S]+to anon/);
  assert.doesNotMatch(sql, /eng005_validation_runs|auth\.users|storage\./);
});

test("ENG-008 seed is deterministic, lineage-complete, and rerunnable without duplicate Matches", async () => {
  const [{ competition, fixtureSource, matches }, manifest, sql] = await Promise.all([
    vite.ssrLoadModule("/app/fixture-data.ts"),
    readJson("supabase/seeds/eng008-fixtures-competition-v1.manifest.json"),
    read("supabase/migrations/202609040006_eng008_fixtures_competition_seed.sql"),
  ]);
  const hash = createHash("sha256").update(JSON.stringify({ fixtureSource, competition, matches })).digest("hex");
  assert.equal(manifest.contentSha256, hash);
  assert.equal(manifest.sourceFileGitBlob, "57314b22668df740ec012e500ea1d21084c6e229");
  assert.equal(manifest.matchCount, 17);
  assert.equal(manifest.participantCount, 18);
  const matchValues = /insert into public\.project_gm_matches[\s\S]+? values\r?\n([\s\S]+?)\r?\non conflict \(id\)/.exec(sql)?.[1];
  assert.ok(matchValues);
  assert.equal((matchValues.match(/MCH_ENG008_/g) ?? []).length, 17);
  assert.match(sql, /ENG-008 snapshot ID already exists with a different content hash/);
  assert.match(sql, /on conflict \(id\) do update set legacy_fixture_id/);
  assert.match(sql, /on conflict \(snapshot_id\) do update/);
  assert.match(sql, /'SRC_ENG008_001'.*'VerifiedFact'/s);
  assert.match(sql, /'2026-08-27'/);
});

test("database authorization requires fixtures:read before either canonical repository is used", async () => {
  const [{ AuthorizedSquadService }, { AuthorizationDeniedError }] = await Promise.all([
    vite.ssrLoadModule("/application/authorized-squad-service.ts"),
    vite.ssrLoadModule("/application/authorization.ts"),
  ]);
  const calls = [];
  const service = new AuthorizedSquadService({
    async loadSquadSnapshot() { calls.push("squad"); throw new Error("unexpected"); },
    async loadFixtureSnapshot() { calls.push("fixtures"); throw new Error("unexpected"); },
    async loadSquadDepthSnapshot() { calls.push("depth"); throw new Error("unexpected"); },
  });
  await assert.rejects(service.loadQueries({
    userId: "synthetic-user",
    activeClubId: "CLB_POLICE_TERO",
    clubMembershipIds: ["synthetic-membership"],
    roleAssignments: ["squad_reader"],
    grantedActions: ["squad:read"],
    authenticationTime: "2026-09-04T00:00:00.000Z",
    sessionId: "synthetic-session",
  }, { clubId: "CLB_POLICE_TERO", seasonId: "SEA_2026_27" }), AuthorizationDeniedError);
  assert.deepEqual(calls, []);
});

test("server fixture contracts remain loaded; current Matchday snapshot UI has no privileged DB access", async () => {
  const [page, client] = await Promise.all([read("app/squad-page.tsx"), read("app/project-gm-client.tsx")]);
  assert.match(page, /queries\.getFixtures\(\)/);
  assert.match(page, /queries\.getCompetitions\(/);
  // Matchday is the approved snapshot pilot, not yet the canonical live read
  // path. Do not claim the removed ScheduleView/CompetitionView are rendered.
  assert.match(client, /<MatchdayHub key=\{activeView\} mode=\{activeView\} clubName=\{clubName\}/);
  const hub = await read("app/matchday-hub.tsx");
  assert.match(hub, /matches-normalized\.json/);
  assert.doesNotMatch(hub, /project_gm_|SUPABASE|service_role|SECRET_KEY/);
  assert.doesNotMatch(client, /fixture-data|project_gm_|SUPABASE|service_role/);
});
