# PIPE-03 — หลักฐาน 4 นัดถัดไป

อัปเดต 30 กันยายน: พบ provider event IDs ของทั้ง 4 นัดผ่าน official public API แล้ว ดู [หลักฐานใหม่](../../PIPE03_NEXT_PROVIDER_EVENTS.md). เนื้อหาด้านล่างเป็น checkpoint header-only เดิม; canonical club/player mapping และ import ยังไม่อนุมัติ

29 กันยายน 2026 · ตรวจแบบ read-only · **ยังไม่ใช่อนุมัติ import หรือ canonical mapping**

## สิ่งที่ตรวจแล้ว

เปิดภาพหน้า 1 ของ Match Report ที่เก็บไว้ทั้ง 4 ฉบับ ตรวจหมายเลขนัด คู่เหย้า/เยือน วัน เวลา สนาม และผลกับ `report.json` แล้วตรงกัน โดย checksum ของ PDF ตรงกับ lineage เดิมทั้งหมด ไม่ดาวน์โหลดทับต้นฉบับ และไม่เขียนฐานข้อมูล

| หมายเลขบนรายงาน | วันที่ / เวลาท้องถิ่น | เหย้า → เยือน | ผล | สนามตามรายงาน | Private fixture candidate |
|---|---|---|---|---|---|
| 6 | 6 ก.ย. 2026 · 18:00 | Police Tero → Muang Loei | 1–0 | NT STADIUM | `MCH_ENG008_001` |
| 10 | 11 ก.ย. 2026 · 19:00 | Pattaya → Police Tero | 0–3 | Nong Prue Stadium | `MCH_ENG008_002` |
| 20 | 15 ก.ย. 2026 · 18:30 | Police Tero → Songkhla | 0–3 | NT STADIUM | `MCH_ENG008_003` |
| 29 | 19 ก.ย. 2026 · 18:00 | Khon Kaen → Police Tero | 2–0 | Khonkaen Stadium | `MCH_ENG008_004` |

ชื่อเต็มและตัวพิมพ์ที่ใช้เปรียบเทียบอยู่ใน [review manifest](../../../data-staging/thai-league-2/2026-27/next-event-header-review.json) ตารางนี้ย่อชื่อเพื่ออ่านง่าย ไม่ใช่ alias binding ใหม่

`season=2026/27` และ `tournament=226` มาจาก registry ที่มีอยู่ ไม่ใช่ข้อความที่ยืนยันใหม่จากหัว PDF หน้า 1. URL listing `/results/224` เป็นอีก reference หนึ่ง ห้ามแทนค่า 224 กับ 226 โดยไม่มีหลักฐาน semantics

## หลักฐานที่รักษาไว้

| Report | Archived Match Report | SHA-256 |
|---|---|---|
| 6 | [PDF](../../../data-staging/thai-league-2/2026-27/round1-card-29/match-report-en.pdf) | `420b520f2412b0fc20b9a2e09df8f14de263a990e26b31df5bed5170cf285b9c` |
| 10 | [PDF](../../../data-staging/thai-league-2/2026-27/round2-card-26/match-report-en.pdf) | `7aab4578447019729f228faf8dc7764646e91c63eb727ba8e2b4bc665b44f698` |
| 20 | [PDF](../../../data-staging/thai-league-2/2026-27/round3-card-16/match-report-en.pdf) | `d4f95d86d047c0f4d60653ae14105457ecd31b348c95c1035ba6bd07c2ffa24f` |
| 29 | [PDF](../../../data-staging/thai-league-2/2026-27/match-29/match-report-en.pdf) | `440ecc727c64619010afc0a193ce433e075d555f218b84752582934719b89ded` |

รายงาน 6/10/20 มี direct document URL บันทึกใน lineage. รายงาน 29 เป็นไฟล์เดิมที่ไม่มี direct URL (`LEGACY_DIRECT_URL_NOT_RECORDED`); รอบนี้ยืนยันได้เฉพาะไฟล์ที่เก็บไว้ ไม่อ้างว่า fetch ใหม่หรือยืนยันเวอร์ชันปัจจุบันจากต้นทางแล้ว

### ตรวจหน้าเว็บต้นทางเพิ่มเติม

เปิด [Results ทางการ](https://thaileague.co.th/results/224) วันที่ 29 กันยายน 2026: URL เดิมเริ่มด้วย League I; เมื่อเลือก **BYD SEAL 5 LEAGUE II 2026/27** URL ยังเป็น `/results/224` แต่รายการเปลี่ยนเป็น League II. ดังนั้น URL เพียงอย่างเดียวระบุ tournament ที่เลือกไม่พอ ต้องเก็บ selected season/tournament ด้วย

รายการ Khon Kaen–Police Tero แสดง 2–0, 19 กันยายน, 18:00, Khonkaen Stadium ตรงกับหัวรายงาน 29. การกดการ์ดและปุ่ม Match Report EN ในรอบนี้ไม่ให้ stable detail URL หรือ direct PDF URL ที่ตรวจยืนยันได้จาก DOM/แท็บ; ไม่ตีความว่ารายงานไม่มี และไม่สร้าง URL ขึ้นเอง. ข้อนี้ยังไม่ปิด gate provider fixture identity

## เหตุใดยังไม่เขียน mapping

- หมายเลขบน Match Report เป็น **report reference** ไม่ใช่ provider fixture key ที่ยืนยัน semantics แล้ว
- `card-29`, `card-26`, `card-16` เป็นตำแหน่งในการเก็บข้อมูล ไม่ใช่ ID ของแมตช์
- ชื่อคู่ทีมและวันที่ตรงกันทำให้เป็น candidate ที่ควรตรวจ ไม่พิสูจน์ canonical identity โดยลำพัง
- ต้องตรวจ canonical club bindings, edition และ provider reference ก่อนสร้าง shared event; ไม่เปลี่ยน private fixture ID หรือย้ายแผนโค้ช
- การตรวจครั้งนี้ไม่ใช่การตรวจผู้เล่นทั้งหมดซ้ำ ไม่อนุมัติ identity จากชื่อ/หมายเลขเสื้อ และไม่คำนวณนาที แอสซิสต์ หรือเรตติ้งเพิ่ม

## ตรวจซ้ำได้

```text
node scripts/check-next-event-evidence.mjs
node --test tests/next-event-evidence.test.mjs
```

เครื่องมือนี้อ่าน local เท่านั้น ตรวจ header facts ที่ตรึงไว้, PDF bytes, lineage hash และ membership ใน local report registry. หากข้อมูลหรือไฟล์เปลี่ยนจะหยุดด้วย error; แม้ตรวจผ่านก็คืน `canImport=false`, `canonicalEventId=null`, `providerFixtureKey=null` เสมอ

ผล: 4/4 evidence ผ่าน; 4 tests ผ่าน รวมกรณีไฟล์ถูกเปลี่ยน ข้อมูลเปลี่ยน รายงานหลุด registry, path traversal, duplicate reference และ URL ต้นทางที่ไม่ได้ตรวจ

## งานต่อจากจุดนี้

1. ยืนยัน semantics ของ provider event reference และ canonical club bindings สำหรับชุดนี้ รวมข้อจำกัดของรายงาน 29
2. เตรียม exact event/report/private-link delta และ identity coverage ของผู้เล่น โดยไม่เพิ่มแถวจริง
3. ใช้ combined publication workflow กับ rollback/replay/correction tests ก่อนนำเข้าชุดที่อนุมัติ; ห้าม event score กับ report score คนละ revision

ภาพรวมโครงสร้างที่ติดตั้งแล้วและการรักษาสิทธิ์: [Event boundary implementation](PIPE03_EVENT_BOUNDARY_IMPLEMENTATION.md)
