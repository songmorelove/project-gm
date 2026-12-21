import { sameOrigin, statusFor } from "@/application/member-status.server";
import { bump, profileOf, seekStoreKind } from "@/application/seeking-store.server";
import { seekJson } from "@/application/seeking-http.server";
import { PHOTO_MAX_BYTES, imageKind, photoReady, removePhoto, setPhoto } from "@/application/players-network-photo.server";

export const dynamic = "force-dynamic";

// The signed-in person's profile photo (owner 21 Dec 2026): POST the picture (image/jpeg, png or webp, the bytes as the
// body; app/me-photo.tsx shrinks it first), DELETE to take it off. Stored in Vercel Blob (players-network-photo.server.ts).
async function mine(request: Request) {
  if (!sameOrigin(request)) return { error: seekJson({ ok: false, error: "origin" }, 403) };
  if (!seekStoreKind()) return { error: seekJson({ ok: false, error: "store" }, 503) };
  if (!photoReady()) return { error: seekJson({ ok: false, error: "storage" }, 503) };
  const { status, member } = await statusFor(request);
  if (!status.enabled) return { error: seekJson({ ok: false, error: "off" }, 409) };
  if (!member) return { error: seekJson({ ok: false, error: "signin" }, 401) };
  if (await bump("photo", member.id, 3600) > 20) return { error: seekJson({ ok: false, error: "busy" }, 429) };
  const p = await profileOf(member.id);
  if (!p) return { error: seekJson({ ok: false, error: "none" }, 404) };
  if (p.status === "removed") return { error: seekJson({ ok: false, error: "removed" }, 403) };
  return { id: p.id };
}

export async function POST(request: Request) {
  try {
    const m = await mine(request);
    if ("error" in m) return m.error;
    const len = Number(request.headers.get("content-length") || 0);
    if (len > PHOTO_MAX_BYTES) return seekJson({ ok: false, error: "size" }, 413);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length || bytes.length > PHOTO_MAX_BYTES) return seekJson({ ok: false, error: "size" }, 413);
    const kind = imageKind(bytes);
    if (!kind) return seekJson({ ok: false, error: "type" }, 415);
    const photo = await setPhoto(m.id, bytes, kind);
    return seekJson({ ok: true, photo: photo.url });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}

export async function DELETE(request: Request) {
  try {
    const m = await mine(request);
    if ("error" in m) return m.error;
    await removePhoto(m.id);
    return seekJson({ ok: true, photo: null });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
