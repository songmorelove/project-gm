import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NetworkShell } from "../network-shell";
import { CopyLink } from "../copy-link";
import { safeNext } from "@/application/demo-gate";
import { IN_APP_NAME, externalHref, inAppBrowser, openBrowserPath, phoneOs } from "@/application/in-app-browser";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "เปิดในเบราว์เซอร์เพื่อเข้าสู่ระบบ · Project GM", robots: { index: false } };

// Where the Google sign-in sends someone who is inside Facebook's or LINE's own browser (application/in-app-browser.ts).
// Opened in an ordinary browser, the same address goes straight on to Google.
export default async function OpenBrowserPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).next, next = safeNext(typeof raw === "string" ? raw : null);
  const h = await headers(), ua = h.get("user-agent"), app = inAppBrowser(ua);
  if (!app) redirect(`/api/member/google?next=${encodeURIComponent(next)}`);
  const os = phoneOs(ua), host = h.get("x-forwarded-host") ?? h.get("host") ?? "projectgmdata.com";
  const browser = os === "ios" ? "Safari" : os === "android" ? "Chrome" : "เบราว์เซอร์";
  const menu = app === "line" ? "เปิดในเบราว์เซอร์อื่น" : os === "ios" ? "เปิดในเบราว์เซอร์ภายนอก หรือ Safari" : "เปิดในเบราว์เซอร์ หรือ Chrome";
  return <NetworkShell><div className="me-page ob-page"><section className="me-card">
    <h1>เปิดใน {browser} เพื่อเข้าสู่ระบบ</h1>
    <p className="me-muted">Google ไม่ให้เข้าสู่ระบบในหน้าต่างของ {IN_APP_NAME[app]} กดปุ่มนี้แล้วทำต่อใน {browser} ได้เลย</p>
    <a className="me-btn ob-go" href={externalHref(host, next, app, os)}>เปิดใน {browser}</a>
    <div className="ob-steps"><b>ถ้ากดแล้วไม่ไป</b><ol>
      <li>กดปุ่มเมนู ⋯ หรือ ⋮ ที่มุมจอ</li>
      <li>เลือก “{menu}”</li>
    </ol><p className="me-muted">หรือคัดลอกลิงก์ไปวางใน {browser}</p><CopyLink url={`https://${host}${openBrowserPath(next)}`} /></div>
    <a className="ob-back" href={next}>กลับไปดูเว็บต่อโดยไม่เข้าสู่ระบบ</a>
  </section></div></NetworkShell>;
}
