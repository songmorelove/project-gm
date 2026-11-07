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
 * Personal identity numbers in the source (national ID, passport) are never kept: only the fields listed below are
 * written. Output: data/public/transfers.json.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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

/** Last season's clubs of each official person id, from our published people records. */
function lastSeasonClubs(previousSeason) {
  const byId = new Map();
  for (const f of readdirSync(PUBLIC).filter(f => /^people-\d{2}\.json$/.test(f))) {
    for (const p of Object.values(JSON.parse(readFileSync(join(PUBLIC, f), 'utf8')))) {
      if (!p.personId) continue;
      const teams = [...new Set(p.entries.filter(e => e.seasonLabel === previousSeason && e.kind !== 'cup' && e.kind !== 'U21').map(e => e.team))];
      const any = [...new Set(p.entries.filter(e => e.seasonLabel === previousSeason).map(e => e.team))];
      byId.set(p.personId, teams.length ? teams : any);
    }
  }
  return byId;
}

export function club(name, nameTh, alias, logo) { return name || nameTh ? { name: name ?? nameTh, nameTh: nameTh ?? null, alias: alias ?? null, logo: logo ?? null } : null; }

/** One official transaction line → the published record (whitelisted fields only). */
export function record(dir, type, d, previous, targetTeam) {
  const from = club(d.source_club_name_en, d.source_club_name, d.source_club_alias, d.source_club_logo);
  const to = club(d.target_club_name_en, d.target_club_name, d.target_club_alias, d.target_club_logo);
  let origin = null;
  if (dir === 'in' && !from) {
    const last = previous.get(d.player_id) ?? [];
    if (last.some(t => norm(t) === norm(targetTeam))) origin = { kind: 'stayed' };
    else if (last.length) origin = { kind: 'inferred', team: last[0] };
    else origin = { kind: type === 'Import' ? 'abroad' : 'unknown' };
  }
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
  const previous = previousSeason ? lastSeasonClubs(previousSeason) : new Map();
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
  const out = { generatedAt: new Date().toISOString(), season, previousSeason, sources, leagues,
    note: 'Official registration moves. "origin" is ours: for arrivals the official list gives without a source club, last season\'s club from official line-ups and squads (stayed = same club).' };
  writeFileSync(join(PUBLIC, 'transfers.json'), JSON.stringify(out) + '\n');
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) run().catch(error => { console.error(error.message); process.exit(1); });
