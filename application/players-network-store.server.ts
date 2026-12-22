/**
 * Where the players network keeps its data. Owner, 20 Dec 2026: no new service to set up; use what Project GM
 * already has on the same domain. So it lives in the same Upstash Redis as members and "หาทีม", one space per host
 * environment (dev never mixes with live), and only the site writes there (AGENTS.md rule 3):
 *
 *   gm:net:<space>:profiles     HASH  handle → profile JSON (NetworkProfile)
 *   gm:net:<space>:owners       HASH  member id → handle
 *   (posts, likes, comments, notifications, views: players-network-social.server.ts)
 *   gm:net:<space>:extras       HASH  หาทีม profile id → the profile's own parts JSON (players-network-extras.ts)
 *   gm:net:<space>:following    HASH  member id → JSON list of the profile handles they follow (newest first)
 *   gm:net:<space>:followers    HASH  profile handle → how many follow it
 *
 * Reads stay small (one HGET for a profile, LRANGE + HMGET for a page of the feed) because the free plan counts
 * commands (Back office › Usage shows the month's count). supabase/players/0001_players_network.sql is the
 * Postgres layout for when the network outgrows Redis; nothing uses it yet.
 *
 * Until people make profiles, the sample profiles (handles demo-*) and sample posts stand in, marked "ตัวอย่าง".
 */
import { memberSpace } from "./membership";
import { membershipLive, sessionMember } from "./member-status.server";
import { DEMO_FEED, DEMO_PROFILES } from "./players-network-demo";
import { isSimHandle, simEnabled, simWorld } from "./players-network-sim";
import { photoOf, photosOf } from "./players-network-photo.server";
import type { FeedPost, NetworkProfile } from "./players-network";
import { sharedReads, type Reader } from "./shared-reads.server";
import { storePipeline, usageReady } from "./usage-store.server";
import { MINOR_PRIVACY, isListed, isSeekId, publicView } from "./seeking";
import { getProfile, listProfiles } from "./seeking-store.server";
import { clipProvider, seekPost, seekToNetwork } from "./players-network-seek";
import { recentPosts, socialOf, type StoredPost } from "./players-network-social.server";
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

/** For the public pages; an API that must know the newest state passes storePipeline. */
export async function profileByHandle(handle: string, env: Env = process.env, read: Reader = sharedReads): Promise<NetworkProfile | null> {
  // The dev site's made-up crowd (players-network-sim.ts); never on live.
  if (isSimHandle(handle)) return simEnabled(env) ? simWorld().people.find(p => p.handle === handle) ?? null : null;
  if (usageReady(env)) {
    const [json] = await read([["HGET", netKey("profiles", env), handle]], env).catch(() => [null]);
    const p = parse<NetworkProfile>(json);
    if (p) return p;
    // A live "หาทีม" profile is a network profile too (application/players-network-seek.ts).
    // Sprint 2: the profile stays up after the 60 days of "หาทีม" (like a LinkedIn profile); only "เปิดหาทีม" ends.
    if (isSeekId(handle) && !handle.startsWith("demo-")) {
      const s = await getProfile(handle, read).catch(() => null);
      if (s && (s.status === "active" || s.status === "found")) {
        const view = publicView(s, bangkokDay());
        const base = { ...seekToNetwork(view, new Date(s.updatedAt).toISOString().slice(0, 10)), seeking: isListed(s, Date.now()) };
        const [x, photo] = await Promise.all([getExtras(handle, env, read).catch(() => null), photoOf(handle, env, read).catch(() => null)]);
        return { ...withExtras(base, x, view.minor), photo: photo?.url ?? null };
      }
    }
  }
  // Samples only on the dev site; the live site shows real people only (owner 21 Dec 2026: "ที่ prd ทำว่างๆไว้ … ยึดตามจริง").
  return simEnabled(env) ? DEMO_PROFILES.find(p => p.handle === handle) ?? null : null;
}

export async function feedPosts(env: Env = process.env, viewer: string | null = null): Promise<FeedPost[]> {
  if (!usageReady(env)) return simEnabled(env) ? DEMO_FEED : [];
  const now = Date.now(), today = bangkokDay(now);
  // Posts people wrote (sprint 4) and everyone who opened "หาทีม", newest first; samples fill in while the feed is young.
  const profiles = await listProfiles(sharedReads).catch(() => null);
  const status = profiles && new Map(profiles.map(p => [p.id, p.status]));
  // A hidden, banned or deleted player's posts leave the feed with the profile (their name would link to a missing page).
  const up = (handle: string) => { const s = status?.get(handle); return !status || s === "active" || s === "found"; };
  const written = (await recentPosts(FEED_PAGE * 3, env, sharedReads).catch(() => [])).filter(p => up(p.author.handle)).map(p => ({ at: p.at, post: writtenPost(p, now), owner: p.owner }));
  const listed = (profiles ?? []).filter(p => isListed(p, now)).slice(0, FEED_PAGE);
  // A person who turned "show in the feed" off is left out (one HMGET for the page).
  const extras = await extrasOf(listed.map(p => p.id), env).catch(() => new Map<string, ProfileExtras>());
  const seeking = listed.filter(p => extras.get(p.id)?.inFeed !== false)
    .map(p => ({ at: p.updatedAt, post: seekPost(publicView(p, today), ago(p.updatedAt, now)), owner: p.owner }));
  const real = [...written, ...seeking].sort((a, b) => b.at - a.at).slice(0, FEED_PAGE);
  const [social, photos] = await Promise.all([socialOf(real.map(r => r.post.id), env, sharedReads).catch(() => null),
    photosOf(real.map(r => r.post.author.handle).filter((h): h is string => !!h), env, sharedReads).catch(() => new Map<string, string>())]);
  const posts = real.map(({ post, owner }) => {
    const likes = social?.likes.get(post.id) ?? [], comments = (social?.comments.get(post.id) ?? [])
      // A banned player's comments go too; a hidden one's stay, without the link.
      .filter(c => !c.handle || status?.get(c.handle) !== "removed").map(c => c.handle && !up(c.handle) ? { ...c, handle: null } : c);
    const minor = !!post.minorAuthor && MINOR_PRIVACY;
    return { ...post, author: { ...post.author, photo: post.author.handle ? photos.get(post.author.handle) ?? null : null }, likes: likes.length, comments: comments.length, social: { liked: !!viewer && likes.includes(viewer), mine: !!viewer && owner === viewer, commentsOff: minor,
      comments: comments.map(c => ({ id: c.id, at: c.at, name: c.name, handle: c.handle, body: c.body, mine: !!viewer && c.owner === viewer })) } };
  });
  return posts.length >= 5 || !simEnabled(env) ? posts : [...posts, ...DEMO_FEED];
}

function writtenPost(p: StoredPost, now: number): FeedPost {
  const provider = p.clip ? clipProvider(p.clip.url) : null;
  return { id: p.id, kind: p.clip ? "clip" : "text", when: ago(p.at, now), likes: 0, comments: 0, minorAuthor: p.author.minor,
    author: { name: p.author.name, sub: p.author.sub, handle: p.author.handle }, body: p.body,
    clip: p.clip && provider ? { provider, url: p.clip.url, title: p.clip.title } : null };
}

export async function getExtras(id: string, env: Env = process.env, read: Reader = storePipeline): Promise<ProfileExtras | null> {
  const [json] = await read([["HGET", netKey("extras", env), id]], env);
  return readExtras(json);
}
async function extrasOf(ids: string[], env: Env): Promise<Map<string, ProfileExtras>> {
  const out = new Map<string, ProfileExtras>();
  if (!ids.length) return out;
  const [rows] = await sharedReads([["HMGET", netKey("extras", env), ...ids]], env);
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
  const up = (await listProfiles(sharedReads).catch(() => [])).filter(p => p.status === "active" || p.status === "found");
  // Whole hashes: nearly every profile is up, and then a profile page is answered from the same copy.
  await sharedReads([["HGETALL", netKey("extras", env)], ["HGETALL", netKey("photos", env)]], env).catch(() => null);
  const [extras, photos] = await Promise.all([extrasOf(up.map(p => p.id), env).catch(() => new Map<string, ProfileExtras>()), photosOf(up.map(p => p.id), env, sharedReads).catch(() => new Map<string, string>())]);
  return up.map(s => { const v = publicView(s, today);
    return { ...withExtras({ ...seekToNetwork(v, new Date(s.updatedAt).toISOString().slice(0, 10)), seeking: isListed(s, now) }, extras.get(s.id) ?? null, v.minor), photo: photos.get(s.id) ?? null }; });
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
  const [rows] = await sharedReads([["HMGET", netKey("followers", env), ...handles]], env);
  (Array.isArray(rows) ? rows : []).forEach((r, i) => out.set(handles[i], Math.max(0, Number(r) || 0)));
  return out;
}

/** The signed-in visitor of a server page (cookies), or null. */
export async function viewerOf(cookieHeader: string | null, env: Env = process.env): Promise<{ id: string } | null> {
  if (!membershipLive(env)) return null;
  const m = await sessionMember(cookieHeader, env, true).catch(() => null);
  return m ? { id: m.id } : null;
}
