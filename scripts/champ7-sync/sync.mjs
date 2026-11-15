#!/usr/bin/env node
/**
 * champ7-sync — download the Channel 7HD schools 7-a-side football competition ("บอล 7 สี": ฟุตบอลนักเรียน 7 คน
 * แชมป์กีฬา 7HD แชมเปียน คัพ) into the repo (owner, 16 Nov 2026: "บอล 7 สี … แยกออกมาเป็นอีกปุ่ม").
 *
 * Source: the public JSON endpoints the competition site itself reads (https://www.ch7.com/champ7hd/api/bff/…, the
 * site's own proxy), plus the competition home page for the published top-scorer list and the hall of champions.
 * Read-only HTTP GETs, no credentials, no database. Each body is stored with its URL, retrieval time and SHA-256.
 * A body is rewritten only when its content changed, so a run with nothing new changes no file and commits nothing.
 *
 * Output (committed):  data/champ7/<slug>/{event,competitions,venues,matches,home-features}.json + manifest.json
 *                      data/champ7/runs.jsonl  (one line per run that changed something)
 *                      data/public/champ7-<slug>.json, data/public/champ7-index.json  (build.mjs)
 *
 * Usage: node scripts/champ7-sync/sync.mjs [--event=football2026]
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, existsSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';

export const SITE = 'https://www.ch7.com/champ7hd';
export const API = `${SITE}/api/bff`;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const UA = 'Mozilla/5.0 (compatible; ProjectGM-DataSync/1.0; read-only)';

export const sha256 = data => createHash('sha256').update(data).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function parseArgs(argv) {
  const opts = { event: 'football2026' };
  for (const a of argv) {
    const [k, v] = a.replace(/^--/, '').split('=');
    if (k === 'event' && /^[a-z0-9-]{3,40}$/.test(v ?? '')) opts.event = v;
  }
  return opts;
}

async function get(url, kind, { tries = 3, fetchImpl = fetch } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetchImpl(url, { headers: { accept: kind === 'json' ? 'application/json' : 'text/html', 'user-agent': UA },
        signal: AbortSignal.timeout(45000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = kind === 'json' ? await res.json() : await res.text();
      if (kind === 'json' && body?.statusCode && body.statusCode !== 200) throw new Error(`statusCode ${body.statusCode}`);
      return { url, retrievedAt: new Date().toISOString(), body };
    } catch (error) {
      if (attempt >= tries) throw new Error(`${url}: ${error.message}`);
      await sleep(1500 * attempt);
    }
  }
}

/** All pages of a list endpoint ({data:[], pagination:{total,limit,page}}), joined into one body. */
async function getList(path, params, opts) {
  const first = await get(`${API}${path}?${new URLSearchParams({ ...params, page: '1' })}`, 'json', opts);
  const data = [...(first.body.data ?? [])];
  const total = Number(first.body.pagination?.total ?? data.length), limit = Number(first.body.pagination?.limit ?? data.length) || 1;
  for (let page = 2; data.length < total && page <= 50; page++) {
    const next = await get(`${API}${path}?${new URLSearchParams({ ...params, page: String(page) })}`, 'json', opts);
    data.push(...(next.body.data ?? []));
    if (!(next.body.data ?? []).length || page * limit >= total) break;
  }
  return { ...first, body: { ...first.body, data } };
}

/** The objects a Next.js page sends in its flight data (self.__next_f.push([1,"…"]) scripts), joined as one string. */
export function flightOf(html) {
  const out = [];
  const re = /self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g;
  let m;
  while ((m = re.exec(html))) { try { const p = JSON.parse(m[1]); if (typeof p[1] === 'string') out.push(p[1]); } catch { /* not a data chunk */ } }
  return out.join('');
}

/** The JSON value (object or array) that starts at `start` in `text`. */
export function balanced(text, start) {
  let depth = 0, inString = false, escaped = false;
  for (let k = start; k < text.length; k++) {
    const c = text[k];
    if (inString) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') inString = false; continue; }
    if (c === '"') { inString = true; continue; }
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') { depth--; if (depth === 0) return text.slice(start, k + 1); }
  }
  return null;
}

/**
 * The published top-scorer list ("อันดับดาวซัลโว": the site's feature objects that carry goldenBootPlayers) and the hall
 * of champions (the home page's `achievements`), exactly as the page sends them.
 */
export function homeFeatures(html) {
  const flight = flightOf(html);
  const features = [];
  for (let p = flight.indexOf('{"contentType":'); p >= 0; p = flight.indexOf('{"contentType":', p + 15)) {
    const text = balanced(flight, p);
    try { const o = JSON.parse(text); if (Array.isArray(o?.visibilityRules?.goldenBootPlayers)) features.push(o); } catch { /* skip */ }
  }
  let achievements = [];
  const at = flight.indexOf('"achievements":[');
  if (at >= 0) { try { achievements = JSON.parse(balanced(flight, flight.indexOf('[', at))); } catch { achievements = []; } }
  return { goldenBoot: features, achievements };
}

/** Write `body` to `file` when it changed; returns its manifest entry (the old one when nothing changed). */
function keep(file, record, previous, root) {
  const text = JSON.stringify(record.body, null, 1) + '\n';
  const hash = sha256(text), rel = file.slice(root.length + 1).replaceAll('\\', '/');
  const old = previous.find(f => f.file === rel);
  if (old && old.sha256 === hash && existsSync(file)) return { entry: old, changed: false };
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return { entry: { file: rel, url: record.url, retrievedAt: record.retrievedAt, sha256: hash, ...record.extra }, changed: true };
}

export async function run(opts = parseArgs(process.argv.slice(2)), log = console.log, root = ROOT, fetchImpl = fetch) {
  const startedAt = new Date().toISOString();
  const base = join(root, 'data', 'champ7', opts.event);
  const manifestFile = join(base, 'manifest.json');
  const previous = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')).files ?? [] : [];
  const o = { fetchImpl };

  const event = await get(`${API}/sport-events/slug/${opts.event}`, 'json', o);
  const id = event.body?.data?.id;
  if (!Number.isInteger(id)) throw new Error(`No sport event for ${opts.event}`);
  const competitions = await getList('/competitions', { sportEventId: String(id), showLastMatch: 'true', limit: '1000' }, o);
  const venues = await getList('/venues', { isActive: 'true', limit: '1000', sort: 'name', order: 'asc' }, o);
  const matches = await getList('/matches', { sportEventId: String(id), limit: '1000', sort: 'startTime', order: 'asc', upcoming: 'false' }, o);
  if (!matches.body.data.length) throw new Error('The match list came back empty; nothing is changed.');
  const home = await get(`${SITE}/${opts.event}/home`, 'html', o);
  const features = homeFeatures(home.body);
  const homeRecord = { url: home.url, retrievedAt: home.retrievedAt, body: features, extra: { pageSha256: sha256(home.body) } };

  const results = [
    keep(join(base, 'event.json'), event, previous, root),
    keep(join(base, 'competitions.json'), competitions, previous, root),
    keep(join(base, 'venues.json'), venues, previous, root),
    keep(join(base, 'matches.json'), matches, previous, root),
    keep(join(base, 'home-features.json'), homeRecord, previous, root),
  ];
  const changed = results.some(r => r.changed) || !existsSync(join(root, 'data', 'public', `champ7-${opts.event}.json`));
  const games = matches.body.data.reduce((n, m) => n + (m.matchDetail?.matchResult?.matches?.length ?? 0), 0);
  log(`${opts.event}: ${matches.body.data.length} sessions, ${games} matches, ${features.goldenBoot.length ? 'top scorers' : 'no top scorers'}, ${features.achievements.length} past champions`);
  if (!changed) { log('No changes.'); return { changed: false }; }

  const files = results.map(r => r.entry);
  writeFileSync(manifestFile, JSON.stringify({ event: opts.event, sportEventId: id, source: API, files }, null, 1) + '\n');
  const summary = build({ root, event: opts.event, log });
  mkdirSync(join(root, 'data', 'champ7'), { recursive: true });
  appendFileSync(join(root, 'data', 'champ7', 'runs.jsonl'), JSON.stringify({ startedAt, finishedAt: new Date().toISOString(), event: opts.event,
    changed: results.filter(r => r.changed).map(r => r.entry.file), summary }) + '\n');
  return { changed: true, summary };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch(error => { console.error(error.message); process.exit(1); });
}
