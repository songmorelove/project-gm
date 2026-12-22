// Before promotion (21 Dec 2026): signing in from Facebook's or LINE's browser, link previews, the phone's way to make
// a team, and the report button on a profile.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";

const mods = {};
function load(name) {
  const key = name.replace(/^\.\//, ""); if (mods[key]) return mods[key].exports;
  const m = { exports: {} }; mods[key] = m;
  const js = ts.transpileModule(readFileSync(new URL(`../application/${key}.ts`, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("require", "exports", "module", js)(n => load(n), m.exports, m); return m.exports;
}
const read = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const B = load("in-app-browser"), P = load("players-network-picture"), { DEMO_PROFILES } = load("players-network-demo");

const UA = {
  fbAndroid: "Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.0;]",
  fbIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 [FBAN/FBIOS;FBAV/490.0;FBDV/iPhone15,2]",
  line: "Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 Line/14.19.0/IAB",
  chrome: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
};
test("Facebook's and LINE's own browsers are told apart from Chrome and Safari", () => {
  assert.equal(B.inAppBrowser(UA.fbAndroid), "facebook"); assert.equal(B.inAppBrowser(UA.fbIphone), "facebook");
  assert.equal(B.inAppBrowser(UA.line), "line");
  for (const ua of [UA.chrome, UA.safari, "", null, "facebookexternalhit/1.1", "facebookexternalhit/1.1;line-poker/1.0"]) assert.equal(B.inAppBrowser(ua), null, String(ua));
});
test("the way out of the app keeps the page the person wanted", () => {
  const next = "/p/abc?x=1&y=2", enc = encodeURIComponent(next);
  assert.equal(B.externalHref("site.test", next, "line", "ios"), `https://site.test/open-browser?next=${enc}&openExternalBrowser=1`);
  assert.ok(B.externalHref("site.test", next, "facebook", "android").startsWith(`intent://site.test/open-browser?next=${enc}#Intent;scheme=https;package=com.android.chrome;`));
  assert.equal(B.externalHref("site.test", next, "facebook", "ios"), `x-safari-https://site.test/open-browser?next=${enc}`);
  assert.match(read("app/api/member/google/route.ts"), /if \(inAppBrowser\(/);
});
test("a player's card says what the page says, escapes it, and changes address when it changes", () => {
  const p = { ...DEMO_PROFILES[0], name: 'ก <b>"&', seeking: true }, m = P.playerPicture(p), svg = P.networkPictureSvg(m);
  assert.equal(m.title, p.name); assert.ok(m.tags.some(t => t.text === "กำลังหาทีม"));
  assert.ok(!svg.includes("<b>")); assert.ok(!/undefined|null|NaN/.test(svg));
  assert.notEqual(P.pictureVersion(m), P.pictureVersion(P.playerPicture({ ...p, seeking: false })));
  assert.equal(P.pictureVersion(m), P.pictureVersion(P.playerPicture({ ...p })));
});
test("preview routes exist and ship the fonts and renderer", () => {
  const config = read("next.config.mjs");
  for (const [f, r] of [["app/p/[handle]/og/route.ts", "/p/*/og"], ["app/o/[handle]/og/route.ts", "/o/*/og"], ["app/jobs/[id]/og/route.ts", "/jobs/*/og"], ["app/feed/og/route.ts", "/feed/og"]]) {
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f); assert.ok(config.includes(`"${r}"`), r);
  }
});
test("a phone can reach /o/new, and a profile can be reported", () => {
  // Since the UX refresh (22 Dec 2026): the "ลงฟรี" button of the phone's bottom bar, on every network page, and the feed's first block.
  const frame = read("app/network-frame.tsx");
  assert.match(frame, /<nav className="nf-bar"[^\n]*<AddMenu /);
  assert.match(frame, /className="nf-sheet"[\s\S]*href="\/o\/new"/);
  assert.match(read("app/players-network-view.tsx"), /className="nv-welcome"[\s\S]*href="\/o\/new"/);
  assert.match(read("app/players-network-view.tsx"), /<ReportProfile handle=/);
  const kinds = [...read("app/network-report.tsx").matchAll(/\['(\w+)','/g)].map(m => m[1]);
  assert.deepEqual(kinds, [...load("seeking").REPORT_REASONS]);
});

test("a cancelled Google sign-in brings network visitors back to the network, league visitors to /member", () => {
  const { signInProblemPath: to } = load("signin-problem");
  for (const next of ["/feed", "/me", "/me/account", "/p/s-1", "/o/new", "/jobs/j-1?x=1", "/people?q=a"]) {
    const u = new URL(to("cancelled", next), "https://x.test");
    assert.equal(u.pathname, "/me/account", next);
    assert.equal(u.searchParams.get("next"), next);
    assert.equal(u.searchParams.get("signin"), "cancelled");
  }
  for (const next of ["/home", "/member", "/dream-team?q=1", "/plan", "/opponents"]) assert.equal(to("cancelled", next), "/member?signin=cancelled", next);
  assert.equal(new URL(to("expired", null), "https://x.test").pathname, "/me/account", "no cookie: the main product");
});
