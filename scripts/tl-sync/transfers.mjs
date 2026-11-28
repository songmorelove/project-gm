#!/usr/bin/env node
/**
 * Transfers — the official registration moves of the current season's leagues (Thai League 1, 2 and 3), from the
 * public API behind thaileague.co.th/transfers/<tournament>.
 *
 * The official list shows "No Club" for most arrivals: the source club is left empty when a player is simply
 * registered again (the same club as last season) and when he comes from outside the Thai League data. So each
 * arrival without a source club is checked against our own official records of last season (people-*.json, built
 * by build-public.mjs): same club → "stayed" (a re-registration, not a move); another Thai League club → that club,
 * marked as inferred; not found → left unknown (or "from abroad" when the official type is Import).
 *
 * Departures (28 Nov 2026, owner: "ไม่ตรงกับ Transfermarkt เลย"): the official list records very few departures, so
 * each club's list also gets, marked as ours, (1) players who signed for another Thai League 1–3 club this season,
 * from that club's arrival and our last-season records, and (2) players in the club's league squad last season who
 * are not registered in Thai League 1–3 this season (where they went is not known). Clubs are matched across seasons
 * by the official club id, so a renamed club (Mahasarakham SBT → Mahasarakham CC) is the same club. A player who had
 * two clubs last season is taken from the one he played for last (official line-ups).
 *
 * Personal identity numbers in the source (national ID, passport) are never kept: only the fields listed below are
 * written. Output: data/public/transfers.json. `--rederive` rebuilds the parts that are ours from the official
 * records already in that file (no network).
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nameKey } from './people.mjs';

const API = 'https://competition.tl.prod.c0d1um.io/thaileague/api/';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC = join(ROOT, 'data', 'public');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const POS = { 'ผู้รักษาประตู': 'GK', 'กองหลัง': 'DF', 'กองกลาง': 'MF', 'กองหน้า': 'FW', Goalkeeper: 'GK', Defender: 'DF', Midfielder: 'MF', Forward: 'FW' };
const norm = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9ก-๙]+/g, ' ').trim();

async function getJson(url, tries = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      return { text, body: JSON.parse(text), retrievedAt: new Date().toISOString() };
    } catch (error) {
      if (attempt >= tries) throw new Error(`${url}: ${error.message}`);
      await sleep(1000 * attempt);
    }
  }
}

const LEAGUE = /^T[123]$/;
const readPublic = f => JSON.parse(readFileSync(join(PUBLIC, f), 'utf8'));
const readPeople = () => readdirSync(PUBLIC).filter(f => /^people-\d{2}\.json$/.test(f)).flatMap(f => Object.values(readPublic(f)));

/** The last date each person played for each club, from the official line-ups (people keys come from the squads). */
export function lastPlayed(seasons) {
  const seen = new Map();
  for (const { season, lineups } of seasons) {
    const squads = new Map();
    for (const rows of Object.values(season.squads ?? {})) for (const r of rows) {
      if (!r.personKey) continue;
      const k = norm(r.team);
      squads.set(k, [...(squads.get(k) ?? []), r]);
    }
    for (const m of Object.values(lineups ?? {})) {
      if (!m?.date) continue;
      for (const side of ['home', 'away']) {
        const team = norm(m[side]), rows = squads.get(team) ?? [];
        for (const pl of m.lineups?.[side] ?? []) {
          let hit = pl.dateOfBirth ? rows.filter(r => r.dateOfBirth === pl.dateOfBirth) : [];
          if (hit.length !== 1) hit = rows.filter(r => nameKey(r.name) === nameKey(pl.name));
          if (hit.length !== 1) continue;
          const at = seen.get(hit[0].personKey) ?? new Map();
          if (!(at.get(team) >= m.date)) at.set(team, m.date);
          seen.set(hit[0].personKey, at);
        }
      }
    }
  }
  return seen;
}

/**
 * Every person in last season's records: his clubs then (the league club he played for last first) and his clubs
 * this season. byId holds the official persons, for the arrivals; all holds everyone, for the departures.
 */
export function previousClubs(people, previousSeason, currentSeason, seen = new Map()) {
  const byId = new Map(), all = [];
  for (const p of people) {
    const prev = p.entries.filter(e => e.seasonLabel === previousSeason);
    if (!prev.length) continue;
    const league = [...new Set(prev.filter(e => LEAGUE.test(e.kind)).map(e => e.team))];
    const at = seen.get(p.key);
    const teams = league.length
      ? league.map((t, i) => ({ t, i, d: at?.get(norm(t)) ?? '' })).sort((a, b) => b.d.localeCompare(a.d) || a.i - b.i).map(x => x.t)
      : [...new Set(prev.map(e => e.team))];
    const now = p.entries.filter(e => e.seasonLabel === currentSeason);
    const info = { teams, league: league.length > 0, dated: Boolean(at && teams.some(t => at.has(norm(t)))), current: now.length > 0,
      nowTeams: [...new Set(now.filter(e => LEAGUE.test(e.kind)).map(e => e.teamId))], person: p };
    if (p.personId) byId.set(p.personId, info);
    all.push(info);
  }
  return { byId, all };
}

/** Where an arrival without a source club came from: stayed, last season's (last) club, abroad or unknown. */
export function originOf(info, targetTeam, type) {
  const last = info?.teams ?? [];
  const here = t => norm(t) === norm(targetTeam);
  if (last.length && (here(last[0]) || (!info.dated && last.some(here)))) return { kind: 'stayed' };
  if (last.length) return { kind: 'inferred', team: last[0] };
  return { kind: type === 'Import' ? 'abroad' : 'unknown' };
}

const ageOn = (dob, iso) => {
  if (!dob) return null;
  const [y, m, d] = dob.split('-').map(Number), [Y, M, D] = iso.slice(0, 10).split('-').map(Number);
  const a = Y - y - (M < m || (M === m && D < d) ? 1 : 0);
  return a > 0 && a < 60 ? a : null;
};
const clubOf = t => ({ name: t.name, nameTh: t.nameTh ?? null, alias: null, logo: t.logo ?? null });


/**
 * Departures the official list leaves out, added to the club the player left (ours, marked by `origin`): every player
 * of a club's league squad last season (the club he played for last) who is now at another Thai League 1–3 club
 * (`arrival` when that club's official arrival names the source club, `inferred` otherwise) or nowhere in this
 * season's records (`left`). clubIds: { previous: Map(normalised last-season team name → club id),
 * current: Map(team id → club id) }.
 */
export function addDepartures(leagues, previous, clubIds, today) {
  const teamById = new Map(), teamByClub = new Map(), arrivals = new Map(), registered = new Set();
  for (const l of leagues) for (const t of l.teams) {
    teamById.set(t.teamId, t);
    const c = clubIds.current.get(t.teamId);
    if (c != null) teamByClub.set(c, t);
    t.out = t.out.filter(m => !m.origin);
    for (const m of t.in) if (m.playerId) { registered.add(m.playerId); arrivals.set(`${m.playerId}|${t.teamId}`, m); }
  }
  const sameClub = (a, b) => a === b || (clubIds.current.get(a.teamId) != null && clubIds.current.get(a.teamId) === clubIds.current.get(b.teamId));
  for (const info of previous.all) {
    if (!info.league) continue;
    const from = teamByClub.get(clubIds.previous.get(norm(info.teams[0])));
    if (!from) continue;
    const p = info.person, pid = p.personId ?? null;
    if (pid && from.out.some(o => o.playerId === pid)) continue;
    const now = info.nowTeams.map(id => teamById.get(id)).find(Boolean) ?? null;
    if (now ? sameClub(now, from) : info.current || (pid && registered.has(pid))) continue;
    const arr = now && pid ? arrivals.get(`${pid}|${now.teamId}`) : null;
    from.out.push({ dir: 'out', type: now ? arr?.type ?? 'Transfer' : 'Left', playerId: pid, name: arr?.name ?? p.name, nameTh: arr?.nameTh ?? p.nameTh ?? null,
      pos: arr?.pos ?? p.position ?? null, age: arr?.age ?? ageOn(p.dateOfBirth, today), nat: arr?.nat ?? p.nationalityCode ?? null, shirt: null,
      contractStart: arr?.contractStart ?? null, contractEnd: arr?.contractEnd ?? null, from: clubOf(from), to: now ? arr?.to ?? clubOf(now) : null,
      origin: { kind: now ? (arr?.from ? 'arrival' : 'inferred') : 'left' } });
  }
  return leagues;
}

/** Club ids of last season's league teams (by name) and this season's (by team id), from the season files. */
function clubIdMaps(index, previousSeason, season) {
  const previous = new Map(), current = new Map();
  for (const d of index.datasets.filter(d => LEAGUE.test(d.kind))) {
    let file; try { file = readPublic(`thaileague-${d.id}.json`); } catch { continue; }
    for (const t of file.teams ?? []) {
      if (t.clubId == null) continue;
      if (d.seasonLabel === previousSeason) previous.set(norm(t.name), t.clubId);
      if (d.season === season) current.set(t.id, t.clubId);
    }
  }
  return { previous, current };
}

function previousSeasonData(index, previousSeason) {
  const seasons = [];
  for (const d of index.datasets.filter(d => d.seasonLabel === previousSeason && LEAGUE.test(d.kind))) {
    try { seasons.push({ season: readPublic(`thaileague-${d.id}.json`), lineups: readPublic(`thaileague-${d.id}-lineups.json`) }); } catch { /* missing season file */ }
  }
  return seasons;
}

export function club(name, nameTh, alias, logo) { return name || nameTh ? { name: name ?? nameTh, nameTh: nameTh ?? null, alias: alias ?? null, logo: logo ?? null } : null; }

/** One official transaction line → the published record (whitelisted fields only). */
export function record(dir, type, d, previous, targetTeam) {
  const from = club(d.source_club_name_en, d.source_club_name, d.source_club_alias, d.source_club_logo);
  const to = club(d.target_club_name_en, d.target_club_name, d.target_club_alias, d.target_club_logo);
  const origin = dir === 'in' && !from ? originOf(previous.byId?.get(d.player_id), targetTeam, type) : null;
  return {
    dir, type, playerId: d.player_id ?? null, name: d.full_name_en || d.full_name, nameTh: d.full_name || null,
    pos: POS[d.position] ?? null, age: d.age > 0 ? d.age : null, nat: d.nationality || null,
    shirt: d.shirt_no ?? null, contractStart: d.contract_start ?? null, contractEnd: d.contract_end ?? null,
    from, to, origin,
  };
}

export async function run(log = console.log) {
  const index = JSON.parse(readFileSync(join(PUBLIC, 'index.json'), 'utf8'));
  const season = index.season;
  const current = index.datasets.filter(d => d.season === season && /^T[123]$/.test(d.kind));
  const previousSeason = index.datasets.find(d => d.season < season)?.seasonLabel ?? null;
  const currentLabel = current[0]?.seasonLabel ?? null;
  const previous = previousSeason ? previousClubs(readPeople(), previousSeason, currentLabel, lastPlayed(previousSeasonData(index, previousSeason))) : { byId: new Map(), all: [] };
  const leagues = [], sources = [];
  for (const d of current) {
    const url = `${API}team-transactions-public/?tournament=${d.id}`;
    const res = await getJson(url);
    const teams = Array.isArray(res.body) ? res.body : (res.body.results ?? []);
    sources.push({ tournament: d.id, url, retrievedAt: res.retrievedAt, sha256: createHash('sha256').update(res.text).digest('hex') });
    leagues.push({
      tournament: d.id, kind: d.kind, name: d.name, nameTh: d.nameTh ?? null, seasonLabel: d.seasonLabel,
      teams: teams.map(t => ({
        teamId: t.id, name: t.name_en ?? t.name, nameTh: t.name ?? null, logo: t.logo ?? null,
        in: (t.arrival ?? []).flatMap(a => (a.transaction_detail ?? []).filter(x => x.type === 'Player').map(x => record('in', a.type, x, previous, t.name_en ?? t.name))),
        out: (t.departure ?? []).flatMap(a => (a.transaction_detail ?? []).filter(x => x.type === 'Player').map(x => record('out', a.type, x, previous, t.name_en ?? t.name))),
      })),
    });
    log(`Transfers ${d.kind} ${d.id}: ${teams.length} clubs`);
  }
  const generatedAt = new Date().toISOString();
  if (previousSeason) addDepartures(leagues, previous, clubIdMaps(index, previousSeason, season), generatedAt);
  const out = { generatedAt, season, previousSeason, sources, leagues, note: NOTE };
  writeFileSync(join(PUBLIC, 'transfers.json'), JSON.stringify(out) + '\n');
  return out;
}

const NOTE = 'Official registration moves. "origin" is ours: for arrivals the official list gives without a source club, last season\'s club from official line-ups and squads (stayed = same club; the club he played for last when he had two); departures with an origin are ours too, from last season\'s league squads and this season\'s records (arrival = the new club\'s official arrival names this club, inferred = now at another Thai League club, left = not registered in Thai League 1–3 this season).';

/** Rebuild the parts that are ours (arrival origins, added departures) from the official records already published. */
export function rederive(log = console.log) {
  const index = readPublic('index.json'), file = readPublic('transfers.json');
  const season = file.season, previousSeason = file.previousSeason;
  const currentLabel = file.leagues[0]?.seasonLabel ?? null;
  const previous = previousClubs(readPeople(), previousSeason, currentLabel, lastPlayed(previousSeasonData(index, previousSeason)));
  for (const l of file.leagues) for (const t of l.teams) for (const m of t.in) if (!m.from) m.origin = originOf(previous.byId.get(m.playerId), t.name, m.type);
  addDepartures(file.leagues, previous, clubIdMaps(index, previousSeason, season), file.generatedAt);
  file.note = NOTE;
  writeFileSync(join(PUBLIC, 'transfers.json'), JSON.stringify(file) + '\n');
  log(`Transfers re-derived from ${file.generatedAt}`);
  return file;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--rederive')) rederive();
  else run().catch(error => { console.error(error.message); process.exit(1); });
}
