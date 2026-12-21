import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import ts from "typescript";

// The dev site's made-up crowd (owner 21 Dec 2026, "มีแค่บน dev พอ"): application/players-network-sim.ts.
const cache = new Map();
async function load(rel) {
  const url = new URL(rel, import.meta.url).href;
  if (cache.has(url)) return cache.get(url);
  let code = ts.transpileModule(readFileSync(new URL(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  for (const d of [...code.matchAll(/from "(\.\/[^"]+)"/g)].map(m => m[1])) {
    const dep = await load(new URL(d + ".ts", url).href);
    code = code.replaceAll(`from "${d}"`, `from "${dep.href}"`);
  }
  const mod = { href: "data:text/javascript;base64," + Buffer.from(code).toString("base64") };
  mod.m = await import(mod.href);
  cache.set(url, mod);
  return mod;
}
const sim = (await load("../application/players-network-sim.ts")).m;

test("the crowd shows only on the dev deploy or a local run that asks for it, never on live", () => {
  assert.equal(sim.simEnabled({ VERCEL_GIT_COMMIT_REF: "dev" }), true);
  assert.equal(sim.simEnabled({ VERCEL_GIT_COMMIT_REF: "claude-workspace-20261014", NETWORK_SIM: "1" }), false);
  assert.equal(sim.simEnabled({}), false);
  assert.equal(sim.simEnabled({ NETWORK_SIM: "1" }), true);
  assert.equal(sim.simActive("a=1; gm_sim=0", { VERCEL_GIT_COMMIT_REF: "dev" }), false);
  assert.equal(sim.simActive("gm_sim=1", { VERCEL_GIT_COMMIT_REF: "dev" }), true);
});

test("1,000 sample people, teams, open listings and a feed, all marked demo, same every time", () => {
  const now = Date.parse("2026-12-21T05:00:00Z"), w = sim.simWorld(now);
  assert.equal(w.people.length, 1000);
  assert.equal(new Set(w.people.map(p => p.handle)).size, 1000);
  assert.ok(w.people.every(p => p.demo && sim.isSimHandle(p.handle)));
  assert.ok(w.teams.length >= 50 && w.teams.every(t => sim.isSimTeam(t.id)));
  assert.ok(w.listings.length >= 80 && w.listings.every(l => sim.isSimListing(l.id) && l.date > "2026-12-21"));
  assert.ok(w.feed.length >= 100 && w.feed.every(p => p.demo));
  assert.ok(w.people.filter(p => (p.age ?? 0) < 18).length > 150, "kids and parents too");
  // Every picture it names is in public/.
  for (const src of new Set([...w.people.map(p => p.photo).filter(Boolean), ...w.feed.map(p => p.image?.src).filter(Boolean)]))
    assert.ok(existsSync(new URL("../public" + src, import.meta.url)), src);
});
