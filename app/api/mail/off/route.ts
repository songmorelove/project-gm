import { isMemberId } from "@/application/membership";
import { offTokenOk, setMailOn } from "@/application/players-network-mail.server";

export const dynamic = "force-dynamic";

/**
 * The "ปิดอีเมลแจ้งเตือน" link at the foot of every alert email (23 Dec 2026). No sign-in: the link is signed for one
 * member. GET only asks, because mail scanners open links by themselves; the button, and Gmail's own unsubscribe
 * button (RFC 8058, List-Unsubscribe-Post), POST here.
 */
const page = (title: string, body: string, status = 200) => new Response(`<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · Project GM</title>
<style>body{margin:0;background:#F3F5F8;color:#14213D;font-family:"Noto Sans Thai",Thonburi,Tahoma,sans-serif;padding:32px 16px}main{max-width:440px;margin:0 auto;background:#fff;border:1px solid #E3E8EE;border-radius:12px;padding:24px}h1{font-size:21px;line-height:1.45;margin:0 0 8px}p{font-size:16px;line-height:1.6;margin:0 0 16px}button{min-height:46px;padding:0 24px;border:0;border-radius:99px;background:#C8102E;color:#fff;font:inherit;font-weight:700;cursor:pointer}a{color:#1F5C99}</style></head>
<body><main><h1>${title}</h1>${body}</main></body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store, private", "referrer-policy": "no-referrer" } });
const BACK = `<p><a href="/me/account">ไปหน้าบัญชีของฉัน</a></p>`;

async function memberIn(request: Request) {
  const q = new URL(request.url).searchParams, m = q.get("m"), t = q.get("t") ?? "";
  return isMemberId(m) && await offTokenOk(m, t) ? m : null;
}
const bad = () => page("ลิงก์นี้ใช้ไม่ได้แล้ว", `<p>เข้าสู่ระบบแล้วปิดอีเมลแจ้งเตือนได้ที่หน้าบัญชีของฉัน</p>${BACK}`, 400);

export async function GET(request: Request) {
  if (!await memberIn(request)) return bad();
  return page("ปิดอีเมลแจ้งเตือน", `<p>คุณจะไม่ได้อีเมลเมื่อมีคนสนใจโปรไฟล์หรือทีมของคุณ แต่ยังเห็นแจ้งเตือนในเว็บเหมือนเดิม</p><form method="post"><button type="submit">ปิดอีเมลแจ้งเตือน</button></form>`);
}
export async function POST(request: Request) {
  const member = await memberIn(request);
  if (!member) return bad();
  try { await setMailOn(member, false); } catch { return page("ปิดไม่สำเร็จ", "<p>ลองใหม่ในอีกสักครู่</p>", 503); }
  return page("ปิดอีเมลแจ้งเตือนแล้ว", `<p>เปิดกลับได้ทุกเมื่อที่หน้าบัญชีของฉัน</p>${BACK}`);
}
