/**
 * The link preview of the players network (review before promotion, 21 Dec 2026): a shared player, team or listing shows
 * its own card (1200×630) in Facebook and LINE instead of the Thai League picture. It says only what the public page
 * already says. Pure functions; the PNG is made in players-network-picture.server.ts.
 */
import { drawable, fitText, svgText, textWidth } from "./dream-team-picture";
import { initials, isMinor, levelLabel, positionLabel, publicName, type NetworkProfile } from "./players-network";
import { MINOR_PRIVACY } from "./seeking";
import { teamTypeTh, REGION_TH, type PublicTeam } from "./players-network-teams";
import type { TeamListing } from "./players-network-search";

export type NetworkPicture = {
  kicker: string; title: string; lines: string[]; tags: { text: string; tone: "green" | "gold" | "plain" }[];
  /** A round picture (player) or a square one (team): a photo when there is one, else initials; null for no picture. */
  mark: { text: string; round: boolean; photo: string | null } | null;
  cta: string;
};
type Tag = NetworkPicture["tags"][number];
const line = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
const tags = (...list: (Tag | null)[]) => list.filter((t): t is Tag => !!t);

export function playerPicture(p: NetworkProfile): NetworkPicture {
  const hide = isMinor(p) && MINOR_PRIVACY, name = publicName(p.name, isMinor(p));
  return {
    kicker: p.demo ? "โปรไฟล์ตัวอย่าง" : "โปรไฟล์นักเตะ", title: name,
    lines: [line(p.positions[0] && positionLabel(p.sport, p.positions[0]), p.age !== null && `${p.age} ปี`), line(levelLabel(p.sport, p.level), p.province || p.region)].filter(Boolean),
    tags: tags(p.seeking ? { text: "กำลังหาทีม", tone: "green" } : null, p.official ? { text: "นักเตะทางการ ไทยลีก", tone: "gold" } : null,
      p.clips.length ? { text: `คลิป ${p.clips.length}`, tone: "plain" } : null),
    mark: { text: initials(name), round: true, photo: hide ? null : p.photo ?? null },
    cta: "ดูโปรไฟล์และช่องทางติดต่อ",
  };
}
export function teamPicture(t: PublicTeam, open: number): NetworkPicture {
  return {
    kicker: "หน้าทีม", title: t.name, lines: [teamTypeTh(t.type), line(t.province, REGION_TH[t.region])].filter(Boolean),
    tags: tags(open ? { text: `เปิดรับ ${open} ประกาศ`, tone: "green" } : null, t.verified ? { text: "ทีมยืนยันแล้ว", tone: "gold" } : null),
    mark: { text: initials(t.name), round: false, photo: null }, cta: "ดูหน้าทีมและประกาศ",
  };
}
export function listingPicture(c: TeamListing, open: boolean): NetworkPicture {
  return {
    kicker: open ? c.level || "ประกาศ" : "ปิดรับแล้ว", title: c.title, lines: [line(c.team, c.where), line(c.when, `อายุ ${c.ages}`)],
    tags: tags({ text: c.positions.join(", "), tone: "plain" }, { text: c.cost, tone: c.costWarn ? "gold" : "green" }),
    mark: { text: initials(c.team), round: false, photo: null }, cta: open ? "ดูประกาศและกดสนใจ" : "ดูประกาศอื่น",
  };
}
/** The network's own card: the front page, หาคน, หางาน, teams and the forms. */
export const NETWORK_PICTURE: NetworkPicture = {
  kicker: "ใช้ฟรี", title: "นักเตะหาทีม ทีมหานักเตะ", lines: ["ลงโปรไฟล์และคลิปให้โค้ชเจอ", "ประกาศคัดตัวและหาผู้เล่นเสริม"],
  tags: [{ text: "เด็กและโรงเรียน", tone: "plain" }, { text: "บอลเดินสาย", tone: "plain" }, { text: "ถึงไทยลีก", tone: "plain" }], mark: null, cta: "เริ่มได้ที่",
};

const TONE = { green: ["#0E8A4F", "#FFFFFF"], gold: ["#FACC15", "#0B1424"], plain: ["#1D3050", "#DCE6F4"] } as const;
/** The card as SVG. `photo` is a data: address, already fetched and checked by the server. */
export function networkPictureSvg(m: NetworkPicture, photo: string | null = null): string {
  const x = m.mark ? 410 : 76, w = 1200 - x - 64, out: string[] = [];
  if (m.mark) {
    const s = 268, mx = 76, my = 150, cx = mx + s / 2, cy = my + s / 2, rx = m.mark.round ? s / 2 : 48;
    out.push(`<clipPath id="mk"><rect x="${mx}" y="${my}" width="${s}" height="${s}" rx="${rx}"/></clipPath><rect x="${mx}" y="${my}" width="${s}" height="${s}" rx="${rx}" fill="#1F5C99"/>`);
    if (photo) out.push(`<image x="${mx}" y="${my}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid slice" clip-path="url(#mk)" href="${photo}"/>`);
    else { const t = fitText(drawable(m.mark.text) || "GM", s - 60, 112, 40, 700); out.push(svgText(cx, cy + t.size * 0.34, t.text, t.size, 700, "#FFFFFF", "middle")); }
    out.push(`<rect x="${mx}" y="${my}" width="${s}" height="${s}" rx="${rx}" fill="none" stroke="#FFFFFF" stroke-width="7"/>`);
  }
  const kicker = fitText(drawable(m.kicker), w, 26, 18, 700);
  out.push(`<rect x="${x}" y="126" width="${Math.round(textWidth(kicker.text, kicker.size, 700) + 40)}" height="46" rx="23" fill="#C8102E"/>`, svgText(x + 20, 158, kicker.text, kicker.size, 700, "#FFFFFF"));
  const title = fitText(drawable(m.title) || "Project GM", w, 74, 44, 700);
  out.push(svgText(x, 258, title.text, title.size, 700, "#FFFFFF"));
  m.lines.slice(0, 2).forEach((l, i) => { const t = fitText(drawable(l), w, 36, 24, 500); out.push(svgText(x, 322 + i * 52, t.text, t.size, 500, "#C6D3E6")); });
  let tx = x;
  for (const g of m.tags) {
    const t = fitText(drawable(g.text), 360, 26, 20, 700), tw = Math.round(textWidth(t.text, t.size, 700) + 40);
    if (tx + tw > x + w) break;
    out.push(`<rect x="${tx}" y="410" width="${tw}" height="48" rx="24" fill="${TONE[g.tone][0]}"/>`, svgText(tx + 20, 443, t.text, t.size, 700, TONE[g.tone][1]));
    tx += tw + 12;
  }
  const cta = fitText(m.cta, 620, 28, 20, 500);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#132A4A"/><stop offset="1" stop-color="#0A1222"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#bg)"/><g fill="none" stroke="#FFFFFF" stroke-opacity="0.07" stroke-width="4"><circle cx="1200" cy="270" r="190"/><circle cx="1200" cy="270" r="330"/></g>
<rect x="76" y="44" width="54" height="54" rx="13" fill="#FFFFFF"/>${svgText(103, 80, "GM", 24, 700, "#B5122F", "middle")}${svgText(146, 80, "PROJECT GM", 26, 700, "#FFFFFF")}
${out.join("\n")}
<rect x="0" y="526" width="1200" height="104" fill="#C8102E"/>${svgText(76, 588, cta.text, cta.size, 500, "#FFE1E6")}${svgText(1124, 591, "projectgmdata.com", 38, 700, "#FFFFFF", "end")}</svg>`;
}

/** Short words that change when the card changes, so Facebook and LINE fetch the new picture. */
export function pictureVersion(m: NetworkPicture): string {
  let h = 2166136261;
  for (const ch of JSON.stringify(m)) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return (h >>> 0).toString(36);
}
/** The page's og: and twitter: tags. Texts in the preview match the page; the picture is `<path>/og`. */
export function pictureMeta(path: string, image: string, m: NetworkPicture, title: string, description: string) {
  const url = `${image}?v=${pictureVersion(m)}`;
  return {
    openGraph: { type: "website" as const, locale: "th_TH", siteName: "Project GM", title, description, url: path, images: [{ url, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image" as const, title, description, images: [url] },
  };
}
/** The front page and the network's lists and forms. */
export const NETWORK_TITLE = "Project GM · นักเตะหาทีม ทีมหานักเตะ";
export const NETWORK_DESCRIPTION = "ลงโปรไฟล์นักเตะฟรี ทุกวัยทุกระดับ ให้โค้ชและทีมเจอคุณ ทีมลงประกาศคัดตัวและหาผู้เล่นเสริมได้ฟรี";
export const networkMeta = (path: string, title = NETWORK_TITLE, description = NETWORK_DESCRIPTION) => pictureMeta(path, "/feed/og", NETWORK_PICTURE, title, description);
