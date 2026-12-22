/**
 * A push to the owner's phone when something happens on the players network (22 Dec 2026): a report, a blue tick
 * request, a listing that waits for its team to be checked, and new players, teams and listings. Same ntfy topic as
 * the visit pushes (visit-alert.server.ts); without NTFY_TOPIC on the host nothing is sent and the back office says so.
 *
 * An ntfy topic can be read by anyone who knows its name, so a push never says who or repeats what was typed: only what
 * kind of thing it is, and a link into the back office. One push per thing a day, and at most `cap` a day per kind of
 * push, counted apart so a busy day of sign-ups never hides a report.
 */
import { bangkokDay } from "./usage";
import { memberSpace } from "./membership";
import { alertTopic } from "./visit-alert.server";
import { storePipeline } from "./usage-store.server";

export type OwnerAlert = "report" | "tick" | "held" | "player" | "team" | "listing";
export const ALERT_CAPS = { act: 30, new: 10 } as const;
const TEXT: Record<OwnerAlert, { group: keyof typeof ALERT_CAPS; title: string; message: string; tab: string; tag: string }> = {
  report: { group: "act", title: "มีรายงานใหม่ในเว็บหาทีม", message: "มีผู้ใช้รายงาน", tab: "queue", tag: "triangular_flag_on_post" },
  tick: { group: "act", title: "มีทีมขอติ๊กฟ้า", message: "ตรวจหลักฐานแล้วกดยืนยันได้ในหลังบ้าน", tab: "queue", tag: "ballot_box_with_check" },
  held: { group: "act", title: "มีประกาศรอยืนยันทีม", message: "ประกาศใหม่จะขึ้นเว็บเมื่อยืนยันทีมแล้ว", tab: "queue", tag: "hourglass" },
  player: { group: "new", title: "มีนักเตะลงโปรไฟล์ใหม่", message: "ขึ้นเว็บแล้ว กดเพื่อดูในหลังบ้าน", tab: "players", tag: "soccer" },
  team: { group: "new", title: "มีทีมใหม่ในเว็บหาทีม", message: "หน้าทีมขึ้นเว็บแล้ว กดเพื่อดูในหลังบ้าน", tab: "teams", tag: "shield" },
  listing: { group: "new", title: "มีประกาศหานักเตะใหม่", message: "ขึ้นเว็บแล้ว กดเพื่อดูในหลังบ้าน", tab: "listings", tag: "loudspeaker" },
};
const WHAT: [string, string][] = [["seek-", "โปรไฟล์นักเตะ"], ["t-", "หน้าทีม"], ["j-", "ประกาศหานักเตะ"], ["n", "โพสต์หรือความเห็น"]];

/** The text of one push (pure, for tests). `id` only tells what kind of thing was reported; it is not in the text. */
export function ownerAlertText(kind: OwnerAlert, id: string, origin: string, sent: number, dev = false) {
  const t = TEXT[kind], cap = ALERT_CAPS[t.group];
  const what = kind === "report" ? ` ${WHAT.find(([p]) => id.startsWith(p) && (p !== "n" || /^n[A-Za-z0-9_-]{12}$/.test(id)))?.[1] ?? "โปรไฟล์นักเตะ"}` : "";
  return { title: (dev ? "[DEV] " : "") + t.title, message: t.message + what + (sent === cap ? `\nครบ ${cap} แจ้งเตือนของวันนี้แล้ว ที่เหลือดูในหลังบ้าน` : ""), click: `${origin}/admin/network?tab=${t.tab}` };
}

export async function sendOwnerPush(text: { title: string; message: string; click: string }, tag: string): Promise<boolean> {
  const target = alertTopic();
  if (!target) return false;
  const r = await fetch(target.server, { method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(4000),
    body: JSON.stringify({ topic: target.topic, title: text.title, message: text.message, click: text.click, tags: [tag], priority: 4 }) }).catch(() => null);
  return !!r?.ok;
}

/** Called after the thing itself is saved; never throws (a failed push must not fail what the person did). */
export async function alertOwner(kind: OwnerAlert, id: string, requestUrl: string): Promise<void> {
  if (!alertTopic()) return;
  try {
    const space = memberSpace(), t = TEXT[kind], day = `gm:alert:net:${space}:${t.group}:${bangkokDay(Date.now())}`;
    const [first] = await storePipeline([["SET", `gm:alert:net:${space}:${kind}:${id}`, "1", "NX", "EX", 86_400]]);
    if (first !== "OK") return;
    const [n] = await storePipeline([["INCR", day], ["EXPIRE", day, 2 * 86_400]]);
    if (Number(n) > ALERT_CAPS[t.group]) return;
    await sendOwnerPush(ownerAlertText(kind, id, new URL(requestUrl).origin, Number(n), space === "preview"), t.tag);
  } catch { /* what they did is already saved */ }
}
