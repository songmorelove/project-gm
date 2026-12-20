import test from "node:test";
import assert from "node:assert/strict";
import { publicName, isMinor, clipEmbed, initials, SPORTS } from "../application/players-network.ts";
import { DEMO_PROFILES } from "../application/players-network-demo.ts";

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
