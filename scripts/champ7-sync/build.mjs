#!/usr/bin/env node
/**
 * Builds the published บอล 7 สี file (data/public/champ7-<slug>.json) from the bodies champ7-sync stored. Only what the
 * competition site published: sessions (a day at a venue, with its broadcast page), every match (number, round, สาย,
 * time, the two schools, the score and the penalty shoot-out), the round list, the published top scorers and the hall
 * of champions. Nothing is worked out here that the page does not show as such; winners, paths and totals are counted
 * in the page from these rows (application/champ7.ts).
 *
 * Publish gate: a build that would lose results already published (matches gone, or more than three scores taken
 * back) stops with an error, so the site keeps the previous file.
 *
 * Usage: node scripts/champ7-sync/build.mjs [--event=football2026]
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

// Text as published, with any markup the site's editor left in it ("<br class='block md:hidden' />") taken out.
const clean = s => typeof s === 'string' ? s.replace(/<br\s*[^>]*>/gi, ' ').replace(/<\/?[a-z][^>]*>/gi, '').replace(/\s+/g, ' ').trim() : '';
/** A published score: "3" → 3; blank (not played yet) → null. */
export const score = s => { const t = clean(String(s ?? '')); return /^\d{1,2}$/.test(t) ? Number(t) : null; };
const url = s => typeof s === 'string' && /^https:\/\/[^\s"]+$/.test(s) ? s : null;
const day = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
const clock = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}[ T](\d{2}:\d{2})/.test(s) ? s.match(/[ T](\d{2}:\d{2})/)[1] : null;

/** "สาย 14" → 14; anything else stays as published in `group`. */
export function lineOf(group) {
  const g = clean(group), m = g.match(/^สาย\s*(\d{1,3})$/);
  return m ? { line: Number(m[1]) } : g ? { group: g } : {};
}

/** The rows of one published match, or null when it has no number or no schools. */
export function gameOf(g, session) {
  const no = Number(clean(String(g?.matchNo ?? '')));
  const a = clean(g?.teamA?.team) || clean(g?.teamA?.school), b = clean(g?.teamB?.team) || clean(g?.teamB?.school);
  if (!Number.isInteger(no) || no <= 0 || !a || !b) return null;
  const sa = score(g.teamA?.score), sb = score(g.teamB?.score);
  const shootout = (Array.isArray(g.penaltyKicks) ? g.penaltyKicks : []).find(p => p?.status === true);
  const pa = shootout ? score(shootout.scoreA) : null, pb = shootout ? score(shootout.scoreB) : null;
  // The site writes "08:30" in some rounds and "08.55" in others.
  const hm = clean(g.time).match(/^(\d{1,2})[.:](\d{2})(?:\s*น\.)?$/);
  const time = hm && Number(hm[1]) < 24 && Number(hm[2]) < 60 ? `${hm[1].padStart(2, '0')}:${hm[2]}` : null;
  const out = { no, round: clean(g.round) || clean(g.phase) || session.round, ...lineOf(g.group), date: session.date, time,
    session: session.id, venue: session.venue, a, b, sa: sa !== null && sb !== null ? sa : null, sb: sa !== null && sb !== null ? sb : null };
  if (pa !== null && pb !== null && out.sa !== null && out.sa === out.sb) { out.pa = pa; out.pb = pb; }
  return out;
}

/** Rounds in the competition's own order (its display order), then any round only the matches name. */
export function roundsOf(competitions, games) {
  const byName = new Map();
  const list = [...competitions].filter(c => clean(c?.name)).sort((x, y) => (x.displayOrder ?? 0) - (y.displayOrder ?? 0) || (x.id ?? 0) - (y.id ?? 0));
  for (const c of list) {
    const name = clean(c.name), stage = clean(c.competitionGroup);
    const r = byName.get(name) ?? { name, stage: stage || null, order: byName.size, dates: new Set() };
    if (day(c.startDate)) r.dates.add(day(c.startDate));
    byName.set(name, r);
  }
  for (const g of games) if (!byName.has(g.round)) byName.set(g.round, { name: g.round, stage: null, order: byName.size, dates: new Set() });
  const out = [...byName.values()].map(r => {
    const own = games.filter(g => g.round === r.name);
    const dates = [...new Set([...r.dates, ...own.map(g => g.date).filter(Boolean)])].sort();
    return { name: r.name, stage: r.stage, first: dates[0] ?? null, last: dates.at(-1) ?? null, matches: own.length,
      played: own.filter(g => g.sa !== null).length };
  });
  // Rounds that have matches keep the date order (the site lists some later rounds before it has dates for them).
  return out.sort((x, y) => (x.first && y.first ? x.first.localeCompare(y.first) : x.first ? -1 : y.first ? 1 : 0)
    || byName.get(x.name).order - byName.get(y.name).order);
}

/** The published top scorers (the most recently updated list) with the site's rank (same goals, same rank). */
export function scorersOf(features) {
  const lists = (features?.goldenBoot ?? []).filter(f => f?.isVisible !== false && Array.isArray(f?.visibilityRules?.goldenBootPlayers));
  const list = lists.sort((x, y) => String(y.updatedAt ?? '').localeCompare(String(x.updatedAt ?? '')))[0]?.visibilityRules.goldenBootPlayers ?? [];
  const rows = list.map(p => ({ name: clean(p?.playerName), school: clean(p?.schoolName), goals: Number(p?.goals) }))
    .filter(p => p.name && p.school && Number.isInteger(p.goals) && p.goals > 0)
    .sort((x, y) => y.goals - x.goals || x.name.localeCompare(y.name, 'th'));
  const goals = [...new Set(rows.map(r => r.goals))];
  return rows.map(r => ({ rank: goals.indexOf(r.goals) + 1, ...r }));
}

/** Past champions as published: year, school, the highlights (best player, top scorer …) and the results PDF. */
export function championsOf(features) {
  return (features?.achievements ?? []).map(a => ({
    year: Number(a?.year) || Number(clean(a?.roundTitle)) || null,
    school: clean(a?.schoolName),
    highlights: (Array.isArray(a?.highlights) ? a.highlights : []).map(h => ({ label: clean(h?.label), value: clean(h?.value), order: Number(h?.displayOrder) || 0 }))
      .filter(h => h.label && h.value).sort((x, y) => x.order - y.order).map(({ label, value }) => ({ label, value })),
    results: a?.actionButton?.enable !== false && a?.actionButton?.visible !== false ? url(a?.actionButton?.url) : null,
  })).filter(c => c.year && c.school).sort((x, y) => y.year - x.year);
}

export function buildPublic(raw, generatedAt = new Date().toISOString()) {
  const ev = raw.event?.data ?? {};
  const venuesById = new Map((raw.venues?.data ?? []).map(v => [v.id, v]));
  const sessions = [], games = [];
  for (const m of raw.matches?.data ?? []) {
    const date = day(m.startTime);
    if (!Number.isInteger(m.id) || !date) continue;
    const live = m.matchDetail?.liveStream ?? {};
    const session = { id: m.id, round: clean(m.roundName), venue: Number.isInteger(m.venueId) ? m.venueId : null, date, start: clock(m.startTime),
      title: clean(live.name) || null, watch: url(live.url) };
    sessions.push(session);
    for (const g of m.matchDetail?.matchResult?.matches ?? []) { const row = gameOf(g, session); if (row) games.push(row); }
  }
  // One row per match number (the site never repeats one; if it ever did, the later session wins).
  const byNo = new Map(games.map(g => [g.no, g]));
  const list = [...byNo.values()].sort((x, y) => x.date.localeCompare(y.date) || (x.time ?? '').localeCompare(y.time ?? '') || x.no - y.no);
  const usedVenues = [...new Set(sessions.map(s => s.venue).filter(v => v !== null))];
  const venues = Object.fromEntries(usedVenues.map(id => { const v = venuesById.get(id); return [id, { name: clean(v?.name) || null, label: clean(v?.prefix) || null }]; }));
  const theme = ev.themeConfig?.app ?? {};
  return {
    event: { slug: clean(ev.slug), name: clean(ev.name), year: Number(ev.year) || null, dates: clean(theme.dateText) || null, site: `https://www.ch7.com/champ7hd/${clean(ev.slug)}/home` },
    generatedAt,
    sources: raw.sources ?? [],
    rounds: roundsOf(raw.competitions?.data ?? [], list),
    venues,
    sessions: sessions.sort((x, y) => x.date.localeCompare(y.date) || (x.start ?? '').localeCompare(y.start ?? '') || x.id - y.id),
    matches: list,
    scorers: scorersOf(raw.features),
    champions: championsOf(raw.features),
  };
}

/** Stops the publish when results already published would disappear. */
export function gate(next, previous) {
  if (!next.matches.length) throw new Error('No matches in the new data.');
  if (!previous) return;
  const played = f => f.matches.filter(g => g.sa !== null).length;
  const nos = new Set(next.matches.map(g => g.no));
  const lost = previous.matches.filter(g => !nos.has(g.no));
  if (lost.length > 0) throw new Error(`${lost.length} published matches are missing from the new data (e.g. no. ${lost.slice(0, 5).map(g => g.no).join(', ')}).`);
  // A score or two taken back is a correction on the site; more than that is a broken download.
  if (played(next) < played(previous) - 3) throw new Error(`Matches with a score went from ${played(previous)} to ${played(next)}.`);
}

export function build({ root = ROOT, event = 'football2026', log = console.log } = {}) {
  const base = join(root, 'data', 'champ7', event);
  const read = name => JSON.parse(readFileSync(join(base, `${name}.json`), 'utf8'));
  const manifest = read('manifest');
  const sources = manifest.files.map(f => ({ name: f.file.split('/').pop().replace(/\.json$/, ''), url: f.url, retrievedAt: f.retrievedAt, sha256: f.sha256 }));
  const generatedAt = sources.map(s => s.retrievedAt).sort().at(-1) ?? new Date().toISOString();
  const next = buildPublic({ event: read('event'), competitions: read('competitions'), venues: read('venues'), matches: read('matches'), features: read('home-features'), sources }, generatedAt);
  const outFile = join(root, 'data', 'public', `champ7-${event}.json`);
  const previous = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : null;
  gate(next, previous);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(next) + '\n');
  // The list of บอล 7 สี competitions the page can show (newest first).
  const indexFile = join(root, 'data', 'public', 'champ7-index.json');
  const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : { events: [] };
  const entry = { slug: event, year: next.event.year, name: next.event.name, generatedAt: next.generatedAt, file: `champ7-${event}.json` };
  index.events = [entry, ...index.events.filter(e => e.slug !== event)].sort((x, y) => (y.year ?? 0) - (x.year ?? 0));
  writeFileSync(indexFile, JSON.stringify(index, null, 1) + '\n');
  const summary = { matches: next.matches.length, played: next.matches.filter(g => g.sa !== null).length, rounds: next.rounds.length,
    sessions: next.sessions.length, scorers: next.scorers.length, champions: next.champions.length };
  log(`Built ${outFile.slice(root.length + 1)}: ${JSON.stringify(summary)}`);
  return summary;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const event = process.argv.slice(2).find(a => a.startsWith('--event='))?.split('=')[1] ?? 'football2026';
  try { build({ event }); } catch (error) { console.error(error.message); process.exit(1); }
}
