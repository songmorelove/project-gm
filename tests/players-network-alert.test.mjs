import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// A push to the owner when something happens on the players network (22 Dec 2026), run against stand-ins for the
// store and the push service.
const src = f => readFileSync(new URL(`../application/${f}`, import.meta.url), "utf8");
const data = code => "data:text/javascript;base64," + Buffer.from(code).toString("base64");
const js = code => ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const usage = data(js(src("usage.ts")));
const stand = data(`export const box={topic:{topic:"t-123456",server:"https://push.test"},store:new Map(),down:false};
export const alertTopic=()=>box.topic; export const memberSpace=()=>"production";
export const storePipeline=async cs=>{if(box.down)throw new Error("down");return cs.map(([c,k,v])=>{if(c==="SET"){if(box.store.has(k))return null;box.store.set(k,v);return "OK"}if(c==="INCR"){box.store.set(k,(box.store.get(k)??0)+1);return box.store.get(k)}return 1})};`);
const { box } = await import(stand);
const A = await import(data(js(src("players-network-alert.server.ts")).replace('"./usage"', `"${usage}"`).replace(/"\.\/(membership|visit-alert\.server|usage-store\.server)"/g, `"${stand}"`)));
const { describePage, daySummary, NETWORK_SECTIONS } = await import(usage);
const sent = [];
globalThis.fetch = async (_, o) => { sent.push(JSON.parse(o.body)); return { ok: true }; };
const URL_ = "https://example.test/api/network/team";
const reset = () => { sent.length = 0; box.store.clear(); };

test("one push per thing a day, with a link to the right tab and no id in what is read", async () => {
  reset();
  await A.alertOwner("report", "t-abcdef", URL_); await A.alertOwner("report", "t-abcdef", URL_); await A.alertOwner("player", "secretid1234", URL_);
  assert.equal(sent.length, 2);
  assert.match(sent[0].message, /หน้าทีม/); assert.equal(sent[0].click, "https://example.test/admin/network?tab=queue");
  assert.equal(sent[1].click, "https://example.test/admin/network?tab=players");
  assert.doesNotMatch(JSON.stringify(sent), /secretid1234|t-abcdef/);
});
test("a busy day of sign-ups stops at its cap and never hides a report", async () => {
  reset();
  for (let i = 0; i < 25; i++) await A.alertOwner("player", `p${i}`, URL_);
  assert.equal(sent.length, A.ALERT_CAPS.new); assert.match(sent.at(-1).message, /ครบ 10/);
  await A.alertOwner("report", "j-abcdef", URL_);
  assert.match(sent.at(-1).message, /ประกาศหานักเตะ/);
});
test("no topic sends nothing; a store or push that is down never throws", async () => {
  reset(); const topic = box.topic; box.topic = null; await A.alertOwner("tick", "t-1", URL_); box.topic = topic;
  box.down = true; await A.alertOwner("tick", "t-1", URL_); box.down = false;
  assert.equal(sent.length, 0);
  const f = globalThis.fetch; globalThis.fetch = async () => { throw new Error("offline"); }; await A.alertOwner("tick", "t-2", URL_); globalThis.fetch = f;
});
test("every network page has one name, whoever's page it is, and its visitors are counted once", () => {
  for (const [path, name] of [["/feed", "Players feed"], ["/people?q=x", "Find players"], ["/p/abc123", "Player profile page"], ["/jobs", "Trials and openings"], ["/jobs/j-1", "Opening page"], ["/teams", "All team pages"], ["/o/new", "Create a team page"], ["/o/t-1", "Team page (network)"], ["/find-team", "Profile form"], ["/me", "My profile"]]) {
    assert.equal(describePage(path).section, name); assert.ok(NETWORK_SECTIONS.has(name)); }
  assert.ok(!NETWORK_SECTIONS.has(describePage("/home").section));
  const at = Date.parse("2026-12-22T03:00:00Z"), view = (v, path, i) => ({ t: at + i * 60_000, at: at + i * 60_000, type: "view", v, s: `s${v}`, path, dev: { mobile: true, width: 390, browser: "Safari", os: "iOS", lang: "th" } });
  const s = daySummary([view("a", "/feed", 0), view("a", "/p/x", 1), view("a", "/find-team", 2), view("b", "/feed", 3), view("c", "/home", 4)], "2026-12-22");
  assert.deepEqual(s.groups, { "g:network": 2, "g:profile": 1 });
});
