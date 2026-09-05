import assert from "node:assert/strict";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const vite = await createServer({
  appType: "custom",
  configFile: false,
  root,
  resolve: { alias: { "@": root } },
  server: { hmr: false, middlewareMode: true },
});

after(async () => {
  await vite.close();
});

test("serves the approved squad and player snapshot through application queries", async () => {
  const { projectGmQueries } = await vite.ssrLoadModule("/application/static-application.ts");

  const squad = projectGmQueries.getSquad();
  assert.equal(squad.length, 30);
  assert.equal(projectGmQueries.getSquadSeason().label, "2026/27");
  assert.equal(projectGmQueries.getPlayer("PLY_000001")?.name, "Anipong Kijkam");
  assert.equal(projectGmQueries.getPlayer("missing-player"), null);
  assert.ok(squad.every((player) => player.id.startsWith("PLY_")));
});

test("serves the approved fixture snapshot and provenance through application queries", async () => {
  const { projectGmQueries } = await vite.ssrLoadModule("/application/static-application.ts");

  const fixtures = projectGmQueries.getFixtures();
  assert.equal(fixtures.length, 17);
  assert.equal(projectGmQueries.getFixture("md01")?.opponent, "Muang Loei United");
  assert.equal(projectGmQueries.getFixture("missing-fixture"), null);
  assert.equal(projectGmQueries.getFixtureSource().verifiedAt, "27 Aug 2026");
  assert.equal(projectGmQueries.getMatches().length, 17);
  assert.equal(projectGmQueries.getMatch("MCH_ENG008_001")?.fixture.id, "md01");
  assert.equal(projectGmQueries.getMatch("missing-match"), null);
  assert.equal(projectGmQueries.getCompetition("CMP_ENG008_001", "CPS_ENG008_001")?.clubNames.length, 18);
});

test("keeps the query service independent from the static adapter implementation", async () => {
  const { ProjectGmQueryService } = await vite.ssrLoadModule("/application/query-service.ts");
  const player = {
    id: "PLY_TEST",
    name: "Boundary Test",
  };
  const fixture = {
    id: "fixture-test",
    opponent: "Adapter Test FC",
  };
  const source = { label: "Test source", url: "https://example.test" };
  const season = { label: "test-season" };
  const match = { id: "MCH_TEST", fixture };
  const competition = { id: "CMP_TEST", seasonId: "CPS_TEST" };
  const depth = { chartId: null, clubId: "CLB_TEST", seasonId: "SEA_TEST", groups: [] };
  const port = {
    readSquad: () => [player],
    readSquadSeason: () => season,
    readFixtures: () => [fixture],
    readFixtureSource: () => source,
    readMatches: () => [match],
    readCompetitions: () => [competition],
    readSquadDepth: () => depth,
  };

  const queries = new ProjectGmQueryService(port);
  assert.equal(queries.getPlayer("PLY_TEST"), player);
  assert.equal(queries.getFixture("fixture-test"), fixture);
  assert.equal(queries.getSquadSeason(), season);
  assert.equal(queries.getFixtureSource(), source);
  assert.equal(queries.getMatch("MCH_TEST"), match);
  assert.equal(queries.getCompetition("CMP_TEST", "CPS_TEST"), competition);
  assert.equal(queries.getSquadDepth(), depth);
});
