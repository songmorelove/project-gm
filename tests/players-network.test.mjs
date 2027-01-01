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
  code = code.replace(/from '(\.\/[^']+)'/g, 'from "$1"');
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
const { publicName, isMinor, clipEmbed, initials, SPORTS, yearsAt } = (await load("../application/players-network.ts")).m;
const { DEMO_PROFILES } = (await load("../application/players-network-demo.ts")).m;

// Owner 20 Dec 2026: "ไม่ต้องสนใจข้อมูลเด็กอายุต่ำกว่า 18 แล้วครับ … โชว์หมดครับ" (MINOR_PRIVACY off in seeking.ts).
test("a minor shows the full name like an adult (under-18 limits off)", () => {
  assert.equal(publicName("ภูมิ สมมติ", true), "ภูมิ สมมติ");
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
test("a หาทีม profile becomes a network profile without the parent's contact details", () => {
  const base = { ...emptyInput(), name: "ภูมิ แสงทอง", dob: "2013-05-01", position: "FW", filledBy: "parent", videos: ["https://youtu.be/abcDEF12345", "https://example.com/x"],
    guardian: { name: "แม่", relation: "แม่", contact: "0812345678", consent: true }, consent: true };
  const p = { ...base, id: "abc123XYZ", owner: "m1", status: "active", createdAt: 0, updatedAt: 0, expiresAt: Date.now() + 1e9 };
  const n = seekToNetwork(publicView(p, "2026-12-20"), "2026-12-20");
  assert.equal(n.name, "ภูมิ แสงทอง");
  assert.equal(n.age, 13);
  assert.equal(n.clips.length, 1);
  assert.equal(n.positions[0], "ST");
  assert.ok(!JSON.stringify(n).includes("0812345678"));
  const post = seekPost(publicView(p, "2026-12-20"), "1 ชม.");
  assert.ok(post.clip, "a child's clip shows in the feed too");
  assert.equal(clipProvider("https://www.tiktok.com/@a/video/1"), "tiktok");
});

// Sprint 2 (20 Dec 2026): the profile's own parts, cleaned on save (application/players-network-extras.ts).
const { parseExtras, withExtras, readExtras, LIMITS } = (await load("../application/players-network-extras.ts")).m;
test("profile parts: only known positions and levels, clip and link sites checked, counts capped", () => {
  const x = parseExtras({
    nickname: "  บอส  ", positions: ["cam", "XX", "RW", "CAM", "GK", "ST"], skills: Array.from({ length: 15 }, (_, i) => `s${i}`),
    career: [{ team: "ทีม ก", level: "T3", from: "2021", to: "abc" }, { team: "", level: "T1" }, { team: "ทีม ข", level: "nope", from: "1800" }],
    clips: [{ url: "https://youtu.be/abcDEF12345", title: "a" }, { url: "https://evil.example.com/x" }, { url: "javascript:alert(1)" }],
    links: [{ kind: "facebook", url: "https://www.facebook.com/me" }, { kind: "facebook", url: "https://evil.example.com" }, { kind: "x", url: "https://x.com/a" }],
    inFeed: false, extra: "dropped",
  }, false, 5);
  assert.equal(x.nickname, "บอส");
  assert.deepEqual(x.positions, ["CAM", "RW", "GK"].slice(0, LIMITS.positions));
  assert.equal(x.skills.length, LIMITS.skills);
  assert.deepEqual(x.career.map(c => [c.team, c.level, c.from, c.to]), [["ทีม ก", "T3", "2021", ""], ["ทีม ข", "", "", ""]]);
  assert.deepEqual(x.clips.map(c => c.url), ["https://youtu.be/abcDEF12345"]);
  assert.deepEqual(x.links, [{ kind: "facebook", url: "https://www.facebook.com/me" }]);
  assert.equal(x.inFeed, false);
  assert.equal("extra" in x, false);
  assert.deepEqual(readExtras(JSON.stringify(x)), x);
});
test("profile parts: a minor keeps personal links like an adult; the career order holds", () => {
  const x = parseExtras({ links: [{ kind: "facebook", url: "https://www.facebook.com/kid" }] }, true);
  assert.equal(x.links.length, 1);
  const base = DEMO_PROFILES[0];
  const shown = withExtras({ ...base, career: [{ team: "สโมสรทางการ", source: "official" }] }, { ...x, links: [{ kind: "facebook", url: "https://www.facebook.com/kid" }], career: [{ team: "อะคาเดมี", level: "", from: "2020", to: "", note: "" }] }, true);
  assert.equal(shown.links.length, 1);
  assert.deepEqual(shown.career.map(c => [c.team, c.source]), [["สโมสรทางการ", "official"], ["อะคาเดมี", "self"]]);
});

// หานักเตะ / หาทีม (20 Dec 2026): filters from the address (application/players-network-search.ts).
const S = (await load("../application/players-network-search.ts")).m;
test("หานักเตะ: filters are read from the address, unknown values dropped, a pill toggles", () => {
  const q = S.readPeopleQuery({ q: "  ธนพล  ", pos: "MF", age: "nope", level: "T3", open: "1" });
  assert.deepEqual(q, { q: "ธนพล", pos: "MF", age: "", level: "T3", prov: "", reg: "", open: true });
  assert.equal(S.peopleHref(q, { pos: "MF" }), "/people?q=%E0%B8%98%E0%B8%99%E0%B8%9E%E0%B8%A5&level=T3&open=1");
  assert.equal(S.peopleHref({ q: "", pos: "", age: "", level: "", open: false }, { open: true }), "/people?open=1");
});
test("หานักเตะ: matching by position group, age, level, open, and by full name", () => {
  const [adult, kid] = DEMO_PROFILES;
  const none = { q: "", pos: "", age: "", level: "", open: false };
  assert.equal(S.matchesPeople(adult, { ...none, pos: "MF" }), true);
  assert.equal(S.matchesPeople(adult, { ...none, pos: "GK" }), false);
  assert.equal(S.matchesPeople(adult, { ...none, age: "20-25" }), true);
  assert.equal(S.matchesPeople(kid, { ...none, age: "u15" }), true);
  const surname = kid.name.split(" ")[1];
  assert.equal(S.matchesPeople(kid, { ...none, q: surname }), true);
  assert.equal(S.matchesPeople(kid, { ...none, q: kid.name.split(" ")[0] }), true);
  assert.equal(S.DEMO_LISTINGS.every(l => l.demo), true);
});

// Sprint 3 (20 Dec 2026): people you may know.
test("people you may know: never me or someone I follow; a shared team and region rank first", () => {
  const [a, b] = DEMO_PROFILES;
  const me = { ...a, handle: "me1", region: "เชียงใหม่", career: [{ team: "ทีม ก", source: "self" }] };
  const same = { ...b, handle: "x1", region: "เชียงใหม่", career: [{ team: "ทีม ก", source: "self" }] };
  const far = { ...b, handle: "x2", region: "ภูเก็ต", career: [], seeking: false };
  const followed = { ...b, handle: "x3" };
  const out = S.suggestPeople([far, me, followed, same], me, ["x3"]);
  assert.deepEqual(out.map(o => o.p.handle), ["x1", "x2"]);
  assert.match(out[0].why, /ทีม ก/);
});

// Sprint 4 (20 Dec 2026): what a person types into a post or comment.
test("post text: control characters out, blank lines kept to one, length capped", async () => {
  const src = readFileSync(new URL("../application/players-network-social.server.ts", import.meta.url), "utf8");
  const fn = src.slice(src.indexOf("export function cleanText"), src.indexOf("// ---- Posts"));
  const { cleanText } = await import("data:text/javascript;base64," + Buffer.from(ts.transpileModule(fn, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText).toString("base64"));
  assert.equal(cleanText("  a\u0000b\r\n\n\n\nc  ", 100), "a b\n\nc");
  assert.equal(cleanText("x".repeat(700), 600).length, 600);
  assert.equal(cleanText(5, 10), "");
});

// Sprint 5: team pages and listings (application/players-network-teams.ts).
test("teams: a team needs a type, name, region and contact; social links keep their own site", async () => {
  const { parseTeamInput } = (await load("../application/players-network-teams.ts")).m;
  assert.equal(parseTeamInput({ type: "street", name: "ก", region: "CENTRAL", contact: "0800" }).error, "name");
  assert.equal(parseTeamInput({ type: "nope", name: "ทีม", region: "CENTRAL", contact: "0800" }).error, "type");
  assert.equal(parseTeamInput({ type: "school", name: "ทีม", region: "CENTRAL", contact: "" }).error, "contact");
  const ok = parseTeamInput({ type: "school", name: " ร.ร. ทดสอบ ", region: "NORTH", contact: "ครู 08x", links: { facebook: "https://evil.example.com", youtube: "https://youtu.be/x" } });
  assert.equal(ok.ok, true);
  assert.equal(ok.input.name, "ร.ร. ทดสอบ");
  assert.equal(ok.input.links.facebook, undefined);
  assert.ok(ok.input.links.youtube);
});

test("listings: any age (under-18 limits off), dates are ahead, fees above 0 warn, Thai League held", async () => {
  const { parseListingInput, moneyLine, listingHeld, interestBlock, listingOpen } = (await load("../application/players-network-teams.ts")).m;
  const base = { kind: "guest", title: "หาผู้เล่นเสริม", where: "สนาม", date: "2026-12-25", positions: ["GK"], ageMin: 12, ageMax: 40, pay: 500 };
  const g = parseListingInput(base, "2026-12-20");
  assert.equal(g.ok, true); assert.equal(g.input.ageMin, 12); assert.equal(g.input.fee, null); assert.equal(g.input.pay, 500);
  assert.equal(parseListingInput({ ...base, date: "2026-12-19" }, "2026-12-20").error, "date");
  assert.equal(parseListingInput({ ...base, positions: [] }, "2026-12-20").error, "positions");
  assert.equal(moneyLine({ kind: "trial", fee: 300, pay: null }).warn, true);
  assert.equal(moneyLine({ kind: "trial", fee: 0, pay: null }).warn, false);
  // Held until verified: a Thai League team only.
  assert.equal(listingHeld({ ageMin: 18 }, { verified: false, type: "street" }), false);
  assert.equal(listingHeld({ ageMin: 12 }, { verified: false, type: "academy" }), false);
  assert.equal(listingHeld({ ageMin: 20 }, { verified: false, type: "thai-league" }), true);
  assert.equal(listingHeld({ ageMin: 12 }, { verified: true, type: "academy" }), false);
  assert.ok(interestBlock({ kind: "trial", ageMin: 18, ageMax: 40 }, 13));
  assert.equal(interestBlock({ kind: "trial", ageMin: 18, ageMax: 25 }, 22), null);
  assert.equal(listingOpen({ status: "open", dateEnd: "2026-12-19" }, "2026-12-20"), false);
});

test("teams: the public view has no admin ids, invite code or contact", async () => {
  const { publicTeam } = (await load("../application/players-network-teams.ts")).m;
  const t = { id: "t-abcdef12", type: "street", name: "ทีม", region: "CENTRAL", province: "", about: "", ground: "", founded: "", contact: "0800000000", links: {},
    admins: [{ member: "m1", name: "โค้ช", role: "โค้ช", at: 1 }], invite: "SECRET", roster: [], pending: [{ handle: "x", name: "y", role: "z", at: 1 }], results: [],
    verified: false, verifyAsk: { at: 1, note: "n" }, status: "active", createdAt: 1, updatedAt: 1, createdBy: "m1" };
  const s = JSON.stringify(publicTeam(t));
  for (const secret of ["SECRET", "0800000000", "\"m1\"", "pending"]) assert.ok(!s.includes(secret), secret);
});

// QC 22 Dec 2026.
test("a level the player only wants is never shown as the level they play at", async () => {
  const { seekToNetwork } = (await load("../application/players-network-seek.ts")).m;
  const { levelLine } = (await load("../application/players-network.ts")).m;
  const S = (await load("../application/players-network-search.ts")).m;
  const kid = seekToNetwork({ id: "abc123", name: "ก", age: 12, minor: true, position: "MF", positionDetail: "", secondPosition: "", videos: [], leagues: ["T3"], regions: [], contract: "free", contractUntil: null, official: null, bio: "", history: "", fee: "", status: "active" }, "2026-12-22");
  assert.equal(kid.level, undefined);
  assert.equal(levelLine(kid), "อยากเล่น ไทยลีก 3");
  assert.ok(S.matchesPeople(kid, { q: "", pos: "", age: "", level: "T3", reg: "", open: false }));
  assert.equal(levelLine({ ...kid, level: "T2" }), "ไทยลีก 2");
});
test("a deleted profile leaves nothing on other people's pages", async () => {
  const So = (await load("../application/players-network-social.server.ts")).m, Te = (await load("../application/players-network-teams.server.ts")).m;
  delete globalThis.__gmMemoryStore;
  try {
    const c = (id, owner, handle) => ({ id, at: 1, owner, name: handle, handle, body: "x" });
    await So.addComment("npost01", c("c1", "g_gone", "gone01")); await So.addComment("npost01", c("c2", "g_stay", "stay01"));
    await So.addComment("seek-gone01", c("c3", "g_stay", "stay01"));
    await So.setLike("npost01", "g_gone", true); await So.setLike("npost01", "g_stay", true);
    await So.recordView("stay01", { at: Date.now(), by: "g_gone", name: "gone", handle: "gone01" });
    await So.notify("g_stay", { id: "n1", at: 1, kind: "follow", from: "gone", fromHandle: "gone01" });
    await So.notify("g_stay", { id: "n2", at: 1, kind: "follow", from: "other", fromHandle: "other1" });
    const entry = h => ({ handle: h, name: h, role: "GK", at: 1 });
    await Te.saveTeam({ id: "t-aaaaaaaa", name: "ก", admins: [{ member: "g_stay" }], roster: [entry("gone01"), entry("stay01")], pending: [entry("gone01")], updatedAt: 1 });
    await Te.setInterest("j-aaaaaaaa", { member: "g_gone", handle: "gone01", name: "gone" }, true);
    await Te.setInterest("j-aaaaaaaa", { member: "g_stay", handle: "stay01", name: "stay" }, true);
    await So.forgetPerson("g_gone", "gone01"); await Te.forgetPlayer("g_gone", "gone01");
    assert.deepEqual((await So.commentsOf("npost01")).map(x => x.id), ["c2"]);
    assert.equal((await So.commentsOf("seek-gone01")).length, 0);
    assert.deepEqual((await So.socialOf(["npost01"])).likes.get("npost01"), ["g_stay"]);
    assert.equal((await So.viewsOf("stay01")).length, 0);
    assert.deepEqual((await So.notesOf("g_stay")).map(n => n.id), ["n2"]);
    const t = await Te.getTeam("t-aaaaaaaa");
    assert.deepEqual([t.roster.map(r => r.handle), t.pending.length], [["stay01"], 0]);
    assert.deepEqual((await Te.interestOf("j-aaaaaaaa")).map(i => i.member), ["g_stay"]);
  } finally { delete globalThis.__gmMemoryStore; }
});
test("a birth date must be a real day", async () => {
  const { isDay } = (await load("../application/seeking.ts")).m;
  assert.equal(isDay("2000-02-29"), true); assert.equal(isDay("2000-02-31"), false); assert.equal(isDay("2001-02-29"), false);
});

// 23 Dec 2026: provinces, spoken position names and พ.ศ. (owner: "ลุยได้เลยครับผม 3 ข้อนี้").
const TP = (await load("../application/thai-provinces.ts")).m;
test("provinces: 77, each in one region; spoken names and addresses find theirs, ordinary words do not", () => {
  const all = Object.values(TP.PROVINCES).flat();
  assert.equal(all.length, 77); assert.equal(new Set(all).size, 77);
  for (const [v, p] of [["โคราช", "นครราชสีมา"], ["กทม.", "กรุงเทพฯ"], ["จ.เลย", "เลย"], ["จังหวัดพระนครศรีอยุธยา", "อยุธยา"], ["ที่ไหนก็ได้", ""], [null, ""]]) assert.equal(TP.exactProvince(v), p, String(v));
  assert.equal(TP.provinceIn("สนามหญ้าเทียม อ.เมือง สุพรรณบุรี"), "สุพรรณบุรี");
  assert.equal(TP.provinceIn("สนามกีฬาจังหวัดเชียงใหม่"), "เชียงใหม่");
  assert.equal(TP.provinceIn("ถ.เพชรบุรี กรุงเทพฯ"), "กรุงเทพฯ");
  assert.equal(TP.provinceIn("มาได้เลยที่สนาม"), "");
  assert.deepEqual(TP.readArea({ area: "NORTH", prov: "ตาก" }), { prov: "ตาก", reg: "" });
  assert.deepEqual(TP.readArea({ area: "เชียงใหม่" }), { prov: "เชียงใหม่", reg: "" });
  assert.deepEqual(TP.readArea({ reg: "nope" }), { prov: "", reg: "" });
});
test("a profile from before provinces keeps its region; a province gives the region", async () => {
  const { seekToNetwork, seekPost } = (await load("../application/players-network-seek.ts")).m;
  const old = { id: "abc123", name: "ก", age: 20, minor: false, position: "MF", positionDetail: "", secondPosition: "", videos: [], leagues: [], regions: ["NORTH", "SOUTH"], contract: "until", contractUntil: "2027-05-31", official: null, bio: "", history: "", fee: "", status: "active" };
  const none = { q: "", pos: "", age: "", level: "", prov: "", reg: "", open: false };
  const a = seekToNetwork(old, "2026-12-23"), b = seekToNetwork({ ...old, province: "นครราชสีมา", positionDetail: "ปีกซ้าย", secondPosition: "right winger" }, "2026-12-23");
  assert.equal(a.region, "ภาคเหนือ"); assert.equal(a.province, undefined);
  assert.equal(a.wishes[0].value, "ติดสัญญา ถึง 31 พ.ค. 2570");
  assert.ok(S.matchesPeople(a, { ...none, reg: "SOUTH" })); assert.ok(!S.matchesPeople(a, { ...none, prov: "เชียงใหม่" }));
  assert.equal(b.region, "ภาคอีสาน"); assert.deepEqual(b.positions, ["LW", "RW"]);
  for (const q of ["โคราช", "ปีก", "ปีกขวา"]) assert.ok(S.matchesPeople(b, { ...none, q }), q);
  assert.ok(S.matchesPeople(b, { ...none, prov: "นครราชสีมา" }));
  assert.match(seekPost({ ...old, province: "นครราชสีมา", positionDetail: "LW" }, "1 ชม.").body, /เล่นปีกซ้าย.*อยู่นครราชสีมา/);
});
test("positions: letters, Thai and older free text find one position; an unclear word finds none", async () => {
  const { positionId, positionShort } = (await load("../application/players-network.ts")).m;
  for (const [v, id] of [["cdm", "CDM"], ["กองกลางตัวรับ", "CDM"], ["แบ็คขวา", "RB"], ["defensive midfielder", "CDM"], ["ปีก", ""], ["xyz", ""], ["", ""]]) assert.equal(positionId(v), id, v);
  assert.equal(positionShort("football", "CAM"), "กลางรุก");
});
test("years: shown as พ.ศ., typed either way, kept as ค.ศ.", async () => {
  const { yearTh, yearCe, dayTh } = (await load("../application/thai-year.ts")).m;
  assert.equal(yearTh("2022"), "2565"); assert.equal(yearTh("2565"), "2565"); assert.equal(yearCe("2565"), "2022"); assert.equal(yearCe("2022"), "2022");
  assert.equal(dayTh("2027-01-10"), "10 ม.ค. 2570");
  assert.deepEqual(parseExtras({ career: [{ team: "ก", from: "2565", to: "2023" }] }, false).career.map(c => [c.from, c.to]), [["2022", "2023"]]);
  const { parseTeamInput, parseListingInput } = (await load("../application/players-network-teams.ts")).m;
  const t = parseTeamInput({ type: "street", name: "ทีม", province: "โคราช", contact: "0812345678", founded: "2558" });
  assert.deepEqual([t.input.province, t.input.region, t.input.founded], ["นครราชสีมา", "NORTHEAST", "2015"]);
  // A team saved with its own words for the place keeps them.
  assert.equal(parseTeamInput({ type: "street", name: "ทีม", region: "NORTH", province: "อ.แม่ริม เชียงใหม่", contact: "0812345678" }).input.province, "อ.แม่ริม เชียงใหม่");
  assert.equal(parseTeamInput({ type: "street", name: "ทีม", contact: "0812345678" }).error, "region");
  const l = parseListingInput({ kind: "trial", title: "คัดตัว U15", where: "สนาม", province: "ตาก", date: "2026-12-25", positions: ["ALL"], ageMin: 12, ageMax: 15 }, "2026-12-23");
  assert.equal(l.input.province, "ตาก");
});
test("a team's contact line becomes buttons only for what is really in it", async () => {
  const { contactActions, contactHref } = (await load("../application/contact-links.ts")).m;
  assert.deepEqual(contactActions("โค้ชเอก 081-234-5678 ไลน์ coachek").map(a => a.href), ["tel:0812345678", "https://line.me/R/ti/p/~coachek"]);
  assert.deepEqual(contactActions("LINE: @teamgm").map(a => a.href), ["https://line.me/R/ti/p/%40teamgm"]);
  assert.deepEqual(contactActions("ทักเพจ ทีมบ้านหนองแค"), []);
  assert.equal(contactHref("line", "javascript:alert(1)"), null);
});

// Owner 2 Jan 2027: a player's teams like LinkedIn's Experience section, newest first, one list for /me and /find-team.
test("teams are newest first: current ones, then by the year left, undated last", () => {
  const rows = [{ team: "โรงเรียน", from: "2555", to: "2561" }, { team: "ไม่มีปี" }, { team: "ปัจจุบัน", from: "2567", position: "CB", level: "T3" }, { team: "มหาลัย", from: "2561", to: "2565" }, { team: "สลับปี", from: "2567", to: "2565", position: "XX" }];
  const x = parseExtras({ career: rows }, false);
  assert.deepEqual(x.career.map(c => c.team), ["ปัจจุบัน", "สลับปี", "มหาลัย", "โรงเรียน", "ไม่มีปี"]);
  assert.deepEqual([x.career[1].from, x.career[1].to, x.career[1].position], ["2022", "2024", ""]);
  const shown = withExtras({ career: [], positions: [], clips: [] }, x, false);
  assert.deepEqual([shown.career[0].position, shown.career[0].level, shown.level], ["CB", "T3", "T3"]);
});
test("years at a team come from the years alone", () => {
  assert.equal(yearsAt({ started: "2022" }, 2027), 5);
  assert.equal(yearsAt({ started: "2022", ended: "2022" }, 2027), null);
  assert.equal(yearsAt({ ended: "2022" }, 2027), null);
});
