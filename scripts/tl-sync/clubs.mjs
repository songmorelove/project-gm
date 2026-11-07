#!/usr/bin/env node
/**
 * Club index for the "Change club" picker: every club that plays in a league (Thai League 1, 2, 3) in any
 * synced season, with its official provider club id, names and league (and regional group) per season.
 * Built only from data/public/*.json (official data already downloaded); no network.
 *
 * Usage: node scripts/tl-sync/clubs.mjs   (run after build-public.mjs)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export function clubIndex(datasets) {
  const clubs = new Map();
  // Latest season first, so names are the most recent official spelling.
  for (const d of [...datasets].sort((a, b) => (b.season?.id ?? 0) - (a.season?.id ?? 0))) {
    const kind = d.competition?.kind;
    // A club's level is its senior league; cups and the U-21 league don't set it.
    if (!kind || kind === 'cup' || kind === 'U21') continue;
    const season = d.competition?.seasonLabel ?? d.season?.name;
    for (const t of d.teams ?? []) {
      if (t.clubId === null || t.clubId === undefined) continue;
      const standing = (d.standings ?? []).find(s => s.teamId === t.id);
      const row = clubs.get(t.clubId) ?? { clubId: t.clubId, name: t.name, nameTh: t.nameTh ?? null, seasons: {} };
      // Regional group only matters in Thai League 3.
      const group = kind === 'T3' && standing?.group ? standing.group : null;
      row.seasons[season] = { kind, tournament: d.tournament, group, groupTh: group ? standing.groupTh ?? null : null };
      clubs.set(t.clubId, row);
    }
  }
  return [...clubs.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

export function run(root = ROOT) {
  const pub = join(root, 'data', 'public');
  const index = JSON.parse(readFileSync(join(pub, 'index.json'), 'utf8'));
  const datasets = index.datasets.map(d => JSON.parse(readFileSync(join(pub, d.file), 'utf8')));
  const clubs = clubIndex(datasets);
  writeFileSync(join(pub, 'clubs.json'), JSON.stringify({ generatedAt: index.generatedAt, source: 'data/public/thaileague-*.json (official team lists)', clubs }, null, 1) + '\n');
  return clubs.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(`clubs.json: ${run()} league clubs`);
