import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';

const base = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/club-crests.json', base)));
const snapshot = JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/official-snapshot.json', base)));
test('every current league club has exactly one crest mapping', () => {
  assert.equal(manifest.clubs.length, 18);
  assert.deepEqual(manifest.clubs.map(c => c.name).sort(), snapshot.standings.map(r => r[1]).sort());
  assert.equal(new Set(manifest.clubs.map(c => c.src)).size, 18);
});
test('all crest files decode and retain original proportions', async () => {
  for (const club of manifest.clubs) {
    const bytes = readFileSync(new URL('public' + club.src, base));
    const image = await sharp(bytes).metadata();
    assert.ok(image.width >= 48 && image.height >= 48, club.name);
    assert.match(club.sourceUrl, /^https:\/\/competition\.tl\.prod\.c0d1um\.io\/media\/tournament_team\/logo\//);
  }
});
