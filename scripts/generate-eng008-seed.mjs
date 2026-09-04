import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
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

const sourceCommit = "5f39a59f415eaa43b5d96ef895b8d4dbd61da21b";
const sourceFileGitBlob = "57314b22668df740ec012e500ea1d21084c6e229";
const snapshotId = "ENG008_FIXTURES_COMPETITION_V1";
const clubId = "CLB_POLICE_TERO";
const seasonId = "SEA_2026_27";
const sourceId = "SRC_ENG008_001";
const importedAt = "2026-09-04T00:00:00Z";

const opponentIds = new Map([
  ["Muang Loei United", "CLB_ENG008_001"],
  ["Pattaya United", "CLB_ENG008_002"],
  ["Songkhla FC", "CLB_ENG008_003"],
  ["Khon Kaen United", "CLB_ENG008_004"],
  ["Nakhon Ratchasima Mazda FC", "CLB_ENG008_005"],
  ["Kanchanaburi Power FC", "CLB_ENG008_006"],
  ["Kasetsart FC", "CLB_ENG008_007"],
  ["Muangthong United", "CLB_ENG008_008"],
  ["Nongbua Pitchaya FC", "CLB_ENG008_009"],
  ["Uttaradit FC", "CLB_ENG008_010"],
  ["Chanthaburi FC", "CLB_ENG008_011"],
  ["PT Satun FC", "CLB_ENG008_012"],
  ["Nakhon Pathom United", "CLB_ENG008_013"],
  ["Mahasarakham SBT FC", "CLB_ENG008_014"],
  ["Chiangmai United", "CLB_ENG008_015"],
  ["Phrae United", "CLB_ENG008_016"],
  ["Chainat Hornbill", "CLB_ENG008_017"],
]);

function quote(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number") return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
}

function values(rows) {
  return rows.map((row) => `  (${row.map(quote).join(", ")})`).join(",\n");
}

function clubIdFor(name) {
  if (name === "Police Tero FC") return clubId;
  const id = opponentIds.get(name);
  if (!id) throw new Error(`No stable club ID is assigned to ${name}.`);
  return id;
}

function verifiedDate(label) {
  const match = /^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(label ?? "");
  const months = new Map([
    ["Jan", "01"], ["Feb", "02"], ["Mar", "03"], ["Apr", "04"],
    ["May", "05"], ["Jun", "06"], ["Jul", "07"], ["Aug", "08"],
    ["Sep", "09"], ["Oct", "10"], ["Nov", "11"], ["Dec", "12"],
  ]);
  if (!match || !months.has(match[2])) throw new Error(`Unsupported verification date: ${label}`);
  return `${match[3]}-${months.get(match[2])}-${match[1].padStart(2, "0")}`;
}

try {
  const { competition, fixtureSource, fixtures, matches } = await vite.ssrLoadModule("/app/fixture-data.ts");
  if (fixtures.length !== 17 || matches.length !== 17) {
    throw new Error(`Expected 17 fixtures and matches; received ${fixtures.length} and ${matches.length}.`);
  }
  const fixtureIds = fixtures.map(({ id }) => id);
  const matchIds = matches.map(({ id }) => id);
  if (new Set(fixtureIds).size !== 17 || fixtureIds.some((id, index) => id !== `md${String(index + 1).padStart(2, "0")}`)) {
    throw new Error("Fixture identities are duplicate or differ from the approved md01-md17 snapshot.");
  }
  if (new Set(matchIds).size !== 17 || matchIds.some((id, index) => id !== `MCH_ENG008_${String(index + 1).padStart(3, "0")}`)) {
    throw new Error("Canonical Match identities are duplicate or malformed.");
  }
  const opponentNames = new Set(fixtures.map(({ opponent }) => opponent));
  if (opponentNames.size !== opponentIds.size || [...opponentIds.keys()].some((name) => !opponentNames.has(name))) {
    throw new Error("Stable opponent identity mapping differs from the approved snapshot.");
  }
  if (competition.clubNames.length !== 18 || new Set(competition.clubNames).size !== 18) {
    throw new Error("Competition context must contain exactly 18 unique clubs.");
  }
  if (matches.some((match) => match.status !== "Scheduled" || match.homeScore !== null || match.awayScore !== null)) {
    throw new Error("The approved snapshot must contain only scheduled matches with null results.");
  }
  if (!fixtureSource.label || !fixtureSource.url || !fixtureSource.verifiedAt) {
    throw new Error("Fixture source lineage is incomplete.");
  }

  const canonicalJson = JSON.stringify({ fixtureSource, competition, matches });
  const contentSha256 = createHash("sha256").update(canonicalJson).digest("hex");
  const sourceVerifiedDate = verifiedDate(fixtureSource.verifiedAt);
  const participantRows = competition.clubNames.map((clubName, index) => [
    competition.seasonId,
    clubIdFor(clubName),
    index + 1,
    "Verified",
    sourceId,
  ]);
  const matchRows = matches.map((match) => [
    match.id,
    match.fixture.id,
    competition.seasonId,
    clubId,
    clubIdFor(match.homeClubName),
    clubIdFor(match.awayClubName),
    match.fixture.matchday,
    `${match.fixture.date}T${match.fixture.time}:00+07:00`,
    match.fixture.venue,
    "SCHEDULED",
    null,
    null,
    sourceId,
    "Verified",
    sourceVerifiedDate,
    importedAt,
  ]);

  const sql = `-- Generated by scripts/generate-eng008-seed.mjs from the approved static parity oracle. Do not hand-edit.
begin;

do $$
begin
  if exists (
    select 1 from public.project_gm_fixture_import_runs
    where snapshot_id = ${quote(snapshotId)} and content_sha256 <> ${quote(contentSha256)}
  ) then
    raise exception 'ENG-008 snapshot ID already exists with a different content hash';
  end if;
end $$;

insert into public.project_gm_source_records
  (id, source_name, source_url, data_category, retrieved_at)
values (${quote(sourceId)}, ${quote(fixtureSource.label)}, ${quote(fixtureSource.url)}, 'VerifiedFact', ${quote(importedAt)})
on conflict (id) do update set source_name = excluded.source_name, source_url = excluded.source_url,
  data_category = excluded.data_category, retrieved_at = excluded.retrieved_at;

insert into public.project_gm_clubs (id, name, source_record_id) values
${values([...opponentIds].map(([name, id]) => [id, name, sourceId]))}
on conflict (id) do update set name = excluded.name, source_record_id = excluded.source_record_id;

insert into public.project_gm_competitions (id, name, source_record_id)
values (${quote(competition.id)}, ${quote(competition.name)}, ${quote(sourceId)})
on conflict (id) do update set name = excluded.name, source_record_id = excluded.source_record_id;

insert into public.project_gm_competition_seasons (id, competition_id, season_id, source_record_id)
values (${quote(competition.seasonId)}, ${quote(competition.id)}, ${quote(seasonId)}, ${quote(sourceId)})
on conflict (id) do update set competition_id = excluded.competition_id,
  season_id = excluded.season_id, source_record_id = excluded.source_record_id;

insert into public.project_gm_competition_participants
  (competition_season_id, club_id, ordinal, data_status, source_record_id) values
${values(participantRows)}
on conflict (competition_season_id, club_id) do update set ordinal = excluded.ordinal,
  data_status = excluded.data_status, source_record_id = excluded.source_record_id;

insert into public.project_gm_matches
  (id, legacy_fixture_id, competition_season_id, club_scope_id, home_club_id, away_club_id,
   matchday, kickoff_at, venue_name, status, home_score, away_score, source_record_id,
   source_status, source_verified_date, updated_at) values
${values(matchRows)}
on conflict (id) do update set legacy_fixture_id = excluded.legacy_fixture_id,
  competition_season_id = excluded.competition_season_id, club_scope_id = excluded.club_scope_id,
  home_club_id = excluded.home_club_id, away_club_id = excluded.away_club_id,
  matchday = excluded.matchday, kickoff_at = excluded.kickoff_at, venue_name = excluded.venue_name,
  status = excluded.status, home_score = excluded.home_score, away_score = excluded.away_score,
  source_record_id = excluded.source_record_id, source_status = excluded.source_status,
  source_verified_date = excluded.source_verified_date, updated_at = excluded.updated_at;

insert into public.project_gm_fixture_import_runs
  (snapshot_id, source_commit, content_sha256, expected_match_count, imported_at, import_identity, result)
values (${quote(snapshotId)}, ${quote(sourceCommit)}, ${quote(contentSha256)}, 17,
  ${quote(importedAt)}, 'ENG-008 deterministic seed', 'applied')
on conflict (snapshot_id) do update set source_commit = excluded.source_commit,
  expected_match_count = excluded.expected_match_count,
  import_identity = excluded.import_identity, result = 'matched';

commit;
`;

  const manifest = {
    snapshotId,
    sourceCommit,
    sourceFileGitBlob,
    contentSha256,
    fixtureCount: fixtures.length,
    matchCount: matches.length,
    participantCount: competition.clubNames.length,
    fixtureIds,
    matchIds,
    competitionId: competition.id,
    competitionSeasonId: competition.seasonId,
    seasonId,
    sourceId,
    generatedBy: "scripts/generate-eng008-seed.mjs",
  };

  await writeFile(new URL("../supabase/migrations/202609040006_eng008_fixtures_competition_seed.sql", import.meta.url), sql);
  await writeFile(new URL("../supabase/seeds/eng008-fixtures-competition-v1.manifest.json", import.meta.url), `${JSON.stringify(manifest, null, 2)}\n`);
  process.stdout.write(`${contentSha256}\n`);
} finally {
  await vite.close();
}
