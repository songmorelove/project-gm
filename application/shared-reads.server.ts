/**
 * Public pages share what they read from the store (owner, 23 Dec 2026: ready for ads; the free plan allows 500,000
 * commands and 10 GB a month). Before this, every visitor read the same lists again. Now each running copy of the server
 * keeps the replies in memory and hands them to the next visitor:
 *
 * - Every write to a list the public pages show also moves that list's number on (gm:rev:<space>,
 *   usage-store.server.ts). Once a minute one command reads all the numbers; only a list whose number moved is read again.
 *   So another visitor sees a change within a minute, and lists that did not change cost nothing.
 * - Whoever changed something sees it at once: proxy.ts leaves a short cookie (FRESH_COOKIE) on every change, and
 *   freshen() checks the numbers straight away for a browser that has it.
 * - When the store does not answer, or refuses because the month is used up, the pages keep showing the copies.
 *
 * For public pages only. Anything that decides what a person may do, or changes a record, reads the store itself.
 */
import { FRESH_COOKIE } from "./fresh-cookie";
import { onSharedWrite, revKey, storePipeline } from "./usage-store.server";

type Env = Record<string, string | undefined>;
type Command = (string | number)[];
/** storePipeline, or sharedReads: what a read function is given to read with. */
export type Reader = (commands: Command[], env?: Env) => Promise<unknown[]>;

export const CHECK_MS = 60_000;
/** Read again at least this often, whatever the numbers say (a number that failed to move). */
export const MAX_AGE_MS = 30 * 60_000;
const MAX_ENTRIES = 400;

type Entry = { key: string; at: number; value: unknown };
type State = { entries: Map<string, Entry>; loading: Map<string, { key: string; reply: Promise<unknown> }>; revs: Map<string, Map<string, string>>; checked: Map<string, number>; checking: Map<string, Promise<void>> };
// One per process: Next.js may load this module more than once (pages, API routes).
const state = (): State => { const g = globalThis as { __gmSharedReads?: State };
  return g.__gmSharedReads ??= { entries: new Map(), loading: new Map(), revs: new Map(), checked: new Map(), checking: new Map() }; };
const lower = (flat: unknown) => { const m = new Map<string, string>(); if (Array.isArray(flat)) for (let i = 0; i + 1 < flat.length; i += 2) m.set(String(flat[i]), String(flat[i + 1])); return m; };

function forget(key: string) {
  const s = state();
  for (const [id, e] of s.entries) if (e.key === key) s.entries.delete(id);
  // A read under way may have started before the change: its reply still goes to who asked, but is not kept.
  for (const [id, l] of s.loading) if (l.key === key) s.loading.delete(id);
}
onSharedWrite((key, rev) => {
  forget(key);
  // This copy made the change, so its own number moves on too, unless someone else's change came in between.
  const known = state().revs.get(revKey(key));
  if (known && rev === Number(known.get(key) ?? 0) + 1) known.set(key, String(rev));
});

/** Reads the numbers and drops the lists that changed. A store that does not answer leaves everything as it is. */
async function check(rk: string, env: Env) {
  const s = state();
  try {
    const [flat] = await storePipeline([["HGETALL", rk]], env);
    const now = lower(flat), before = s.revs.get(rk);
    if (before) for (const key of new Set([...now.keys(), ...before.keys()])) if (now.get(key) !== before.get(key)) forget(key);
    s.revs.set(rk, now);
  } catch { /* the copies stay; asked again in a minute */ }
  s.checked.set(rk, Date.now());
}

/** A browser that just changed something: look at the numbers now, not at the next minute. */
export async function freshen(cookieHeader: string | null, env: Env = process.env) {
  if (!cookieHeader || !new RegExp(`(?:^|;\\s*)${FRESH_COOKIE}=1`).test(cookieHeader)) return;
  await Promise.all([...state().revs.keys()].map(rk => check(rk, env)));
}

const maps = new WeakMap<object, Map<string, string>>();
/** One field or several from a whole hash already in memory. */
function fromWhole(c: Command): { value: unknown } | null {
  const op = String(c[0]);
  if (op !== "HGET" && op !== "HMGET") return null;
  const e = state().entries.get(JSON.stringify(["HGETALL", c[1]]));
  if (!e || !Array.isArray(e.value) || Date.now() - e.at >= MAX_AGE_MS) return null;
  let m = maps.get(e.value);
  if (!m) maps.set(e.value, m = lower(e.value));
  return { value: op === "HGET" ? m.get(String(c[2])) ?? null : c.slice(2).map(f => m.get(String(f)) ?? null) };
}

/** Like storePipeline, for reads on the lists the public pages show. Replies are shared: never change one in place. */
export const sharedReads: Reader = async (commands, env = process.env) => {
  const s = state();
  for (const rk of new Set(commands.map(c => revKey(String(c[1]))))) {
    if (Date.now() - (s.checked.get(rk) ?? 0) < CHECK_MS) continue;
    let p = s.checking.get(rk);
    if (!p) { p = check(rk, env).finally(() => s.checking.delete(rk)); s.checking.set(rk, p); }
    await p;
  }
  const ids = commands.map(c => JSON.stringify(c)), out: (unknown | Promise<unknown>)[] = [], missing: number[] = [];
  ids.forEach((id, i) => {
    const e = s.entries.get(id);
    if (e && Date.now() - e.at < MAX_AGE_MS) { s.entries.delete(id); s.entries.set(id, e); out[i] = e.value; return; }
    const whole = fromWhole(commands[i]);
    if (whole) { out[i] = whole.value; return; }
    const l = s.loading.get(id);
    if (l) out[i] = l.reply; else missing.push(i);
  });
  if (missing.length) {
    const all = storePipeline(missing.map(i => commands[i]), env);
    missing.forEach((i, n) => {
      const id = ids[i], key = String(commands[i][1]);
      const mine = { key, reply: all.then(r => {
        if (s.loading.get(id) === mine) {
          s.loading.delete(id); s.entries.delete(id); s.entries.set(id, { key, at: Date.now(), value: r[n] });
          while (s.entries.size > MAX_ENTRIES) s.entries.delete(s.entries.keys().next().value as string);
        }
        return r[n];
      }, err => {
        if (s.loading.get(id) === mine) s.loading.delete(id);
        const old = s.entries.get(id);
        if (old) return old.value;
        throw err;
      }) };
      s.loading.set(id, mine); out[i] = mine.reply;
    });
  }
  return Promise.all(out);
};

const parsed = new WeakMap<object, unknown>();
/** What `make` built from a reply, built once for as long as that reply is kept. */
export function madeOnce<T>(reply: unknown, make: () => T): T {
  if (!reply || typeof reply !== "object") return make();
  if (!parsed.has(reply)) parsed.set(reply, make());
  return parsed.get(reply) as T;
}
