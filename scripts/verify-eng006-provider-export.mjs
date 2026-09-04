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
  const [{ squad, squadSeason }, { mapDatabaseSquadRow }] = await Promise.all([
    vite.ssrLoadModule("/app/squad-data.ts"),
    vite.ssrLoadModule("/application/adapters/database-data-adapter.server.ts"),
  ]);
  const [providerRows, providerSeasons] = await Promise.all([
    readJson("work/eng006-provider-squad.json"),
    readJson("work/eng006-provider-season.json"),
  ]);

  assert.equal(providerRows.length, 30, "provider Squad view must return 30 rows");
  assert.deepEqual(providerRows.map(mapDatabaseSquadRow), squad);
  assert.equal(providerSeasons.length, 1, "provider season view must return one row");
  const season = providerSeasons[0];
  assert.deepEqual(
    {
      label: season.label,
      cutoff: season.cutoff_label,
      competitiveMatchesPlayed: season.competitive_matches_played,
      statsSourceName: season.stats_source_name,
      statsSourceUrl: season.stats_source_url,
    },
    squadSeason,
  );

  console.log("ENG-006 provider export parity PASS: 30 players and one season match the static oracle.");
} finally {
  await vite.close();
}
