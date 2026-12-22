/**
 * Thailand's 77 provinces, so people look for a team or a player near home the way they say it (owner's go-ahead
 * 23 Dec 2026: "ลุยได้เลยครับผม 3 ข้อนี้"). Profiles and teams made before this have a region only: they keep working,
 * and a province gives its region. Pure code only.
 */
import type { Region } from "./seeking";

export const REGION_TH: Record<Region, string> = { BKK: "กรุงเทพฯ และปริมณฑล", CENTRAL: "ภาคกลาง", EAST: "ภาคตะวันออก", NORTH: "ภาคเหนือ", NORTHEAST: "ภาคอีสาน", SOUTH: "ภาคใต้", WEST: "ภาคตะวันตก" };
/** Names as people say them: "กรุงเทพฯ" and "อยุธยา", not the full official form (ALIASES has the others). */
export const PROVINCES: Record<Region, readonly string[]> = {
  BKK: ["กรุงเทพฯ", "นครปฐม", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ", "สมุทรสาคร"],
  CENTRAL: ["ชัยนาท", "นครนายก", "นครสวรรค์", "ลพบุรี", "สมุทรสงคราม", "สระบุรี", "สิงห์บุรี", "สุพรรณบุรี", "อยุธยา", "อ่างทอง", "อุทัยธานี"],
  EAST: ["จันทบุรี", "ฉะเชิงเทรา", "ชลบุรี", "ตราด", "ปราจีนบุรี", "ระยอง", "สระแก้ว"],
  NORTH: ["กำแพงเพชร", "เชียงราย", "เชียงใหม่", "น่าน", "พะเยา", "พิจิตร", "พิษณุโลก", "เพชรบูรณ์", "แพร่", "แม่ฮ่องสอน", "ลำปาง", "ลำพูน", "สุโขทัย", "อุตรดิตถ์"],
  NORTHEAST: ["กาฬสินธุ์", "ขอนแก่น", "ชัยภูมิ", "นครพนม", "นครราชสีมา", "บึงกาฬ", "บุรีรัมย์", "มหาสารคาม", "มุกดาหาร", "ยโสธร", "ร้อยเอ็ด", "เลย", "ศรีสะเกษ", "สกลนคร", "สุรินทร์", "หนองคาย", "หนองบัวลำภู", "อำนาจเจริญ", "อุดรธานี", "อุบลราชธานี"],
  SOUTH: ["กระบี่", "ชุมพร", "ตรัง", "นครศรีธรรมราช", "นราธิวาส", "ปัตตานี", "พังงา", "พัทลุง", "ภูเก็ต", "ยะลา", "ระนอง", "สงขลา", "สตูล", "สุราษฎร์ธานี"],
  WEST: ["กาญจนบุรี", "ตาก", "ประจวบคีรีขันธ์", "เพชรบุรี", "ราชบุรี"],
};
const REGION_IDS = Object.keys(PROVINCES) as Region[];
const REGION_OF = new Map(REGION_IDS.flatMap(r => PROVINCES[r].map(p => [p, r] as const)));
/** Other names people type for a province. */
const ALIASES: Record<string, readonly string[]> = {
  "กรุงเทพฯ": ["กรุงเทพมหานคร", "กรุงเทพ", "กทม.", "กทม"], "อยุธยา": ["พระนครศรีอยุธยา"], "นครราชสีมา": ["โคราช"], "ฉะเชิงเทรา": ["แปดริ้ว"],
  "นครศรีธรรมราช": ["นครศรีฯ", "เมืองคอน"], "อุบลราชธานี": ["อุบลฯ", "อุบล"], "สุราษฎร์ธานี": ["สุราษฎร์ฯ", "สุราษฎร์"], "อุดรธานี": ["อุดรฯ", "อุดร"],
};
const NAME = new Map<string, string>([...REGION_OF.keys()].map(p => [p, p] as [string, string]).concat(Object.entries(ALIASES).flatMap(([p, xs]) => xs.map(x => [x, p] as [string, string]))));
// Long names only are looked for inside a word ("สนามกีฬาจังหวัดเชียงใหม่"): short ones hide in ordinary words ("ได้เลย").
const LONG = [...NAME.keys()].filter(n => n.length >= 6).sort((a, b) => b.length - a.length);

/** The one province a value names exactly ("เชียงใหม่", "จ.เชียงใหม่", "โคราช"), or "". */
export const exactProvince = (v: unknown) => typeof v === "string" ? NAME.get(v.trim().replace(/^(จังหวัด|จ\.)\s*/, "")) ?? "" : "";
/** The province named in free text ("สนามหญ้าเทียม อ.เมือง สุพรรณบุรี"), or "". */
export function provinceIn(v: string): string {
  const words = v.split(/[\s,()/·]+/).filter(Boolean);
  for (const w of words.reverse()) { const p = exactProvince(w); if (p) return p; } // the province comes last in an address
  return NAME.get(LONG.find(n => v.includes(n)) ?? "") ?? "";
}
export const regionOfProvince = (p: string): Region | null => REGION_OF.get(p) ?? null;
/** A province with the other names it goes by, for a text search. */
export const provinceWords = (p?: string | null) => p ? [p, ...(ALIASES[p] ?? [])].join(" ") : "";

/** Where to look: one province, a whole region, or anywhere. In an address: ?prov=เชียงใหม่ or ?reg=NORTH. */
export type Area = { prov: string; reg: string };
export const ANYWHERE: Area = { prov: "", reg: "" };
type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
/** `area` is what the one select sends (a province or a region id); prov and reg are what links use. */
export function readArea(sp: Params): Area {
  const area = one(sp.area), prov = exactProvince(area) || exactProvince(one(sp.prov));
  if (prov) return { prov, reg: "" };
  return { prov: "", reg: REGION_IDS.find(r => r === area || r === one(sp.reg)) ?? "" };
}
export const areaValue = (a: Area) => a.prov || a.reg;
export const areaLabel = (a: Area) => a.prov || (a.reg ? REGION_TH[a.reg as Region] : "");
export function areaParams(a: Area, s = new URLSearchParams()): URLSearchParams { if (a.prov) s.set("prov", a.prov); else if (a.reg) s.set("reg", a.reg); return s; }
export const inArea = (a: Area, prov: string, reg: string | null | undefined) => a.prov ? prov === a.prov : !a.reg || (regionOfProvince(prov) ?? reg) === a.reg;
