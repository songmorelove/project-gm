/**
 * An email to a member when someone is interested in them or their team (23 Dec 2026; the owner: "ทำเว็บให้พร้อมก่อน"):
 * until now they only found out by opening the site. Every member signs in with Google, so each has a working address.
 * notify() (players-network-social.server.ts) calls mailNote() for each new notification; only MAIL_KINDS are mailed.
 *
 * Sent through Resend (https://resend.com) with RESEND_API_KEY from the host's environment; without it nothing is sent.
 * Outside production only addresses the owner listed in MAIL_TEST_TO get one, so the dev site never writes to anyone else.
 *
 * Many players are children: an email never says who, which player, which team or what was typed, only what kind of thing
 * happened, and the button opens /notifications, which asks for the member's own sign-in.
 *
 * At most one email per member in MAIL_GAP_HOURS and mailCap() a day for the whole site (Resend's free plan stops at 100).
 * What had to wait is marked in `mailheld` and goes out with the morning job (mailWaiting, daily-summary.server.ts),
 * unless it was read on the site first.
 *
 *   gm:member:<space>:mailoff    HASH   member id → when they turned the emails off
 *   gm:member:<space>:mailheld   HASH   member id → when a notification had to wait
 *   gm:member:<space>:mailgap:…  STRING one per member with an email in the last hours (expires)
 *   gm:member:<space>:mailday:…  STRING emails sent that Bangkok day (2-day expiry)
 */
import { memberSpace, sessionSecret } from "./membership";
import { getMember, mailKey } from "./membership-store.server";
import type { Note, NoteKind } from "./players-network-social.server";
import { bangkokDay } from "./usage";
import { storePipeline } from "./usage-store.server";

type Env = Record<string, string | undefined>;
export const MAIL_GAP_HOURS = 6;
const REPLY_TO = "projectgm834@gmail.com", WAIT_DAYS = 7;

/** What is worth an email, and its words. Likes, comments and new team admins stay on the site. */
export const MAIL_KINDS: Partial<Record<NoteKind, string>> = {
  interest: "มีนักเตะสนใจประกาศของทีมคุณ",
  contact: "มีคนเปิดดูช่องทางติดต่อในโปรไฟล์ที่คุณลงไว้",
  follow: "มีคนเริ่มติดตามโปรไฟล์ที่คุณลงไว้",
  ask: "มีคนขอติดต่อ รอคุณอนุมัติ",
  "ask-ok": "คำขอติดต่อของคุณได้รับอนุมัติแล้ว",
  roster: "มีนักเตะขอขึ้นรายชื่อในทีมของคุณ",
  "roster-ok": "ทีมยืนยันรายชื่อของคุณแล้ว",
  verified: "ทีมของคุณได้ติ๊กฟ้าแล้ว",
  "verify-no": "ทีมของคุณยังไม่ได้ติ๊กฟ้า",
};

// ---- Setup ----
export function mailConfig(env: Env = process.env) {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  // RESEND_API_URL: a stand-in for tests on a laptop, never on the host.
  return { apiKey, from: env.MAIL_FROM?.trim() || "Project GM <alerts@projectgmdata.com>", url: (!env.VERCEL && env.RESEND_API_URL) || "https://api.resend.com/emails" };
}
export const mailCap = (env: Env = process.env) => { const n = Number(env.MAIL_DAILY_CAP); return Number.isInteger(n) && n > 0 ? n : 90; };
/** Real members get email from the live site only; anywhere else, just the addresses in MAIL_TEST_TO. */
export function mayMail(email: string, env: Env = process.env) {
  if (env.VERCEL_ENV === "production") return true;
  return (env.MAIL_TEST_TO ?? "").toLowerCase().split(/[\s,]+/).filter(Boolean).includes(email.toLowerCase());
}
/** Links go to this environment's own address, never to whatever host a request claimed. */
export function siteOrigin(env: Env = process.env) {
  if (env.VERCEL_ENV === "production") return "https://projectgmdata.com";
  const host = env.VERCEL_BRANCH_URL || env.VERCEL_URL;
  return host ? `https://${host}` : `http://localhost:${env.PORT || 3000}`;
}

// ---- Turning them off ----
/** Signs the "ปิดอีเมล" link, so it works without signing in and only for the member it was sent to. */
export async function offToken(member: string, env: Env = process.env): Promise<string | null> {
  const secret = sessionSecret(env);
  if (!secret) return null;
  const enc = new TextEncoder(), key = await crypto.subtle.importKey("raw", enc.encode(`project-gm-mail-off:v1:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(member))), b => b.toString(16).padStart(2, "0")).join("");
}
export async function offTokenOk(member: string, token: string, env: Env = process.env) {
  const want = await offToken(member, env);
  if (!want || want.length !== token.length) return false;
  let d = 0; for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ token.charCodeAt(i);
  return d === 0;
}
export async function mailOn(member: string): Promise<boolean> {
  const [off] = await storePipeline([["HGET", mailKey("mailoff"), member]]);
  return !off;
}
export async function setMailOn(member: string, on: boolean, now = Date.now()) {
  await storePipeline(on ? [["HDEL", mailKey("mailoff"), member]] : [["HSET", mailKey("mailoff"), member, String(now)], ["HDEL", mailKey("mailheld"), member]]);
}

// ---- The email ----
/** Pure, for tests. `more`: other unread notifications worth an email. */
export function mailText(kind: NoteKind, more: number, links: { open: string; off: string; settings: string }, dev = false) {
  const what = MAIL_KINDS[kind] ?? "มีแจ้งเตือนใหม่", rest = more > 0 ? `และมีแจ้งเตือนอื่นที่ยังไม่ได้อ่านอีก ${more} เรื่อง` : "";
  const why = "คุณได้รับอีเมลนี้เพราะมีบัญชีในเว็บ Project GM", safe = "เพื่อความเป็นส่วนตัว อีเมลนี้ไม่บอกชื่อใคร ดูรายละเอียดได้หลังเข้าสู่ระบบ";
  const e = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return {
    subject: (dev ? "[DEV] " : "") + what,
    text: [what, rest, "", `เปิดดู: ${links.open}`, "", safe, "", why, `ปิดอีเมลแจ้งเตือน: ${links.off}`, `ตั้งค่า: ${links.settings}`].filter((l, i) => l || i !== 1).join("\n"),
    html: `<!doctype html><html lang="th"><body style="margin:0;background:#F3F5F8;padding:24px 12px;font-family:'Noto Sans Thai',Thonburi,Tahoma,sans-serif;color:#14213D">
<div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #E3E8EE;border-radius:12px;padding:24px">
<p style="margin:0 0 16px;font-size:14px;font-weight:700;color:#53647A">Project GM</p>
<h1 style="margin:0 0 8px;font-size:21px;line-height:1.45">${what}</h1>
${rest ? `<p style="margin:0 0 8px;font-size:16px;line-height:1.6">${rest}</p>` : ""}
<p style="margin:20px 0"><a href="${e(links.open)}" style="display:inline-block;background:#C8102E;color:#fff;text-decoration:none;font-size:16px;font-weight:700;padding:13px 26px;border-radius:99px">เปิดดูในเว็บ</a></p>
<p style="margin:0;font-size:14px;line-height:1.6;color:#53647A">${safe}</p></div>
<p style="max-width:480px;margin:16px auto 0;font-size:13px;line-height:1.7;color:#53647A;text-align:center">${why}<br><a href="${e(links.off)}" style="color:#53647A">ปิดอีเมลแจ้งเตือน</a> · <a href="${e(links.settings)}" style="color:#53647A">ตั้งค่า</a></p>
</body></html>`,
  };
}

async function post(to: string, member: string, kind: NoteKind, more: number, id: string, env: Env = process.env): Promise<boolean> {
  const c = mailConfig(env), token = await offToken(member, env);
  if (!c || !token) return false;
  const origin = siteOrigin(env), off = `${origin}/api/mail/off?${new URLSearchParams({ m: member, t: token })}`;
  const m = mailText(kind, more, { open: `${origin}/notifications`, off, settings: `${origin}/me/account` }, memberSpace(env) !== "production");
  const r = await fetch(c.url, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(6000),
    headers: { authorization: `Bearer ${c.apiKey}`, "content-type": "application/json", "user-agent": "project-gm/1.0", "idempotency-key": `note-${id}` },
    body: JSON.stringify({ from: c.from, to: [to], reply_to: REPLY_TO, subject: m.subject, text: m.text, html: m.html,
      headers: { "List-Unsubscribe": `<${off}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }) }).catch(() => null);
  if (r && !r.ok) console.error("mail not sent", r.status); // the status only: no address in the logs
  return !!r && (r.ok || r.status === 409); // 409: this very email was already accepted (idempotency key)
}
const dayCount = (now: number) => mailKey(`mailday:${bangkokDay(now)}`);

/** One email about one new notification, or a mark that it waits. `more`: how many other mailable ones are unread. */
async function sendNote(member: string, note: Note, more: number, now: number): Promise<void> {
  const [person, off] = await Promise.all([getMember(member), storePipeline([["HGET", mailKey("mailoff"), member]]).then(r => r[0])]);
  if (!person?.email || off || !mayMail(person.email)) return;
  const gap = mailKey(`mailgap:${member}`), wait = () => storePipeline([["HSET", mailKey("mailheld"), member, String(now)]]);
  const [free] = await storePipeline([["SET", gap, "1", "NX", "EX", MAIL_GAP_HOURS * 3600]]);
  if (free !== "OK") { await wait(); return; }
  const [n] = await storePipeline([["INCR", dayCount(now)], ["EXPIRE", dayCount(now), 2 * 86_400]]);
  const sent = Number(n) <= mailCap() && await post(person.email, member, note.kind, more, note.id);
  await storePipeline(sent ? [["HDEL", mailKey("mailheld"), member]] : [["DEL", gap], ["HSET", mailKey("mailheld"), member, String(now)]]);
}

/** Called by notify() once the notification is saved. Runs after the answer has gone out, and never throws. */
export async function mailNote(member: string, note: Note, notes: readonly Note[], now = Date.now()): Promise<void> {
  if (!mailConfig() || !MAIL_KINDS[note.kind]) return;
  const more = notes.filter(n => n.id !== note.id && !n.read && MAIL_KINDS[n.kind]).length;
  const work = () => sendNote(member, note, more, now).catch(() => { /* the notification itself is on the site */ });
  try { const { after } = await import("next/server"); after(work); } catch { await work(); }
}

/** The morning job: one email to each member whose notification had to wait and is still unread. */
export async function mailWaiting(notesOf: (member: string) => Promise<Note[]>, now = Date.now()): Promise<number> {
  if (!mailConfig()) return 0;
  const [flat] = await storePipeline([["HGETALL", mailKey("mailheld")]]);
  const ids = (Array.isArray(flat) ? flat.map(String) : []).filter((_, i) => i % 2 === 0).slice(0, Math.floor(mailCap() / 2));
  let tried = 0;
  for (const id of ids) {
    // Off the list first: sendNote puts it back if it has to wait again, until the notification is WAIT_DAYS old.
    await storePipeline([["HDEL", mailKey("mailheld"), id]]);
    const unread = (await notesOf(id)).filter(n => !n.read && MAIL_KINDS[n.kind] && now - n.at < WAIT_DAYS * 86_400_000);
    if (!unread.length) continue;
    await sendNote(id, unread[0], unread.length - 1, now);
    tried++;
  }
  return tried;
}

/** Back office: is it set up here, and how many went out today. */
export async function mailState(now = Date.now()): Promise<{ on: boolean; today: number; cap: number }> {
  if (!mailConfig()) return { on: false, today: 0, cap: mailCap() };
  const [n] = await storePipeline([["GET", dayCount(now)]]);
  return { on: true, today: Math.min(Number(n) || 0, mailCap()), cap: mailCap() };
}
/** Back office, "ส่งทดสอบ": to the owner's own signed-in account, whatever MAIL_TEST_TO says. */
export const sendTestMail = (to: string, member: string) => post(to, member, "interest", 0, `test-${crypto.randomUUID()}`);
