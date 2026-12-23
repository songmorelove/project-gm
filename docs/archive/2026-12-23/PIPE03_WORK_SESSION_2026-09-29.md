# PIPE-03 — รอบทำงานต่อเนื่อง 29 กันยายน 2026

> ประวัติรอบก่อนหน้า: ต่อมาในวันเดียวกัน commit 37 รายแล้ว ฐานเป็น 75 players / 45 performances ดู [สถานะล่าสุดและงานถัดไป](PIPE03_PUBLICATION_CLOSEOUT_2026-09-29.md) ตัวเลข 38/8 ด้านล่างเป็นหลักฐานก่อน publication ไม่ใช่สถานะปัจจุบัน

## เป้าหมายรอบนี้

ปิดช่องว่างจาก “รายงานนัดหนึ่งมีข้อมูลแล้ว แต่เชื่อมนักเตะได้แค่ 8 ราย” ไปสู่ข้อมูลพร้อมนำเข้าครบ 45 ราย โดยไม่รื้อ UI และไม่แตะ production

## สิ่งที่ทำสำเร็จ

1. เพิ่ม transaction writer สำหรับเติมประวัตินักเตะให้รายงานเดิม ไม่สร้าง revision ปลอม ไม่ลบประวัติเดิม และรันซ้ำไม่เพิ่มซ้ำ
2. เพิ่มการตรวจหลัง COMMIT ที่ไม่ทราบผล โดยตรวจ payload นักเตะจริง ไม่สรุปจากการมีรายงานอยู่ก่อนแล้ว
3. ทดสอบกับ validation จริง: INSERT, rollback, ข้อผิดพลาดกลางงาน, lock timeout, รันซ้ำ และตรวจข้อมูลจากอีก connection
4. เปิดเว็บไทยลีก เลือกลีกสอง แล้วเก็บ Starting List ภาษาไทยของพัทยา–แพร่ นัด 35 ตรวจภาพ PDF ทั้งสองหน้าเทียบฉบับอังกฤษ
5. ยืนยันเอกสารสองภาษาและรายชื่อทีมตรงกัน 45/45 ราย พร้อมตรวจชื่อไทย/อังกฤษ/วันเกิดกับฐาน 38 รายที่มีอยู่
6. ตรึง proposal เพิ่มอีก 37 รายใน `data-staging/thai-league-2/2026-27/round4-card-1/reviewed-identity-delta.json` โดยไม่จัดสรรรหัสจริงในฐาน
7. ซ้อมครบจาก proposal → 37 player rows → 74 observations → 74 facts → 37 performances เพิ่มเติม แล้ว rollback ทั้งหมด

## บันทึกจริงกับผลซ้อมต้องแยกกัน

| รายการ | บันทึกอยู่จริงหลังจบรอบ | ภายใน transaction ทดสอบ |
|---|---:|---:|
| Canonical players | 38 | 75 |
| ประวัตินักเตะในนัดนำร่อง | 8 | 45 |
| รายงานนำร่องที่เผยแพร่ | 1 | 1 — ไม่สร้างรายงานซ้ำ |

ตรวจว่าข้อมูลนักเตะเดิมและประวัติ 8 รายเดิมไม่เปลี่ยน รายการใหม่มี selection ไม่ซ้ำครบ 45 ตัวจริง 22 และประตูรวม 3 ตามรายงาน ทุกการซ้อมคืนฐานเดิมด้วย rollback ยังไม่มีการ commit อีก 37 ราย

วันเกิดซ้ำหนึ่งคู่ (พัทยา #1 และแพร่ #5) ตรวจว่าเป็นคนละชื่อในสองภาษาและอยู่คนละทีม ไม่ใช้วันเกิดเป็น unique key ของคน

## ผล QC

- Serial regression รอบรวมล่าสุด: **271/271 ผ่าน**
- รอบปิดท้ายหลัง lint จบด้วย exit 0 และ 271/271 เช่นกัน แต่ช่วงรอคืนผลมีเวลารายงานผิดปกติยาวมาก ไม่ใช้ระยะเวลารอบนี้เป็น benchmark หรืออ้างว่าเป็นเวลาพัฒนาทั้งหมด
- หลังเก็บ lint: focused rerun **24/24 ผ่าน**, ESLint ไฟล์ที่เกี่ยวข้องไม่มี error/warning
- `vinext build` ผ่าน; ไม่มีการ deploy และไม่มีการแก้ UI
- Live writer integration ผ่าน รวม lock timeout จริงและ rollback หลัง injected failure
- Full 37-person identity-to-performance rehearsal ผ่านจาก manifest ที่ตรึงแล้ว
- อ่านกลับผ่านช่องทางฐานข้อมูลแยก: players 38, canonical matches 17, revisions 1, published reports 1, performances 8, source จาก rehearsal คงเหลือ 0
- สองตาราง public match ยังเปิด RLS, anon ไม่มี SELECT และ authenticated ไม่มี INSERT/UPDATE

ผลนี้ไม่ครอบคลุมการ commit 37 รายจริง, การตัด network ระหว่าง COMMIT จริง, UI ประวัติทั้ง 45 ราย หรือ scheduler ทุกลีก — งานเหล่านั้นยังอยู่ในลำดับถัดไป

## งานถัดไปที่เลือกไว้แล้ว

**PIPE-03B: publish manifest 37 รายแบบรันซ้ำได้และตรวจผลได้**

- ทำเส้นทาง commit/reconcile สำหรับ manifest เดียวนี้ โดยตรวจ inventory ล่าสุดและเอกสารก่อน transaction
- หากรันซ้ำ ต้องตรวจว่าทุกรายและหลักฐานตรงกับ manifest ไม่เพียงพบ source record แล้วถือว่าสำเร็จ
- หากพบข้อมูลเพียงบางส่วนหรือขัดแย้ง ให้หยุดแบบมีเหตุผล ห้ามข้ามแถวหรือเขียนทับเอง
- หลังบันทึกสำเร็จและอ่านกลับยืนยัน จึงขยาย roster-to-canonical bridge จาก 8 เป็น 45 และ QC Profile ที่มีตัวจริง/สำรองใช้งาน/สำรองไม่ได้ลง
- จากนั้นจัดการ canonical club/fixture crosswalk และอัปเดตหลังจบนัด ยังไม่เปิด scheduler ก่อนจบวงจรนี้

## วิธีตรวจซ้ำสำหรับผู้พัฒนา

ใช้ไฟล์ environment ที่ ignore แล้วและไม่พิมพ์ค่ารหัสผ่าน:

```powershell
node --test --test-concurrency=1 tests/*.test.mjs
node --env-file=.env.pipe03.local -e "import('./validation/pipe03-writer-integration.mjs').catch(e=>{console.error('INTEGRATION_FAILED',e.code||e.name);process.exitCode=1})"
node --env-file=.env.pipe03.local -e "import('./validation/pipe03-bilingual-identity-rehearsal.mjs').catch(e=>{console.error('REHEARSAL_FAILED',e.code||e.name);process.exitCode=1})"
```

สองคำสั่งฐานข้อมูลจำกัด validation และไม่ commit ข้อมูลทดสอบ ห้ามนำ SQL import 8 รายเก่ามารันซ้ำ เพราะ guard ตั้งใจอ้างฐานเดิมก่อนนำเข้าครั้งแรก

รายละเอียดหลักฐานและข้อจำกัด: [Identity checkpoint](../../PIPE03_IDENTITY_IMPORT.md), [Writer rehearsal](PIPE_03_POST_MATCH_REHEARSAL.md), [แผนหลัก](../../PROJECT_PM_ROADMAP.md)
