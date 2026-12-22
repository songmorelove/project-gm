import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";

// Public pages share what they read (23 Dec 2026, room for ads on the free database): two copies of the server in front
// of one stand-in store that counts commands.
const src = f => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const js = f => ts.transpileModule(src(f), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const data = code => "data:text/javascript;base64," + Buffer.from(code).toString("base64");
const usage = data(js("application/usage.ts")), cookie = data(js("application/fresh-cookie.ts"));
const storeUrl = data(js("application/usage-store.server.ts").replace("'./usage'", `"${usage}"`));
const S = await import(storeUrl);
const R = await import(data(js("application/shared-reads.server.ts").replace('"./usage-store.server"', `"${storeUrl}"`).replace('"./fresh-cookie"', `"${cookie}"`)));
const { changesSharedLists } = await import(cookie);

const env = { KV_REST_API_URL: "https://store.test", KV_REST_API_TOKEN: "x", VERCEL: "1" };
let log = [], down = false;
globalThis.fetch = async (_, o) => {
  if (down) return { ok: false, status: 429 };
  const cmds = JSON.parse(o.body); log.push(...cmds);
  return { ok: true, json: async () => cmds.map(c => ({ result: structuredClone(S.memoryCommand(c)) })) };
};
const K = "gm:net:t:teams", rev = "gm:rev:t";
const read = async (...cmds) => { log = []; const out = await R.sharedReads(cmds, env); return { out, n: log.filter(c => !String(c[1]).startsWith("gm:meter")).length }; };
/** Another copy of the server changes the list: this one hears nothing. */
const elsewhere = (field, value) => { S.memoryCommand(["HSET", K, field, value]); S.memoryCommand(["HINCRBY", rev, K, 1]); };
const later = async (ms, f) => { const real = Date.now; Date.now = () => real() + ms; try { return await f(); } finally { Date.now = real; } };

test("the second visitor reads nothing; one field is answered from the whole list", async () => {
  S.memoryCommand(["HSET", K, "a", "1"]);
  assert.equal((await read(["HGETALL", K])).n, 2, "the numbers and the list");
  assert.equal((await read(["HGETALL", K])).n, 0);
  const r = await read(["HGET", K, "a"], ["HMGET", K, "a", "zz"]);
  assert.deepEqual([r.out, r.n], [["1", ["1", null]], 0]);
});

test("visitors who come together share one read", async () => {
  log = [];
  await Promise.all(Array.from({ length: 5 }, () => R.sharedReads([["LRANGE", "gm:net:t:joblist", 0, 9]], env)));
  assert.equal(log.length, 1);
});

test("a change made here shows at once and moves the number on for the others", async () => {
  await S.storePipeline([["HSET", K, "a", "2"]], env);
  assert.equal(S.memoryCommand(["HGET", rev, K]), "1");
  assert.equal((await read(["HGET", K, "a"])).out[0], "2");
  await S.storePipeline([["HSET", "gm:net:t:notes", "m", "[]"]], env);
  assert.equal(S.memoryCommand(["HGET", rev, "gm:net:t:notes"]), null, "private lists are not tracked");
});

test("a change made elsewhere shows within a minute, or at once to who made it", async () => {
  await read(["HGETALL", K]);
  elsewhere("a", "3");
  assert.equal((await read(["HGET", K, "a"])).out[0], "2");
  await R.freshen("x=1; other_gm_fresh=1", env);
  assert.equal((await read(["HGET", K, "a"])).out[0], "2", "without the cookie nothing is checked");
  await R.freshen("x=1; gm_fresh=1", env);
  assert.equal((await read(["HGET", K, "a"])).out[0], "3");
  await read(["HGETALL", K]);
  elsewhere("a", "4");
  await later(61_000, async () => {
    const r = await read(["HGETALL", K]);
    assert.deepEqual([r.out[0], r.n], [["a", "4"], 2]);
  });
});

test("an unchanged list costs one command a minute, and the copies stay when the store refuses", async () => {
  await later(130_000, async () => assert.equal((await read(["HGETALL", K])).n, 1));
  down = true;
  try { await later(3 * 3600_000, async () => assert.deepEqual((await read(["HGETALL", K])).out[0], ["a", "4"])); }
  finally { down = false; }
});

test("the cookie follows changes on the network, not reading or visit counts", () => {
  for (const p of ["/api/network/team", "/api/seeking/mine", "/api/admin/network", "/api/member/delete"]) { assert.ok(changesSharedLists("POST", p), p); assert.ok(!changesSharedLists("GET", p), p); }
  assert.ok(!changesSharedLists("POST", "/api/track"));
});

test("pages of the network do not load the pages behind their links in advance", () => {
  assert.match(src("app/network-link.tsx"), /prefetch=\{false\}/);
  const files = readdirSync(new URL("../app", import.meta.url)).filter(f => /^(network-|players-network).*\.tsx$/.test(f) && f !== "network-link.tsx").map(f => `app/${f}`);
  for (const f of [...files, "app/teams/page.tsx", "app/jobs/[id]/page.tsx", "app/o/[handle]/page.tsx"]) assert.doesNotMatch(src(f), /from ["']next\/link["']/, f);
});
