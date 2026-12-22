import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Emails about interest (23 Dec 2026), run on the in-memory store with a stand-in for the sender. No real address is used.
const cache = new Map();
async function load(rel) {
  const url = new URL(rel, import.meta.url).href;
  if (cache.has(url)) return cache.get(url);
  let code = ts.transpileModule(readFileSync(new URL(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText.replace(/from '(\.\/[^']+)'/g, 'from "$1"');
  for (const [, d] of [...code.matchAll(/from "(\.\/[^"]+)"/g)]) code = code.replaceAll(`from "${d}"`, `from "${(await load(new URL(d + ".ts", url).href)).href}"`);
  const href = "data:text/javascript;base64," + Buffer.from(code).toString("base64"), mod = { href, m: await import(href) };
  cache.set(url, mod);
  return mod;
}
const So = (await load("../application/players-network-social.server.ts")).m, Ma = (await load("../application/players-network-mail.server.ts")).m;
const Ms = (await load("../application/membership-store.server.ts")).m, { newMember } = (await load("../application/membership.ts")).m;

const sent = []; let answer = 200;
globalThis.fetch = async (url, o) => { sent.push({ url, headers: o.headers, ...JSON.parse(o.body), mail: JSON.parse(o.body).headers }); return { ok: answer === 200, status: answer }; };
const HOUR = 3600_000;
async function fresh(env = {}) {
  delete globalThis.__gmMemoryStore; sent.length = 0; answer = 200;
  for (const k of ["RESEND_API_KEY", "MAIL_TEST_TO", "MAIL_DAILY_CAP", "VERCEL", "VERCEL_ENV", "KV_REST_API_URL", "UPSTASH_REDIS_REST_URL"]) delete process.env[k];
  Object.assign(process.env, { RESEND_API_KEY: "test-key", MAIL_TEST_TO: "a@example.test, b@example.test", ...env });
  for (const x of ["a", "b", "c"]) await Ms.saveMember(newMember({ id: `l_member${x}`, provider: "local", email: `${x}@example.test`, name: x, now: 1 }));
}
const A = "l_membera", B = "l_memberb", C = "l_memberc";
let n = 0;
const note = (kind, more = {}) => ({ id: `n${++n}`, at: Date.now(), kind, from: "สมชาย ใจดี", fromHandle: `h${n}secret`, detail: "คัดตัว U15 สนามลับ", ...more });
const hash = name => globalThis.__gmMemoryStore.hashes.get(`gm:member:local:${name}`) ?? new Map();
const endGap = m => globalThis.__gmMemoryStore.values.delete(`gm:member:local:mailgap:${m}`);

test("someone interested: one email that names nobody, with a one-click way out", async () => {
  await fresh();
  await So.notify(A, note("interest"));
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].to, ["a@example.test"]);
  assert.match(sent[0].subject, /มีนักเตะสนใจประกาศของทีมคุณ/);
  assert.doesNotMatch(JSON.stringify([sent[0].subject, sent[0].text, sent[0].html]), /สมชาย|secret|U15|สนามลับ/);
  assert.match(sent[0].text, /\/notifications/);
  assert.equal(sent[0].mail["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.match(sent[0].mail["List-Unsubscribe"], /^<http.+\/api\/mail\/off\?m=l_membera&t=[0-9a-f]{64}>$/);
});
test("likes and comments stay on the site; no key, no email", async () => {
  await fresh(); await So.notify(A, note("like")); await So.notify(A, note("comment")); assert.equal(sent.length, 0);
  await fresh({ RESEND_API_KEY: "" }); await So.notify(A, note("interest")); assert.equal(sent.length, 0);
  assert.equal((await So.notesOf(A)).length, 1);
});
test("outside the live site only the listed addresses get email", async () => {
  await fresh(); await So.notify(C, note("interest")); assert.equal(sent.length, 0);
  assert.equal(Ma.mayMail("c@example.test", { VERCEL_ENV: "preview", MAIL_TEST_TO: "a@example.test" }), false);
  assert.equal(Ma.mayMail("c@example.test", { VERCEL_ENV: "preview" }), false);
  assert.equal(Ma.mayMail("c@example.test", { VERCEL_ENV: "production" }), true);
  assert.equal(Ma.siteOrigin({ VERCEL_ENV: "production", VERCEL_URL: "x.vercel.app" }), "https://projectgmdata.com");
});
test("a busy day is one email, and what waited goes out in the morning only if still unread", async () => {
  await fresh();
  await So.notify(A, note("interest")); await So.notify(A, note("follow")); await So.notify(A, note("contact"));
  assert.equal(sent.length, 1); assert.equal(hash("mailheld").has(A), true);
  endGap(A);
  assert.equal(await Ma.mailWaiting(So.notesOf), 1);
  assert.equal(sent.length, 2); assert.match(sent[1].text, /อีก 2 เรื่อง/); assert.equal(hash("mailheld").has(A), false);
  await So.notify(B, note("interest")); await So.notify(B, note("follow")); await So.markNotesRead(B); endGap(B);
  assert.equal(await Ma.mailWaiting(So.notesOf), 0); assert.equal(sent.length, 3); assert.equal(hash("mailheld").has(B), false);
});
test("a failed send and a full day both wait; an email already accepted does not repeat", async () => {
  await fresh(); answer = 500;
  await So.notify(A, note("interest")); assert.equal(hash("mailheld").has(A), true);
  answer = 409; await Ma.mailWaiting(So.notesOf); assert.equal(sent.length, 2); assert.equal(hash("mailheld").has(A), false);
  await fresh({ MAIL_DAILY_CAP: "1" });
  await So.notify(A, note("interest")); await So.notify(B, note("interest"));
  assert.equal(sent.length, 1); assert.equal(hash("mailheld").has(B), true);
  assert.deepEqual(await Ma.mailState(), { on: true, today: 1, cap: 1 });
});
test("turned off means off, by a link that only works for its own member; deleting the account clears the marks", async () => {
  await fresh();
  const t = await Ma.offToken(A);
  assert.equal(await Ma.offTokenOk(A, t), true); assert.equal(await Ma.offTokenOk(B, t), false); assert.equal(await Ma.offTokenOk(A, ""), false);
  await Ma.setMailOn(A, false); await So.notify(A, note("interest")); assert.equal(sent.length, 0); assert.equal(await Ma.mailOn(A), false);
  await Ms.deleteMember(A); assert.equal(hash("mailoff").has(A), false);
  await So.notify(A, note("follow")); assert.equal(sent.length, 0);
});
test("a waiting mark older than a week is dropped", async () => {
  await fresh();
  await So.notify(A, note("interest")); await So.notify(A, note("follow")); endGap(A);
  assert.equal(await Ma.mailWaiting(So.notesOf, Date.now() + 8 * 24 * HOUR), 0); assert.equal(sent.length, 1);
});
