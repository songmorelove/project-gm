#!/usr/bin/env node
/**
 * Club crests from the official team records (the `logo` URL published with each tournament team).
 * Downloads each crest once into public/assets/clubs/tl/ so the app works offline, and writes
 * data/public/club-crests.json with the source URL, retrieval time and SHA-256 of every file.
 * Read-only HTTP GETs; a crest that cannot be downloaded is left out (the app shows initials).
 *
 * Usage: node scripts/tl-sync/crests.mjs   (run after build-public.mjs)
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sha256 = data => createHash('sha256').update(data).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const crestKey = name => String(name ?? '').toUpperCase().replace(/\s+/g, ' ').trim();

/** One crest per club name, taking the most recent season's logo (index lists the latest season first). */
export function crestSources(datasets) {
  const byName = new Map();
  for (const d of datasets) for (const t of d.teams ?? []) {
    const key = crestKey(t.name);
    if (!key || !t.logo || byName.has(key)) continue;
    byName.set(key, { name: t.name, nameTh: t.nameTh ?? null, clubId: t.clubId ?? null, sourceUrl: t.logo });
  }
  return [...byName.values()];
}

const fileName = c => `${c.clubId !== null ? `club-${c.clubId}` : `team-${sha256(crestKey(c.name)).slice(0, 12)}`}${(extname(new URL(c.sourceUrl).pathname) || '.jpg').toLowerCase()}`;

export async function run(log = console.log, root = ROOT, fetchImpl = fetch) {
  const pub = join(root, 'data', 'public');
  const index = JSON.parse(readFileSync(join(pub, 'index.json'), 'utf8'));
  // Senior competitions first, so a club's crest is its senior one, not its U-21 team's.
  const datasets = [...index.datasets].sort((a, b) => b.season - a.season || Number(a.kind === 'U21') - Number(b.kind === 'U21'))
    .map(d => JSON.parse(readFileSync(join(pub, d.file), 'utf8')));
  const out = join(root, 'public', 'assets', 'clubs', 'tl');
  mkdirSync(out, { recursive: true });
  const manifestPath = join(pub, 'club-crests.json');
  const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).clubs ?? [] : [];
  const known = new Map(previous.map(c => [crestKey(c.name), c]));
  const clubs = [];
  let downloaded = 0, failed = 0;
  for (const c of crestSources(datasets)) {
    const file = fileName(c), path = join(out, file), old = known.get(crestKey(c.name));
    // Keep a crest already downloaded from the same official URL.
    if (old && old.sourceUrl === c.sourceUrl && existsSync(path)) { clubs.push({ ...old, name: c.name, nameTh: c.nameTh }); continue; }
    try {
      const res = await fetchImpl(c.sourceUrl, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!bytes.length) throw new Error('empty file');
      writeFileSync(path, bytes);
      clubs.push({ ...c, src: `/assets/clubs/tl/${file}`, retrievedAt: new Date().toISOString(), sha256: sha256(bytes) });
      downloaded++;
      await sleep(150);
    } catch (error) {
      failed++;
      log(`  crest not downloaded: ${c.name} (${error.message})`);
      if (old && existsSync(path)) clubs.push(old);
    }
  }
  clubs.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  writeFileSync(manifestPath, JSON.stringify({
    generatedAt: new Date().toISOString(),
    source: 'Official team records (logo) from the Thai League competition API',
    usage: 'Shown next to club names in Project GM. Redistribution rights not verified; do not publish outside the demo without permission.',
    clubs,
  }, null, 1) + '\n');
  log(`Crests: ${clubs.length} clubs (${downloaded} downloaded, ${failed} failed, ${readdirSync(out).length} files)`);
  return { clubs: clubs.length, downloaded, failed };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch(error => { console.error(error); process.exit(1); });
}
