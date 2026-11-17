import { NextResponse } from "next/server";
import { applyChange, parseChange } from "@/application/member-data";
import { sameOrigin, statusFor } from "@/application/member-status.server";
import { countChange, getData, saveData, saveMember } from "@/application/membership-store.server";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store, private" } });
const CHANGES_PER_MINUTE = 60, DAY = 86_400_000;

// What a signed-in person keeps (application/member-data.ts): their dream teams, favourite club and followed schools.
// Only for the person signed in on this browser; nothing here is ever shown to anyone else.
export async function GET(request: Request) {
  const { status, member } = await statusFor(request);
  if (!status.enabled) return json({ ok: false, error: "off" }, 409);
  if (!member) return json({ ok: false, error: "signin" }, 401);
  // "Last used" (accounts unused for 24 months are deleted; application/member-cleanup): moved on at most once a day.
  const now = Date.now();
  if (now - member.lastSeen > DAY) { try { await saveMember({ ...member, lastSeen: now }); } catch { /* next time */ } }
  try { return json({ ok: true, data: await getData(member.id) }); } catch { return json({ ok: false, error: "store" }, 503); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ ok: false, error: "origin" }, 403);
  const raw = await request.text().catch(() => "");
  if (raw.length > 4000) return json({ ok: false, error: "size" }, 413);
  let body: unknown = null;
  try { body = JSON.parse(raw); } catch { /* not JSON */ }
  const change = parseChange(body);
  if (!change) return json({ ok: false, error: "change" }, 400);
  const now = Date.now();
  const { status, member } = await statusFor(request, process.env, now);
  if (!status.enabled) return json({ ok: false, error: "off" }, 409);
  if (!member) return json({ ok: false, error: "signin" }, 401);
  try {
    if (await countChange(member.id) > CHANGES_PER_MINUTE) return json({ ok: false, error: "busy" }, 429);
    const result = applyChange(await getData(member.id), change, now);
    if (!result.ok) return json({ ok: false, error: result.error }, 400);
    await saveData(member.id, result.data);
    return json({ ok: true, data: result.data });
  } catch { return json({ ok: false, error: "store" }, 503); }
}
