import { NextResponse } from "next/server";
import { sameOrigin } from "@/application/member-status.server";
import { memberSpace } from "@/application/membership";
import { sendOwnerPush } from "@/application/players-network-alert.server";

export const dynamic = "force-dynamic";

// Back office › Overview, "ส่งทดสอบ" (proxy.ts requires the admin sign-in for /api/admin/*): one push to the owner's phone.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const dev = memberSpace() === "preview" ? "[DEV] " : "";
  const ok = await sendOwnerPush({ title: `${dev}ทดสอบแจ้งเตือนจากหลังบ้าน`, message: "ถ้าเห็นข้อความนี้ แจ้งเตือนของเว็บหาทีมใช้งานได้แล้ว", click: `${new URL(request.url).origin}/admin` }, "white_check_mark");
  return NextResponse.json({ ok }, { status: ok ? 200 : 502 });
}
