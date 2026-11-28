/**
 * Where "แจ้งปัญหา / เสนอแนะ" messages are kept (application/feedback.ts): the same Upstash Redis as Usage, personal links
 * and members, or the laptop's in-memory stand-in. One space per host environment, like members, so messages sent on
 * the dev link never mix with the live site's:
 *
 *   gm:feedback:<space>:list   LIST  message JSON, newest first, at most 2,000 (nothing is deleted below that)
 *   gm:feedback:<space>:done   HASH  message id → time the owner marked it handled
 *   gm:feedback:<space>:rate:<visitor>  counter, one hour: at most 8 messages an hour from one browser
 *   gm:feedback:<space>:rate:ip:<hash>  counter, one hour: at most 20 messages an hour from one connection (28 Nov 2026:
 *                                       the browser id is sent by the browser itself, so a script could change it each time)
 *   gm:feedback:<space>:pushes:<day>    counter, two days: pushes sent that Bangkok day (at most FEEDBACK_PUSHES)
 *
 * The owner can delete a message (privacy policy: "deleted on request"; 23 Nov 2026).
 *
 * The back office on the live site can read the dev link's messages too (owner, 16 Nov 2026: test on dev, read them in
 * the live back office, where the admin password is set): it asks for the space by name.
 */
import { randomUUID } from "node:crypto";
import { memberSpace } from "./membership";
import { storePipeline, usageReady, usageStore } from "./usage-store.server";
import { alertTopic } from "./visit-alert.server";
import { feedbackAlert, type Feedback } from "./feedback";

type Env = Record<string, string | undefined>;
const MAX = 2000, PER_HOUR = 8, PER_HOUR_CONNECTION = 20;
export type FeedbackSpace = "production" | "preview" | "local" | string;
const key = (name: string, space: FeedbackSpace = memberSpace()) => `gm:feedback:${space}:${name}`;
/** The spaces the back office may read here: the live site's and the dev link's on the host, the laptop's locally. */
export function feedbackSpaces(env: Env = process.env): FeedbackSpace[] { return env.VERCEL ? ["production", "preview"] : ["local"]; }
export const currentSpace = (env: Env = process.env): FeedbackSpace => memberSpace(env);

/** "store" (Upstash connected), "memory" (laptop) or null (a host without a store: messages can't be kept). */
export function feedbackStoreKind(env: Env = process.env): "store" | "memory" | null {
  return usageStore(env) ? "store" : usageReady(env) ? "memory" : null;
}

/** Saves one message; "limited" when this browser, or this connection (a hash of its address), already sent the hour's maximum. */
export async function saveFeedback(entry: Omit<Feedback, "id" | "at">, now = Date.now(), connection: string | null = null): Promise<{ ok: true; feedback: Feedback } | { ok: false; reason: "limited" }> {
  const rate = key(`rate:${entry.visitor ?? "anon"}`), byConnection = connection ? key(`rate:ip:${connection}`) : null;
  const counts = await storePipeline([["INCR", rate], ["EXPIRE", rate, 3600], ...(byConnection ? [["INCR", byConnection], ["EXPIRE", byConnection, 3600]] : [])]);
  if (Number(counts[0]) > PER_HOUR || (byConnection && Number(counts[2]) > PER_HOUR_CONNECTION)) return { ok: false, reason: "limited" };
  const feedback: Feedback = { id: randomUUID(), at: now, ...entry };
  await storePipeline([["LPUSH", key("list"), JSON.stringify(feedback)], ["LTRIM", key("list"), 0, MAX - 1]]);
  return { ok: true, feedback };
}

/** A message with the owner's handled mark and the name he gave that visitor in Back office › Usage, if any. */
export type FeedbackRow = Feedback & { done: number | null; label: string | null };
const pairs = (reply: unknown) => { const flat = Array.isArray(reply) ? reply.map(String) : [], out = new Map<string, string>();
  for (let i = 0; i + 1 < flat.length; i += 2) out.set(flat[i], flat[i + 1]); return out; };
export async function listFeedback(space: FeedbackSpace = currentSpace(), limit = 500): Promise<FeedbackRow[]> {
  const [list, done, labels] = await storePipeline([["LRANGE", key("list", space), 0, limit - 1], ["HGETALL", key("done", space)], ["HGETALL", "gm:usage:labels"]]);
  const doneMap = pairs(done), labelMap = pairs(labels);
  const rows: FeedbackRow[] = [];
  for (const raw of Array.isArray(list) ? list : []) {
    try { const f = JSON.parse(String(raw)) as Feedback;
      if (f?.id && f.message) rows.push({ ...f, done: doneMap.has(f.id) ? Number(doneMap.get(f.id)) || 0 : null, label: f.visitor ? labelMap.get(f.visitor) ?? null : null }); } catch { /* skip */ }
  }
  return rows;
}

/** A message gone for good, and its handled mark (the sender asked, or it is spam). False when it was not found. */
export async function deleteFeedback(id: string, space: FeedbackSpace = currentSpace()): Promise<boolean> {
  const [list] = await storePipeline([["LRANGE", key("list", space), 0, -1]]);
  const raw = (Array.isArray(list) ? list.map(String) : []).find(x => { try { return (JSON.parse(x) as Feedback).id === id; } catch { return false; } });
  if (!raw) return false;
  await storePipeline([["LREM", key("list", space), 1, raw], ["HDEL", key("done", space), id]]);
  return true;
}

/** The owner marks a message handled (or takes the mark back). */
export async function markFeedback(id: string, done: boolean, space: FeedbackSpace = currentSpace(), now = Date.now()) {
  await storePipeline([done ? ["HSET", key("done", space), id, String(now)] : ["HDEL", key("done", space), id]]);
}

/** A push to the owner's phone (only when NTFY_TOPIC is set on the host); never throws. */
/** Pushes for new messages a Bangkok day; the rest wait in Back office › Feedback (spam can't flood the phone). */
export const FEEDBACK_PUSHES = 30;
export async function alertFeedback(f: Feedback, origin: string, env: Env = process.env) {
  const target = alertTopic(env); if (!target) return;
  let sent = 0;
  try {
    const k = key(`pushes:${new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)}`, currentSpace(env));
    const [n] = await storePipeline([["INCR", k]], env); sent = Number(n) || 0;
    if (sent === 1) await storePipeline([["EXPIRE", k, 2 * 86400]], env);
  } catch { /* counted as the first */ }
  if (sent > FEEDBACK_PUSHES) return;
  // From the dev link the push says so, and opens the live back office on the dev link's messages.
  const dev = currentSpace(env) === "preview", live = env.VERCEL_PROJECT_PRODUCTION_URL;
  const text = feedbackAlert(f, dev && live ? `https://${live}/admin/feedback?space=preview` : `${origin}/admin/feedback`, dev);
  if (sent === FEEDBACK_PUSHES) text.message += `\nครบ ${FEEDBACK_PUSHES} ข้อความของวันนี้แล้ว ข้อความต่อไปดูในหลังบ้าน`;
  await fetch(target.server, { method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(5000),
    body: JSON.stringify({ topic: target.topic, title: text.title, message: text.message, click: text.click, tags: [f.kind === "problem" ? "warning" : "bulb"], priority: 4 }) }).catch(() => null);
}
