import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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

test("canonical schema is isolated, RLS-protected, and complete for the first slice", async () => {
  const sql = await read("supabase/migrations/202609040001_eng006_squad_player_schema.sql");
  const required = [
    "project_gm_clubs",
    "project_gm_seasons",
    "project_gm_players",
    "project_gm_player_aliases",
    "project_gm_positions",
    "project_gm_player_positions",
    "project_gm_squad_memberships",
    "project_gm_contracts",
    "project_gm_source_records",
    "project_gm_import_runs",
  ];
  for (const table of required) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
  }
  assert.doesNotMatch(sql, /eng005_validation_runs/);
  assert.doesNotMatch(sql, /revoke all on all tables/i);
  assert.match(sql, /with \(security_invoker = true\)/);
});

test("seed manifest is an exact deterministic fingerprint of the static parity oracle", async () => {
  const [{ squad, squadSeason }, manifestText] = await Promise.all([
    vite.ssrLoadModule("/app/squad-data.ts"),
    read("supabase/seeds/eng006-squad-player-v1.manifest.json"),
  ]);
  const manifest = JSON.parse(manifestText);
  const hash = createHash("sha256").update(JSON.stringify({ squadSeason, squad })).digest("hex");
  assert.equal(squad.length, 30);
  assert.equal(manifest.playerCount, 30);
  assert.equal(manifest.contentSha256, hash);
  assert.deepEqual(manifest.playerIds, squad.map((player) => player.id).sort());
  assert.equal(new Set(manifest.playerIds).size, 30);
  assert.ok(manifest.playerIds.every((id) => /^PLY_\d{6}$/.test(id)));
});

test("database row mapping preserves every current SquadPlayer field and null", async () => {
  const [{ squad }, { mapDatabaseSquadRow }] = await Promise.all([
    vite.ssrLoadModule("/app/squad-data.ts"),
    vite.ssrLoadModule("/application/adapters/database-data-adapter.server.ts"),
  ]);
  const rows = squad.map((player) => ({
    player_id: player.id,
    name: player.name,
    full_name: player.fullName,
    aliases: player.aliases,
    nationality: player.nationality,
    second_nationality: player.secondNationality,
    date_of_birth: player.dateOfBirth,
    photo_url: player.photoUrl ?? null,
    shirt_number: player.shirtNumber,
    position_code: player.positionCode,
    source_position: player.sourcePosition,
    position_status: player.positionStatus,
    height_cm: player.heightCm,
    preferred_foot: player.preferredFoot,
    squad_status: player.squadStatus,
    squad_data_status: player.squadDataStatus,
    squad_source_name: player.squadSourceName,
    squad_source_url: player.squadSourceUrl,
    shirt_number_status: player.shirtNumberStatus,
    loan_status: player.loanStatus,
    parent_club: player.parentClub,
    registration_status: player.registrationStatus,
    join_date: player.joinDate,
    contract_end: player.contractEnd,
    contract_status: player.contractStatus,
    contract_data_status: player.contractDataStatus,
    contract_source_name: player.contractSourceName,
    contract_source_url: player.contractSourceUrl,
    last_updated_at: "2026-08-25T17:00:00.000Z",
  }));
  assert.deepEqual(rows.map(mapDatabaseSquadRow), squad);
});

test("seed is repeatable and contains all 30 stable identities without enrichment", async () => {
  const sql = await read("supabase/migrations/202609040002_eng006_squad_player_seed.sql");
  const ids = [...sql.matchAll(/'PLY_\d{6}'/g)].map((match) => match[0].slice(1, -1));
  assert.deepEqual([...new Set(ids)].sort(), Array.from({ length: 30 }, (_, index) => `PLY_${String(index + 1).padStart(6, "0")}`));
  assert.match(sql, /on conflict \(id\) do update/g);
  assert.match(sql, /on conflict \(player_id, alias\) do update/);
  assert.match(sql, /PPO_PLY_000015_UNMAPPED/);
  assert.doesNotMatch(sql, /insert into public\.eng005_validation_runs/);
});

test("authenticated database selection fails visibly when provider configuration is absent", async () => {
  const previous = {
    adapter: process.env.PROJECT_GM_DATA_ADAPTER,
    url: process.env.SUPABASE_URL,
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY,
  };
  process.env.PROJECT_GM_DATA_ADAPTER = "database";
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_PUBLISHABLE_KEY;
  try {
    const { loadProjectGmQueries } = await vite.ssrLoadModule("/application/server-application.ts");
    await assert.rejects(loadProjectGmQueries("synthetic.invalid.token"), /SUPABASE_URL is required/);
  } finally {
    if (previous.adapter === undefined) delete process.env.PROJECT_GM_DATA_ADAPTER;
    else process.env.PROJECT_GM_DATA_ADAPTER = previous.adapter;
    if (previous.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previous.url;
    if (previous.publishableKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
    else process.env.SUPABASE_PUBLISHABLE_KEY = previous.publishableKey;
  }
});

test("provider credentials remain outside the approved client UI", async () => {
  const client = await read("app/project-gm-client.tsx");
  assert.doesNotMatch(client, /SUPABASE|process\.env|project_gm_squad_player_v1/);
});
