import assert from "node:assert/strict";
import test from "node:test";

test("anonymous HTML requests fail closed without rendering Squad data", async () => {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  const response = await worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );

  assert.equal(response.status, 200);
  assert.match(
    response.headers.get("content-type") ?? "",
    /^text\/html\b/i,
  );
  const html = await response.text();
  assert.match(html, /<title>Project GM · ข้อมูลฟุตบอลพร้อมวิเคราะห์<\/title>/);
  // A shared link previews in Thai, with a picture, and says who made it and that it is not official
  // (12 Nov 2026; the word "demo" was dropped for the free public launch, 18 Nov 2026).
  assert.match(html, /<meta property="og:image" content="[^"]*\/og-project-gm\.jpg"/);
  assert.match(html, /โดย WingZab ไม่ใช่เว็บไซต์ทางการ/);
  assert.doesNotMatch(html, /เดโม/);
  // Stable access boundary, independent of the approved marketing copy.
  assert.match(html, /id="project-gm-access-denied"/);
  assert.match(html, /href="\/login"/);
  assert.doesNotMatch(html, /aria-label="First team squad table"/);
  assert.doesNotMatch(html, /PLY_000001/);
  assert.doesNotMatch(html, />30<\/strong><small>PLAYERS<\/small>/);
});
