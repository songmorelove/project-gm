# TEAM-02 · Team Overview

วันที่: 25 กันยายน 2026  
สถานะ: IMPLEMENTED — browser flow ผ่าน; mobile readability และ fallback failure simulation ยังเปิดอยู่  
ขอบเขต: รายละเอียดทีมใน Competitions ไม่เพิ่ม sidebar หรือโมดูลใหม่

## ภาพรวมที่เสนอ

เปิดทีมแล้วตอบได้ทันทีว่า “อันดับเท่าไร ฟอร์มเป็นอย่างไร นัดต่อไปเจอใคร”
ใช้หน้าเต็มพื้นที่ทำงาน ไม่ใช้ modal เล็กซ้อนตาราง และไม่เปลี่ยนสโมสรที่ผู้ใช้กำลังบริหาร

ภาพร่างโครงสร้าง (ไม่ใช่ screenshot ของระบบที่พัฒนาแล้ว):

```text
┌─────────────────────────────────────────────────────────────────────┐
│ ← Competitions    [โลโก้] Khon Kaen United          [เลือกทีม ▾]      │
│                           Thai League 2 · 2026/27                   │
├─────────────────────────────────────────────────────────────────────┤
│ Overview       Fixtures & results                                   │
├──────────────────────────────────────────┬──────────────────────────┤
│ อันดับ       คะแนน       แข่ง            │ NEXT MATCH               │
│   1 / 18        9           4            │ PT SATUN FC              │
│ ชนะ 3 · เสมอ 0 · แพ้ 1                   │       vs Khon Kaen United│
│ ได้ 7 · เสีย 3 · ผลต่าง +4                │ 11 Oct · 18:00 · Away   │
│                                          │ Satun Stadium            │
│ RECENT RESULTS                           │ [View fixture →]         │
│ 19 Sep   Police Tero FC       H   2–0 W   ├──────────────────────────┤
│ 15 Sep   Chiangmai United     A   1–3 L   │ UPCOMING                 │
│ 12 Sep   MAHASARAKHAM CC FC   H   3–0 W   │ 15 Oct · Chainat · Home  │
│ 05 Sep   CHANTHABURI FC       A   1–0 W   │ 18 Oct · Pattaya · Away  │
└──────────────────────────────────────────┴──────────────────────────┘
```

ตัวเลขตัวอย่างมาจากไฟล์ลีกที่เก็บไว้เมื่อ 25 ก.ย. 2026 ไม่ใช่ live data
คะแนนใน Recent results อ่านจากมุมมองทีมที่เปิด ส่วนหน้ารายงานใช้เจ้าบ้าน–ทีมเยือนตามปกติ
ชื่อเต็มคู่แข่งใช้ข้อมูลจริง ไม่ใช้ชื่อย่อใน wireframe เป็นชื่อหลักของระบบ

## รูปลักษณ์

- ใช้พื้นหลังอ่อน ตัวอักษร navy และ burgundy สำหรับสถานะ active ตามหน้าเดิม
- หัวเรื่องเดียว: ชื่อทีม; โลโก้ 48–56 px แบบ contain ไม่ตัดขอบ
- สถิติเป็นแถบเดียว ไม่แตกเป็นกล่องจำนวนมาก; ตัวเลขเด่นแต่ไม่แย่งชื่อทีม
- เนื้อหาแบ่งประมาณ 2:1; ตารางผลด้านซ้าย นัดถัดไปด้านขวา
- ผลชนะ/เสมอ/แพ้มี W/D/L กำกับ ไม่สื่อด้วยสีเพียงอย่างเดียว
- ไม่แสดงปุ่มแก้ทีมคู่แข่ง, source banner, audit footer, zoom toolbar หรือคำโฆษณา
- ยังไม่แสดงแท็บ Squad ว่าง: เพิ่มเมื่อ TEAM-03 มีข้อมูลจริง ไม่ทำปุ่มที่กดแล้วไม่มีประโยชน์

## การใช้งาน

1. กดชื่อหรือโลโก้ใน Competitions → เปิด Overview ของทีมนั้น
2. Back → คืนตารางพร้อมลำดับ sort, matchweek, ทีมที่เลือก และตำแหน่ง scroll เดิม
3. เลือกทีมจาก dropdown → เปลี่ยนข้อมูลทุกส่วนพร้อมกัน ไม่ค้างโลโก้หรือผลทีมเก่า
4. Fixtures & results → ตาราง 34 นัดของทีม พร้อม All / Results / Upcoming
5. กดแมตช์ → เปิดรายละเอียดแมตช์เดิมภายในบริบททีม; Back กลับทีม ไม่ทิ้งผู้ใช้กลับหน้าเริ่มต้น
6. รองรับ browser Back/Forward และ reload URL ของทีม; ชื่อทีมไม่ถูกใช้เป็น canonical ID
7. เปิดทีมที่ไม่รู้จัก → “Team not found” พร้อม Back ไม่มีการเลือกทีมอื่นเงียบ ๆ

## หน้าจอและการเลื่อน

- คงโครงสร้างเดียวบน desktop / iPad / mobile ตามแนวทางเจ้าของโปรเจค
- Header และแท็บอยู่กับที่; เลื่อนเฉพาะรายการผลหรือโปรแกรม ไม่เลื่อนทั้งหน้า
- ใช้พื้นที่จริงหลังหัก sidebar/header; ห้ามนำ zoom ที่คำนวณแล้วไปย่อซ้ำอีกชั้น
- ทดสอบ 1440×900, 1024×768, 1180×820, 820×1180 และ 390×844
- Portrait ขนาดเล็กมีข้อแลกเปลี่ยนเรื่องตัวหนังสือ: ไม่อ้างว่าการย่อ desktop ทำให้อ่านสบายทุกขนาด
- หากอ่านชื่อหรือกดปุ่มไม่ได้ในขนาดเล็ก ให้รายงานพร้อมภาพก่อนเปลี่ยน layout ที่ตกลงกันไว้
- ใช้ keyboard เข้าถึงปุ่ม/ตารางได้ มี focus ชัด และไม่เกิด keyboard trap

## ข้อมูลที่พร้อมและข้อควรระวัง

| ส่วน | พร้อมใช้ | วิธีแสดง |
|---|---|---|
| ชื่อ/โลโก้ | 18 ทีม | ใช้ ClubCrest และ mapping เดิม |
| อันดับและสถิติลีก | standings | แสดงตามทีม/ฤดูกาลที่เลือก |
| ผลและโปรแกรม | 306 นัดรวมลีก | filter home/away; ทีมละ 34 นัดในชุดปัจจุบัน |
| ฟอร์ม | มีผลรายนัดและ formAsDisplayed | สร้าง recent results ตามวันที่ชัดเจน ไม่เดาทิศทางสตริงฟอร์ม |
| สนาม | ระดับแมตช์ | แสดงในคู่แข่ง ไม่สรุปว่าเป็นสนามประจำสโมสร |
| เวลา | kickoffAsDisplayed | ไม่แปลง timezone ที่ยังไม่ได้ยืนยัน |
| รายชื่อนักเตะ/ผู้จัดการ/แผนประจำ | ยังไม่ครบ | ไม่เติมหรือคาดเดาในรอบนี้ |

“Next match” ในชุดอ้างอิงเลือก listed fixture ถัดจาก observedOn ไม่อ้างว่า live;
หากชุดข้อมูลเก่าและไม่มีนัดอนาคตที่ยืนยันได้ ใช้ “No upcoming fixture available” ไม่แปลงนัดเก่าเป็นผล 0–0

## แผนพัฒนาหลังอนุมัติ

1. เพิ่ม read-only team view model: identity scoped ตามลีก/ฤดูกาล, standings, results, upcoming
2. ทำ route/state สำหรับทีมภายใต้ Competitions โดยเก็บบริบทหน้าตาราง
3. ทำ TeamOverview + Fixtures tab ใช้ component โลโก้และ match detail ร่วม
4. เพิ่ม unit tests ก่อน QC browser; ไม่มี database migration ใน TEAM-02
5. เก็บภาพ QC desktop/iPad พร้อมบันทึกข้อบกพร่อง ก่อนปิด ticket

ห้ามใช้ assetKey เป็นการยืนยัน canonical identity; MAHASARAKHAM CC FC ยังไม่ merge กับชื่อเก่า
ไม่แตะ Squad/Profile/Tactics ที่ผ่านแล้ว และไม่ deploy production

## เกณฑ์ผ่าน

- [ ] เปิดถูกทีมครบ 18/18; โลโก้และตัวเลขตรง standings
- [ ] ทีมละ 34 fixtures ในชุดปัจจุบัน; ผลรวม W/D/L/GF/GA ตรงข้อมูล
- [ ] ผลย้อนหลังเรียงล่าสุดก่อน; นัดถัดไปเรียงเวลาไปข้างหน้า; null score ไม่เป็นศูนย์
- [ ] กดรายการแมตช์แล้วเปิดถูกคู่ ถูกวันที่
- [ ] Back / Forward / reload และ unknown team ทำงานถูกต้อง
- [ ] เปลี่ยนทีมแล้วไม่เหลือข้อมูลของทีมก่อนหน้า
- [ ] ไม่มี body overflow; scroll อยู่ในรายการ; ชื่อไม่ทับคะแนน
- [ ] keyboard และ image fallback ใช้ได้
- [ ] Tests / TypeScript / build ผ่าน และมีหลักฐาน QC

## จุดตรวจแบบ

ข้อเสนอหลัก: **หน้าเต็ม + 2 แท็บ (Overview / Fixtures & results)** และยังไม่ใส่ Squad จนมีข้อมูล
เจ้าของโปรเจคอนุมัติแบบแล้ว และเริ่มพัฒนา TEAM-02 ตามแบบนี้

## บันทึกการพัฒนา

- เพิ่ม read-only model ใน application/team-overview.ts; ไม่แก้ข้อมูลหรือ canonical identity
- เพิ่มหน้า app/team-overview.tsx และ CSS แยก; เปิดจากชื่อ/โลโก้ในตาราง
- URL ใช้ query team ภายใต้ #competitions; browser Back/Forward อ่าน query กลับมา
- เก็บตารางเดิม mounted เพื่อรักษา sort/matchweek และ scroll; ต้องยืนยัน scroll/focus ใน browser
- Overview และ Fixtures & results พร้อมตัวกรอง; เปิดรายละเอียดแมตช์และกลับภายในทีม
- เปลี่ยนทีม reset local state ป้องกันข้อมูลทีมเก่าค้าง
- Tests 8 ผ่าน รวมโมเดลทุกทีม/สถิติ/การกลับคะแนนทีมเยือน/null score; TypeScript และ Next production build ผ่าน (ไม่ได้ deploy)
- Browser QC หลัง login: เปิดจาก Competitions, สลับ dropdown ครบ 18 ทีม ชื่อ/โลโก้และผล 4 นัดเปลี่ยนถูกทีม
- Fixtures: All 34 / Results 4 / Upcoming 30; เปิด Khon Kaen–Police Tero ได้ผล 2–0 วันที่ 19 ก.ย.; กลับมารายการได้
- Reload คงทีม Kasetsart; Back/Forward กลับทีมและตารางถูกต้อง; sort=goals, matchweek=6 และ scroll 243.90px ยังอยู่หลัง Back
- Unknown team แสดง Team not found และกลับตารางได้; keyboard Tab ไป Fixtures & results ได้; console ไม่พบ error
- ตรวจภาพ desktop 1440×900, iPad 1180×820 และ 820×1180; ตรวจขนาด 1024×768 และ 390×844 ด้วย ไม่เกิด body overflow หลัง layout ปรับเสร็จ
- รายการ fixtures เลื่อนภายใน; ภาพที่ตรวจไม่มีภาพเสีย
- ข้อจำกัด: mobile 390px ย่อ desktop แล้วตัวหนังสือเล็กเกินอ่านสบาย ยังไม่ถือว่าผ่าน mobile usability; ไม่เปลี่ยน layout โดยพลการ
- ยังไม่ได้จำลองภาพโหลดล้มเหลวหรือทดสอบ keyboard ทุกเส้นทาง; ไม่อ้างว่า full accessibility audit ผ่าน
- ไม่ deploy; เปิดหน้า Khon Kaen United ไว้ให้เจ้าของโปรเจคตรวจ

### รอบเก็บงานเพิ่มเติม

- เพิ่มการคืน scroll และ keyboard focus ไปยังแถวเดิมเมื่อปิด match detail
- เมื่อกลับ Competitions ให้ focus ทีมที่เลือกเดิมโดยไม่เลื่อนตาราง
- Route listener รองรับ hashchange เพิ่มเติม และส่ง URL เป็น string
- เพิ่ม component error-handler tests: ภาพเสียเปลี่ยนเป็นตัวย่อ, เปลี่ยนทีมโหลดภาพใหม่, ทีมไม่รู้จักไม่ส่ง image request; ไม่แก้ไฟล์โลโก้จริง
- Tests รวม 10 ผ่าน และ TypeScript ผ่าน
- ตรวจ DOM: viewport เป็น width=device-width, initial-scale=1; ancestor ของ Team Overview ใช้ touch-action:auto ไม่ปิด pinch zoom
- ยังไม่ได้ทดสอบ pinch gesture บนอุปกรณ์จริง และไม่ถือว่า mobile readability ผ่าน
- หลังผู้ใช้ login: ยืนยัน scroll/focus ผ่านใน browser แล้ว — เปิดแถว 21 (Khon Kaen United vs PT SATUN FC, 30 Jan 2027), กลับรายการโฟกัสคืนแถว index 20
- ทดสอบ Enter เปิดและกลับ: scroll ก่อน/หลังเท่ากัน 1194.18212890625px; ข้อความแถวที่โฟกัสตรงกัน
- กลับ Competitions: focus คืน Khon Kaen United และ URL กลับ /#competitions ไม่มี query ทีมทดสอบค้าง
- Desktop/iPad workflow พร้อมให้ผู้ใช้ review; mobile readability/pinch บนเครื่องจริงยังเป็นข้อจำกัดแยก ไม่อ้างว่าผ่านทุกอุปกรณ์
