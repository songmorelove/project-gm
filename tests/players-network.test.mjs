import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Players network (owner 20 Dec 2026). Each module is transpiled, and its relative imports load the same way.
const cache = new Map();
async function load(rel) {
  const url = new URL(rel, import.meta.url).href;
  if (cache.has(url)) return cache.get(url);
  let code = ts.transpileModule(readFileSync(new URL(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const deps = [...code.matchAll(/from "(\.\/[^"]+)"/g)].map(m => m[1]);
  for (const d of deps) {
    const dep = await load(new URL(d + ".ts", url).href);
    code = code.replaceAll(`from "${d}"`, `from "${dep.href}"`);
  }
  const href = "data:text/javascript;base64," + Buffer.from(code).toString("base64");
  const mod = { href, m: await import(href) };
  cache.set(url, mod);
  return mod;
}
const { publicName, isMinor, clipEmbed, initials, SPORTS } = (await load("../application/players-network.ts")).m;
const { DEMO_PROFILES } = (await load("../application/players-network-demo.ts")).m;

test("a minor shows first name and surname initial only", () => {
  assert.equal(publicName("ภูมิ สมมติ", true), "ภูมิ ส.");
  assert.equal(publicName("ธนพล ตัวอย่าง", false), "ธนพล ตัวอย่าง");
  assert.equal(isMinor({ age: 13 }), true);
  assert.equal(isMinor({ age: 18 }), false);
  assert.equal(isMinor({ age: null }), false);
});
test("only YouTube links embed, through youtube-nocookie", () => {
  assert.equal(clipEmbed({ provider: "youtube", url: "https://youtu.be/abcDEF12345", title: "" }), "https://www.youtube-nocookie.com/embed/abcDEF12345");
  assert.equal(clipEmbed({ provider: "youtube", url: "https://www.youtube.com/watch?v=abcDEF12345", title: "" }), "https://www.youtube-nocookie.com/embed/abcDEF12345");
  assert.equal(clipEmbed({ provider: "tiktok", url: "https://www.tiktok.com/@x/video/1", title: "" }), null);
  assert.equal(clipEmbed({ provider: "youtube", url: "#demo", title: "" }), null);
});
test("sample profiles are marked and use known positions", () => {
  for (const p of DEMO_PROFILES) {
    assert.equal(p.demo, true);
    assert.ok(p.handle.startsWith("demo-"));
    for (const pos of p.positions) assert.ok(SPORTS[p.sport].positions.some(x => x.id === pos), pos);
  }
  assert.equal(initials("ธนพล ตัวอย่าง"), "ธต");
});

const { seekToNetwork, seekPost, clipProvider } = (await load("../application/players-network-seek.ts")).m;
const { publicView, emptyInput } = (await load("../application/seeking.ts")).m;
test("a หาทีม profile becomes a network profile without private details", () => {
  const base = { ...emptyInput(), name: "ภูมิ แสงทอง", dob: "2013-05-01", position: "FW", filledBy: "parent", videos: ["https://youtu.be/abcDEF12345", "https://example.com/x"],
    guardian: { name: "แม่", relation: "แม่", contact: "0812345678", consent: true }, consent: true };
  const p = { ...base, id: "abc123XYZ", owner: "m1", status: "active", createdAt: 0, updatedAt: 0, expiresAt: Date.now() + 1e9 };
  const n = seekToNetwork(publicView(p, "2026-12-20"), "2026-12-20");
  assert.equal(n.name, "ภูมิ ส.");
  assert.equal(n.age, 13);
  assert.equal(n.clips.length, 1);
  assert.equal(n.positions[0], "ST");
  assert.ok(!JSON.stringify(n).includes("0812345678"));
  const post = seekPost(publicView(p, "2026-12-20"), "1 ชม.");
  assert.equal(post.clip, null, "no clip of a minor in the feed");
  assert.equal(clipProvider("https://www.tiktok.com/@a/video/1"), "tiktok");
});
