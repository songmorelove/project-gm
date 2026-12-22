/**
 * A made-up crowd for the dev site only (owner 21 Dec 2026: "ทำให้สมจริงทีครับ เจนภาพมาใส่เลยครับผม ให้ผมรู้สึกเหมือน
 * ใช้งานจริงและเว็บมีผู้ใช้ 1000 คนครับ"; on the card he chose "มีแค่บน dev พอ"). 1,000 player profiles, about 90 teams,
 * their listings and a busy feed, so the owner can feel the product with people in it. Every name, team and number is
 * invented, every page still says "ตัวอย่าง", and nothing here is stored or contactable. Pictures are AI-generated
 * (public/network/sim/, no real people, no club logos).
 *
 * Only where simEnabled(): the dev branch deploy, or a local run with NETWORK_SIM=1. Never on the live site.
 * Deterministic: the same seed gives the same crowd; dates move with "today" so listings stay open.
 */
import { positionLabel, levelLabel, type CareerEntry, type Clip, type Endorsement, type FeedPost, type NetworkProfile } from "./players-network";
import { REGION_TH, type Listing, type Team, type TeamType } from "./players-network-teams";
type Region = Team["region"];

type Env = Record<string, string | undefined>;
/** The made-up crowd shows only on the dev deploy (branch "dev") or locally with NETWORK_SIM=1. */
export function simEnabled(env: Env = process.env): boolean {
  if (env.VERCEL_GIT_COMMIT_REF) return env.VERCEL_GIT_COMMIT_REF === "dev";
  return env.NETWORK_SIM === "1";
}
/** The visitor turned the crowd off (cookie gm_sim=0, set by /api/network/sim?on=0). */
export const SIM_COOKIE = "gm_sim";
export const simOffIn = (cookieHeader: string) => /(?:^|;\s*)gm_sim=0(?:;|$)/.test(cookieHeader);
/** Show the crowd on this visit: the dev site, unless the visitor switched it off. */
export const simActive = (cookieHeader: string, env: Env = process.env) => simEnabled(env) && !simOffIn(cookieHeader);

export const SIM_PEOPLE = 1000;
export const isSimHandle = (h: string) => /^sim-\d{4}$/.test(h);
export const isSimTeam = (id: string) => /^t-sim\d{4}$/.test(id);
export const isSimListing = (id: string) => /^j-sim\d{5}$/.test(id);

// ── random ───────────────────────────────────────────────────────────────
function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)];
  const some = <T,>(xs: readonly T[], n: number): T[] => { const c = [...xs], out: T[] = []; while (out.length < n && c.length) out.push(c.splice(Math.floor(next() * c.length), 1)[0]); return out; };
  const chance = (p: number) => next() < p;
  return { next, int, pick, some, chance };
}

// ── words ────────────────────────────────────────────────────────────────
const MALE = ["ธนพล", "กิตติพัฒน์", "ณัฐวุฒิ", "ศุภชัย", "อนุชา", "วีรยุทธ", "พงศกร", "ธีรภัทร", "ชยพล", "ภานุวัฒน์", "สิทธิชัย", "ปิยะพงษ์", "อภิสิทธิ์", "จักรพันธ์", "ธนากร", "วรวุฒิ", "ณัฐพงศ์", "กฤษดา", "ศักดิ์ชัย", "อดิศร",
  "ภูริ", "ปัณณวิชญ์", "ธีรวัฒน์", "รัชพล", "ชนาธิป", "ศุภณัฐ", "กันตพงศ์", "วัชรพล", "สุรเชษฐ์", "เอกชัย", "ไตรภพ", "นนทวัฒน์", "ชาญวิทย์", "ปกรณ์", "พีรพัฒน์", "ภาคิน", "ธนวัฒน์", "อัครพล", "ณัฐนนท์", "สหรัฐ",
  "จิรายุ", "ธราเทพ", "พุฒิพงศ์", "วรากร", "ศิวกร", "ณภัทร", "ภัทรพล", "เจษฎา", "ประเสริฐ", "สมชาย", "บุญชัย", "ยุทธนา", "ทินกร", "คณิน", "ปวริศ", "กิตติศักดิ์", "อรรถพล", "ชินวัตร", "ธนกฤต", "รณชัย"];
const FEMALE = ["ปวีณา", "ศิริพร", "กมลชนก", "ณัฐธิดา", "พิมพ์ชนก", "อรอุมา", "สุนิสา", "จิราพร", "ธัญญารัตน์", "วรรณิศา", "ชนิดา", "ภัทราภรณ์"];
const SURNAME = ["ศรีสุข", "บุญมา", "แสงทอง", "ทองดี", "สุขสวัสดิ์", "จันทร์เพ็ญ", "พรหมวงศ์", "วงศ์ใหญ่", "แก้วประเสริฐ", "อินทร์แก้ว", "สมบูรณ์ชัย", "ชัยมงคล", "ศรีวงศ์", "บุญเรือง", "ทองคำ", "มีสุข", "พึ่งบุญ", "ใจดี", "ศักดิ์สิทธิ์", "รุ่งเรือง",
  "เพชรรัตน์", "นาคสวัสดิ์", "คำแสน", "ภูมิพันธ์", "สายทอง", "อ่อนศรี", "เจริญผล", "สิงห์คำ", "หอมจันทร์", "ขันทอง", "ปัญญาดี", "ดวงแก้ว", "พลายงาม", "ทองประเสริฐ", "มั่นคง", "วิเศษสุข", "บัวขาว", "ชาญชัย", "กล้าหาญ", "ศรีเมือง",
  "แสนสุข", "พรมมา", "ดีประเสริฐ", "ทองสุข", "จันทร์แก้ว", "สุวรรณรัตน์", "ศรีจันทร์", "บุญยืน", "ประเสริฐศรี", "อุ่นเรือน"];
const NICK_M = ["ต้น", "บอล", "เอก", "ฟิล์ม", "ปอนด์", "ภูมิ", "นัท", "เบียร์", "กอล์ฟ", "แบงค์", "บิว", "โอ๊ต", "เจมส์", "ไอซ์", "ปั๊บ", "ตี๋", "หนุ่ย", "เบส", "ฟลุ๊ค", "อาร์ม", "เก่ง", "บอม", "ต่อ", "ปิ่น", "ดิว", "เติ้ล"];
const NICK_F = ["แพรว", "มิ้นท์", "ฝ้าย", "พลอย", "แนน", "ปลา", "ออม", "เฟิร์น"];
const FOREIGN = [
  { name: "Kenta Morishita", nat: "ญี่ปุ่น" }, { name: "Daiki Hoshino", nat: "ญี่ปุ่น" }, { name: "Ryo Tanabe", nat: "ญี่ปุ่น" },
  { name: "Lucas Andrade", nat: "บราซิล" }, { name: "Mateus Ribeiro", nat: "บราซิล" }, { name: "Thiago Moura", nat: "บราซิล" }, { name: "Diego Farias", nat: "บราซิล" },
  { name: "Kwame Owusu", nat: "กานา" }, { name: "Samuel Mensah", nat: "กานา" }, { name: "Isaac Boateng", nat: "กานา" },
];
const PROVINCES: Record<Region, string[]> = {
  BKK: ["กรุงเทพฯ", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ", "นครปฐม", "สมุทรสาคร"],
  CENTRAL: ["ลพบุรี", "สระบุรี", "อยุธยา", "สุพรรณบุรี", "อ่างทอง", "สิงห์บุรี", "ชัยนาท", "นครสวรรค์"],
  EAST: ["ชลบุรี", "ระยอง", "จันทบุรี", "ฉะเชิงเทรา", "ปราจีนบุรี", "ตราด"],
  NORTH: ["เชียงใหม่", "เชียงราย", "ลำปาง", "พิษณุโลก", "น่าน", "แพร่", "อุตรดิตถ์"],
  NORTHEAST: ["ขอนแก่น", "นครราชสีมา", "อุดรธานี", "อุบลราชธานี", "บุรีรัมย์", "ร้อยเอ็ด", "สกลนคร", "มหาสารคาม"],
  SOUTH: ["สงขลา", "ภูเก็ต", "สุราษฎร์ธานี", "นครศรีธรรมราช", "ตรัง", "ยะลา"],
  WEST: ["ราชบุรี", "กาญจนบุรี", "เพชรบุรี", "ประจวบคีรีขันธ์"],
};
const REGION_W: [Region, number][] = [["BKK", 26], ["NORTHEAST", 20], ["CENTRAL", 15], ["NORTH", 12], ["EAST", 11], ["SOUTH", 10], ["WEST", 6]];
// Invented club names (none of them is a real Thai League club).
const CLUBS = ["ทุ่งทอง ยูไนเต็ด", "ดอยหลวง เอฟซี", "ลำน้ำปิง ซิตี้", "สิงห์ทะเลทอง", "อินทรีภูเขียว", "พยัคฆ์ลุ่มน้ำ", "ช้างศึกที่ราบสูง", "นาคาริมโขง", "ฉลามอ่าวทอง", "กระทิงทุ่งกว้าง", "เหยี่ยวผาแดง", "มังกรเมืองเก่า"];
const ACADEMIES = ["อะคาเดมีดาวรุ่ง", "สโมสรเยาวชนฟ้าใหม่", "โรงเรียนฟุตบอลก้าวแรก", "อะคาเดมีเท้าทอง", "ยังสตาร์ ฟุตบอลคลับ", "อะคาเดมีบ้านบอล", "สโมสรเยาวชนศรีนคร", "ฟุตบอลคลินิกลูกหนัง"];
const SCHOOLS = ["โรงเรียนวัดศรีประชา", "โรงเรียนบ้านหนองแก", "โรงเรียนเมืองใหม่วิทยา", "โรงเรียนกีฬาศรีนคร", "โรงเรียนท่าทองพิทยาคม", "โรงเรียนดอนตาลวิทยา", "โรงเรียนประชาบำรุง", "โรงเรียนห้วยทรายวิทยา", "โรงเรียนนาดีพัฒนา", "โรงเรียนบางเลนวิทยา"];
const UNIS = ["มหาวิทยาลัยราชภัฏบ้านดอน", "มหาวิทยาลัยการกีฬาศรีนคร", "มหาวิทยาลัยเทคโนโลยีทุ่งทอง", "วิทยาลัยพลศึกษาริมน้ำ", "มหาวิทยาลัยราชมงคลนาดี", "มหาวิทยาลัยแม่ข่า"];
const AMATEURS = ["ทีมอำเภอบางใหญ่น้อย", "สโมสรสมัครเล่นท่าเรือ", "บ้านนาเอฟซี", "ทีมตำบลหนองบัว", "ชุมชนริมคลองเอฟซี", "สโมสรสมัครเล่นศรีสำราญ", "ทีมพนักงานนิคมอุตสาหกรรม", "ทีมรวมดาวตำบลโคกกลาง", "สโมสรพ่อค้าตลาดสด", "แข้งทองบางกรวย"];
const STREETS = ["ทีมเฮียตึงเดินสาย", "สิงห์สนามหญ้าเทียม", "แก๊งค์ลูกหนังเดินสาย", "ทีมป๋าเอกรวมดาว", "ทีมพี่หมูสายถ้วย", "เสือเดินสาย 7 คน", "หนุ่มบ้านไร่เดินสาย", "ทีมโค้ชแดงล่าถ้วย", "ช่างซ่อมเดินสาย", "ทีมลูกทุ่งล่ารางวัล"];
const FUTSALS = ["ฟุตซอลคลับเมืองเหนือ", "ฟุตซอลทีมบ้านหนองปลา", "ฟุตซอลคลับริมทาง", "ฟุตซอลชลชาย", "ฟุตซอลสายฟ้า"];
const SKILLS_BY: Record<string, string[]> = {
  GK: ["รับบอลสูง", "ออกบอลไกล", "ปฏิกิริยาไว", "คุมแนวรับ", "เซฟจุดโทษ"],
  DF: ["แย่งบอล", "เกมทางอากาศ", "อ่านเกม", "สไลด์บอล", "เปิดบอลยาว", "เติมเกมรุก", "ประกบตัว"],
  MF: ["จ่ายบอลสั้น", "จ่ายบอลยาว", "ตัดบอล", "ครองบอล", "ยิงไกล", "ลูกตั้งเตะ", "ฟิตดี", "วิสัยทัศน์"],
  FW: ["จบสกอร์", "ความเร็ว", "เลี้ยงบอล", "โหม่ง", "ครอส", "หาช่อง", "ยิงสองเท้า"],
};
const GENERAL_SKILLS = ["ผู้นำ", "ขยันซ้อม", "วินัยดี", "สื่อสารในสนาม", "เล่นได้หลายตำแหน่ง", "ใจสู้"];
const POS_BY_GROUP: Record<string, string[][]> = {
  GK: [["GK"]], DF: [["CB"], ["CB", "RB"], ["LB", "LM"], ["RB", "RM"], ["CB", "CDM"]],
  MF: [["CDM", "CM"], ["CM", "CAM"], ["CAM", "CM"], ["LM", "LW"], ["RM", "RW"], ["CM", "CDM", "CB"]],
  FW: [["ST"], ["ST", "CAM"], ["LW", "ST"], ["RW", "RM"], ["LW", "LM"]],
};

// AI-generated pictures in public/network/sim/: av/NNN.webp (people) and post/NNN.webp (scenes), made by scripts/sim-images/.
const AV = { kidBoy: [1, 14], teenBoy: [15, 30], youngMan: [31, 60], man: [61, 86], older: [87, 96], woman: [97, 104], teenGirl: [105, 108], japan: [109, 111], brazil: [112, 115], ghana: [116, 118], gk: [119, 122] } as const;
const avatar = (r: ReturnType<typeof rng>, k: keyof typeof AV) => `/network/sim/av/${String(r.int(AV[k][0], AV[k][1])).padStart(3, "0")}.webp`;
const POST_IMAGES: Record<string, number[]> = {
  night: [1, 2, 41, 42], trial: [3, 4, 39, 40], boots: [5, 6, 23, 24, 45, 46], huddle: [7, 8, 25, 26], school: [9, 10], uni: [11, 12], trophy: [13, 14, 43, 44],
  kids: [15, 16], futsal: [17, 18], keeper: [19, 20], rural: [21, 22, 33, 34], cones: [27, 28], rain: [29, 30], stretch: [31, 32], whiteboard: [35, 36], net: [37, 38], header: [47, 48],
};
const postImage = (r: ReturnType<typeof rng>, k: keyof typeof POST_IMAGES, alt: string) => ({ src: `/network/sim/post/${String(r.pick(POST_IMAGES[k])).padStart(3, "0")}.webp`, alt: `ภาพตัวอย่าง (สร้างด้วย AI): ${alt}` });

// ── people ───────────────────────────────────────────────────────────────
function pickRegion(r: ReturnType<typeof rng>): Region {
  let x = r.int(1, 100);
  for (const [reg, w] of REGION_W) { if (x <= w) return reg; x -= w; }
  return "BKK";
}
const posGroup = (pos: string) => pos === "GK" ? "GK" : ["CB", "LB", "RB"].includes(pos) ? "DF" : ["LW", "RW", "ST"].includes(pos) ? "FW" : "MF";

function levelFor(r: ReturnType<typeof rng>, age: number): string {
  if (age < 16) return "student";
  if (age < 18) return r.chance(0.8) ? "student" : "amateur";
  if (age <= 22) return r.pick(["university", "university", "amateur", "street", "semi_pro", "T3", "T3", "T2"]);
  if (age <= 30) return r.pick(["amateur", "street", "street", "semi_pro", "semi_pro", "T3", "T3", "T2", "T1"]);
  return r.pick(["amateur", "street", "street", "street", "semi_pro", "T3"]);
}
function ageFor(r: ReturnType<typeof rng>): number {
  const x = r.next();
  return x < 0.12 ? r.int(10, 13) : x < 0.3 ? r.int(14, 17) : x < 0.62 ? r.int(18, 22) : x < 0.88 ? r.int(23, 29) : r.int(30, 38);
}

const BIO_ADULT = [
  "เล่น{pos}มาตั้งแต่ ม.ต้น ชอบเกมเร็ว ซ้อมทุกวันหลังเลิกงาน พร้อมไปคัดตัวทุกที่ใน{reg}",
  "อดีตนักเตะทีมมหาลัย ตอนนี้เล่นลีก{lvl} อยากขยับไปเล่นระดับที่สูงขึ้น เปิดรับทุกข้อเสนอครับ",
  "{pos} ถนัดเท้า{foot} อยู่{prov} ว่างเสาร์-อาทิตย์ รับลงเดินสายและลีกสมัครเล่น",
  "เคยติดทีมเยาวชนจังหวัด{prov} มีประสบการณ์เล่นไทยลีก 3 ครึ่งฤดูกาล ฟิตพร้อมลงสนาม",
  "ทำงานประจำ แต่ไม่เคยทิ้งบอล ซ้อมกับทีมทุกอังคารและพฤหัส มองหาทีมที่ซ้อมจริงจัง",
  "เล่น{pos} ชอบคุมจังหวะเกม อยู่{prov} ย้ายไปเล่นต่างจังหวัดได้ถ้ามีที่พัก",
  "นักเตะ semi-pro ประสบการณ์ 6 ปี ลงเตะถ้วยประจำจังหวัดทุกปี หาทีมที่มีเป้าหมายชัด",
];
const BIO_KID = [
  "น้องเล่น{pos} ซ้อมกับทีมโรงเรียนทุกเย็น ชอบดูบอลและฝันอยากติดทีมชาติ ผู้ปกครองดูแลโปรไฟล์ให้",
  "น้องอยู่{prov} เริ่มเตะบอลตอน 6 ขวบ อยากได้โควตานักกีฬาเข้า ม.4 ไปซ้อมไกลได้ ผู้ปกครองไปส่ง",
  "น้องเป็น{pos} เท้า{foot} ตัวจริงทีมโรงเรียน กำลังมองหาอะคาเดมีที่ซ้อมวันเสาร์-อาทิตย์",
  "ลูกชอบฟุตบอลมาก ซ้อมกับสโมสรเยาวชนในจังหวัด{prov} อยากลองคัดตัวอะคาเดมีของทีมใหญ่",
];
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
const FOOT_TH = { right: "ขวา", left: "ซ้าย", both: "ทั้งสองข้าง" } as const;
const POS_TH = Object.fromEntries(["GK", "CB", "LB", "RB", "CDM", "CM", "CAM", "LM", "RM", "LW", "RW", "ST"].map(id => [id, positionLabel("football", id)])) as Record<string, string>;
const LVL_TH = Object.fromEntries(["student", "university", "street", "amateur", "semi_pro", "T3", "T2", "T1", "abroad"].map(id => [id, levelLabel("football", id)])) as Record<string, string>;

const daysAgo = (today: string, d: number) => new Date(Date.parse(today + "T00:00:00Z") - d * 86400_000).toISOString().slice(0, 10);
const daysAhead = (today: string, d: number) => daysAgo(today, -d);

function makePerson(i: number, today: string): NetworkProfile & { province: string; photo: string | null } {
  const r = rng(1000 + i);
  const foreign = i % 97 === 13 ? FOREIGN[(i * 7) % FOREIGN.length] : null;
  const female = !foreign && r.chance(0.08);
  let age = ageFor(r);
  if (foreign) age = r.int(22, 31);
  const reg = pickRegion(r), prov = r.pick(PROVINCES[reg]);
  const group = r.pick(["GK", "DF", "DF", "MF", "MF", "MF", "FW", "FW"]);
  const positions = [...r.pick(POS_BY_GROUP[group])];
  const level = foreign ? r.pick(["T1", "T2", "T3"]) : levelFor(r, age);
  const foot = r.chance(0.72) ? "right" : r.chance(0.7) ? "left" : "both";
  const first = female ? r.pick(FEMALE) : r.pick(MALE);
  const name = foreign ? foreign.name : `${first} ${r.pick(SURNAME)}`;
  const nickname = foreign ? undefined : r.chance(0.85) ? r.pick(female ? NICK_F : NICK_M) : undefined;
  const kid = age < 18;
  const h = kid ? r.int(140, 176) : female ? r.int(155, 172) : r.int(164, 188), w = Math.round(h * (kid ? 0.28 : 0.4) + r.int(-4, 8));
  const vars = { pos: POS_TH[positions[0]], reg: REGION_TH[reg], prov, lvl: LVL_TH[level], foot: FOOT_TH[foot] };
  const bio = foreign ? `${foreign.nat === "ญี่ปุ่น" ? "Japanese" : foreign.nat === "บราซิล" ? "Brazilian" : "Ghanaian"} ${POS_TH[positions[0]]} อยู่เมืองไทยมา ${r.int(2, 5)} ปี พูดไทยได้นิดหน่อย มองหาทีมไทยลีกฤดูกาลหน้า`
    : fill(r.pick(kid ? BIO_KID : BIO_ADULT), vars);
  const skills = r.some([...SKILLS_BY[group], ...GENERAL_SKILLS], r.int(3, 5));
  const seeking = r.chance(kid ? 0.6 : 0.5);
  const career: CareerEntry[] = [];
  const cy = 2026;
  if (level === "student") {
    career.push({ team: `${r.pick(SCHOOLS)} · ฟุตบอลนักเรียน`, started: String(cy - r.int(1, 3)), source: "self", note: r.chance(0.5) ? "ตัวจริง" : undefined });
    if (r.chance(0.5)) career.push({ team: `${r.pick(ACADEMIES)} · U-${Math.min(17, Math.ceil((age - 1) / 2) * 2 + 1)}`, started: String(cy - r.int(2, 5)), ended: String(cy - 1), source: "self" });
  } else {
    if (["T1", "T2", "T3"].includes(level)) career.push({ team: `${r.pick(CLUBS)} · ${LVL_TH[level]}`, started: String(cy - r.int(0, 3)), note: `${r.int(5, 60)} นัด ${r.int(0, 12)} ประตู`, source: "self" });
    else if (level === "street") career.push({ team: r.pick(STREETS), started: String(cy - r.int(1, 6)), note: `ลงถ้วยปีละ ${r.int(8, 30)} รายการ`, source: "self" });
    else if (level === "university") career.push({ team: r.pick(UNIS), started: String(cy - r.int(0, 3)), source: "self", note: r.chance(0.4) ? "โควตานักกีฬา" : undefined });
    else career.push({ team: r.pick(level === "semi_pro" ? CLUBS : AMATEURS), started: String(cy - r.int(0, 4)), source: "self" });
    if (age > 21 && r.chance(0.6)) career.push({ team: r.pick(UNIS), started: String(cy - r.int(6, 9)), ended: String(cy - r.int(2, 5)), source: "self" });
    career.push({ team: `${r.pick(SCHOOLS)} · ฟุตบอลนักเรียน`, started: String(cy - age + 12), ended: String(cy - age + 18), source: "self" });
  }
  const clips: Clip[] = r.chance(0.7) ? Array.from({ length: r.int(1, 3) }, (_, k) => ({
    provider: r.pick(["youtube", "tiktok", "facebook"] as const), url: "#demo", pinned: k === 0,
    title: r.pick(["ไฮไลต์ฤดูกาลนี้", "รวมประตู", "จังหวะเซฟ", "เลี้ยงหลบคู่แข่ง", "ซ้อมกับทีม", "เต็มนัดรอบชิง", "ลูกฟรีคิก"]) + (k === 0 ? ` · ${POS_TH[positions[0]]}` : ""),
  })) : [];
  const awards = r.chance(0.4) ? [{ title: r.pick(["แชมป์ถ้วยประจำจังหวัด", "ดาวซัลโวฟุตบอลนักเรียน", "รองแชมป์ฟุตบอลมหาลัยภาค", "แชมป์ฟุตบอล 7 คน ระดับอำเภอ", "ผู้เล่นยอดเยี่ยมถ้วยเดินสาย"]), year: String(cy - r.int(0, 4)) }] : [];
  const endorsements: Endorsement[] = r.chance(0.35) ? [{ by: r.pick(["โค้ชทีมโรงเรียน", "โค้ชอะคาเดมี", "ผู้จัดการทีม", "กัปตันทีม", "โค้ชทีมมหาลัย"]), role: "โค้ช", verified: r.chance(0.6), quote: r.pick(["ซ้อมหนัก ไม่เคยขาดซ้อม", "อ่านเกมดีมาก", "เป็นผู้นำในสนาม", "เท้าดี พัฒนาเร็ว", "วินัยดี ตรงต่อเวลา"]) }] : [];
  const wishes = kid ? [{ label: "อยากเข้า", value: r.pick(["อะคาเดมี", "โควตา ม.4", "ทีมเยาวชนจังหวัด"]) }, { label: "ภาค", value: REGION_TH[reg] }]
    : [{ label: "ระดับ", value: r.pick(["ไทยลีก 3", "สมัครเล่น, เดินสาย", "Semi-pro ขึ้นไป", "ทีมไหนก็ได้ที่ซ้อมจริงจัง"]) }, { label: "ค่าตัว", value: r.pick(["คุยกันได้", "รายนัด 500–1,500 บาท", "ขอที่พัก"]) }];
  const photoKey: keyof typeof AV = foreign ? (foreign.nat === "ญี่ปุ่น" ? "japan" : foreign.nat === "บราซิล" ? "brazil" : "ghana")
    : female ? (age < 18 ? "teenGirl" : "woman") : positions[0] === "GK" && age >= 18 ? "gk" : age < 14 ? "kidBoy" : age < 18 ? "teenBoy" : age < 26 ? "youngMan" : age < 32 ? "man" : "older";
  return {
    handle: `sim-${String(i).padStart(4, "0")}`, sport: "football", demo: true, name, nickname, age, birthYear: 2026 - age,
    nationality: foreign ? foreign.nat : "ไทย", region: REGION_TH[reg], province: prov, level, filledBy: kid ? "parent" : "self", official: false,
    positions, heightCm: h, weightKg: w, foot, shirt: kid ? null : r.int(1, 33), bio, skills, seeking,
    availableFrom: seeking && r.chance(0.4) ? daysAhead(today, r.int(3, 60)) : null,
    clips, career, awards, wishes, stats: null, endorsements, views30: r.int(3, 260), updated: daysAgo(today, r.int(0, 40)),
    photo: r.chance(0.78) ? avatar(r, photoKey) : null,
  };
}

// ── teams and listings ───────────────────────────────────────────────────
const TEAM_PLAN: [TeamType, readonly string[]][] = [["thai-league", CLUBS], ["academy", ACADEMIES], ["school", SCHOOLS], ["university", UNIS], ["amateur", AMATEURS], ["street", STREETS], ["futsal", FUTSALS]];
const ABOUT: Record<TeamType, string[]> = {
  "thai-league": ["สโมสรตัวอย่างในไทยลีก ซ้อมทุกวันจันทร์-ศุกร์ มีที่พักให้ผู้เล่น", "สโมสรระดับภูมิภาค มีทีมชุดใหญ่และทีมเยาวชน U-19"],
  academy: ["อะคาเดมีฟุตบอลเยาวชน U-9 ถึง U-17 ซ้อมเสาร์-อาทิตย์ โค้ชมีไลเซนส์", "สอนพื้นฐานฟุตบอลสำหรับเด็ก 6-15 ปี มีทีมแข่งรายการเยาวชนทุกปี"],
  school: ["ทีมฟุตบอลโรงเรียน ซ้อมทุกเย็นหลังเลิกเรียน รับโควตานักกีฬา ม.1 และ ม.4", "ทีมโรงเรียนประจำอำเภอ ลงแข่งฟุตบอลนักเรียนทุกรายการ"],
  university: ["ทีมฟุตบอลมหาวิทยาลัย มีทุนโควตานักกีฬา ลงแข่งกีฬามหาวิทยาลัยแห่งประเทศไทย", "ทีมมหาลัย ซ้อมจันทร์-ศุกร์ 16:30 น. รับนักศึกษาทุกคณะ"],
  amateur: ["ทีมสมัครเล่นประจำตำบล ลงลีกจังหวัดและถ้วยท้องถิ่น ซ้อมเย็นวันพุธ", "รวมคนรักฟุตบอลในชุมชน เตะทุกเย็นวันศุกร์ ลงถ้วยปีละหลายรายการ"],
  street: ["ทีมเดินสาย ลงถ้วยทั่ว{reg} หาผู้เล่นเสริมรายนัด จ่ายค่าตัวหลังจบเกม", "ทีมบอลเดินสาย 7 คนและ 11 คน ลงรายการทุกเสาร์-อาทิตย์"],
  futsal: ["ทีมฟุตซอลสมัครเล่น ซ้อมสนามในร่มทุกอังคาร ลงลีกฟุตซอลจังหวัด"],
};
type SimWorld = { people: (NetworkProfile & { province: string; photo: string | null })[]; teams: Team[]; listings: Listing[]; interest: Map<string, number>; feed: FeedPost[] };

function makeTeams(people: SimWorld["people"]): Team[] {
  const teams: Team[] = [];
  let n = 0;
  for (const [type, names] of TEAM_PLAN) for (const name of names) {
    n++;
    const r = rng(50_000 + n), reg = pickRegion(r), prov = r.pick(PROVINCES[reg]);
    const fullName = type === "thai-league" ? `${name}` : type === "school" ? `ทีมฟุตบอล${name}` : name;
    const roster = r.some(people.filter(p => (type === "school" || type === "academy") ? (p.age ?? 0) < 18 : (p.age ?? 0) >= 18), r.int(4, 14))
      .map(p => ({ handle: p.handle, name: p.name, role: POS_TH[p.positions[0]] ?? "ผู้เล่น", at: 0 }));
    teams.push({
      id: `t-sim${String(n).padStart(4, "0")}`, type, name: fullName, region: reg, province: prov,
      about: fill(r.pick(ABOUT[type]), { reg: REGION_TH[reg] }), ground: r.pick([`สนามกีฬาจังหวัด${prov}`, `สนามหญ้าเทียม อ.เมือง ${prov}`, `สนามโรงเรียน ${prov}`, `สนามเทศบาล ${prov}`]),
      founded: String(r.int(1995, 2024)), contact: "", links: {}, admins: [{ member: "sim", name: r.pick(["โค้ชเอก", "เฮียตึง", "ครูสมชาย", "พี่หมู", "โค้ชแดง", "ผู้จัดการทีม"]), role: "แอดมิน", at: 0 }],
      invite: "", roster, pending: [], results: Array.from({ length: r.int(0, 4) }, (_, k) => ({ id: `r${k}`, date: ((d, m) => `2026-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`)(r.int(1, 28), r.int(1, 12)), event: r.pick(["ถ้วยประจำอำเภอ", "ลีกจังหวัด", "นัดกระชับมิตร", "ฟุตบอล 7 คน"]), opponent: r.pick([...AMATEURS, ...STREETS]), score: `${r.int(0, 4)}–${r.int(0, 3)}`, note: "" })),
      verified: type === "thai-league" || r.chance(0.55), verifyAsk: null, status: "active", createdAt: 0, updatedAt: 0, createdBy: "sim",
    });
  }
  return teams;
}

const LISTING_TITLES: Record<string, string[]> = {
  trial: ["เปิดคัดตัวนักเตะชุดใหญ่", "คัดตัวทีม U-19", "คัดนักกีฬาโควตาฟุตบอล", "เปิดคัดตัวผู้รักษาประตู", "คัดตัวนักเตะ ม.1 และ ม.4"],
  recruit: ["รับสมัครนักเตะเข้าทีม", "หากองหน้า 2 คน ลงลีกจังหวัด", "รับเด็ก U-12 เข้าอะคาเดมี", "หาแบ็กซ้ายประจำทีม", "รับสมัครนักเตะฤดูกาลใหม่"],
  guest: ["หาผู้เล่นเสริม 2 คน ถ้วยเสาร์นี้", "หาผู้รักษาประตูเสริม 1 คน", "หากองกลางเสริม ลงรายการ 7 คน", "หาผู้เล่นเสริมรายนัด ถ้วยประจำอำเภอ", "ขาดกองหลัง 1 ตำแหน่ง ด่วน"],
};
function makeListings(teams: Team[], today: string, now: number): Listing[] {
  const out: Listing[] = [];
  let n = 0;
  for (const t of teams) {
    const r = rng(70_000 + Number(t.id.slice(5)));
    const kinds = t.type === "street" ? ["guest", "guest", "guest"] : t.type === "amateur" ? ["recruit", "guest"] : t.type === "futsal" ? ["recruit", "guest"] : ["trial", "recruit"];
    for (let k = 0, m = r.int(1, 3); k < m; k++) {
      n++;
      const kind = r.pick(kinds) as Listing["kind"];
      const kid = t.type === "school" || t.type === "academy";
      const ageMin = kid ? r.int(9, 13) : r.int(16, 20), ageMax = kid ? ageMin + r.int(2, 4) : r.int(25, 40);
      const date = daysAhead(today, r.int(1, 45));
      out.push({
        id: `j-sim${String(n).padStart(5, "0")}`, team: t.id, kind, title: r.pick(LISTING_TITLES[kind]),
        details: kind === "guest" ? "แข่งแบบแพ้คัดออก จ่ายค่าตัวหลังจบเกมที่สนาม เตรียมรองเท้าสตั๊ดและถุงเท้ามาเอง เสื้อทีมมีให้" : "นำรองเท้าสตั๊ด สนับแข้ง และน้ำดื่มมาเอง ลงทะเบียนหน้าสนาม 30 นาทีก่อนเริ่ม ผู้ปกครองมาด้วยได้",
        where: t.ground, date, dateEnd: "", time: r.pick(["08:00", "09:00", "15:30", "16:00", "17:00", "18:30"]),
        positions: [r.pick(["ALL", "GK", "DF", "MF", "FW"])], ageMin, ageMax, slots: r.chance(0.6) ? r.int(1, 20) : null,
        fee: kind === "guest" ? null : 0, pay: kind === "guest" ? r.pick([300, 500, 500, 800, 1000, 1500]) : null,
        status: "open", createdAt: now - r.int(1, 24 * 12) * 3600_000, updatedAt: now, by: "sim",
      });
    }
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

// ── feed ────────────────────────────────────────────────────────────────
const ago = (mins: number) => mins < 60 ? `${mins} นาที` : mins < 1440 ? `${Math.round(mins / 60)} ชม.` : `${Math.round(mins / 1440)} วัน`;
function makeFeed(w: Omit<SimWorld, "feed">): FeedPost[] {
  const r = rng(90_001);
  const posts: (FeedPost & { mins: number })[] = [];
  const adults = w.people.filter(p => (p.age ?? 0) >= 18), seekers = w.people.filter(p => p.seeking);
  const who = (p: SimWorld["people"][number]) => ({ name: p.name, sub: [POS_TH[p.positions[0]], LVL_TH[p.level ?? ""], p.province].filter(Boolean).join(" · "), handle: p.handle, photo: p.photo });
  for (let k = 0; k < 160; k++) {
    const mins = Math.round(5 + k * k * 0.9 + r.int(0, 40));
    const id = `sim-post-${k}`, likes = r.int(2, 240), comments = r.int(0, 36);
    const x = r.next();
    if (x < 0.28) {
      const p = r.pick(seekers), kid = (p.age ?? 0) < 18;
      posts.push({ id, kind: "seeking", demo: true, author: who(p), when: ago(mins), mins, likes, comments,
        body: kid ? `ผู้ปกครองลงให้ค่ะ น้อง${p.nickname ?? ""} ${p.age} ปี เล่น${POS_TH[p.positions[0]]} อยู่${p.province} กำลังหาอะคาเดมีหรือโควตานักกีฬา ฝากทีมที่สนใจทักมาได้เลยค่ะ`
          : r.pick([`เปิดหาทีมครับ เล่น${POS_TH[p.positions[0]]} อยู่${p.province} ไปได้ทั่ว${p.region} ลงคลิปไว้ในโปรไฟล์แล้ว`, `ว่างครึ่งฤดูกาลหลัง หาทีมลงลีกหรือเดินสายครับ ${POS_TH[p.positions[0]]} ถนัดเท้า${p.foot ? FOOT_TH[p.foot] : ""}`, `หมดสัญญาสิ้นเดือนนี้ เปิดรับทุกข้อเสนอครับ สนใจทักได้`]),
        image: r.chance(0.55) ? postImage(r, r.pick(["boots", "stretch", "cones"] as const), "รองเท้าและสนามซ้อม") : null });
    } else if (x < 0.5) {
      const l = r.pick(w.listings), t = w.teams.find(tt => tt.id === l.team)!;
      posts.push({ id, kind: "trial", demo: true, author: { name: t.name, sub: `${t.province} · ${({ "thai-league": "สโมสร", academy: "อะคาเดมี", school: "ทีมโรงเรียน", university: "ทีมมหาลัย", amateur: "ทีมสมัครเล่น", street: "ทีมเดินสาย", futsal: "ทีมฟุตซอล" } as const)[t.type]}`, verified: t.verified, team: t.id },
        when: ago(mins), mins, likes, comments, body: l.kind === "guest" ? `${l.title} ค่าตัว ${l.pay?.toLocaleString("en-US")} บาท/นัด ใครว่างกดสนใจในประกาศได้เลย` : `${l.title} อายุ ${l.ageMin}–${l.ageMax} ปี ไม่มีค่าใช้จ่าย รายละเอียดในประกาศครับ`,
        image: postImage(r, l.kind === "guest" ? r.pick(["night", "rural", "header"] as const) : t.type === "school" || t.type === "academy" ? r.pick(["kids", "trial", "school"] as const) : r.pick(["trial", "cones", "uni"] as const), "สนามและการคัดตัว"),
        trial: { title: l.title, detail: `${l.where} · อายุ ${l.ageMin}–${l.ageMax}`, tags: [l.kind === "guest" ? `${l.pay} บาท/นัด` : "ฟรี"], href: `/jobs/${l.id}` } });
    } else if (x < 0.66) {
      const p = r.pick(adults);
      posts.push({ id, kind: "achievement", demo: true, author: who(p), when: ago(mins), mins, likes: likes + 40, comments,
        body: r.pick([`แชมป์ถ้วยประจำอำเภอ${p.province}ครับ ขอบคุณเพื่อนร่วมทีมทุกคน 🏆`, "ได้ดาวซัลโวถ้วยเดินสายรายการนี้ 7 ประตู ขอบคุณทีมที่ชวนมาเล่นครับ", "ผ่านคัดตัวแล้วครับ! เริ่มซ้อมกับทีมใหม่สัปดาห์หน้า ขอบคุณทุกกำลังใจ", "รองแชมป์ฟุตบอล 7 คน ปีนี้ ปีหน้าเอาใหม่"]),
        image: postImage(r, r.pick(["trophy", "huddle", "net"] as const), "ถ้วยรางวัลและทีม") });
    } else if (x < 0.8) {
      const p = r.pick(w.people);
      posts.push({ id, kind: "clip", demo: true, author: who(p), when: ago(mins), mins, likes, comments,
        body: r.pick(["ลงคลิปไฮไลต์ใหม่ครับ ติชมได้", "จังหวะนี้ภูมิใจสุดในฤดูกาล", "ซ้อมยิงไกลเมื่อเย็นนี้", "รวมจังหวะเซฟนัดล่าสุด"]),
        image: postImage(r, r.pick(["night", "keeper", "header", "rain", "futsal"] as const), "จังหวะในสนาม") });
    } else {
      const p = r.pick(adults);
      posts.push({ id, kind: "text", demo: true, author: who(p), when: ago(mins), mins, likes, comments,
        body: r.pick(["ใครรู้จักสนามซ้อมแถวรังสิตที่เปิดถึงสี่ทุ่มบ้างครับ", "ฝากทีมโค้ชทุกคน วอร์มก่อนเตะให้นานขึ้นหน่อย เจ็บกันเยอะช่วงนี้", "วันนี้พาน้องๆ ทีมโรงเรียนซ้อมกลางฝน เด็กๆ สู้มาก", "แนะนำรองเท้าสตั๊ดหญ้าเทียมงบไม่เกิน 2,000 หน่อยครับ", "ขอบคุณทีมที่ให้โอกาสมาตลอด 3 ปี ถึงเวลาไปต่อแล้วครับ"]),
        image: r.chance(0.6) ? postImage(r, r.pick(["whiteboard", "rain", "rural", "kids", "boots"] as const), "บรรยากาศฟุตบอล") : null });
    }
  }
  return posts.sort((a, b) => a.mins - b.mins).map(({ mins: _m, ...p }) => p);
}

// ── the world ───────────────────────────────────────────────────────────
let cache: { day: string; world: SimWorld } | null = null;
const bangkokDay = (now: number) => new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
export function simWorld(now = Date.now()): SimWorld {
  const day = bangkokDay(now);
  if (cache?.day === day) return cache.world;
  const people = Array.from({ length: SIM_PEOPLE }, (_, i) => makePerson(i + 1, day));
  const teams = makeTeams(people);
  const listings = makeListings(teams, day, Date.parse(day + "T05:00:00Z"));
  const interest = new Map(listings.map(l => [l.id, rng(Number(l.id.slice(5))).int(0, 48)]));
  const feed = makeFeed({ people, teams, listings, interest });
  cache = { day, world: { people, teams, listings, interest, feed } };
  return cache.world;
}
