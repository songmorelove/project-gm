#!/usr/bin/env node
/**
 * Small club crests for the pages (9 Nov 2026, owner: "มาทำให้มือถือน่าใช้งานกันครับ"). The official crests are kept as
 * downloaded (median ~140 KB, 23 MB in all); pages show them at 16–90 px, so each gets a 256 px WebP copy (~15 KB)
 * in public/assets/clubs/tl/sm/. data/public/crest-thumbs.json maps each original to its copy with the original's
 * SHA-256, so a crest that changes gets a new copy and an unchanged one is not redone. A crest without a copy (sharp
 * missing, or a new crest before this step ran) keeps showing the original.
 *
 * Covers the official crests (data/public/club-crests.json) and the earlier reference set
 * (data-staging/thai-league-2/2026-27/club-crests.json). Run after scripts/tl-sync/crests.mjs.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SIZE = 256;
const OUT_DIR = "/assets/clubs/tl/sm/";
const manifestPath = join(root, "data/public/crest-thumbs.json");
const sources = ["data/public/club-crests.json", "data-staging/thai-league-2/2026-27/club-crests.json"];

let sharp;
try { sharp = (await import("sharp")).default; } catch { console.log("crest-thumbs: sharp is not installed; pages keep the original crests."); process.exit(0); }

const read = p => JSON.parse(readFileSync(join(root, p), "utf8"));
const old = existsSync(manifestPath) ? read("data/public/crest-thumbs.json").thumbs ?? {} : {};
const sha256 = buf => createHash("sha256").update(buf).digest("hex");
const thumbs = {};
let made = 0, kept = 0, missing = 0, before = 0, after = 0;
mkdirSync(join(root, "public", OUT_DIR), { recursive: true });

const srcs = [...new Set(sources.filter(p => existsSync(join(root, p))).flatMap(p => (read(p).clubs ?? []).map(c => c.src)).filter(s => typeof s === "string" && s.startsWith("/assets/")))].sort();
for (const src of srcs) {
  const file = join(root, "public", src);
  if (!existsSync(file)) { missing++; continue; }
  const bytes = readFileSync(file), hash = sha256(bytes);
  // Names stay apart by folder and type: /assets/clubs/tl/club-47.jpg → sm/tl-club-47-jpg.webp.
  const name = src.replace(/^\/assets\/clubs\//, "").replace(/[/.]/g, "-") + ".webp";
  const thumb = OUT_DIR + name, out = join(root, "public", thumb);
  if (old[src]?.sha256 === hash && old[src]?.thumb === thumb && existsSync(out)) { thumbs[src] = old[src]; kept++; }
  else {
    try {
      const buf = await sharp(bytes).resize(SIZE, SIZE, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 90 }).toBuffer();
      writeFileSync(out, buf);
      thumbs[src] = { thumb, sha256: hash };
      made++;
    } catch (e) { console.log(`crest-thumbs: ${basename(src)} skipped (${e.message})`); continue; }
  }
  before += bytes.length; after += readFileSync(out).length;
}
writeFileSync(manifestPath, JSON.stringify({ generatedAt: new Date().toISOString(), size: SIZE, note: "256 px WebP copies of the club crests for the pages; originals unchanged.", thumbs }, null, 1) + "\n");
console.log(`crest-thumbs: ${made} made, ${kept} unchanged, ${missing} missing; ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB`);
