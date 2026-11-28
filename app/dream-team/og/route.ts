import { NextRequest } from "next/server";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { Resvg, initWasm } from "@resvg/resvg-wasm";
import { decodeTeam } from "@/application/dream-team";
import { isPictureSize, peopleOf, pictureModel, pictureSvg, type PicturePerson, type RawDataset } from "@/application/dream-team-picture";

/**
 * The dream-team picture as a PNG (22 Nov 2026): /dream-team/og?<the team's link>&size=og|post|story&lang=th|en.
 * size=og is the link preview (the page's og:image), post and story are what the share button gives the fan.
 * Not under /api/ so link-preview bots that keep to robots.txt may fetch it. Read-only, official public data only.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const root = process.cwd();
let wasm: Promise<void> | null = null;
let fonts: Promise<Uint8Array[]> | null = null;
const ready = () => (wasm ??= readFile(join(root, "node_modules", "@resvg", "resvg-wasm", "index_bg.wasm")).then(b => initWasm(b)).catch(e => { wasm = null; throw e; }));
const fontFiles = () => (fonts ??= Promise.all(["thai-700", "latin-700", "thai-500", "latin-500"].map(n => readFile(join(root, "assets", "fonts", `anuphan-${n}.ttf`)).then(b => new Uint8Array(b)))));

type Index = { season: number; datasets: { id: number; season: number; seasonLabel: string; kind: string; file: string }[] };
let cache: { key: string; season: string; people: Map<string, PicturePerson> } | null = null;
/** This season's league squads (T1–T3), read again only when the published index changes. */
async function seasonPeople() {
  const dir = join(root, "data", "public");
  const key = String((await stat(join(dir, "index.json"))).mtimeMs);
  if (cache?.key === key) return cache;
  const index = JSON.parse(await readFile(join(dir, "index.json"), "utf8")) as Index;
  const sets = index.datasets.filter(d => d.season === index.season && ["T1", "T2", "T3"].includes(d.kind) && /^thaileague-\d{1,6}\.json$/.test(d.file));
  const raw = await Promise.all(sets.map(async d => ({ ...(JSON.parse(await readFile(join(dir, d.file), "utf8")) as Omit<RawDataset, "kind" | "tournament">), tournament: d.id, kind: d.kind })));
  cache = { key, season: sets[0]?.seasonLabel ?? "", people: peopleOf(raw) };
  return cache;
}
const bangkokToday = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

type NtSquad = { players: { th: string; en: string; pos: string; club: string; clubTh: string; abroad?: boolean; slug?: string; personId: number | null }[] };
let squadCache: { key: string; abroad: PicturePerson[]; ids: Set<string> } | null = null;
/** Thailand mode (28 Nov 2026): the players abroad in the latest national squad (data/public/thailand.json, ids "x-<slug>"),
 *  and the squad's ids for the picture's "in the latest squad". */
async function nationalSquad() {
  const file = join(root, "data", "public", "thailand.json");
  try {
    const key = String((await stat(file)).mtimeMs);
    if (squadCache?.key === key) return squadCache;
    const data = JSON.parse(await readFile(file, "utf8")) as { teams: { id: string; squad: NtSquad | null }[] };
    const players = data.teams.find(t => t.id === "senior")?.squad?.players ?? [];
    const abroad = players.filter(p => p.abroad && p.slug).map(p => ({ id: `x-${p.slug}`, name: p.en, nameTh: p.th, number: null, role: p.pos, club: p.club, clubTh: p.clubTh,
      league: "ABROAD", minutes: null, goals: null, dateOfBirth: null, thai: true }));
    const ids = new Set(players.map(p => (p.abroad && p.slug ? `x-${p.slug}` : p.personId !== null ? String(p.personId) : "")).filter(Boolean));
    squadCache = { key, abroad, ids };
    return squadCache;
  } catch { return { key: "", abroad: [], ids: new Set<string>() }; }
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const size = isPictureSize(q.get("size")) ? q.get("size") as "og" | "post" | "story" : "og";
  const lang = q.get("lang") === "en" ? "en" : "th";
  try {
    const [{ people, season }, squad] = await Promise.all([seasonPeople(), nationalSquad(), ready()]);
    const host = request.headers.get("x-forwarded-host") ?? request.nextUrl.host;
    const team = decodeTeam(request.nextUrl.search);
    const all = team.mode === "th" ? new Map([...people, ...squad.abroad.map(p => [p.id, p] as const)]) : people;
    const svg = pictureSvg(pictureModel(team, all, { size, lang, host, season, today: bangkokToday(), squad: squad.ids }));
    const png = new Resvg(svg, { font: { fontBuffers: await fontFiles(), loadSystemFonts: false, defaultFontFamily: "Anuphan" } }).render().asPng();
    return new Response(new Uint8Array(png), { headers: { "content-type": "image/png", "cache-control": "public, max-age=600, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch (e) {
    console.error("dream-team picture", e);
    return new Response("Picture unavailable", { status: 503, headers: { "cache-control": "no-store" } });
  }
}
