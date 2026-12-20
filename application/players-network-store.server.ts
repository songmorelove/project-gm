/**
 * Where the players network keeps its data. Owner, 20 Dec 2026: no new service to set up; use what Project GM
 * already has on the same domain. So it lives in the same Upstash Redis as members and "หาทีม", one space per host
 * environment (dev never mixes with live), and only the site writes there (AGENTS.md rule 3):
 *
 *   gm:net:<space>:profiles     HASH  handle → profile JSON (NetworkProfile)
 *   gm:net:<space>:owners       HASH  member id → handle
 *   gm:net:<space>:posts        HASH  post id → post JSON
 *   gm:net:<space>:feed         ZSET  post id scored by time (newest first)
 *
 * Reads stay small (one HGET for a profile, ZREVRANGE + HMGET for a page of the feed) because the free plan counts
 * commands (Back office › Usage shows the month's count). supabase/players/0001_players_network.sql is the
 * Postgres layout for when the network outgrows Redis; nothing uses it yet.
 *
 * Until people make profiles, the sample profiles (handles demo-*) and sample posts stand in, marked "ตัวอย่าง".
 */
import { memberSpace } from "./membership";
import { DEMO_FEED, DEMO_PROFILES } from "./players-network-demo";
import type { FeedPost, NetworkProfile } from "./players-network";
import { storePipeline, usageReady } from "./usage-store.server";
import { isListed, isSeekId, publicView } from "./seeking";
import { getProfile, listProfiles } from "./seeking-store.server";
import { seekPost, seekToNetwork } from "./players-network-seek";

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
    if (isSeekId(handle) && !handle.startsWith("demo-")) {
      const s = await getProfile(handle).catch(() => null);
      if (s && isListed(s, Date.now())) return seekToNetwork(publicView(s, bangkokDay()), new Date(s.updatedAt).toISOString().slice(0, 10));
    }
  }
  return DEMO_PROFILES.find(p => p.handle === handle) ?? null;
}

export async function feedPosts(env: Env = process.env): Promise<FeedPost[]> {
  if (!usageReady(env)) return DEMO_FEED;
  const own = await storedPosts(env);
  // Everyone who opened "หาทีม" shows in the feed, newest first; samples fill in while the feed is young.
  const now = Date.now(), today = bangkokDay(now);
  const seeking = (await listProfiles().catch(() => [])).filter(p => isListed(p, now)).slice(0, FEED_PAGE)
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
