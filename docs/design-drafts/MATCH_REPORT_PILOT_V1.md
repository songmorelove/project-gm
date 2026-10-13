# MATCH-01 · Match Report — draft v1

สถานะ: PILOT IMPLEMENTED / BROWSER EMULATION QC PASS · 26 September 2026

ผู้ใช้อนุมัติให้ทำต่อแล้ว: เพิ่ม structured report.json, application lookup และ UI Overview/Lineups/Events ใน MatchDetail ร่วมของ Match Day และ Competitions ยังไม่ import ฐานข้อมูล

## Implementation QC

### Browser follow-up

Latest follow-up: Competitions popup checked at 1180×820 and 820×1180. Popup stays inside viewport (landscape right 1159/bottom 801; portrait right 805/bottom 1166). Document equals viewport in both orientations. Lineups End scrolls only the inner list (601.6px, page scrollY 0). Switching to Events resets scrollTop to 0 and shows 18 events. Closing restores Matchweek 4 with no report left mounted. Original viewport restored. This is browser emulation, not physical iPad touch/pinch certification; portrait text remains smaller under the shared desktop scaling design. Earlier pending notes below are historical and superseded for these checks.

- Competitions desktop 1280×720: เปิดนัดนำร่องจาก Matchweek 4 ได้ ตรวจ Lineups 11/12/11/10; ขยาย popup เฉพาะ actual report จาก 390 เป็น 720px เพื่ออ่านชื่อสองทีม
- ปิดด้วย summary แล้วกลับตาราง Matchweek 4 เดิม; เปิด Uttaradit 4–3 Chanthaburi แล้วแสดงข้อมูลนัดนั้น ไม่มีรายชื่อนำร่องปะปน
- document ขณะเปิดรายงาน 1280×720 เท่ากับ viewport ไม่มี page overflow; automated data tests รันซ้ำผ่าน 2 ชุด
- การขยาย popup รอบนี้ยังไม่ได้ตรวจซ้ำบน iPad; ไม่ใช่การรับรองทุกอุปกรณ์หรือรายงานครบทุกนัด

- Fixtures & reports: iPad emulation 1180×820 และ 820×1180 หลัง layout นิ่ง ใช้พื้นที่ตาม viewport; portrait document 820×1180 ไม่มี page overflow
- Landscape: กด End ใน Lineups เลื่อนได้ถึงสำรอง (scrollTop 684.5) ขณะที่ page scrollY = 0
- เปลี่ยน Lineups → Events: scrollTop = 0 และมีเหตุการณ์ 18 รายการ
- รอบก่อนที่ดูพื้นที่ไม่เต็มเป็นภาพระหว่าง resize; รอบนี้ไม่ต้องเพิ่ม CSS แก้การย่อ
- Portrait ยังมีตัวอักษรเล็กจากการย่อ desktop layout; ยังไม่ได้ทดสอบ touch/pinch บน iPad จริง
- ผลนี้ครอบคลุม Fixtures & reports เท่านั้น ยังต้องตรวจการเปิดรายงานจาก Competitions และการกลับรายการก่อนปิด MATCH-01

- Automated tests 2 ผ่าน: XI/bench ไม่ซ้ำ, event อ้างผู้เล่นที่อยู่ในสนาม, substitution ถูกต้อง และประตูตรง fixture
- รายงานผูกกับฤดูกาล วันที่ ทีมเหย้า/เยือน และผลตรงกันเท่านั้น; เกมอื่นคง fallback เดิม
- Browser QC ยังไม่ผ่าน: แท็บทดสอบขึ้น Sign in required ต้องเข้าใช้งานก่อนตรวจจริง
- TypeScript ทั้งโปรเจกต์ยังติด cloudflare:workers, Fetcher และ D1Database ใน db/index.ts และ worker/index.ts; ไม่พบ diagnostic ในไฟล์ใหม่ แต่ไม่ถือว่า typecheck ทั้งโปรเจกต์ผ่าน
- ยังไม่ได้ยืนยัน desktop/iPad, ปุ่ม และการเลื่อนใน browser ห้ามระบุว่า UI QC PASS

## นัดนำร่อง

Khon Kaen United **2–0** Police Tero FC · 19 September 2026 · 18:00

Khonkaen Stadium · Matchweek 4 · หมายเลขนัดในเอกสาร 29

ผู้ชม 5,057 คน · ผู้ตัดสิน NATIPONG AIEMSO

ตรวจ Starting List และ Match Report ภาษาอังกฤษครบทั้ง 4 หน้าแล้ว ผลตรงกับ matches-normalized.json ที่มีอยู่

## หน้าตาที่เสนอ

ใช้พื้นที่เดิมของ Match Day ไม่เพิ่มเมนูหลัก ไม่เพิ่มแถบ source และไม่รื้อ Squad/Profile

```text
← Match Day                          19 Sep 2026 · 18:00

 [crest] Khon Kaen United       2 — 0       Police Tero FC [crest]
                       Khonkaen Stadium

 Overview                 Lineups                 Events
 ─────────────────────────────────────────────────────────────
 32′ Rosalvo · 76′ Veeraphong    |    Match details
                               |    Attendance 5,057
 Timeline preview              |    Referee Natipong Aiemso
```

- Scoreboard กระชับ: ทีม โลโก้ ผล วันเวลา สนาม ไม่ใช้คำโปรยตกแต่งหลายบรรทัด
- Overview: ผู้ทำประตู เหตุการณ์สำคัญ และรายละเอียดนัด ไม่วางกราฟว่าง
- Lineups: ตารางสองฝั่ง ตัวจริงก่อน ตามด้วยสำรอง หมายเลข ชื่อ ตำแหน่ง C/GK และเหตุการณ์ของคนนั้น
- Events: เรียงเวลา พร้อมฝั่งทีมและข้อความ ไม่พึ่งสีหรือไอคอนอย่างเดียว; นาทีเท่ากันไม่อ้างลำดับวินาทีที่ไม่มี
- ยังไม่แสดงแท็บ Statistics เพราะเอกสารที่ตรวจไม่มี possession/shots/xG/ratings
- ไม่วาด formation จากจำนวน DF/MF/FW เพราะเอกสารไม่ได้ระบุแผน
- รายชื่อยาวต้องอ่านได้ครบในรายละเอียด ห้ามตัดชื่อแล้วไม่มีทางเปิดอ่าน

## ข้อมูลสำคัญที่ทำให้ต้องออกแบบต่างจากแผนโค้ช

| รายการ | Khon Kaen | Police Tero |
|---|---:|---:|
| ตัวจริง | 11 | 11 |
| สำรองตาม Starting List | 12 | 10 |
| การเปลี่ยนตัว | 5 | 5 |
| ประตู | 2 | 0 |
| ใบเหลืองที่ปรากฏ | 3 | 3 |

ห้ามบังคับสำรอง 9 คนตาม Line Up ของโค้ช และห้ามใช้ planned XI แทนรายชื่อแข่งจริง

## เหตุการณ์ที่ตรวจจาก PDF

| นาที | ทีม | เหตุการณ์ |
|---|---|---|
| 31 | Police Tero | ใบเหลือง #23 THANACHAI NATHANAKOOL |
| 32 | Khon Kaen | ประตู #10 ROSALVO CANDIDO ROSA JUNIOR |
| 46 | Khon Kaen | #17 WEERAWAT JIRAPUKSIRI เข้า / #54 PHALITCHOK CHITSOMPONG ออก |
| 46 | Khon Kaen | #7 VEERAPHONG AON-PEAN เข้า / #99 JETSADA BATCHARI ออก |
| 46 | Police Tero | #11 KEI SANO เข้า / #66 JIRATTIKARN VAPILAI ออก |
| 46 | Police Tero | #5 KITPHOM BUNSAN เข้า / #17 THANAKORN SINGKHOKKRUAD ออก |
| 61 | Police Tero | ใบเหลือง #13 HEMMARAS PHUMMARIN |
| 62 | Police Tero | #30 ISSAMA-AIN YAPRAJAN เข้า / #13 HEMMARAS PHUMMARIN ออก |
| 68 | Khon Kaen | ใบเหลือง #21 PONGSAPARK TANGSAP |
| 69 | Police Tero | #70 WONGSAKORN SAENRUECHA เข้า / #19 SIRAWAT KAEWMANEEWAN ออก |
| 75 | Khon Kaen | #4 RONNAYOD MINGMITWAN เข้า / #21 PONGSAPARK TANGSAP ออก |
| 75 | Khon Kaen | #91 SETTAWUT WONGSAI เข้า / #10 ROSALVO CANDIDO ROSA JUNIOR ออก |
| 76 | Khon Kaen | ประตู #7 VEERAPHONG AON-PEAN |
| 78 | Khon Kaen | ใบเหลือง #4 RONNAYOD MINGMITWAN |
| 79 | Police Tero | ใบเหลือง #5 KITPHOM BUNSAN |
| 79 | Police Tero | #77 PAVARIT BOONMALERT เข้า / #9 PEDRO HENRIQUE CORTES OLIVEIRA GOIS ออก |
| 81 | Khon Kaen | #92 CHITSANUPHONG CHOTI เข้า / #70 ALLAN NORBERT JEAN-CLAUDE CARNEVA ออก |
| 83 | Khon Kaen | ใบเหลือง #17 WEERAWAT JIRAPUKSIRI |

## Data contract ก่อนพัฒนา

1. ใช้ match identity รวม league/season/date/home/away; เลข 29 อย่างเดียวไม่ใช่ global ID
2. เก็บรายชื่อเป็น match-local พร้อมชื่อดิบและหมายเลขจากเอกสาร ไม่เขียนทับ Squad ปัจจุบัน
3. Mapping นักเตะกับ profile ต้องยืนยัน ไม่จับคู่จากหมายเลขเสื้ออย่างเดียว
4. เก็บ starters/substitutes แยกกัน จำนวนสำรองแปรผันได้
5. เก็บ goal/card/substitution พร้อมทีม นาที และผู้เล่น; การเปลี่ยนตัวมี in/out
6. ค่า formation, assists, possession, shots, xG, ratings ที่ไม่พบให้เป็น null ไม่ใช่ 0
7. ตาราง Competition Statistic ใน Starting List เป็นยอดสะสม ไม่ใช่สถิติของนัดนี้ ห้ามนำมาแสดงเป็น match stats
8. ที่มาและเอกสารเก็บเบื้องหลัง ไม่คืนป้าย source ลงหน้าโค้ช

## หน้าจอและ QC ที่ต้องผ่านก่อนส่งมอบ UI

- Desktop 1440×900, 1024×768; iPad landscape 1180×820 และ portrait 820×1180
- Layout เดียวกัน ปรับ fit ตามพื้นที่; ไม่มี body scroll ส่วนรายการเลื่อนในกรอบของตัวเอง
- Header/แท็บคงอยู่เมื่อเลื่อนรายชื่อ; ชื่อยาว ปุ่ม และ keyboard focus ไม่ถูกตัด
- เปิดจาก Match Day และ Competitions ได้แมตช์เดียวกัน; Back กลับรายการและสถานะเดิม
- XI 11/11, bench 12/10; ไม่มีผู้เล่นซ้ำภายในทีม
- ประตูรวมตรง 2–0; ทุกเหตุการณ์อ้างผู้เล่นในรายชื่อทีมนั้น
- ตรวจ substitution ว่าคนออกอยู่ในสนาม คนเข้าอยู่สำรอง และเหตุการณ์หลังเปลี่ยนตัวสอดคล้อง
- นัดที่ไม่มีรายงานยังเปิด score summary ได้ ไม่ยืมรายชื่อจากนัดอื่น
- ไม่มีการเปลี่ยนแผนโค้ชหรือข้อมูล Squad จากการเปิดรายงาน

## ขั้นถัดไป

หลังรับร่าง: สร้าง structured pilot + validation → เชื่อม application view model → พัฒนา 3 แท็บ → browser QC → ขยายการเก็บรายงานนัดอื่นเป็นชุด

ยังไม่ประกาศว่ารายงานครบทุกนัด: รอบนี้ตรวจเพียงหนึ่งนัดและยังไม่ได้ทดสอบ UI ใหม่

## เอกสารอ้างอิงสำหรับงานพัฒนา

- [Starting List ต้นฉบับ](../../data-staging/thai-league-2/2026-27/match-29/starting-list-en.pdf)
- [Match Report ต้นฉบับ](../../data-staging/thai-league-2/2026-27/match-29/match-report-en.pdf)
- จุดเข้าถึง: https://thaileague.co.th/results/224 → season 2026/2027 → BYD SEAL 5 LEAGUE II 2026/27 → Khon Kaen United / Police Tero FC → EN
- Downloaded 26 September 2026; URLs เป็นไฟล์ชั่วคราว จึงเก็บ PDF ต้นฉบับไว้ใน staging
- Starting List URL: https://competition.tl.prod.c0d1um.io/media/tmp/2-b003cd88-8089-45ae-b9dc-c4aaa88f9879.pdf
- Match Report URL: https://competition.tl.prod.c0d1um.io/media/tmp/92e76683-8bc8-4911-9511-71d4106ac088.pdf
