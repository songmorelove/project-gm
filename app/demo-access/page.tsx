import { safeNext } from "@/application/demo-gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Project GM", robots: { index: false, follow: false } };

// Private demo sign-in. Plain HTML form (works without JavaScript and in in-app browsers), Thai + English.
export default async function DemoAccess({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; link?: string }> }) {
  const query = await searchParams;
  const next = safeNext(query.next);
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#EEF1F4", padding: 16, fontFamily: "'Anuphan','Segoe UI',system-ui,sans-serif", color: "#0F2239" }}>
    <form method="post" action="/api/demo-access" style={{ width: "100%", maxWidth: 380, background: "#fff", border: "1px solid #D6DDE5", borderRadius: 16, overflow: "hidden" }}>
      <div style={{ background: "#B5122F", color: "#fff", padding: "18px 22px" }}>
        <div style={{ fontSize: 13, color: "#F6CDD5" }}>Project GM · Police Tero FC</div>
        <h1 style={{ margin: "4px 0 0", fontSize: 22 }}>เดโมส่วนตัว · Private demo</h1>
      </div>
      <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        {/* Personal links (5 Nov 2026): a revoked or unknown /k/ link lands here with a friendly note. */}
        {query.link === "invalid" && <p role="status" style={{ margin: 0, padding: "10px 12px", borderRadius: 10, background: "#FFF4E5", color: "#7A3E00", fontSize: 14, lineHeight: 1.55 }}>ลิงก์นี้ใช้ไม่ได้แล้ว ขอลิงก์ใหม่จากผู้ส่ง หรือใส่รหัสผ่านด้านล่าง<br />This link no longer works. Ask the sender for a new one, or enter the password below.</p>}
        {query.link === "unavailable" && <p role="status" style={{ margin: 0, padding: "10px 12px", borderRadius: 10, background: "#FFF4E5", color: "#7A3E00", fontSize: 14, lineHeight: 1.55 }}>ลิงก์ส่วนตัวใช้ไม่ได้ชั่วคราว ใส่รหัสผ่านด้านล่างแทน<br />Personal links are not available right now. Enter the password below.</p>}
        <p style={{ margin: 0, fontSize: 14, color: "#5A6B80", lineHeight: 1.6 }}>ใส่รหัสผ่านเพื่อเปิดเดโม<br />Enter the password to open the demo.</p>
        <input type="hidden" name="next" value={next} />
        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14, fontWeight: 600 }}>
          รหัสผ่าน · Password
          <input name="password" type="password" autoComplete="current-password" required autoFocus
            style={{ minHeight: 44, border: "1px solid #D6DDE5", borderRadius: 10, padding: "0 12px", fontSize: 16 }} />
        </label>
        {query.error && <p role="alert" style={{ margin: 0, fontSize: 14, color: "#B42318" }}>รหัสผ่านไม่ถูกต้อง · Incorrect password</p>}
        <button type="submit" style={{ minHeight: 44, border: 0, borderRadius: 10, background: "#B5122F", color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>เข้าสู่เดโม · Open demo</button>
        {/* Usage tracking (27 Oct): said plainly before anyone opens the demo. */}
        <p style={{ margin: 0, fontSize: 12, color: "#7A8899", lineHeight: 1.5 }}>เว็บนี้บันทึกการใช้งาน (หน้าที่เปิด ปุ่มที่กด อุปกรณ์ และเมืองโดยประมาณ) เก็บ 180 วัน เพื่อปรับปรุงเดโม ถ้าเข้าผ่านลิงก์ส่วนตัวจะแสดงตามชื่อที่ตั้งให้ลิงก์ · รายละเอียดอยู่ในหน้าเกี่ยวกับ<br />This demo records usage (pages opened, buttons pressed, device and approximate city) for 180 days to improve it; visits through a personal link show under that link’s name. Details on the About page.</p>
        {/* Owner, 4 Nov 2026: the terms said before anyone opens the demo. */}
        <p style={{ margin: 0, fontSize: 12, color: "#7A8899", lineHeight: 1.5 }}>© 2026 WingZab · สงวนลิขสิทธิ์ การเข้าใช้ถือว่ายอมรับว่าจะไม่คัดลอก ดัดแปลง หรือใช้ AI/บอทดึงข้อมูลจากเว็บนี้<br />© 2026 WingZab. By opening the demo you agree not to copy, adapt or extract this site with AI or bots.</p>
      </div>
    </form>
  </main>;
}
