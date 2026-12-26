import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// 26 Dec 2026: the data pages' "one screen, the page never scrolls" rule also hit /find-team, whose form is longer than
// a computer screen, so the consent box could not be reached. Pages in the players network's chrome must scroll.
test("the one-screen scroll lock leaves the players network pages alone", () => {
  const css = read("app/a4-fit.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const locks = css.match(/html:root:has\([^{]*\{[^}]*overflow:hidden[^}]*\}/g) ?? [];
  assert.equal(locks.length, 1);
  for (const selector of locks[0].split("{")[0].split(",")) assert.match(selector, /:has\(\.gm-product-shell:not\(\.nf-legacy\)\)/);
  for (const page of ["app/find-team/page.tsx", "app/players-seeking/page.tsx"]) assert.match(read(page), /className="gm-product-shell nf-legacy"/);
});

test("the season arriving does not remount the players network pages (a half-filled form stays)", () => {
  assert.match(read("app/network-frame.tsx"), /<FootballDataProvider keepPage>/);
  assert.match(read("app/football-data.tsx"), /key=\{keepPage\?0:version\}/);
  assert.match(read("app/seeking-page.tsx"), /useSyncExternalStore\(onSeasonData,dataVersion/);
});
