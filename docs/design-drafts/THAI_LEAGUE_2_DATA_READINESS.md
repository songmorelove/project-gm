# Thai League 2 — Data Readiness

วันที่: 25 กันยายน 2026  
สถานะล่าสุด: **OFFICIAL DATA COLLECTED — ทีม 18 / ผลแข่ง 36 / โปรแกรมอนาคต 270; QC ผ่าน; ยังไม่ import**

ผู้ใช้เปลี่ยนแหล่งเป็นเว็บไทยลีกทางการแล้ว อ่านผลล่าสุดและรายการไฟล์ใน [THAI_LEAGUE_OFFICIAL_COLLECTION.md](THAI_LEAGUE_OFFICIAL_COLLECTION.md) ส่วนเนื้อหาสำรวจ Sofascore/ผู้ให้บริการด้านล่างเก็บไว้เป็นประวัติ ไม่ใช่สถานะปัจจุบันของการเก็บข้อมูล

## คำขอปัจจุบัน

พักงานออกแบบและพัฒนา Matchday เพื่อเตรียมข้อมูลจริงของไทยลีก 2 ทุกทีม รวมโปรแกรม ผลแข่ง และข้อมูลประกอบรายงานก่อน แหล่งล่าสุดที่ผู้ใช้ระบุคือเว็บไทยลีกทางการ (เดิมระบุ Sofascore)

ใช้ฤดูกาล **2026/27 เป็นสมมุติฐานเริ่มต้น** ตาม workspace ปัจจุบัน ไม่รวมทุกฤดูกาลย้อนหลังโดยอัตโนมัติ ผลนัดที่ยังไม่แข่งไม่มีให้ดึง; โปรแกรมอนาคตเก็บได้เฉพาะส่วนที่แหล่งข้อมูลประกาศแล้ว

## สิ่งที่ตรวจพบรอบนี้

1. หน้ารายการ Sofascore: https://www.sofascore.com/football/tournament/thailand/thai-league-2/10511 แสดงฤดูกาล 26/27 และ 18 ทีมในข้อมูลที่ค้นพบ แต่ยังไม่ได้ตรวจสดทุกทีม/ทุกแมตช์ จึงไม่ใช่การรับรอง completeness หรือรายการสำหรับ import
2. เปิด Terms ใน browser ปกติแล้ว: https://www.sofascore.com/terms-and-conditions — ข้อ 2.2 จำกัดการใช้งานส่วนบุคคล; 2.6, 2.8 และ 2.9 มีข้อจำกัดการคัดลอกฐานข้อมูล การ scrape และการนำไปใช้ ต้องตรวจสิทธิ์/ความยินยอมให้ตรงการใช้งาน ไม่ถือว่าการมองเห็นหน้าเว็บเท่ากับได้รับสิทธิ์ดึงฐานข้อมูลทั้งหมด
3. FAQ ของผู้ให้บริการ: https://sofascore.helpscoutdocs.com/article/129-sports-data-api-availability ระบุไม่สามารถแบ่งปัน sports data ผ่าน API endpoints ตามข้อตกลงกับผู้ให้ข้อมูล; widgets ไม่ใช่ feed สำหรับ import ฐานข้อมูล
4. เอกสารเดิม `../ENG014_SOURCE_GATE_A.md` บันทึกความเสี่ยงนี้อยู่แล้ว แยกสิทธิ์ของเจ้าของข้อมูลออกจากคำสั่งของเจ้าของโปรเจกต์ การขอ scrape รอบนี้เป็นความต้องการใหม่ แต่ไม่ใช่หลักฐานสิทธิ์จาก Sofascore
5. `../../scripts/ingestion.mjs` และ migration ENG-018 เป็น bounded identity matching / data-quality workflow ไม่ใช่ bulk canonical updater; migration ระบุไม่มี canonical INSERT/UPDATE และรับชุดละไม่เกิน 100 รายการ ห้ามเรียก run แล้วอ้างว่า results/statistics ถูกนำเข้าแล้ว
6. เอกสาร fixtures เดิมระบุ baseline 17 นัด Police Tero; baseline ผู้เล่นเดิม 30 คน ต้องไม่แทนด้วย roster จากเว็บโดยอนุมานว่าคนที่ไม่ปรากฏย้ายออก

การตรวจข้างต้นเป็นการประเมินความพร้อมทางวิศวกรรม ไม่ใช่ข้อวินิจฉัยทางกฎหมาย รอบนี้ไม่ได้ query database สด จึงไม่รายงานจำนวน rows สดจากฐานข้อมูล

## ขอบเขตข้อมูลเป้าหมาย

| ชั้น | ข้อมูล | ใช้กับหน้า | เกณฑ์พร้อม |
|---|---|---|---|
| A | Competition, season, participants ทุกทีม | Fixtures / Competitions | รหัสต้นทางและ canonical mapping ผ่านตรวจ ไม่มีทีมซ้ำ/ฤดูกาลปน |
| B | โปรแกรม วันเวลา timezone สนาม H/A round สถานะแมตช์ | Fixtures / Calendar | มีแหล่งและเวลาที่ดึง เลื่อนแข่ง/ยกเลิกไม่หายจากประวัติ |
| C | ผลแข่ง HT/FT/ET/PEN ตามที่มี | Fixtures / Report | แยกนัดจบกับยังไม่แข่ง ไม่เติม 0–0 เมื่อไม่มีผล |
| D | ตารางคะแนน P/W/D/L/GF/GA/GD/Pts | Competitions | snapshot วันที่เดียวกัน เก็บข้อปรับคะแนนและกติกาเมื่อมี |
| E | Squad ทุกทีม / Player profiles / memberships | Squad / Opponents / Planner | ชื่อและตัวตนตรวจได้ เก็บ null และช่วงสังกัด ไม่อ้างเป็น registration โดยไม่มีหลักฐาน |
| F | Actual lineup, bench, substitutions, minutes, goals, cards | Match Report Players | ครอบคลุมเป็นรายแมตช์ ไม่แปลง planned XI เป็น actual |
| G | Team/player statistics | Report Overview | แยก metric/provider/season; coverage ไม่เท่ากันต้องแสดงช่องว่าง |
| H | Rating, xG, shot locations | Report Analysis | Optional; ต้องมีแหล่งและสิทธิ์ ไม่สมมุติหรือคำนวณจาก score อย่างเดียว |

รูปภาพนักเตะ โลโก้ และวิดีโอไม่รวมการนำเข้าอัตโนมัติ ต้องตรวจสิทธิ์แยกจากข้อมูลสถิติ

## ลำดับการเตรียมข้อมูล เมื่อเลือกแหล่งที่ใช้ได้แล้ว

1. ตรวจแหล่ง/สิทธิ์/ฤดูกาล/coverage ด้วยตัวอย่างขนาดเล็กก่อน ไม่จ่ายเงินหรือสมัคร trial อัตโนมัติ
2. เก็บ raw snapshot ตามสิทธิ์ พร้อม source URL/provider ID, fetched_at, season, content hash
3. Normalize ไป staging แยกจากข้อมูลที่หน้าเว็บใช้อยู่
4. ทำ crosswalk ทีมและผู้เล่น ตรวจชื่อไทย/อังกฤษ/เปลี่ยนชื่อ; Mahasarakham identity issue เดิมต้องคลี่คลาย ไม่ merge อัตโนมัติ
5. ตรวจซ้ำ ความสัมพันธ์ วันเวลา status และ coverage matrix รายทีม/รายแมตช์
6. แสดง dry-run: insert/update/conflict/unknown และผลกระทบต่อข้อมูล Police Tero เดิม
7. ยืนยันฐานข้อมูลเป้าหมายกับขอบเขต write ก่อนนำเข้า โดยเริ่ม validation ไม่ใช่ production
8. Import แบบ idempotent, มี run ID, rollback เฉพาะ batch และไม่แก้ source history ทิ้ง
9. Query ตรวจ counts/relations และเปิด Fixtures/Report ตรวจค่ากับต้นทางก่อนประกาศพร้อม

**นิยามครบ:** เทียบกับจำนวน records ที่แหล่งฤดูกาลนั้นเผยแพร่จริง พร้อมระบุ missing/unsupported ไม่ใช้สูตรคาดการณ์จำนวนแมตช์แทนหลักฐาน และไม่อ้างว่าสถิติครบเพียงเพราะมีชื่อทีมครบ

## ทางเลือกที่ต้องตัดสินใจ

- **Sofascore:** ผู้ใช้มีข้อตกลง/สิทธิ์สำหรับ extraction และการใช้ใน Project GM หรือไม่? ถ้ามี ให้ตรวจขอบเขตและวิธีเข้าถึงที่ตกลงกันก่อน
- **ผู้ให้บริการข้อมูลที่อนุญาต:** อนุมัติให้ประเมิน Sportmonks หรือ API-Football แบบไม่ซื้อก่อน ต้องพิสูจน์ coverage ไทยลีก 2 ฤดูกาล 2026/27; ไม่รับประกันจากชื่อบริการหรือ marketing page
- **ไฟล์ทางการ:** ใช้ export จากไทยลีก/สมาคม/สโมสรที่มีสิทธิ์ส่งต่อและนำมาใช้ ข้อมูลการแข่งขันกับทะเบียนนักเตะอาจต้องคนละแหล่ง

ยังไม่ได้ติดต่อบุคคลภายนอก เปิดบัญชี สมัคร trial ใช้ API key ซื้อบริการ หรือเปลี่ยนไป scrape เว็บอื่นแทน

## สถานะส่งมอบรอบนี้

- [x] ตรวจแหล่งที่ผู้ใช้ระบุและข้อจำกัดปัจจุบัน
- [x] ตรวจ ingestion implementation ที่มีใน repository
- [x] ระบุข้อมูลที่ต้องมีและเกณฑ์ตรวจรับ
- [ ] ได้รับ source clearance / เลือกแหล่งสำรอง
- [ ] ดึงข้อมูลครบทุกทีม
- [ ] ยืนยัน coverage ผลแข่งและสถิติ
- [ ] Import validation database
- [ ] ตรวจหน้าเว็บด้วยข้อมูลจริงที่นำเข้าใหม่

**ไม่มีข้อมูลฟุตบอลใหม่ถูกนำเข้าฐานข้อมูลในรอบนี้**

## ผลประเมินแหล่งสำรอง — 25 กันยายน 2026

ผู้ใช้อนุมัติให้ตรวจทางเลือกโดยไม่สมัคร/ซื้อแล้ว การประเมินนี้ใช้หน้าเอกสารสาธารณะ ไม่ได้ทดสอบ authenticated payload

| ทางเลือก | หลักฐานที่ตรวจได้ | ยังขาด | ข้อเสนอ |
|---|---|---|---|
| API-Football | มี Thai League 2 ใน coverage catalogue; ระบุ coverage เปลี่ยนตาม season/fixture | coverage flags และข้อมูลจริง 2026/27 โดยเฉพาะ lineup/player stats | ตัวเลือกแรกสำหรับ bounded technical evaluation ไม่ใช่การอนุมัติซื้อหรือประกาศข้อมูลครบ |
| Sportmonks | มี coverage catalogue และวิธีตรวจลีก/feature ผ่าน MySportmonks | ยังยืนยันแถวไทยลีก 2 และ season entitlement ไม่สำเร็จในรอบนี้ | ขอ written coverage/sample ก่อนซื้อ |
| FA Thailand / Thai League | มีช่องทางติดต่อทางการของสมาคม | ยังไม่ได้รับ export หรือข้อตกลงการใช้ | เหมาะขอข้อมูลทะเบียนและผลแข่งที่มีที่มาแน่นอน |

### ราคาและข้อจำกัดที่ตรวจใหม่

- [API-Football pricing](https://www.api-football.com/pricing): Free 100 requests/day ไม่ต้องบัตร แต่จำกัดฤดูกาล; Pro USD19/month 7,500 requests/day. ราคานี้ไม่ใช่ใบเสนอราคาหรือหลักฐานว่า Thai League 2 2026/27 มีข้อมูลทุกฟิลด์
- [API-Football coverage](https://www.api-football.com/coverage): มีชื่อลีกใน catalogue แต่ผล web extraction ไม่แสดงสัญลักษณ์แต่ละช่อง จึงไม่ตีความช่องว่างว่า supported/unsupported. การเปิด browser เจอ security verification; ไม่ข้ามหรือแก้ challenge
- [API-Football terms](https://www.api-football.com/terms): รองรับนำ data ไปสร้างแอป แต่ห้ามขายข้อมูลดิบต่อ และไม่ได้ให้สิทธิ์เผยแพร่การแข่งขันแทนเจ้าของสิทธิ์ ต้องตรวจให้ตรงการใช้งาน Project GM
- [Sportmonks pricing](https://www.sportmonks.com/football-api/plans-pricing/): Starter เริ่ม EUR29/month เลือก 5 ลีก; ไม่ยืนยันว่าเลือกไทยลีก 2 แล้วได้สถิติครบ
- [Sportmonks](https://www.sportmonks.com/): Free tier ที่ประกาศมี Danish Superliga และ Scottish Premiership ไม่ใช่หลักฐานว่าไทยลีกใช้ฟรี
- [Sportmonks terms](https://www.sportmonks.com/terms-of-service/): trial ของแพ็กเกจเสียเงิน 14 วันต้องใช้บัตรและมีการเรียกเก็บเมื่อไม่ยกเลิก; แยกจาก free tier แบบไม่ใช้บัตร. อนุญาตสร้างแอปจากข้อมูลตามเงื่อนไข ไม่อนุญาตขายข้อมูลต่อโดยไม่มีความยินยอม และสิทธิ์ภาพแยกต่างหาก
- [Sportmonks feature verification](https://docs.sportmonks.com/v3/tutorials-and-guides/tutorials/data-features-per-league): ใช้ MySportmonks และ dynamic endpoints ตรวจลีก/feature ที่บัญชีมีสิทธิ์ ไม่ใช้ marketing catalogue รับรอง completeness
- [FA Thailand contact](https://www.fathailand.org/contact): มี contact form เลือกฝ่ายและช่องทางติดต่อ; ยังไม่ได้ส่งคำขอ ไม่มีหลักฐานว่า export เปิดให้ทุกคนใช้ฟรี

### ข้อสรุปสำหรับการตัดสินใจ

ยังไม่มีแหล่งที่ตรวจยืนยันครบทั้ง **สิทธิ์ + ไทยลีก 2 2026/27 + ข้อมูลจริงทุกทีม/แมตช์** โดยไม่ใช้บัญชีหรือคำยืนยันจากผู้ให้บริการ ไม่ควรเริ่มเก็บทั้งลีกหรือจ่ายเงินก่อนผ่าน sample gate

แนะนำลอง API-Football เป็นตัวแรกด้านเทคนิคเพราะมีชื่อลีกชัดเจนและมี free tier แต่หากบัญชีฟรีไม่ให้ season 2026/27 ต้องหยุด ไม่สลับไปฤดูกาลเก่าแล้วอ้างเป็นข้อมูลปัจจุบัน และไม่อัปเกรดเอง

### Proposed sample gate — ยังไม่ได้รัน

- งบเงิน 0; ขออนุมัติการใช้บัญชี/API ก่อน; ไม่ให้ส่ง API key ในแชต
- จำกัดไม่เกิน 20 requests, ตาม rate limit บัญชี, ไม่ตั้ง recurring job
- ขอ league/season coverage ก่อน; เก็บ actual provider IDs จาก response ไม่เดา ID
- ตรวจรายการทีม/โปรแกรม/อันดับ และตัวอย่าง 3 แมตช์ที่จบแล้วจากคนละคู่ กับ roster 2 ทีม
- แต่ละ match ตรวจ score/status/events/lineup/team stats/player stats ว่ามีจริงหรือ null; HTTP200 ไม่เท่ากับมีข้อมูลครบ
- เก็บ sample ใน local staging ตามเงื่อนไขแหล่ง; ไม่มี write production หรือ canonical data
- ส่ง coverage matrix และข้อขัดแย้งก่อนขออนุมัติ full import

### ข้อความถามผู้ให้บริการ — DRAFT ONLY / ยังไม่ส่ง

Subject: Thai League 2 2026/27 coverage and permitted use — Project GM

We are evaluating data for Project GM, a football-department workspace for coaching and match preparation. Before opening a paid subscription, please confirm:

1. Do you cover Thailand's second-tier Thai League 2 season 2026/27? Please provide the league and season identifiers and a coverage snapshot date.
2. Are all participating teams, published fixtures, results and standings available? Please identify missing rounds or matches.
3. Which completed matches include actual lineups, substitutions, minutes, events, team/player statistics and ratings? Please provide two or three representative JSON samples and disclose null/partial fields.
4. Are current squad lists season-specific memberships or present-day snapshots? Are they official registration records or provider observations?
5. Does your agreement permit storage in our database, display to authorized club users, and PDF match-report export? What additional rights, attribution, retention-after-cancellation or domain restrictions apply? We do not intend to resell raw data.
6. Can this coverage be evaluated without a card-backed trial or paid activation? What is the minimum suitable plan and request limit?

Please separate data availability from legal usage rights and indicate any third-party permissions required. We are not requesting activation or authorizing payment.

### ขั้นตอนที่ต้องการจากผู้ใช้

มีบัญชี API-Football / Sportmonks ที่ใช้อยู่แล้วหรือไม่? ถ้ามี ให้ใช้ช่องทางตั้งค่า secret อย่างปลอดภัยและอนุมัติ sample gate; ถ้ายังไม่มี ให้ขอคำยืนยันจาก provider ตาม draft ก่อน หรือเลือกเปิดบัญชีฟรีด้วยตัวเองโดยตรวจ terms. ยังไม่อนุมัติหรือส่ง outreach แทนผู้ใช้

สถานะท้ายการประเมิน: research เสร็จสำหรับหลักฐานสาธารณะที่เข้าถึงได้; **รอ account/sample หรือ written coverage**. ไม่มี dataset ฟุตบอลใหม่ ไม่มีค่าใช้จ่าย ไม่มี schema/API/UI change
