#!/usr/bin/env node
/**
 * asia-sync — Thai clubs in this season's Asian club competitions (owner, 22 Nov 2026: "เพิ่ม รายการ asia ที่ทีมไทย
 * ไปแข่ง … พวก acl", before the 1 Dec launch).
 *
 * Sources, read-only HTTP GETs with no credentials:
 *  - AFC Champions League Elite and AFC Champions League Two: the public JSON the AFC's own fixtures page reads
 *    (https://www.the-afc.com/api/live/fixtures and https://api.the-afc.com/sportdb-connector/api/v1/standings).
 *  - Shopee Cup (ASEAN Club Championship, run by the AFF): the competition site's own match list and standings pages
 *    (https://aseanutdfc.com/asean-club-championship/matches and …/standings), read from the HTML.
 * Only the groups a Thai club plays in are kept (all their matches, for the table) plus every match of a Thai club.
 * If one source fails, that competition keeps its last good copy; the file is rewritten only when something changed.
 *
 * Output (committed): data/public/asia-<season>.json and data/public/asia-index.json
 * Usage: node scripts/asia-sync/sync.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const UA = 'Mozilla/5.0 (compatible; ProjectGM-DataSync/1.0; read-only)';
export const SEASON = { label: '2026/27', afc: '20262027', slug: '2026-27' };

/** Our Thai League clubs by the names the sources use (both sources share the same Opta team ids). */
export const THAI_CLUBS = [
  { club: 'Buriram United', clubId: 11, names: ['buriram united', 'buriram'] },
  { club: 'Port FC', clubId: 46, names: ['port', 'port fc'] },
  { club: 'Ratchaburi FC', clubId: 109, names: ['ratchaburi', 'ratchaburi fc', 'ratchaburi mitr phol'] },
  { club: 'BG Pathum United', clubId: 21, names: ['bg pathum united', 'bg pathum'] },
];
export const thaiClubOf = name => {
  const n = String(name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return THAI_CLUBS.find(c => c.names.includes(n)) ?? null;
};

export const COMPETITIONS = [
  { id: 'acl-elite', name: 'AFC Champions League Elite', short: 'ACL Elite', organiser: 'AFC', kind: 'afc', code: 'afc-champions-league-elite',
    page: 'https://www.the-afc.com/en/club/afc_champions_league_elite/fixtures__standings.html' },
  { id: 'acl-two', name: 'AFC Champions League Two', short: 'ACL Two', organiser: 'AFC', kind: 'afc', code: 'afc-champions-league-two',
    page: 'https://www.the-afc.com/en/club/afc_champions_league_two/fixtures__standings.html' },
  { id: 'shopee-cup', name: 'Shopee Cup', short: 'Shopee Cup', organiser: 'AFF', kind: 'aff', code: 'asean-club-championship',
    page: 'https://aseanutdfc.com/asean-club-championship/matches' },
];

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, kind, { tries = 3, fetchImpl = fetch } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetchImpl(url, { headers: { accept: kind === 'json' ? 'application/json' : 'text/html', 'user-agent': UA },
        signal: AbortSignal.timeout(45000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return kind === 'json' ? await res.json() : await res.text();
    } catch (error) {
      if (attempt >= tries) throw new Error(`${url}: ${error.message}`);
      await sleep(1500 * attempt);
    }
  }
}

/* ---------- shared ---------- */

const pad = n => String(n).padStart(2, '0');
/** A UTC instant as the Bangkok date and time (Thailand has no daylight saving: UTC+7). */
export function bangkok(isoUtc) {
  const t = Date.parse(isoUtc);
  if (Number.isNaN(t)) return { date: null, time: null };
  const d = new Date(t + 7 * 3600e3);
  return { date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` };
}
const num = v => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const team = (id, name, country) => {
  const thai = thaiClubOf(name);
  return { id: id ?? null, name: String(name ?? '').trim(), country: country ?? (thai ? 'THA' : null), club: thai?.club ?? null };
};
const isThai = t => t.country === 'THA' || !!t.club;

/* ---------- AFC (JSON) ---------- */

const groupName = g => (typeof g === 'string' ? g : g?.name) || null;

export function afcMatch(x, competition) {
  const played = x.status === 'played';
  const r = x.result ?? {};
  const periods = r.scoreByPeriods ?? {};
  const et = periods.extraTime, pens = periods.penalty;
  const kick = x.dateVenue ? bangkok(`${x.dateVenue}T${x.noTime || !x.timeVenueUTC ? '12:00:00' : x.timeVenueUTC}Z`) : { date: null, time: null };
  const home = team(x.homeTeam?.id, x.homeTeam?.name, x.homeTeam?.teamCountryCode);
  const away = team(x.awayTeam?.id, x.awayTeam?.name, x.awayTeam?.teamCountryCode);
  const side = id => (id === home.id ? 'home' : id === away.id ? 'away' : null);
  return {
    id: String(x.matchId),
    competition,
    stage: x.stage?.name ?? null,
    group: groupName(x.group),
    date: kick.date,
    time: x.noTime ? null : kick.time,
    venue: x.stadium?.name ?? null,
    home, away,
    status: played ? 'played' : x.status === 'scheduled' ? 'scheduled' : String(x.status ?? 'scheduled'),
    // The source fills 0–0 in for matches not yet played: a score only once the match is played.
    score: played ? [num(r.homeGoals), num(r.awayGoals)] : null,
    extraTime: played && num(et?.home) !== null && num(et?.away) !== null ? [num(et.home), num(et.away)] : null,
    penalties: played && num(pens?.home) !== null && num(pens?.away) !== null ? [num(pens.home), num(pens.away)] : null,
    goals: played ? (r.goals ?? []).map(g => ({ minute: g.timeMinSecAdvanced ?? (g.timeMinSec ? `${g.timeMinSec}'` : null), player: g.playerName ?? null,
      side: side(g.teamId), ownGoal: !!g.ownGoal, penalty: !!g.penaltyGoal })).filter(g => g.side) : [],
    redCards: played ? [...(r.directRedCards ?? []), ...(r.secondYellowCards ?? [])].map(c => ({ minute: c.timeMinSecAdvanced ?? null, player: c.playerName ?? null,
      side: side(c.teamId) })).filter(c => c.side) : [],
  };
}

export function afcTables(standings) {
  return (standings?.data ?? []).map(g => ({
    stage: g.stageName ?? g.stageId ?? null,
    group: g.groupName ?? null,
    rows: (g.standings ?? []).map(s => ({
      rank: num(s.rank), team: team(s.teamId, s.name, s.teamCountryCode),
      played: num(s.played), won: num(s.won), drawn: num(s.drawn), lost: num(s.lost),
      goalsFor: num(s.goalsFor), goalsAgainst: num(s.goalsAgainst), points: num(s.points),
    })).sort((a, b) => a.rank - b.rank),
  }));
}

/* ---------- AFF Shopee Cup (HTML) ---------- */

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decode = s => String(s ?? '').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => e[0] === '#'
  ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()] ?? m).replace(/\s+/g, ' ').trim();
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
/** "Nov 18 2026" → "2026-11-18". */
export function listDate(text) {
  const m = /([A-Za-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})/.exec(decode(text));
  return m && MONTHS[m[1].toLowerCase()] ? `${m[3]}-${pad(MONTHS[m[1].toLowerCase()])}-${pad(m[2])}` : null;
}

export function affMatches(html) {
  const out = [];
  const days = String(html).split(/<div[^>]*class="mn-dt-part"[^>]*>/).slice(1);
  for (const day of days) {
    const date = listDate((/<div class="btm-div-hdngs">\s*<h3>([^<]+)<\/h3>/.exec(day) ?? [])[1] ?? '');
    for (const card of day.split(/<div class="first-card-match[^"]*"[^>]*>/).slice(1)) {
      const teams = [...card.matchAll(/class="flag-nd-name">\s*<img[^>]*src="[^"]*\/teams\/([a-z0-9]+)-[^"]*"[^>]*>\s*<h4>([^<]+)<\/h4>/g)].map(m => ({ id: m[1], name: decode(m[2]) }));
      const id = (/\/match\/([a-z0-9]+)\/details/.exec(card) ?? [])[1];
      if (teams.length !== 2 || !id) continue;
      const hs = decode((/<div class="vs-dtl-main">\s*<h3>([^<]*)<\/h3>/.exec(card) ?? [])[1]);
      const as = decode((/<\/a>\s*<\/div>\s*<h3>([^<]*)<\/h3>/.exec(card) ?? [])[1]);
      const label = decode((/class="grp-dtl">([^<]*)</.exec(card) ?? [])[1]);
      const statusText = decode((/<div class="vs-dtl">\s*<h4>\s*vs\s*<\/h4>\s*<p>([^<]*)<\/p>/i.exec(card) ?? [])[1]).toLowerCase();
      const kickoff = (/data-match-kickoff="([^"]+)"/.exec(card) ?? [])[1] ?? null;
      const pens = /Penalties:\s*(?:<span>)?\s*(\d+)\s*-\s*(\d+)/i.exec(card);
      const agg = /Aggregate:\s*(?:<span>)?\s*(\d+)\s*-\s*(\d+)/i.exec(card);
      const played = statusText === 'full time' && /^\d+$/.test(hs) && /^\d+$/.test(as);
      const at = kickoff ? bangkok(kickoff) : { date, time: null };
      const group = /^group\s+\S+/i.test(label) ? label.replace(/^group/i, 'Group') : null;
      out.push({
        id, competition: 'shopee-cup',
        stage: group ? 'GROUP STAGE' : /leg/i.test(label) ? 'QUALIFIER' : (label || null),
        group, leg: /leg/i.test(label) ? label : null,
        date: at.date ?? date, time: at.time, venue: null,
        home: team(teams[0].id, teams[0].name, null), away: team(teams[1].id, teams[1].name, null),
        status: played ? 'played' : kickoff ? 'scheduled' : (statusText || 'scheduled'),
        score: played ? [Number(hs), Number(as)] : null,
        extraTime: null,
        penalties: played && pens ? [Number(pens[1]), Number(pens[2])] : null,
        aggregate: played && agg ? [Number(agg[1]), Number(agg[2])] : null,
        goals: [], redCards: [],
      });
    }
  }
  return out;
}

export function affTables(html) {
  return [...String(html).matchAll(/<table[^>]*>([\s\S]*?)<\/table>/g)].map(([, t]) => {
    const group = decode((/<thead>[\s\S]*?<th[^>]*>([^<]*)<\/th>/.exec(t) ?? [])[1]);
    const rows = [...t.matchAll(/<tr>\s*<th[^>]*>\s*<img[^>]*src="[^"]*\/teams\/([a-z0-9]+)-[^"]*"[^>]*>([^<]*)<\/th>([\s\S]*?)<\/tr>/g)].map((m, i) => {
      const c = [...m[3].matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map(x => decode(x[1]));
      return { rank: i + 1, team: team(m[1], decode(m[2]), null), played: num(c[0]), won: num(c[1]), drawn: num(c[2]), lost: num(c[3]),
        goalsFor: num(c[4]), goalsAgainst: num(c[5]), points: num(c[7]) };
    });
    return { stage: 'GROUP STAGE', group: /^group/i.test(group) ? group.replace(/^group/i, 'Group') : group || null, rows };
  }).filter(t => t.rows.length);
}

/* ---------- build ---------- */

/** Keep the groups a Thai club plays in (every match, for the table) and every match of a Thai club. */
export function competitionView(meta, matches, tables) {
  const thaiGroups = new Set(matches.filter(m => m.group && (isThai(m.home) || isThai(m.away))).map(m => `${m.stage}|${m.group}`));
  for (const t of tables) if (t.rows.some(r => isThai(r.team))) thaiGroups.add(`${t.stage}|${t.group}`);
  const keep = matches.filter(m => isThai(m.home) || isThai(m.away) || (m.group && thaiGroups.has(`${m.stage}|${m.group}`)));
  const order = (a, b) => `${a.date ?? '9999'} ${a.time ?? '99'}`.localeCompare(`${b.date ?? '9999'} ${b.time ?? '99'}`) || a.id.localeCompare(b.id);
  const clubs = new Map();
  for (const m of keep) for (const t of [m.home, m.away]) if (t.club) clubs.set(t.club, t.name);
  return {
    id: meta.id, name: meta.name, short: meta.short, organiser: meta.organiser, page: meta.page,
    thaiClubs: [...clubs.keys()].sort(),
    tables: tables.filter(t => thaiGroups.has(`${t.stage}|${t.group}`)),
    matches: keep.sort(order),
  };
}

async function fetchCompetition(meta, opts) {
  if (meta.kind === 'afc') {
    const q = new URLSearchParams({ competitionCodes: meta.code, season: SEASON.afc, dateFrom: '', dateTo: '', locale: 'en', source: 'opta', filterStages: '', excludeGroups: '', excludeStages: '' });
    const fixtures = await get(`https://www.the-afc.com/api/live/fixtures?${q}`, 'json', opts);
    const standings = await get(`https://api.the-afc.com/sportdb-connector/api/v1/standings?${new URLSearchParams({ competitionCode: meta.code, locale: 'en', season: SEASON.afc, source: 'opta' })}`, 'json', opts);
    return competitionView(meta, (fixtures?.data ?? []).map(x => afcMatch(x, meta.id)), afcTables(standings));
  }
  const matchesHtml = await get('https://aseanutdfc.com/asean-club-championship/matches', 'html', opts);
  const standingsHtml = await get('https://aseanutdfc.com/asean-club-championship/standings', 'html', opts);
  return competitionView(meta, affMatches(matchesHtml), affTables(standingsHtml));
}

/** Sanity checks a fresh copy must pass before it replaces the last good one. */
export function problems(view) {
  const p = [];
  if (!view.matches.length) p.push('no matches');
  if (!view.thaiClubs.length) p.push('no Thai club found');
  for (const m of view.matches) {
    if (!m.date) p.push(`${m.id}: no date`);
    if (m.status === 'played' && (m.score?.length !== 2 || m.score.some(v => !Number.isInteger(v) || v < 0))) p.push(`${m.id}: bad score`);
  }
  for (const t of view.tables) for (const r of t.rows)
    if (r.played !== r.won + r.drawn + r.lost || r.points !== r.won * 3 + r.drawn) p.push(`${t.group} ${r.team.name}: table row does not add up`);
  return p;
}

export async function run({ fetchImpl = fetch, now = new Date(), root = ROOT, log = console.log } = {}) {
  const file = join(root, 'data/public', `asia-${SEASON.slug}.json`);
  const previous = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const competitions = [];
  const failures = [];
  for (const meta of COMPETITIONS) {
    let view = null;
    try {
      view = await fetchCompetition(meta, { fetchImpl });
      const p = problems(view);
      if (p.length) throw new Error(p.slice(0, 5).join('; '));
    } catch (error) {
      failures.push(`${meta.id}: ${error.message}`);
      view = previous?.competitions?.find(c => c.id === meta.id) ?? null;
      if (view) view = { ...view, stale: true };
    }
    if (view) competitions.push(view);
  }
  for (const f of failures) log(`! ${f}`);
  if (!competitions.length) throw new Error('No competition could be read and there is no earlier copy.');
  const body = { season: SEASON.label, competitions };
  const same = previous && JSON.stringify({ season: previous.season, competitions: previous.competitions }) === JSON.stringify(body);
  if (same) { log('No changes.'); return { changed: false, failures }; }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ generatedAt: now.toISOString(), ...body }) + '\n');
  writeFileSync(join(root, 'data/public/asia-index.json'), JSON.stringify({ generatedAt: now.toISOString(), seasons: [{ season: SEASON.label, file: `asia-${SEASON.slug}.json` }] }) + '\n');
  for (const c of competitions) log(`${c.short}: ${c.matches.length} matches, ${c.tables.length} tables, Thai clubs ${c.thaiClubs.join(', ')}${c.stale ? ' (kept the last good copy)' : ''}`);
  return { changed: true, failures };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run().then(r => { if (r.failures.length && !r.changed) process.exitCode = 0; }, e => { console.error(e.message); process.exitCode = 1; });
}
