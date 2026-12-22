import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Back office › Players network (22 Dec 2026): application/players-network-admin.ts, and its made-up fill for dev.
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
const { buildConsole, countNew, latestOf, reasonTh } = (await load("../application/players-network-admin.ts")).m;
const { emptyInput } = (await load("../application/seeking.ts")).m;
const { sampleConsole } = (await load("../application/players-network-admin-sample.ts")).m;

const now = Date.parse("2026-12-22T03:00:00Z"), DAY = 86_400_000; // 10:00 in Bangkok
const player = (id, more = {}) => ({ ...emptyInput(), id, owner: `g_${id}`, name: `คน ${id}`, dob: "2000-01-01", status: "active", createdAt: now, updatedAt: now, expiresAt: now + 60 * DAY, ...more });
const team = (id, more = {}) => ({ id, type: "street", name: `ทีม ${id}`, region: "BKK", province: "", about: "", ground: "", founded: "", contact: "line: x", links: {}, admins: [], invite: "", roster: [], pending: [], results: [], verified: false, verifyAsk: null, status: "active", createdAt: now, updatedAt: now, createdBy: "g_a", ...more });
const listing = (id, teamId, more = {}) => ({ id, team: teamId, kind: "trial", title: `ประกาศ ${id}`, details: "", where: "สนาม", date: "2026-12-30", dateEnd: "2026-12-30", time: "", positions: ["ALL"], ageMin: 18, ageMax: 30, slots: null, fee: 0, pay: null, status: "open", createdAt: now, updatedAt: now, by: "g_a", ...more });
const post = (id, more = {}) => ({ id, at: now, owner: "g_writer", author: { handle: "writer1", name: "คนเขียน", sub: "", minor: false }, body: "ข้อความ", clip: null, ...more });
const build = more => buildConsole({ now, profiles: [], seekReports: [], looks: new Map(), photos: new Map(), teams: [], listings: [], interest: new Map(), posts: [], likes: new Map(), comments: new Map(), reports: [], members: [], banned: new Map(), ...more });

test("new today is Bangkok's day; the week is today and the six days before", () => {
  const midnight = Date.parse("2026-12-21T17:00:00Z"); // 00:00 on 22 Dec in Bangkok
  assert.deepEqual(countNew([midnight, midnight - 1, midnight - 6 * DAY, midnight - 6 * DAY - 1], now), { today: 1, week: 3, all: 4 });
});

test("an empty network has an empty queue, and ordinary flags never fill it", () => {
  assert.equal(build({}).queue.length, 0);
  const c = build({ profiles: [player("aaaaaa", { dob: "2015-01-01" }), player("bbbbbb", { expiresAt: now - 1 })], teams: [team("t-aaaaaa")] });
  assert.equal(c.queue.length, 0);
  assert.equal(c.players.find(p => p.id === "bbbbbb").status, "ended");
});

test("reports on a profile from both buttons are one item in the queue", () => {
  const c = build({ profiles: [player("aaaaaa")], seekReports: [{ id: "aaaaaa", reason: "fake: ใช้รูปคนอื่น", at: now, by: null }], reports: [{ at: now, by: "g_x", post: "seek-aaaaaa", reason: "หลอก" }] });
  assert.equal(c.queue.length, 1);
  assert.deepEqual(c.queue[0].target, { kind: "player", id: "aaaaaa" });
  assert.match(c.queue[0].lines[0], /^2 รายงาน: ไม่ใช่ตัวจริง: ใช้รูปคนอื่น \/ หลอก$/);
  assert.equal(c.players[0].reports, 2);
});

test("a reported comment shows its own words and acts on the comment, apart from its post", () => {
  const c = build({ posts: [post("nabcdefgh")], comments: new Map([["nabcdefgh", [{ id: "c1", at: now, owner: "g_y", name: "คนเม้นต์", handle: null, body: "โอนเงินมาก่อน" }]]]),
    reports: [{ at: now, by: "g_x", post: "nabcdefgh", comment: "c1", reason: "" }, { at: now, by: "g_x", post: "nabcdefgh", reason: "" }] });
  assert.equal(c.queue.length, 2);
  const q = c.queue.find(x => x.target.comment === "c1");
  assert.equal(q.body, "โอนเงินมาก่อน");
  assert.ok(q.actions.some(a => a.action === "delete"));
});

test("a comment on an automatic post can be taken off too; what is already deleted can only be closed", () => {
  const c = build({ profiles: [player("aaaaaa")], comments: new Map([["seek-aaaaaa", [{ id: "c1", at: now, owner: "g_y", name: "ก", handle: null, body: "x" }]]]),
    reports: [{ at: now, by: "g_x", post: "seek-aaaaaa", comment: "c1", reason: "" }, { at: now, by: "g_x", post: "j-gone00", reason: "" }] });
  assert.deepEqual(c.queue.find(q => q.target.id === "seek-aaaaaa").target, { kind: "post", id: "seek-aaaaaa", comment: "c1" });
  assert.deepEqual(c.queue.find(q => q.target.id === "j-gone00").actions.map(a => a.action), ["keep"]);
});

test("blue tick requests and Thai League teams with held listings wait for the owner until verified or hidden", () => {
  const held = team("t-league", { type: "thai-league" }), l = listing("j-aaaaaa", "t-league");
  const c = build({ teams: [held, team("t-asking", { verifyAsk: { at: now, note: "เพจทีม" } })], listings: [l] });
  assert.deepEqual(c.queue.map(q => q.type).sort(), ["held", "tick"]);
  assert.equal(c.listings[0].state, "held");
  assert.equal(build({ teams: [{ ...held, verified: true }], listings: [l] }).queue.length, 0);
  assert.equal(build({ teams: [{ ...held, status: "hidden" }], listings: [l] }).queue.length, 0);
});

test("a banned account with no profile is listed, so the ban can be lifted", () => {
  const c = build({ profiles: [player("aaaaaa", { status: "removed" })], banned: new Map([["g_aaaaaa", now], ["g_other00", now]]), members: [{ id: "g_other00", name: "อื่น", email: "", createdAt: now }] });
  assert.deepEqual(c.banned.map(b => [b.id, b.name]), [["g_other00", "อื่น"]]);
});

test("report reasons read in Thai; free text stays as typed", () => {
  assert.equal(reasonTh("fee"), "เรียกเก็บเงิน");
  assert.equal(reasonTh("ให้โอน: 500"), "ให้โอน: 500");
});

test("the dev sample fills every part and has something in the queue", () => {
  const c = sampleConsole(now);
  assert.equal(c.players.length, 1000);
  for (const k of ["teams", "listings", "posts", "queue"]) assert.ok(c[k].length > 0, k);
  assert.ok(c.growth.every(g => g.all >= g.week && g.week >= g.today));
  assert.ok(c.queue.some(q => q.target.comment));
});

test("the overview's list mixes every kind, newest first, and never links to what is off the site", () => {
  const c = build({ profiles: [player("aaaaaa"), player("bbbbbb", { status: "hidden", createdAt: now - 5 })], teams: [team("t-aaaaaa", { createdAt: now - 2 })], posts: [post("n1", { at: now - 9 })] });
  const rows = latestOf(c);
  assert.deepEqual(rows.map(r => [r.kind, r.href]), [["นักเตะ", "/p/aaaaaa"], ["ทีม", "/o/t-aaaaaa"], ["นักเตะ", null], ["โพสต์", "/p/writer1"]]);
  assert.equal(latestOf(c, 2).length, 2);
});
