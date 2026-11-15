/**
 * Where "แจ้งปัญหา / เสนอแนะ" messages are kept (application/feedback.ts): the same Upstash Redis as Usage, personal links
 * and members, or the laptop's in-memory stand-in. One space per host environment, like members, so messages sent on
 * the dev link never mix with the live site's:
 *
 *   gm:feedback:<space>:list   LIST  message JSON, newest first, at most 2,000 (nothing is deleted below that)
 *   gm:feedback:<space>:done   HASH  message id → time the owner marked it handled
 *   gm:feedback:<space>:rate:<visitor>  counter, one hour: at most 8 messages an hour from one browser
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
const MAX = 2000, PER_HOUR = 8;
export type FeedbackSpace = "production" | "preview" | "local" | string;
const key = (name: string, space: FeedbackSpace = memberSpace()) => `gm:feedback:${space}:${name}`;
/** The spaces the back office may read here: the live site's and the dev link's on the host, the laptop's locally. */
export function feedbackSpaces(env: Env = process.env): FeedbackSpace[] { return env.VERCEL ? ["production", "preview"] : ["local"]; }
export const currentSpace = (env: Env = process.env): FeedbackSpace => memberSpace(env);

/** "store" (Upstash connected), "memory" (laptop) or null (a host without a store: messages can't be kept). */
export function feedbackStoreKind(env: Env = process.env): "store" | "memory" | null {
  return usageStore(env) ? "store" : usageReady(env) ? "memory" : null;
}

/** Saves one message; "limited" when this browser already sent the hour's maximum. */
export async function saveFeedback(entry: Omit<Feedback, "id" | "at">, now = Date.now()): Promise<{ ok: true; feedback: Feedback } | { ok: false; reason: "limited" }> {
  const rate = key(`rate:${entry.visitor ?? "anon"}`);
  const [count] = await storePipeline([["INCR", rate], ["EXPIRE", rate, 3600]]);
  if (Number(count) > PER_HOUR) return { ok: false, reason: "limited" };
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

/** The owner marks a message handled (or takes the mark back). Nothing is deleted. */
export async function markFeedback(id: string, done: boolean, space: FeedbackSpace = currentSpace(), now = Date.now()) {
  await storePipeline([done ? ["HSET", key("done", space), id, String(now)] : ["HDEL", key("done", space), id]]);
}

/** A push to the owner's phone (only when NTFY_TOPIC is set on the host); never throws. */
export async function alertFeedback(f: Feedback, origin: string, env: Env = process.env) {
  const target = alertTopic(env); if (!target) return;
  // From the dev link the push says so, and opens the live back office on the dev link's messages.
  const dev = currentSpace(env) === "preview", live = env.VERCEL_PROJECT_PRODUCTION_URL;
  const text = feedbackAlert(f, dev && live ? `https://${live}/admin/feedback?space=preview` : `${origin}/admin/feedback`, dev);
  await fetch(target.server, { method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(5000),
    body: JSON.stringify({ topic: target.topic, title: text.title, message: text.message, click: text.click, tags: [f.kind === "problem" ? "warning" : "bulb"], priority: 4 }) }).catch(() => null);
}
