import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const rootUrl = new URL("..", import.meta.url);
const root = fileURLToPath(rootUrl);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, rootUrl), "utf8"));
const vite = await createServer({
  appType: "custom",
  configFile: false,
  root,
  resolve: { alias: { "@": root } },
  server: { hmr: false, middlewareMode: true },
});

try {
  const [oracle, mapper] = await Promise.all([
    vite.ssrLoadModule("/app/fixture-data.ts"),
    vite.ssrLoadModule("/application/adapters/database-data-adapter.server.ts"),
  ]);
  const [providerRows, providerCompetitions] = await Promise.all([
    readJson("work/eng008-provider-fixtures.json"),
    readJson("work/eng008-provider-competition.json"),
  ]);
  assert.equal(providerRows.length, 17, "provider fixture view must return 17 rows");
  assert.deepEqual(providerRows.map(mapper.mapDatabaseMatchRow), oracle.matches);
  assert.equal(providerCompetitions.length, 1, "provider competition view must return one row");
  assert.deepEqual(providerCompetitions.map(mapper.mapDatabaseCompetitionRow), [oracle.competition]);
  const source = providerRows[0];
  assert.ok(providerRows.every((row) =>
    row.source_name === source.source_name &&
    row.source_url === source.source_url &&
    row.source_verified_date === source.source_verified_date
  ));
  console.log("ENG-008 provider export parity PASS: 17 matches and one 18-club competition match the static oracle.");
} finally {
  await vite.close();
}
