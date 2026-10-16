/**
 * Crest image for a club name: the official crest downloaded by scripts/tl-sync/crests.mjs
 * (data/public/club-crests.json), else the earlier Thai League 2 reference set. Presentation only.
 */
import official from '../data/public/club-crests.json';
import legacy from '../data-staging/thai-league-2/2026-27/club-crests.json';

const key = (name: string) => name.toUpperCase().replace(/\s+/g, ' ').trim();
const byName = new Map<string, string>();
for (const c of legacy.clubs) byName.set(key(c.name), c.src);
for (const c of (official as { clubs: { name: string; src: string }[] }).clubs) byName.set(key(c.name), c.src);

export function crestSrc(name: string | null | undefined): string | undefined {
  return name ? byName.get(key(name)) : undefined;
}
