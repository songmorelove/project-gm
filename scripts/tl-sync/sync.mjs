#!/usr/bin/env node
/**
 * tl-sync — download official Thai League public data into the repo.
 *
 * Source: the public JSON API behind thaileague.co.th
 * (https://competition.tl.prod.c0d1um.io/thaileague/api/). Read-only HTTP GETs,
 * no credentials, no database. Every response is stored verbatim with its URL,
 * retrieval time and SHA-256 so each published fact keeps its lineage.
 *
 * Output (committed):  data/thaileague/<seasonId>/<tournamentId>/*.json
 *                      data/thaileague/runs.jsonl  (one line per run)
 * Output (local only): data-raw/thaileague/pdf/*.pdf (starting lists / match reports)
 *
 * Usage: node scripts/tl-sync/sync.mjs [--tournaments=226,224] [--rosters=226] [--pdfs=226] [--no-pdfs]
 * Defaults: every league/cup tournament of the latest season; rosters + PDFs for T2 (226).
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const API = 'https://competition.tl.prod.c0d1um.io/thaileague/api/';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// Senior men's competitions shown on thaileague.co.th (by English name, not by id).
export const MAIN_COMPETITION = /\bLEAGUE (I|II|III)\b|FA CUP|MUANGTHAI CUP|LEAGUE CUP/i;

const sha256 = data => createHash('sha256').update(data).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function parseArgs(argv) {
  const opts = { tournaments: null, rosters: [226], pdfs: [226], withPdfs: true };
  for (const a of argv) {
    const [k, v] = a.replace(/^--/, '').split('=');
    const ids = () => (v ?? '').split(',').map(Number).filter(Number.isInteger);
    if (k === 'tournaments') opts.tournaments = ids();
    else if (k === 'rosters') opts.rosters = ids();
    else if (k === 'pdfs') opts.pdfs = ids();
    else if (k === 'no-pdfs') opts.withPdfs = false;
  }
  return opts;
}

async function getJson(path, { tries = 3 } = {}) {
  const url = path.startsWith('http') ? path : API + path;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { url, retrievedAt: new Date().toISOString(), body: await res.json() };
    } catch (error) {
      if (attempt >= tries) throw new Error(`${url}: ${error.message}`);
      await sleep(1000 * attempt);
    }
  }
}

/** Follow DRF-style `next` links and concatenate `results`. */
async function getAllPages(path) {
  const pages = [];
  let next = path;
  while (next) {
    const page = await getJson(next);
    pages.push(page);
    next = page.body?.next ?? null;
    if (pages.length > 200) throw new Error(`Too many pages for ${path}`);
  }
  return {
    url: pages[0].url, retrievedAt: pages[0].retrievedAt, pageCount: pages.length,
    body: pages.flatMap(p => p.body?.results ?? []),
  };
}

function save(file, record, manifest, root = ROOT) {
  const text = JSON.stringify(record.body, null, 1) + '\n';
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  manifest.push({ file: file.slice(root.length + 1).replaceAll('\\', '/'), url: record.url,
    retrievedAt: record.retrievedAt, sha256: sha256(text), items: Array.isArray(record.body) ? record.body.length : undefined });
}

async function mapLimit(items, limit, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

async function downloadPdf(matchId, tournamentId, type, thai, manifest, errors, RAW) {
  const name = `${matchId}-${type === 'start_list_public' ? 'starting-list' : 'match-report'}-${thai ? 'th' : 'en'}.pdf`;
  const file = join(RAW, 'pdf', String(tournamentId), name);
  if (existsSync(file)) return { name, cached: true };
  try {
    const ref = await getJson(`exports-competition-match/?match_id=${matchId}&type=${type}&is_thai_language=${thai}&tournament=${tournamentId}`);
    const res = await fetch(ref.body.pdf_url, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.subarray(0, 4).toString() !== '%PDF') throw new Error('not a PDF');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
    manifest.push({ file: `data-raw/thaileague/pdf/${tournamentId}/${name}`, url: ref.body.pdf_url, exportUrl: ref.url,
      retrievedAt: new Date().toISOString(), sha256: sha256(bytes), local: true });
    return { name, cached: false };
  } catch (error) {
    errors.push(`PDF ${name}: ${error.message}`);
    return { name, failed: true };
  }
}

export async function run(opts = parseArgs(process.argv.slice(2)), log = console.log, root = ROOT) {
  const DATA = join(root, 'data', 'thaileague'), RAW = join(root, 'data-raw', 'thaileague');
  const startedAt = new Date().toISOString();
  const manifest = [], errors = [], summary = {};

  const t = await getJson('tournament-public/?latest_activated_season=True&show_in_public_website=True');
  const all = t.body.results ?? t.body;
  const tournaments = all.filter(x => opts.tournaments ? opts.tournaments.includes(x.id) : MAIN_COMPETITION.test(x.name_en ?? ''));
  if (!tournaments.length) throw new Error('No tournaments matched.');
  const seasonId = tournaments[0].season;
  const base = join(DATA, String(seasonId));
  save(join(base, 'tournaments.json'), t, manifest, root);

  for (const tour of tournaments) {
    const dir = join(base, String(tour.id));
    log(`• ${tour.name_en} (${tour.id})`);
    const matches = await getAllPages(`match-day-match-public/?tournament=${tour.id}&only_valid_match=true&page=1`);
    save(join(dir, 'matches.json'), matches, manifest, root);
    const teams = await getJson(`tournament-team-dropdown-public/?tournament=${tour.id}`);
    save(join(dir, 'teams.json'), teams, manifest, root);
    const standings = await getJson(`stage-standing-public/dashboard/?tournament=${tour.id}`).catch(e => (errors.push(e.message), null));
    if (standings) save(join(dir, 'standings.json'), standings, manifest, root);
    const scorers = await getJson(`player-public/top_scorers/?tournament=${tour.id}`).catch(e => (errors.push(e.message), null));
    if (scorers) save(join(dir, 'top-scorers.json'), { ...scorers, body: scorers.body.result ?? scorers.body }, manifest, root);

    const finished = matches.body.filter(m => m.match_status === 2 && !m.is_cancel);
    const entry = summary[tour.id] = { name: tour.name_en, matches: matches.body.length, finished: finished.length,
      teams: (teams.body.results ?? teams.body).length, latestResult: finished.map(m => m.start_date).sort().at(-1) ?? null };

    if (opts.rosters.includes(tour.id)) {
      const teamList = teams.body.results ?? teams.body;
      const rosters = await mapLimit(teamList, 4, async team => {
        const r = await getAllPages(`player-public/all_players_search/?tournament=${tour.id}&tournament_team=${team.id}&page=1`);
        return { team: team.id, url: r.url, retrievedAt: r.retrievedAt, players: r.body };
      });
      save(join(dir, 'players.json'), { url: `${API}player-public/all_players_search/?tournament=${tour.id}&tournament_team=<team>`,
        retrievedAt: new Date().toISOString(), body: rosters }, manifest, root);
      entry.players = rosters.reduce((n, r) => n + r.players.length, 0);
    }

    if (opts.withPdfs && opts.pdfs.includes(tour.id)) {
      const approved = finished.filter(m => m.is_ca_approve);
      const jobs = approved.flatMap(m => [
        [m.id, 'start_list_public', false], [m.id, 'start_list_public', true], [m.id, 'match_summary_public', false]]);
      const got = await mapLimit(jobs, 3, ([id, type, thai]) => downloadPdf(id, tour.id, type, thai, manifest, errors, RAW));
      entry.pdfs = { downloaded: got.filter(g => !g.cached && !g.failed).length, cached: got.filter(g => g.cached).length,
        failed: got.filter(g => g.failed).length };
    }
    log(`  ${entry.finished}/${entry.matches} played · latest ${entry.latestResult ?? '—'}` +
      (entry.players ? ` · ${entry.players} players` : '') + (entry.pdfs ? ` · PDFs +${entry.pdfs.downloaded} (${entry.pdfs.failed} failed)` : ''));
  }

  const runRecord = { startedAt, finishedAt: new Date().toISOString(), seasonId, source: API, summary, errors,
    files: manifest.filter(m => !m.local) };
  writeFileSync(join(base, 'manifest.json'), JSON.stringify(runRecord, null, 1) + '\n');
  mkdirSync(DATA, { recursive: true });
  appendFileSync(join(DATA, 'runs.jsonl'), JSON.stringify({ startedAt, finishedAt: runRecord.finishedAt, seasonId, summary,
    errors: errors.length }) + '\n');
  if (opts.withPdfs) {
    mkdirSync(RAW, { recursive: true });
    const pdfLog = join(RAW, 'pdf-manifest.jsonl');
    for (const m of manifest.filter(m => m.local)) appendFileSync(pdfLog, JSON.stringify(m) + '\n');
  }
  return runRecord;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().then(r => {
    console.log(`\nDone ${r.finishedAt}. ${r.files.length} files saved, ${r.errors.length} warnings.`);
    for (const e of r.errors.slice(0, 20)) console.log('  ! ' + e);
  }).catch(error => { console.error('SYNC FAILED: ' + error.message); process.exit(1); });
}
