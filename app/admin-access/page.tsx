import { adminGateMode, safeAdminNext } from "@/application/admin-gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Project GM · หลังบ้าน", robots: { index: false, follow: false } };

// Back-office sign-in (owner only). Plain HTML form, Thai + English.
export default async function AdminAccess({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const query = await searchParams;
  const next = safeAdminNext(query.next);
  const locked = adminGateMode(process.env) === "locked" || query.error === "unset";
  const field = { minHeight: 44, border: "1px solid #334155", borderRadius: 10, padding: "0 12px", fontSize: 16, background: "#0B1220", color: "#E2E8F0" } as const;
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0B1220", padding: 16, fontFamily: "'Anuphan','Segoe UI',system-ui,sans-serif", color: "#E2E8F0" }}>
    <form method="post" action="/api/admin-access" style={{ width: "100%", maxWidth: 380, background: "#111A2B", border: "1px solid #233046", borderRadius: 16, overflow: "hidden" }}>
      <div style={{ padding: "20px 22px 0" }}>
        <div style={{ fontSize: 12, letterSpacing: ".08em", textTransform: "uppercase", color: "#94A3B8" }}>Project GM · Back office</div>
        <h1 style={{ margin: "6px 0 0", fontSize: 22 }}>หลังบ้าน · Admin</h1>
      </div>
      <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        {locked ? <p role="alert" style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: "#FCD34D" }}>
          ยังไม่ได้ตั้งรหัสหลังบ้าน (ADMIN_PASSWORD) ในโฮสต์ หน้าหลังบ้านจึงปิดอยู่<br />The back office is locked until ADMIN_PASSWORD is set on the host.
        </p> : <>
          <p style={{ margin: 0, fontSize: 14, color: "#94A3B8", lineHeight: 1.6 }}>สำหรับเจ้าของระบบเท่านั้น<br />Owner only.</p>
          <input type="hidden" name="next" value={next} />
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14, fontWeight: 600 }}>
            รหัสหลังบ้าน · Admin password
            <input name="password" type="password" autoComplete="current-password" required autoFocus style={field} />
          </label>
          {/* 5 Dec 2026 (owner: "ผมให้คุณเป็น admin ด้วย คุณต้องเข้าหลังบ้านได้"): signing in once on a trusted device
              (e.g. the Claude app's browser) keeps the back office open there for 90 days; nobody else learns the password. */}
          <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: "#CBD5E1" }}>
            <input name="remember" type="checkbox" value="1" style={{ width: 20, height: 20 }} />
            จำเครื่องนี้ไว้ 90 วัน · Remember this device for 90 days
          </label>
          {query.error === "1" && <p role="alert" style={{ margin: 0, fontSize: 14, color: "#FCA5A5" }}>รหัสผ่านไม่ถูกต้อง · Incorrect password</p>}
          {query.error === "wait" && <p role="alert" style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: "#FCD34D" }}>ใส่รหัสผิดหลายครั้ง รอ 15 นาทีแล้วลองใหม่<br />Too many wrong passwords. Try again in 15 minutes.</p>}
          <button type="submit" style={{ minHeight: 44, border: 0, borderRadius: 10, background: "#E2E8F0", color: "#0B1220", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>เข้าหลังบ้าน · Open</button>
        </>}
        <a href="/home" style={{ fontSize: 14, color: "#94A3B8", textAlign: "center" }}>← กลับหน้าเว็บ · Back to the site</a>
      </div>
    </form>
  </main>;
}
