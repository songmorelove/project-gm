/**
 * Profile photos (owner 21 Dec 2026: "เปิดข้อ 2" = real photo upload). The picture lives in Vercel Blob (public store,
 * connected to the project in the Vercel dashboard: BLOB_STORE_ID + OIDC, or BLOB_READ_WRITE_TOKEN); its address sits in Upstash under
 * gm:net:<space>:photos (profile id → JSON). The browser shrinks it to a 480 px square JPEG first (app/me-photo.tsx), so a
 * file is about 50 KB. One photo per profile: a new one replaces the old file, and deleting the profile deletes it.
 */
import { del, put } from "@vercel/blob";
import { memberSpace } from "./membership";
import type { Reader } from "./shared-reads.server";
import { storePipeline } from "./usage-store.server";

type Env = Record<string, string | undefined>;
export type Photo = { url: string; at: number };
const key = (env: Env = process.env) => `gm:net:${memberSpace(env)}:photos`;
export const PHOTO_MAX_BYTES = 1_500_000;

/** Uploads can work: a Blob store is connected to this deploy (Vercel's default OIDC link sets BLOB_STORE_ID;
 *  an older static token sets BLOB_READ_WRITE_TOKEN). */
export const photoReady = (env: Env = process.env) => !!(env.BLOB_STORE_ID || env.BLOB_READ_WRITE_TOKEN);
/** A static token when there is one; otherwise the SDK uses the deploy's OIDC token with BLOB_STORE_ID. */
const auth = (env: Env) => env.BLOB_READ_WRITE_TOKEN ? { token: env.BLOB_READ_WRITE_TOKEN } : {};

const read = (json: unknown): Photo | null => {
  if (typeof json !== "string") return null;
  try { const o = JSON.parse(json); return o && typeof o.url === "string" && /^https:\/\/[a-z0-9.-]+\.blob\.vercel-storage\.com\//.test(o.url) ? { url: o.url, at: Number(o.at) || 0 } : null; } catch { return null; }
};

export async function photoOf(id: string, env: Env = process.env, from: Reader = storePipeline): Promise<Photo | null> {
  const [json] = await from([["HGET", key(env), id]], env);
  return read(json);
}
export async function photosOf(ids: string[], env: Env = process.env, from: Reader = storePipeline): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const uniq = [...new Set(ids)];
  if (!uniq.length) return out;
  const [rows] = await from([["HMGET", key(env), ...uniq]], env);
  (Array.isArray(rows) ? rows : []).forEach((r, i) => { const p = read(r); if (p) out.set(uniq[i], p.url); });
  return out;
}

/** What the file really is, from its first bytes (the browser's word is not enough). */
export function imageKind(b: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "webp";
  return null;
}

export async function setPhoto(id: string, bytes: Uint8Array, kind: "jpeg" | "png" | "webp", env: Env = process.env): Promise<Photo> {
  const old = await photoOf(id, env).catch(() => null);
  const ext = kind === "jpeg" ? "jpg" : kind;
  const blob = await put(`net/photos/${id}.${ext}`, Buffer.from(bytes), { access: "public", addRandomSuffix: true, contentType: `image/${kind}`, cacheControlMaxAge: 31_536_000, ...auth(env) });
  const photo = { url: blob.url, at: Date.now() };
  await storePipeline([["HSET", key(env), id, JSON.stringify(photo)]], env);
  if (old) await del(old.url, auth(env)).catch(() => {});
  return photo;
}

export async function removePhoto(id: string, env: Env = process.env): Promise<void> {
  const old = await photoOf(id, env).catch(() => null);
  await storePipeline([["HDEL", key(env), id]], env);
  if (old && photoReady(env)) await del(old.url, auth(env)).catch(() => {});
}
