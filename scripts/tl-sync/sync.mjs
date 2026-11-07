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
 * Usage: node scripts/tl-sync/sync.mjs [--seasons=2] [--tournaments=226,224] [--rosters=all|226] [--pdfs=all|226] [--no-pdfs]
 * Defaults: Thai League 1/2/3, FA Cup and League Cup of the latest two seasons, with squads and PDFs.
 * PDFs are cached: a later run only downloads matches it has not seen.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const API = 'https://competition.tl.prod.c0d1um.io/thaileague/api/';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// Senior men's competitions shown on thaileague.co.th (by English name, not by id), and the league's U-21 youth
// league (owner, 7 Nov 2026: "จัดเลยครับผม U-21"), which the site keeps apart from the senior pages.
export const MAIN_COMPETITION = /\bLEAGUE (I|II|III)\b|FA CUP|MUANG ?THAI CUP|LEAGUE CUP|REVO CUP|^REVO THAI LEAGUE$|^MUANG THAI LEAGUE$|^THAI LEAGUE 3\b|\bU-?21 YOUNGSTER LEAGUE\b/i;

const sha256 = data => createHash('sha256').update(data).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function parseArgs(argv) {
  const opts = { tournaments: null, seasons: 2, rosters: 'all', pdfs: 'all', withPdfs: true };
  for (const a of argv) {
    const [k, v] = a.replace(/^--/, '').split('=');
    const ids = () => (v ?? '').split(',').map(Number).filter(Number.isInteger);
    if (k === 'tournaments') opts.tournaments = ids();
    else if (k === 'seasons') opts.seasons = Math.max(1, Number(v) || 1);
    else if (k === 'rosters') opts.rosters = v === 'all' ? 'all' : ids();
    else if (k === 'pdfs') opts.pdfs = v === 'all' ? 'all' : ids();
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

  // Every public tournament (all seasons), then the main competitions of the latest N seasons.
  const pages = await getAllPages('tournament-public/?show_in_public_website=True');
  const all = pages.body;
  const main = all.filter(x => opts.tournaments ? opts.tournaments.includes(x.id) : MAIN_COMPETITION.test((x.name_en ?? '').trim()));
  const seasons = [...new Set(main.map(x => x.season))].sort((a, b) => b - a).slice(0, opts.tournaments ? undefined : opts.seasons);
  if (!seasons.length) throw new Error('No tournaments matched.');
  const wanted = (list, id) => list === 'all' || list.includes(id);
  const runs = [];
  for (const seasonId of seasons) {
    const tournaments = main.filter(x => x.season === seasonId);
    const base = join(DATA, String(seasonId));
    log(`Season ${seasonId}: ${tournaments.map(x => x.name_en.trim()).join(', ')}`);
    save(join(base, 'tournaments.json'), { ...pages, body: all.filter(x => x.season === seasonId) }, manifest, root);
    runs.push(await syncSeason(seasonId, base, tournaments));
  }
  const runRecord = { startedAt, finishedAt: new Date().toISOString(), seasons, source: API, summary, errors,
    files: manifest.filter(m => !m.local) };
  for (const seasonId of seasons) {
    const base = join(DATA, String(seasonId));
    writeFileSync(join(base, 'manifest.json'), JSON.stringify({ ...runRecord, seasonId,
      files: runRecord.files.filter(f => f.file.startsWith(`data/thaileague/${seasonId}/`)) }, null, 1) + '\n');
  }
  mkdirSync(DATA, { recursive: true });
  appendFileSync(join(DATA, 'runs.jsonl'), JSON.stringify({ startedAt, finishedAt: runRecord.finishedAt, seasons, summary,
    errors: errors.length }) + '\n');
  if (opts.withPdfs) {
    mkdirSync(RAW, { recursive: true });
    const pdfLog = join(RAW, 'pdf-manifest.jsonl');
    for (const m of manifest.filter(m => m.local)) appendFileSync(pdfLog, JSON.stringify(m) + '\n');
  }
  return runRecord;

  async function syncSeason(seasonId, base, tournaments) {
    for (const tour of tournaments) {
      const dir = join(base, String(tour.id));
      log(`• ${tour.name_en.trim()} (${tour.id})`);
      const matches = await getAllPages(`match-day-match-public/?tournament=${tour.id}&only_valid_match=true&page=1`);
      save(join(dir, 'matches.json'), matches, manifest, root);
      const teams = await getJson(`tournament-team-dropdown-public/?tournament=${tour.id}`);
      save(join(dir, 'teams.json'), teams, manifest, root);
      const standings = await getJson(`stage-standing-public/dashboard/?tournament=${tour.id}`).catch(e => (errors.push(e.message), null));
      if (standings) save(join(dir, 'standings.json'), standings, manifest, root);
      const scorers = await getJson(`player-public/top_scorers/?tournament=${tour.id}`).catch(e => (errors.push(e.message), null));
      if (scorers) save(join(dir, 'top-scorers.json'), { ...scorers, body: scorers.body.result ?? scorers.body }, manifest, root);

      const finished = matches.body.filter(m => m.match_status === 2 && !m.is_cancel);
      const entry = summary[tour.id] = { season: seasonId, name: tour.name_en.trim(), matches: matches.body.length, finished: finished.length,
        teams: (teams.body.results ?? teams.body).length, latestResult: finished.map(m => m.start_date).sort().at(-1) ?? null };

      if (wanted(opts.rosters, tour.id)) {
        const teamList = teams.body.results ?? teams.body;
        const rosters = await mapLimit(teamList, 4, async team => {
          const r = await getAllPages(`player-public/all_players_search/?tournament=${tour.id}&tournament_team=${team.id}&page=1`);
          return { team: team.id, url: r.url, retrievedAt: r.retrievedAt, players: r.body };
        });
        save(join(dir, 'players.json'), { url: `${API}player-public/all_players_search/?tournament=${tour.id}&tournament_team=<team>`,
          retrievedAt: new Date().toISOString(), body: rosters }, manifest, root);
        entry.players = rosters.reduce((n, r) => n + r.players.length, 0);
      }

      if (opts.withPdfs && wanted(opts.pdfs, tour.id)) {
        const approved = finished.filter(m => m.is_ca_approve);
        // English starting list + match report are what the readers use.
        const jobs = approved.flatMap(m => [[m.id, 'start_list_public', false], [m.id, 'match_summary_public', false]]);
        let done = 0;
      const got = await mapLimit(jobs, 4, async ([id, type, thai]) => {
        const r = await downloadPdf(id, tour.id, type, thai, manifest, errors, RAW);
        if (!r.cached && ++done % 100 === 0) log(`    ${done} new PDFs downloaded…`);
        return r;
      });
        entry.pdfs = { downloaded: got.filter(g => !g.cached && !g.failed).length, cached: got.filter(g => g.cached).length,
          failed: got.filter(g => g.failed).length };
      }
      log(`  ${entry.finished}/${entry.matches} played | latest ${entry.latestResult ?? '—'}` +
        (entry.players ? ` | ${entry.players} players` : '') + (entry.pdfs ? ` | PDFs +${entry.pdfs.downloaded} (${entry.pdfs.failed} failed)` : ''));
    }

  }
}

// When TL_LOG is set (update-data.bat), everything printed also goes to that log file.
if (process.env.TL_LOG) {
  const { appendFileSync: append } = await import('node:fs');
  for (const level of ['log', 'error']) {
    const original = console[level].bind(console);
    console[level] = (...args) => { original(...args); try { append(process.env.TL_LOG, args.join(' ') + '\n'); } catch {} };
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().then(r => {
    console.log(`\nDone ${r.finishedAt}. ${r.files.length} files saved, ${r.errors.length} warnings.`);
    for (const e of r.errors.slice(0, 20)) console.log('  ! ' + e);
  }).catch(error => { console.error('SYNC FAILED: ' + error.message); process.exit(1); });
}
