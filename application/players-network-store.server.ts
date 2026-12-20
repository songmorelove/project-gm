/**
 * Where the players network keeps its data. Owner, 20 Dec 2026: no new service to set up; use what Project GM
 * already has on the same domain. So it lives in the same Upstash Redis as members and "หาทีม", one space per host
 * environment (dev never mixes with live), and only the site writes there (AGENTS.md rule 3):
 *
 *   gm:net:<space>:profiles     HASH  handle → profile JSON (NetworkProfile)
 *   gm:net:<space>:owners       HASH  member id → handle
 *   gm:net:<space>:posts        HASH  post id → post JSON
 *   gm:net:<space>:feed         ZSET  post id scored by time (newest first)
 *   gm:net:<space>:extras       HASH  หาทีม profile id → the profile's own parts JSON (players-network-extras.ts)
 *   gm:net:<space>:following    HASH  member id → JSON list of the profile handles they follow (newest first)
 *   gm:net:<space>:followers    HASH  profile handle → how many follow it
 *
 * Reads stay small (one HGET for a profile, ZREVRANGE + HMGET for a page of the feed) because the free plan counts
 * commands (Back office › Usage shows the month's count). supabase/players/0001_players_network.sql is the
 * Postgres layout for when the network outgrows Redis; nothing uses it yet.
 *
 * Until people make profiles, the sample profiles (handles demo-*) and sample posts stand in, marked "ตัวอย่าง".
 */
import { memberSpace } from "./membership";
import { membershipLive, sessionMember } from "./member-status.server";
import { DEMO_FEED, DEMO_PROFILES } from "./players-network-demo";
import type { FeedPost, NetworkProfile } from "./players-network";
import { storePipeline, usageReady } from "./usage-store.server";
import { isListed, isSeekId, publicView } from "./seeking";
import { getProfile, listProfiles } from "./seeking-store.server";
import { seekPost, seekToNetwork } from "./players-network-seek";
import { readExtras, withExtras, type ProfileExtras } from "./players-network-extras";

const bangkokDay = (now = Date.now()) => new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
const ago = (ms: number, now = Date.now()) => {
  const m = Math.max(1, Math.round((now - ms) / 60_000));
  return m < 60 ? `${m} นาที` : m < 1440 ? `${Math.round(m / 60)} ชม.` : `${Math.round(m / 1440)} วัน`;
};

type Env = Record<string, string | undefined>;
export const netKey = (name: string, env: Env = process.env) => `gm:net:${memberSpace(env)}:${name}`;
const FEED_PAGE = 20;

const parse = <T>(json: unknown): T | null => { try { return typeof json === "string" ? JSON.parse(json) as T : null; } catch { return null; } };

export async function profileByHandle(handle: string, env: Env = process.env): Promise<NetworkProfile | null> {
  if (usageReady(env)) {
    const [json] = await storePipeline([["HGET", netKey("profiles", env), handle]], env).catch(() => [null]);
    const p = parse<NetworkProfile>(json);
    if (p) return p;
    // A live "หาทีม" profile is a network profile too (application/players-network-seek.ts).
    // Sprint 2: the profile stays up after the 60 days of "หาทีม" (like a LinkedIn profile); only "เปิดหาทีม" ends.
    if (isSeekId(handle) && !handle.startsWith("demo-")) {
      const s = await getProfile(handle).catch(() => null);
      if (s && (s.status === "active" || s.status === "found")) {
        const view = publicView(s, bangkokDay());
        const base = { ...seekToNetwork(view, new Date(s.updatedAt).toISOString().slice(0, 10)), seeking: isListed(s, Date.now()) };
        return withExtras(base, await getExtras(handle, env).catch(() => null), view.minor);
      }
    }
  }
  return DEMO_PROFILES.find(p => p.handle === handle) ?? null;
}

export async function feedPosts(env: Env = process.env): Promise<FeedPost[]> {
  if (!usageReady(env)) return DEMO_FEED;
  const own = await storedPosts(env);
  // Everyone who opened "หาทีม" shows in the feed, newest first; samples fill in while the feed is young.
  const now = Date.now(), today = bangkokDay(now);
  const listed = (await listProfiles().catch(() => [])).filter(p => isListed(p, now)).slice(0, FEED_PAGE);
  // A person who turned "show in the feed" off is left out (one HMGET for the page).
  const extras = await extrasOf(listed.map(p => p.id), env).catch(() => new Map<string, ProfileExtras>());
  const seeking = listed.filter(p => extras.get(p.id)?.inFeed !== false)
    .map(p => ({ at: p.updatedAt, post: seekPost(publicView(p, today), ago(p.updatedAt, now)) }));
  const real = [...own, ...seeking].sort((a, b) => b.at - a.at).map(x => x.post);
  return real.length >= 5 ? real : [...real, ...DEMO_FEED];
}

async function storedPosts(env: Env): Promise<{ at: number; post: FeedPost }[]> {
  {
    const [ids] = await storePipeline([["ZREVRANGE", netKey("feed", env), 0, FEED_PAGE - 1]], env).catch(() => [null]);
    const list = Array.isArray(ids) ? ids.map(String) : [];
    if (list.length) {
      const [rows] = await storePipeline([["HMGET", netKey("posts", env), ...list]], env).catch(() => [null]);
      return (Array.isArray(rows) ? rows : []).map(r => parse<FeedPost & { at?: number }>(r)).filter((p): p is FeedPost & { at?: number } => !!p).map(p => ({ at: p.at ?? 0, post: p }));
    }
  }
  return [];
}

export async function getExtras(id: string, env: Env = process.env): Promise<ProfileExtras | null> {
  const [json] = await storePipeline([["HGET", netKey("extras", env), id]], env);
  return readExtras(json);
}
async function extrasOf(ids: string[], env: Env): Promise<Map<string, ProfileExtras>> {
  const out = new Map<string, ProfileExtras>();
  if (!ids.length) return out;
  const [rows] = await storePipeline([["HMGET", netKey("extras", env), ...ids]], env);
  (Array.isArray(rows) ? rows : []).forEach((r, i) => { const x = readExtras(r); if (x) out.set(ids[i], x); });
  return out;
}
export async function saveExtras(id: string, x: ProfileExtras, env: Env = process.env) {
  await storePipeline([["HSET", netKey("extras", env), id, JSON.stringify(x)]], env);
}
export async function deleteExtras(id: string, env: Env = process.env) {
  await storePipeline([["HDEL", netKey("extras", env), id]], env);
}

/** Every profile that is up (หาทีม active or found), with its own parts, newest first: the "หาคน" list. */
export async function listNetworkProfiles(env: Env = process.env): Promise<NetworkProfile[]> {
  if (!usageReady(env)) return [];
  const now = Date.now(), today = bangkokDay(now);
  const up = (await listProfiles().catch(() => [])).filter(p => p.status === "active" || p.status === "found");
  const extras = await extrasOf(up.map(p => p.id), env).catch(() => new Map<string, ProfileExtras>());
  return up.map(s => { const v = publicView(s, today);
    return withExtras({ ...seekToNetwork(v, new Date(s.updatedAt).toISOString().slice(0, 10)), seeking: isListed(s, now) }, extras.get(s.id) ?? null, v.minor); });
}

export const FOLLOW_MAX = 1000;
export async function followingOf(member: string, env: Env = process.env): Promise<string[]> {
  const [json] = await storePipeline([["HGET", netKey("following", env), member]], env);
  const list = parse<unknown[]>(json);
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
}
/** Follow or stop following; the count moves only when the list really changed. */
export async function setFollow(member: string, handle: string, on: boolean, env: Env = process.env): Promise<string[]> {
  const now = await followingOf(member, env);
  const has = now.includes(handle);
  if (has === on) return now;
  const next = on ? [handle, ...now].slice(0, FOLLOW_MAX) : now.filter(h => h !== handle);
  await storePipeline([["HSET", netKey("following", env), member, JSON.stringify(next)], ["HINCRBY", netKey("followers", env), handle, on ? 1 : -1]], env);
  return next;
}
export async function followerCounts(handles: string[], env: Env = process.env): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!handles.length) return out;
  const [rows] = await storePipeline([["HMGET", netKey("followers", env), ...handles]], env);
  (Array.isArray(rows) ? rows : []).forEach((r, i) => out.set(handles[i], Math.max(0, Number(r) || 0)));
  return out;
}

/** The signed-in visitor of a server page (cookies), or null. */
export async function viewerOf(cookieHeader: string | null, env: Env = process.env): Promise<{ id: string } | null> {
  if (!membershipLive(env)) return null;
  const m = await sessionMember(cookieHeader, env).catch(() => null);
  return m ? { id: m.id } : null;
}
