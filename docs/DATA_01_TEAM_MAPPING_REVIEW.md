# DATA-01 · Team identity preflight

วันที่ 25 กันยายน 2026 — LOCAL REVIEW; ยังไม่ import หรืออ่าน live database

## ผลตรวจ

ตรวจ snapshot 18 ทีมเทียบ English labels ใน scripts/generate-eng008-seed.mjs และ participation review ENG-013:

- 15 ทีม: ชื่อตรงหรือแตกต่างเฉพาะตัวพิมพ์ พร้อม candidate ID จาก mapping เดิม
- 2 ทีม: ต้องตรวจ spelling bridge ก่อนนำเข้าจริง
  - Nakhonpathom United ↔ Nakhon Pathom United → candidate CLB_ENG008_013
  - Nakhonratchasima Mazda FC ↔ Nakhon Ratchasima Mazda FC → candidate CLB_ENG008_005
- 1 ทีม: MAHASARAKHAM CC FC คง candidateClubId=null; ไม่ merge กับ CLB_ENG008_014 (SBT)

ทั้งหมดเป็น candidate สำหรับ snapshot ปัจจุบัน ไม่อ้างว่า 17 mappings ได้รับอนุมัติ import ใหม่แล้ว
ชื่อที่คล้ายกัน/โลโก้ไม่ใช่หลักฐาน canonical identity โดยลำพัง

## ไฟล์ส่งมอบ

- data-staging/thai-league-2/2026-27/club-mapping-preview.json
- tests/club-mapping-preview.test.mjs — 3 tests ผ่าน

Preview ครบ 18 ชื่อ, เชื่อม observation เดิมหนึ่งต่อหนึ่ง, candidate IDs ไม่ซ้ำ
มีสถานะแยก spelling_review / unresolved ชัดเจน ไม่ส่งไฟล์นี้ให้ UI หรือใช้แทน canonical records

## งานถัดไปที่ทำได้

เริ่มเตรียมข้อมูลนักเตะ **Khon Kaen United หนึ่งทีมเป็น pilot** ก่อนขยายลีก:

1. เปิดหน้าทีมจากเว็บไทยลีกทางการ ตรวจฤดูกาลและชื่อทีม
2. ตรวจว่ามี roster ปัจจุบันจริงหรือเป็นเฉพาะรายชื่อนัดใดนัดหนึ่ง
3. เก็บเฉพาะฟิลด์ที่มี: ชื่อ หมายเลข ตำแหน่ง สัญชาติ และ profile/source ID ถ้ามี
4. รายงาน coverage และรายการที่ไม่ทราบ; ไม่แทน null ด้วยข้อมูลเดา
5. ร่างแท็บ Squad ใน Team Overview ให้ตรวจตามกระบวนการ draft-before-dev

ยังไม่ถือว่ารวบรวมนักเตะแล้ว และไม่กล่าวว่า database พร้อมครบลีก

## ก่อน import ฐานข้อมูล

- อ่านสถานะจริงแบบ read-only และเปรียบเทียบกับ reviewed migrations; เอกสาร seed ไม่ใช่หลักฐาน live DB
- ตรวจสอง spelling variants ด้วยหลักฐานทางการ ไม่ใช้ fuzzy auto-merge
- ยืนยัน edition/season IDs และ match identity กับข้อมูลเดิมก่อนผูก 306 นัด
- ทำ preview ยอด insert/update/unchanged/conflicts และแผน rollback แล้วจึงขออนุมัติรอบเขียน
- ข้อ unresolved ของมหาสารคามไม่ขวางการเตรียมข้อมูลทีมอื่น แต่ห้ามสร้าง Club ซ้ำ

## สิ่งที่ไม่ได้เปลี่ยน

ไม่มี schema/API/auth/RLS change, ไม่มี provider write, ไม่ deploy และไม่ปรับ UI
ใช้แนวทาง Supabase แยกการตรวจออกจากการเขียนข้อมูล; ไม่เรียก SDK หรือ SQL ในรอบนี้
