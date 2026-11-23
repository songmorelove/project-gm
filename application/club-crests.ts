/**
 * Crest image for a club name: the official crest downloaded by scripts/tl-sync/crests.mjs
 * (data/public/club-crests.json), else the earlier Thai League 2 reference set. Presentation only.
 */
import official from '../data/public/club-crests.json';
import legacy from '../data-staging/thai-league-2/2026-27/club-crests.json';
import small from '../data/public/crest-thumbs.json';

const key = (name: string) => name.toUpperCase().replace(/\s+/g, ' ').trim();
const byName = new Map<string, string>();
for (const c of legacy.clubs) byName.set(key(c.name), c.src);
for (const c of (official as { clubs: { name: string; src: string }[] }).clubs) byName.set(key(c.name), c.src);

// Pages show the 256 px WebP copy (scripts/tl-sync/crest-thumbs.mjs; ~15 KB instead of ~140 KB, 9 Nov 2026 for phones);
// a crest without a copy shows the original.
const thumbs = (small as { thumbs: Record<string, { thumb: string }> }).thumbs;
const shown = (src: string | undefined) => (src && thumbs[src]?.thumb) || src;

// Every small crest in one download (public launch, 23 Nov 2026: a first visit made 20–40 crest requests, each counted on
// Vercel's plan): /assets/crest-pack.json maps each 256 px copy to a 64 px data URL (scripts/copy-public-data.mjs).
// app/football-data.tsx sets it once the season is in, after the page has hydrated; until then, and for a crest the pack
// does not have, the 256 px copy is used.
let pack: Record<string, string> | null = null;
// Whether the pack is on its way, so a crest drawn in the meantime can wait for it instead of downloading its own copy
// (a club page draws the bundled Thai League 2 table before the season arrives). Read by app/club-crest.tsx.
type PackState = 'idle' | 'pending' | 'ready' | 'none';
let state: PackState = 'idle';
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
export const subscribeCrestPack = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const crestPackState = (): PackState => state;
export function crestPackPending() { if (state === 'idle') { state = 'pending'; emit(); } }
/** The pack once it is in (or null when there is none: crests then load one by one). */
export function setCrestPack(p: Record<string, string> | null) { pack = p; state = p ? 'ready' : 'none'; emit(); }

/** The crest for small places (under 30 px): from the pack when it is in, else the 256 px copy. */
export function crestSrc(name: string | null | undefined): string | undefined {
  const src = name ? shown(byName.get(key(name))) : undefined;
  return (src && pack?.[src]) || src;
}
/** The 256 px copy, for crests shown 30 px or larger (64 px would look soft there on a phone). */
export function crestThumb(name: string | null | undefined): string | undefined {
  return name ? shown(byName.get(key(name))) : undefined;
}
/** The downloaded original (full size), e.g. for print. */
export function crestOriginal(name: string | null | undefined): string | undefined {
  return name ? byName.get(key(name)) : undefined;
}
