/** The link preview PNG (players-network-picture.ts), with the person's photo when it can be drawn. */
import { networkPictureSvg, type NetworkPicture } from "./players-network-picture";
import { PHOTO_MAX_BYTES, imageKind } from "./players-network-photo.server";
import { svgToPng } from "./picture-render.server";

/** Only our own photo store is ever fetched; anything else, or a slow or odd file, falls back to initials. */
async function photoData(url: string | null | undefined): Promise<string | null> {
  try {
    const u = new URL(url ?? "");
    if (u.protocol !== "https:" || !u.hostname.endsWith(".public.blob.vercel-storage.com")) return null;
    const r = await fetch(u, { signal: AbortSignal.timeout(3000), redirect: "error" });
    if (!r.ok || Number(r.headers.get("content-length") ?? 0) > PHOTO_MAX_BYTES) return null;
    const bytes = new Uint8Array(await r.arrayBuffer()), kind = imageKind(bytes);
    return bytes.length <= PHOTO_MAX_BYTES && (kind === "jpeg" || kind === "png") ? `data:image/${kind};base64,${Buffer.from(bytes).toString("base64")}` : null;
  } catch { return null; }
}

/** Kept an hour at most: a deleted profile's card must not live on. */
export async function pictureResponse(m: NetworkPicture | null): Promise<Response> {
  if (!m) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  try {
    const png = await svgToPng(networkPictureSvg(m, await photoData(m.mark?.photo)));
    return new Response(png, { headers: { "content-type": "image/png", "cache-control": "public, max-age=600, s-maxage=3600" } });
  } catch (e) {
    console.error("network picture", e);
    return new Response("Picture unavailable", { status: 503, headers: { "cache-control": "no-store" } });
  }
}
