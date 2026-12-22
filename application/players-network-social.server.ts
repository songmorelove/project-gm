/**
 * The players network's feed made social (sprint 4, owner 20 Dec 2026: "พัฒนาต่อไปครับผม", LinkedIn as the model):
 * posts people write, likes, comments, notifications and who viewed a profile. Same Upstash as the rest, only the
 * site writes (AGENTS.md rule 3), lists capped so a key never grows without end:
 *
 *   gm:net:<space>:posts        HASH  post id → post JSON (StoredPost)
 *   gm:net:<space>:feedlist     LIST  post ids, newest first, at most 500
 *   gm:net:<space>:likes        HASH  post id → JSON list of member ids who liked it (at most 2,000)
 *   gm:net:<space>:comments     HASH  post id → JSON list of comments (at most 50)
 *   gm:net:<space>:notes        HASH  member id → JSON list of notifications, newest first (at most 50)
 *   gm:net:<space>:views        HASH  profile handle → JSON list of views, newest first (at most 100, 30 days)
 *   gm:net:<space>:reports      LIST  report JSON, newest first, at most 1,000 (for the back office)
 *
 * Children: a post by or for someone under 18 takes no comments; who viewed a child's profile is shown to the parent.
 */
import { memberSpace } from "./membership";
import { mailNote } from "./players-network-mail.server";
import type { Reader } from "./shared-reads.server";
import { storePipeline } from "./usage-store.server";

type Env = Record<string, string | undefined>;
const key = (name: string, env: Env = process.env) => `gm:net:${memberSpace(env)}:${name}`;
const parse = <T>(json: unknown): T | null => { try { return typeof json === "string" ? JSON.parse(json) as T : null; } catch { return null; } };
const DAY = 86_400_000;

export const POST_MAX = 600, COMMENT_MAX = 300, FEED_MAX = 500, LIKES_MAX = 2000, COMMENTS_MAX = 50, NOTES_MAX = 50, VIEWS_MAX = 100;

export type Author = { handle: string; name: string; sub: string; minor: boolean };
export type StoredPost = { id: string; at: number; owner: string; author: Author; body: string; clip: { url: string; title: string } | null };
export type Comment = { id: string; at: number; owner: string; name: string; handle: string | null; body: string };
/** Sprint 5 adds team kinds: interest (a player pressed สนใจ on my listing), ask / ask-ok / ask-no (a parent's approval
 *  of a contact request), roster / roster-ok (a player asks to be listed on my team; approved), admin (someone joined
 *  my team as admin), contact (someone opened my contact details, 23 Dec 2026), verified / verify-no (my team got the blue tick, or not this time). `link` is where the notification leads, `detail` a line. */
export type NoteKind = "follow" | "like" | "comment" | "view" | "interest" | "ask" | "ask-ok" | "ask-no" | "roster" | "roster-ok" | "admin" | "contact" | "verified" | "verify-no";
export type Note = { id: string; at: number; kind: NoteKind; from: string; fromHandle: string | null; post?: string; link?: string; detail?: string; read?: boolean };
export type View = { at: number; by: string; name: string; handle: string | null };

/** Text a person typed: control characters out, at most `max` characters, blank lines kept to one. */
export function cleanText(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
}

// ---- Posts ----
export async function addPost(p: StoredPost, env: Env = process.env) {
  await storePipeline([["HSET", key("posts", env), p.id, JSON.stringify(p)], ["LPUSH", key("feedlist", env), p.id], ["LTRIM", key("feedlist", env), 0, FEED_MAX - 1]], env);
}
export async function getPost(id: string, env: Env = process.env): Promise<StoredPost | null> {
  const [json] = await storePipeline([["HGET", key("posts", env), id]], env);
  return parse<StoredPost>(json);
}
export async function deletePost(id: string, env: Env = process.env) {
  await storePipeline([["HDEL", key("posts", env), id], ["LREM", key("feedlist", env), 0, id], ["HDEL", key("likes", env), id], ["HDEL", key("comments", env), id]], env);
}
export async function recentPosts(limit = 30, env: Env = process.env, read: Reader = storePipeline): Promise<StoredPost[]> {
  const [ids] = await read([["LRANGE", key("feedlist", env), 0, limit - 1]], env);
  const list = Array.isArray(ids) ? ids.map(String) : [];
  if (!list.length) return [];
  const [rows] = await read([["HMGET", key("posts", env), ...list]], env);
  return (Array.isArray(rows) ? rows : []).map(r => parse<StoredPost>(r)).filter((p): p is StoredPost => !!p);
}

// ---- Likes and comments (any post id: written posts and the automatic "เปิดหาทีม" ones) ----
export type Social = { likes: Map<string, string[]>; comments: Map<string, Comment[]> };
export async function socialOf(ids: string[], env: Env = process.env, read: Reader = storePipeline): Promise<Social> {
  const out: Social = { likes: new Map(), comments: new Map() };
  if (!ids.length) return out;
  const [likes, comments] = await read([["HMGET", key("likes", env), ...ids], ["HMGET", key("comments", env), ...ids]], env);
  ids.forEach((id, i) => {
    const l = parse<string[]>((likes as unknown[] | null)?.[i]); if (Array.isArray(l)) out.likes.set(id, l);
    const c = parse<Comment[]>((comments as unknown[] | null)?.[i]); if (Array.isArray(c)) out.comments.set(id, c);
  });
  return out;
}
export async function setLike(id: string, member: string, on: boolean, env: Env = process.env): Promise<{ list: string[]; changed: boolean }> {
  const [json] = await storePipeline([["HGET", key("likes", env), id]], env);
  const now = parse<string[]>(json) ?? [];
  if (now.includes(member) === on) return { list: now, changed: false };
  const next = on ? [member, ...now].slice(0, LIKES_MAX) : now.filter(m => m !== member);
  await storePipeline([["HSET", key("likes", env), id, JSON.stringify(next)]], env);
  return { list: next, changed: true };
}
export async function addComment(id: string, c: Comment, env: Env = process.env): Promise<Comment[] | null> {
  const [json] = await storePipeline([["HGET", key("comments", env), id]], env);
  const now = parse<Comment[]>(json) ?? [];
  if (now.length >= COMMENTS_MAX) return null;
  const next = [...now, c];
  await storePipeline([["HSET", key("comments", env), id, JSON.stringify(next)]], env);
  return next;
}
export async function removeComment(id: string, commentId: string, member: string | null, env: Env = process.env): Promise<Comment[]> {
  const [json] = await storePipeline([["HGET", key("comments", env), id]], env);
  const now = parse<Comment[]>(json) ?? [];
  const next = now.filter(c => !(c.id === commentId && (member === null || c.owner === member)));
  if (next.length !== now.length) await storePipeline([["HSET", key("comments", env), id, JSON.stringify(next)]], env);
  return next;
}

// ---- Notifications ----
export async function notify(member: string, note: Note, env: Env = process.env) {
  const [json] = await storePipeline([["HGET", key("notes", env), member]], env);
  const now = parse<Note[]>(json) ?? [];
  // The same person liking or following again within a day is one notification.
  const dupe = now.find(n => n.kind === note.kind && n.from === note.from && n.post === note.post && note.at - n.at < DAY);
  if (dupe) return;
  await storePipeline([["HSET", key("notes", env), member, JSON.stringify([note, ...now].slice(0, NOTES_MAX))]], env);
  await mailNote(member, note, now); // the ones about interest go out by email too
}
export async function notesOf(member: string, env: Env = process.env): Promise<Note[]> {
  const [json] = await storePipeline([["HGET", key("notes", env), member]], env);
  return parse<Note[]>(json) ?? [];
}
export async function markNotesRead(member: string, env: Env = process.env) {
  const now = await notesOf(member, env);
  if (!now.some(n => !n.read)) return;
  await storePipeline([["HSET", key("notes", env), member, JSON.stringify(now.map(n => ({ ...n, read: true })))]], env);
}

// ---- Who viewed a profile ----
/** Views this copy of the server already wrote down, so a second look on the same day reads nothing. */
const looked = new Map<string, number>();
export const seenToday = (handle: string, by: string, now = Date.now()) => now - (looked.get(`${handle}|${by}`) ?? 0) < DAY;
export function markSeen(handle: string, by: string, now = Date.now()) {
  if (looked.size >= 5000) looked.delete(looked.keys().next().value as string);
  looked.set(`${handle}|${by}`, now);
}
/** One view per viewer per day; the owner's own visits are not views. */
export async function recordView(handle: string, v: View, env: Env = process.env): Promise<boolean> {
  const [json] = await storePipeline([["HGET", key("views", env), handle]], env);
  const now = (parse<View[]>(json) ?? []).filter(x => v.at - x.at < 30 * DAY);
  if (now.some(x => x.by === v.by && v.at - x.at < DAY)) return false;
  await storePipeline([["HSET", key("views", env), handle, JSON.stringify([v, ...now].slice(0, VIEWS_MAX))]], env);
  return true;
}
export async function viewsOf(handle: string, now = Date.now(), env: Env = process.env): Promise<View[]> {
  const [json] = await storePipeline([["HGET", key("views", env), handle]], env);
  return (parse<View[]>(json) ?? []).filter(x => now - x.at < 30 * DAY);
}

/**
 * A deleted profile or account leaves nothing behind on other people's pages (QC 22 Dec 2026): the comments and likes it
 * wrote, its name in "who viewed" lists and notifications, and what others left under its "เปิดหาทีม" post. Deleting is
 * rare, so each hash is read once and only the lists that change are written back.
 */
export async function forgetPerson(member: string, handle: string | null, env: Env = process.env) {
  const names = ["comments", "likes", "views", "notes"] as const;
  const rows = await storePipeline(names.map(n => ["HGETALL", key(n, env)]), env);
  const cmds: (string | number)[][] = [];
  const keep: Record<typeof names[number], (x: unknown) => boolean> = {
    comments: x => (x as Comment).owner !== member,
    likes: x => x !== member,
    views: x => (x as View).by !== member,
    notes: x => !handle || (x as Note).fromHandle !== handle,
  };
  names.forEach((name, i) => {
    const flat = Array.isArray(rows[i]) ? rows[i] as string[] : [];
    for (let j = 0; j + 1 < flat.length; j += 2) {
      const list = parse<unknown[]>(flat[j + 1]);
      if (!Array.isArray(list)) continue;
      const next = list.filter(keep[name]);
      if (next.length !== list.length) cmds.push(["HSET", key(name, env), flat[j], JSON.stringify(next)]);
    }
  });
  if (handle) cmds.push(["HDEL", key("likes", env), `seek-${handle}`], ["HDEL", key("comments", env), `seek-${handle}`], ["HDEL", key("views", env), handle], ["HDEL", key("followers", env), handle]);
  if (cmds.length) await storePipeline(cmds, env);
}

// ---- Reports ----
/** `post` is what was reported: a post id, a team (t-…) or a listing (j-…). */
export type Report = { at: number; by: string; post: string; comment?: string; reason: string };
export async function addReport(r: Report, env: Env = process.env) {
  await storePipeline([["LPUSH", key("reports", env), JSON.stringify(r)], ["LTRIM", key("reports", env), 0, 999]], env);
}
export async function listReports(env: Env = process.env) {
  const [rows] = await storePipeline([["LRANGE", key("reports", env), 0, 999]], env);
  return (Array.isArray(rows) ? rows : []).map(r => parse<Report>(r)).filter((r): r is Report => !!r);
}
/** The back office has looked at what was reported about `target`: those reports go. `only`: "all" (the thing itself is
 *  gone), "self" (the post, not its comments) or one comment's id, so looking at one never drops reports about another. */
export async function clearReportsOf(target: string, only: "all" | "self" | { comment: string } = "all", env: Env = process.env) {
  const [rows] = await storePipeline([["LRANGE", key("reports", env), 0, 999]], env);
  const gone = (Array.isArray(rows) ? rows : []).filter((s): s is string => { const r = parse<Report>(s);
    return r?.post === target && (only === "all" || (only === "self" ? !r.comment : r.comment === only.comment)); });
  if (gone.length) await storePipeline(gone.map(s => ["LREM", key("reports", env), 0, s]), env);
}
export async function commentsOf(id: string, env: Env = process.env): Promise<Comment[]> {
  return (await socialOf([id], env)).comments.get(id) ?? [];
}
