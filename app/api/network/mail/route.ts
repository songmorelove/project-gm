import { memberSpace } from "@/application/membership";
import { sameOrigin, statusFor } from "@/application/member-status.server";
import { mailConfig, mailOn, setMailOn } from "@/application/players-network-mail.server";
import { seekJson } from "@/application/seeking-http.server";
import { bump, seekStoreKind } from "@/application/seeking-store.server";

export const dynamic = "force-dynamic";

// My email alerts, on or off (23 Dec 2026). GET: { on, ready }. POST { on }. `ready` false: this host cannot send yet,
// and the live site then shows no switch at all.
export async function GET(request: Request) {
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const ready = !!mailConfig();
  if (!ready && memberSpace() === "production") return seekJson({ ok: true, show: false });
  const { member } = await statusFor(request);
  if (!member) return seekJson({ ok: true, show: false });
  try { return seekJson({ ok: true, show: true, ready, on: await mailOn(member.id) }); } catch { return seekJson({ ok: false, error: "store" }, 503); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return seekJson({ ok: false, error: "origin" }, 403);
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const b = (await request.json().catch(() => null)) as { on?: unknown } | null;
  if (typeof b?.on !== "boolean") return seekJson({ ok: false, error: "on" }, 400);
  const { member } = await statusFor(request);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  try {
    if (await bump("mail", member.id, 60) > 20) return seekJson({ ok: false, error: "busy" }, 429);
    await setMailOn(member.id, b.on);
    return seekJson({ ok: true, on: b.on });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
