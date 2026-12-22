/**
 * Sample profiles and posts for the players network while the database is not connected (owner 20 Dec 2026: build
 * on dev with sample data first). Every name, team and number here is made up and every page that shows them says
 * "ตัวอย่าง". Never shown when PLAYERS_SUPABASE_URL is set.
 */
import type { FeedPost, NetworkProfile } from "./players-network";

export const DEMO_PROFILES: NetworkProfile[] = [
  {
    handle: "demo-thanaphon", sport: "football", demo: true, name: "ธนพล ตัวอย่าง", nickname: "ต้น", age: 24, birthYear: 2002,
    nationality: "ไทย", region: "ภาคเหนือ", province: "เชียงใหม่", level: "T3", filledBy: "self", official: true,
    positions: ["CDM", "CM", "CB"], heightCm: 178, weightKg: 72, foot: "right", shirt: 6,
    bio: "เล่นกลางรับ ชอบตัดเกมและเปิดบอลยาวเปลี่ยนฝั่ง เคยเป็นกัปตันทีมมหาวิทยาลัย 2 ปี จบปริญญาตรีวิทยาศาสตร์การกีฬา พร้อมย้ายไปเล่นได้ทุกภาค",
    skills: ["ตัดบอล", "จ่ายบอลยาว", "ผู้นำ", "ฟิตดี", "ลูกตั้งเตะ"], seeking: true, availableFrom: "2027-01-01",
    clips: [
      { provider: "youtube", url: "#demo", title: "ไฮไลต์ฤดูกาล 2025/26 · ตัดบอล จ่ายบอล", note: "รวมจังหวะเด่น 14 นัด", pinned: true },
      { provider: "tiktok", url: "#demo", title: "ยิงไกลนอกกรอบ", note: "นัดเจอสโมสร X" },
      { provider: "facebook", url: "#demo", title: "ฝึกซ้อมพาสบอล", note: "ซ้อมทีม ต.ค. 2569" },
      { provider: "youtube", url: "#demo", title: "เต็มนัด: นัดชิงบอลมหาลัย", times: "12:30, 41:10" },
    ],
    career: [
      { team: "สโมสร A · ไทยลีก 3 ภาคเหนือ", started: "2025", note: "31 นัด 3 ประตู", source: "official" },
      { team: "ทีมมหาวิทยาลัย B", started: "2021", ended: "2025", note: "กัปตันทีม 2 ปี · แชมป์ภาค 2567", source: "self" },
      { team: "อะคาเดมี C · U-17", started: "2018", ended: "2020", source: "self" },
      { team: "โรงเรียน D · ฟุตบอลนักเรียน", started: "2015", ended: "2020", source: "self" },
    ],
    awards: [{ title: "แชมป์ฟุตบอลมหาลัย ภาคเหนือ", year: "2024" }, { title: "ใบรับรองผู้ฝึกสอน C License", year: "2025" }],
    wishes: [{ label: "สัญญา", value: "หมด 31 ธ.ค. 2569" }, { label: "ระดับ", value: "ไทยลีก 2, ไทยลีก 3" }, { label: "ภาค", value: "เหนือ, กรุงเทพฯ, ตะวันออก" }, { label: "ค่าตัว", value: "คุยกันได้" }],
    stats: { season: "2026/27", apps: 14, starts: 12, goals: 2, minutes: 1102, assists: 1, yellow: 3, red: 0 },
    endorsements: [
      { by: "โค้ชทีมมหาวิทยาลัย B", role: "โค้ช · คุมทีมช่วง 2565–2568", verified: true, quote: "วินัยดี อ่านเกมเก่ง เป็นผู้นำในสนาม" },
      { by: "ผู้จัดการสโมสร A", role: "สโมสร", verified: true, quote: "ซ้อมหนัก ไม่เคยขาดซ้อม" },
    ],
    views30: 48, updated: "2026-12-18",
  },
  {
    handle: "demo-phum", sport: "football", demo: true, name: "ภูมิ สมมติ", nickname: "น้องภูมิ", age: 13, birthYear: 2013,
    nationality: "ไทย", region: "ภาคอีสาน", province: "ขอนแก่น", level: "student", filledBy: "parent", official: false,
    positions: ["LW", "LM", "ST"], heightCm: 156, weightKg: 42, foot: "left",
    bio: "น้องเริ่มเตะบอลตอน 7 ขวบ ชอบเลี้ยงบอลบุกด้านซ้ายและครอสเข้ากลาง ซ้อมกับทีมโรงเรียนทุกเย็น อยากเข้าอะคาเดมีหรือโรงเรียนที่มีโควตานักกีฬา",
    skills: ["เลี้ยงบอล", "ความเร็ว", "ครอส", "ขยัน"], seeking: true,
    clips: [
      { provider: "youtube", url: "#demo", title: "ไฮไลต์บอลนักเรียน ปีนี้ · เลี้ยงบอล ครอส", pinned: true },
      { provider: "tiktok", url: "#demo", title: "ประตูในนัดรอบรองฯ", note: "ทัวร์นาเมนต์ U-13" },
    ],
    career: [
      { team: "ทีมโรงเรียน · ฟุตบอลนักเรียน U-13", started: "2024", note: "ตัวจริง", source: "self" },
      { team: "สโมสรเด็กในจังหวัด · U-11", started: "2021", ended: "2024", source: "self" },
    ],
    awards: [{ title: "รองแชมป์ฟุตบอลนักเรียน U-13 ระดับจังหวัด", year: "2026" }],
    wishes: [{ label: "อยากเข้า", value: "อะคาเดมี, โควตา ม.4" }, { label: "ภาค", value: "อีสาน, กรุงเทพฯ" }, { label: "หอพัก", value: "ไปอยู่หอได้" }],
    stats: null,
    endorsements: [{ by: "โค้ชทีมโรงเรียน", role: "โค้ช · คุมน้องตั้งแต่ 2567", verified: true, quote: "เท้าซ้ายดีมาก ตั้งใจซ้อม เหมาะกับอะคาเดมี" }],
    updated: "2026-12-15",
  },
];

export const DEMO_FEED: FeedPost[] = [
  { id: "d1", kind: "official_goal", demo: true, author: { name: "ผลงานจากข้อมูลทางการ", sub: "อัตโนมัติ", site: true }, when: "2 ชม.",
    body: "ธนพล ตัวอย่าง ยิงประตูในไทยลีก 3 เมื่อวานนี้", goal: { score: "สโมสร A 2–1 สโมสร E", detail: "ประตูนาที 67′ · ลงเล่นเต็ม 90 นาที", league: "ไทยลีก 3" },
    image: { src: "/network/samples/goal.svg", alt: "ภาพตัวอย่าง: สกอร์ 2–1 และลูกบอลในประตู" }, likes: 86, comments: 12 },
  { id: "d2", kind: "trial", demo: true, author: { name: "สโมสร D", sub: "สโมสรไทยลีก 3 · ภาคเหนือ", verified: true }, when: "5 ชม.",
    body: "เปิดคัดตัวนักเตะอายุ 18–25 ปี ทุกตำแหน่ง วันที่ 10 ม.ค. 2570 ฟรี ไม่มีค่าใช้จ่าย",
    image: { src: "/network/samples/trial.svg", alt: "ภาพตัวอย่าง: กรวยซ้อมบนสนามหญ้า เปิดคัดตัวนักเตะ" },
    trial: { title: "ประกาศคัดตัว · สโมสร D", detail: "10 ม.ค. 2570 · ทุกตำแหน่ง · อายุ 18–25", tags: ["ฟรี"] }, likes: 41, comments: 5 },
  { id: "d3", kind: "seeking", demo: true, author: { name: "ธนพล ตัวอย่าง", sub: "กลางรับ · ไทยลีก 3", handle: "demo-thanaphon" }, when: "1 วัน",
    body: "เปิดหาทีมครึ่งฤดูกาลหลังครับ ลงคลิปไฮไลต์ใหม่ไว้ในโปรไฟล์แล้ว",
    image: { src: "/network/samples/seeking.svg", alt: "ภาพตัวอย่าง: รองเท้าสตั๊ดกับลูกบอล เปิดหาทีม" }, likes: 33, comments: 4 },
  { id: "d4", kind: "text", demo: true, author: { name: "โค้ชทีมมหาวิทยาลัย B", sub: "โค้ช", verified: true }, when: "2 วัน",
    body: "ยินดีกับลูกทีมเก่า ธนพล ที่ได้ไปเล่นไทยลีก 3 ครับ ภูมิใจมาก",
    image: { src: "/network/samples/congrats.svg", alt: "ภาพตัวอย่าง: ถ้วยรางวัล ยินดีด้วย" }, likes: 54, comments: 8 },
];
