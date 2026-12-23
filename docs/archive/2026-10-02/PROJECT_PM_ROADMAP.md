> HISTORICAL SNAPSHOT — เก็บก่อนจัดระเบียบ 2 ตุลาคม 2026 ไม่ใช่สถานะงานปัจจุบัน ดู [สารบัญหลัก](../../README.md) แทน เนื้อหาเดิมเก็บไว้โดยปรับเฉพาะปลายทางลิงก์สัมพัทธ์ให้เปิดจาก archive ได้

# PROJECT GM — แผนงานถัดไป

อัปเดต: 30 กันยายน 2026  
สถานะ: โลโก้ 18 ทีม + Squad คู่แข่ง 17 ทีม 633 รายการ + PLAYER-01 + Match Report จริง 35/36 นัด พร้อมตรวจใน local  
เป้าหมายปัจจุบัน: ให้ผลหลังจบนัดไหลเข้า Match Report และประวัตินักเตะอย่างถูกตัว/ถูกนัด ก่อนขยาย Thai League 1/2/3 และบอลถ้วยไทย โดยรักษา UI ที่อนุมัติแล้ว

**งานที่กำลังทำจริง: PIPE-03 — ข้อมูลหลังจบนัด → ประวัตินักเตะในฐานข้อมูล** ไม่ใช่งานออกแบบหน้าใหม่

**ใหม่สุด — 4 นัดบันทึกจริงแล้ว:** [Commit / readback / Squad Profile](../../PIPE03_NEXT4_COMMITTED.md). Validation เพิ่ม 4 events + 4 reports + 70 performances ของ 37 คนเดิมใน transaction เดียว; connection ใหม่อ่านกลับครบ, replay เพิ่ม 0, สิทธิ์เดิมไม่เปลี่ยน. Squad Profile อ่าน 4 นัดของ Anipong ได้แล้ว. เหลือ authenticated QC หลังแก้ช่องว่างท้ายหน้าและ session renewal; สถานะ rollback-only ด้านล่างเป็นประวัติก่อน commit ไม่ใช่สถานะปัจจุบัน

**Checkpoint ใหม่สุด — ทดสอบบัญชีจริงแล้ว:** [Authenticated coach QC](../../PILOT_AUTHENTICATED_QC_2026_09_30.md). บันทึกสำเนา Line Up 11+9 และบอร์ด early cross แยกจากงานเดิม; เปิดกลับ r4 ครบ 16 วัตถุ ตรวจ desktop/iPad landscape และเลื่อนเฉพาะตารางผ่านเคสที่ระบุ. Profile Kento/Taku อ่านประวัติจริงตรงรายงานพัทยา–แพร่ 0–3; ผู้เล่น unresolved ไม่รับประวัติคนก่อนหน้า. ไม่มีข้อมูลฟุตบอลใหม่หรือ deployment แต่มี QC coaching records ใหม่ 2 รายการโดยตั้งใจ. งานถัดไปยังเป็น canonical event allocation + controlled import/readback/replay ของ 4 นัด ไม่ใช่ออกแบบ UI ใหม่. ตัวเลข/สถานะเก่าด้านล่างเป็นประวัติของ checkpoint ก่อนหน้า

งานตรวจตัวตนล่าสุด: [Remaining identity queue](../2026-12-23/PIPE03_REMAINING_IDENTITY_QUEUE.md) แยก 106 selections เป็น 78 observation groups พร้อม 7 DOB-collision warnings และ 1 text-glyph gate; ไม่ใช่คนใหม่ 78 คน. เครื่องมือตรวจซ้ำและ focused tests 17/17 ผ่าน. หลักฐานประกาศสโมสรเดิม 4 URL ดึงไม่ได้เพราะ throttling จึงยังไม่อนุมัติ alias เพิ่ม และไม่เพิ่ม bindings เกิน 70 รายการเดิม

**เป้าส่งมอบที่ใช้ตัดสินใจต่อจากนี้:** [Controlled pilot release](../../PILOT_RELEASE_PLAN.md) — ประมาณการ 1–2 วันทำงานพัฒนาสำหรับ workflow โปลิศ เทโรแบบจำกัดขอบเขต ไม่ใช่ production หรือข้อมูลครบทุกลีก ต้องนำเข้าจริง อ่านผ่านหน้าจอ และผ่านเคสโค้ชด้วยบัญชีจริงก่อนเรียกพร้อมทดลอง จำนวน tests อย่างเดียวไม่ถือว่าพร้อมใช้

**Checkpoint ล่าสุด 30 กันยายน:** [4 นัด + registry](../2026-12-23/PIPE03_NEXT4_REHEARSAL_CHECKPOINT.md) ผ่าน hosted rollback rehearsal 4 รายงาน / 70 performances ของนักเตะเดิม 37 คน และ fault injection 20 จุด; ทั้ง 72 ตารางกลับสภาพเดิม ไม่มีข้อมูลใหม่ commit. ตรวจเอกสารไทยเพิ่มครบ 8 หน้า / 176 selections แล้ว และ registry preview รักษา parity 45 linked / 39 unresolved ครบ 84 โปรไฟล์. Full regression 396/396 ผ่านเมื่อจำกัด concurrency 2; focused หลังเพิ่มหลักฐานไทย 29/29 + build ผ่าน. UI และ scheduler ยังไม่เปลี่ยน

**ปิดรอบ QC ล่าสุด:** full regression 398/398 + focused lint ผ่าน และ hosted rollback ซ้ำผ่าน. เก็บ roster โปลิศ เทโร 33 รายการทั้งไทย–อังกฤษแยกจาก Squad เดิมแล้ว; หลักฐานเอกสาร/roster corroborate 175/176 selections อีก 1 รายการติด glyph จาก PDF จึงยังไม่จับคู่. ตัวเลขนี้ไม่ใช่จำนวน canonical identities ที่อนุมัติหรือจำนวนคนใหม่; bindings สำหรับ rehearsal ยังคง 70 รายการ

รอบล่าสุด: [บันทึกแมตช์ + รายงาน + ประวัตินักเตะพร้อมกัน](../../PIPE03_COMBINED_PUBLICATION.md) มี writer หนึ่ง transaction แล้ว; rehearsal กับรายงานเดิมรักษา 45 performances แบบข้อมูลตรงกันทุกฟิลด์ และ rollback แล้วทั้ง 72 ตารางไม่เปลี่ยน ยังไม่เพิ่มข้อมูลฟุตบอลหรือ audience และยังไม่เปิด scheduler

ผลตรวจรอบ 30 กันยายน: full regression 362/362 + focused หลังเก็บงานล่าสุด 33/33 ผ่าน (สองชุดนับซ้อนกัน ไม่บวกยอด), build/lint ผ่าน; ป้องกัน legacy enrichment ไปเปลี่ยนชุดประวัติที่ผูกกับ event แล้วด้วย

งานถัดไปเตรียมแล้ว: [หลักฐาน 4 นัด Police Tero](../2026-12-23/PIPE03_NEXT_EVENT_EVIDENCE_REVIEW.md) ตรวจหัว PDF และ checksum ผ่าน พร้อมเครื่องมือตรวจการเปลี่ยนแปลง; ยังไม่สร้าง mapping จากชื่อคู่ทีม/วันที่ และยังไม่เพิ่มนักเตะโดยเดาจากหมายเลขเสื้อ

ความคืบหน้าล่าสุด: [พบ provider event IDs จริงครบ 4 นัด](../../PIPE03_NEXT_PROVIDER_EVENTS.md) จาก API ที่หน้าไทยลีกเรียกใช้ และทำ [คิวตรวจนักเตะ 176 selections](../2026-12-23/PIPE03_NEXT_BATCH_IDENTITY_REVIEW.md) แล้ว: 74 รายการมี candidate ชื่อ+สโมสรตรงกับข้อมูลเดิม, 102 ยังไม่พบชื่อที่ตรง ไม่ใช่จำนวนคนหรือ identity ที่อนุมัติ; ยังไม่เขียนฐานข้อมูล

QC ชุดเตรียมนำเข้าล่าสุด: focused 31/31 + build/lint ผ่าน; PDF29 ฉบับใหม่ตรวจครบทั้ง 2 หน้า ข้อความและภาพตรงเดิม และ byte comparison ยืนยันว่าต่างเฉพาะ CreationDate เท่านั้น ต้นฉบับไม่ถูกเขียนทับ

### กระดานงานปัจจุบัน — ใช้ส่วนนี้เป็นลำดับทำต่อ

| งาน | สถานะจริง | ผลที่ได้ / เกณฑ์ถัดไป |
|---|---|---|
| นัดนำร่อง → ประวัตินักเตะ | เสร็จใน validation | 1 รายงาน เชื่อม 45 selections; ไม่ใช่ทั้งฤดูกาล |
| แยกข้อมูลแมตช์กลางจากแผนโค้ช | โครงสร้างว่างติดตั้งแล้ว | สิทธิ์แยกสโมสร, retry/correction และ rollback ผ่าน; 345 tests + build ผ่าน |
| ตัวตนแมตช์ชุดถัดไป | canonical crosswalk ผ่าน rehearsal | 5 สโมสร / 1 edition / 4 นัดตรวจแล้ว; 70 selections ผูกกับ 37 นักเตะเดิมด้วยหลักฐาน DOB; อีก 106 ยังไม่อนุมัติ identity |
| เผยแพร่ event + report พร้อมกัน | ผ่าน hosted rollback rehearsal | หนึ่ง transaction; pilot เดิม 45 performances ไม่เปลี่ยน; correction/replay/ข้อมูลครึ่งชุด/สิทธิ์ผ่าน ยังไม่ commit event จริง |
| Registry ตัวตนนักเตะแบบใช้ข้ามนัด | consumer ของ Opponent Profile เชื่อมแล้วใน local | 84 observations ได้ 45 linked / 39 unresolved; component QC desktop/iPad ผ่าน ยังรอ authenticated QC |
| เพิ่มข้อมูลจริงเป็นชุด | ยังไม่เริ่มรอบใหม่ | exact delta, identity evidence, rollback/replay และการตรวจสิทธิ์ครบก่อนเขียน |
| อัปเดตหลังจบนัดอัตโนมัติ | ยังไม่เปิด | สรุป cadence/host และขอบเขตเผยแพร่หลังเส้นทางข้างบนผ่าน |

ข้อจำกัดรอบปัจจุบัน: authenticated browser QC หลังติดตั้งยังรอ sign-in; Cloudflare ambient-type errors เดิมแก้แล้วและ typecheck ผ่าน. ไม่มี production deploy และไม่มีข้อมูลฟุตบอลใหม่ถูก commit ในรอบโครงสร้างนี้

**ประโยชน์ของรอบนี้:** แมตช์หนึ่งนัดจะใช้ข้อเท็จจริงร่วมกันได้ โดยไม่ย้ายหรือเปิดแผนส่วนตัวของโค้ช และมีตัวป้องกันไม่ให้ผลแข่งกับรายงานถูกแก้แยกจนไม่ตรงกัน

- ฐาน validation ที่บันทึกจริง: นักเตะ 75 ราย, รายงานนำร่อง 1 นัด, ประวัติที่เชื่อมแล้วครบ 45 ราย (29 กันยายน 2026)
- เพิ่ม 37 รายจากหลักฐานไทย–อังกฤษแล้ว: commit และอ่านกลับอิสระผ่าน, replay เพิ่ม 0 แถว; รายงานยัง revision เดิม และ fixtures เดิม 17 นัดไม่เปลี่ยน
- Correction writer และ additive enrichment writer ผ่านทดสอบฐานจริงแบบ rollback; frontend ที่อนุมัติไว้ไม่ได้เปลี่ยน
- Checkpoint ก่อนติดตั้ง event boundary: real-account QC ครบ 84 Profile ผ่านแล้ว (45 มีประวัติ / 39 empty); เพิ่ม pagination ครั้งละ 5 นัดและแก้ Fit/keyboard focus แล้ว ไม่ใช่ผล authenticated QC รอบหลังติดตั้ง
- เทียบโปรแกรม 306 นัดกับฐานจริงแบบอ่านอย่างเดียวแล้ว: 16 คู่เป็น candidate, 290 ไม่พบคู่, 96 นัดยังติด club review; ยังไม่อนุมัติ import จากชื่อคู่ทีม
- Checkpoint เก่า: regression 304/304 + build ผ่าน; เปิด 84 Profile ใน fixture ได้ประวัติ 45 / ไม่มีประวัติ 39 ตรงข้อมูล; whole-project tsc ยังติด Cloudflare types เดิม 3 จุด
- Checkpoint pagination ก่อนรอบนี้: แทนเพดาน 100 แถวด้วย pagination, regression 322/322 และ focused 26/26; build ผ่าน; ดู [Authenticated QC / Pagination](../2026-12-23/PIPE03_HISTORY_PAGINATION_QC.md) สำหรับหลักฐานและข้อจำกัด ไม่ใช่ข้อมูลครบฤดูกาล. ผลล่าสุด 345/345 อยู่ในกระดานงานด้านบน
- ขอบเขตปลายทางยังเป็น Thai League 1/2/3 และบอลถ้วยไทย; รอบนี้เป็นหนึ่งนัดนำร่อง ไม่อ้างว่าข้อมูลครบทุกลีก

รายละเอียดปัจจุบัน: [Publication closeout / QC / งานถัดไป](../2026-12-23/PIPE03_PUBLICATION_CLOSEOUT_2026-09-29.md) และ [Identity checkpoint](../../PIPE03_IDENTITY_IMPORT.md) ส่วนงานโลโก้ด้านล่างเก็บไว้เป็นประวัติ

## 1. งานแรก: โลโก้ครบ 18 ทีม

**Checkpoint เดิม: MATCH-01 — รายงานจริง 35 นัดผ่าน local QC** ดู [Coverage / ผล QC](../../MATCH_REPORT_BATCH_COVERAGE.md) ส่วนด้านล่างนี้เก็บแผนโลโก้เดิมเป็นประวัติ

ผลลัพธ์ที่ผู้ใช้จะเห็น: โลโก้จริงแทนตัวย่อในตารางคะแนน โปรแกรม และรายละเอียดแมตช์ โดยไม่เพิ่มกล่องหรือแถบใหม่

สถานะปัจจุบัน: โลโก้ 18 ทีมติดตั้งแล้ว (ผล QC ท้ายเอกสาร) ข้อมูลแข่งขันครอบคลุม 18 ทีม แต่ยังไม่ใช่ฐานข้อมูลนักเตะครบลีก

### TEAM-01 · Logo pack + ตัวแสดงโลโก้ร่วม

- [ ] ตรวจโลโก้ของ 18 ทีมจากหน้าไทยลีกทางการของฤดูกาล 2026/27 ไม่เลือกภาพจากชื่อคล้ายกัน
- [ ] รักษาโลโก้ Police Tero ที่ใช้อยู่ถ้ายังถูกต้อง และเติมทีมที่เหลือ
- [ ] บันทึก mapping ชื่อที่แสดง → asset พร้อม URL และวันที่ตรวจใน manifest เบื้องหลัง ไม่แสดงป้ายบนหน้าโค้ช
- [ ] แยก asset key ออกจาก canonical club ID; filename หรือ UUID ของภาพไม่ใช่หลักฐานตัวตนสโมสร
- [ ] ใช้รูปต้นฉบับที่เหมาะสม ไม่วาดโลโก้ใหม่ด้วย AI ไม่ยืด ไม่ตัดขอบ ไม่เปลี่ยนสี
- [ ] เลือกวิธีจัดเก็บ/แสดงภาพที่เหมาะกับเงื่อนไขแหล่งภาพ บันทึกข้อจำกัดก่อนเผยแพร่ production; ห้ามถือว่าการพบภาพเป็นการได้รับสิทธิ์ทุกกรณี
- [ ] ใช้ component โลโก้เดียวกันใน Competitions, fixture list, scoreboard และทีมที่เพิ่มในอนาคต
- [ ] รูปโหลดไม่ได้ให้ fallback เป็นตัวย่อ โดยขนาดแถวไม่กระโดดและชื่อทีมยังอ่านได้
- [ ] QC ครบ 18 ทีมที่ desktop และ iPad แนวนอน/แนวตั้ง ตรวจ network errors และความชัดในขนาดใช้งานจริง

**ผ่านเมื่อ:** โลโก้ถูกทีม 18/18, ไม่มีภาพเสียหรือผิดสัดส่วน, ไม่มีการเปลี่ยนข้อมูลทีมเดิม, หน้าไม่รกขึ้น หากยืนยันบางทีมไม่ได้ให้ระบุทีมที่ขาดใน MD และไม่อ้างว่าครบ

ตำแหน่งงานที่คาด: `public/assets/clubs/`, manifest สำหรับ asset, component โลโก้ร่วม และจุดใช้ `Crest` ใน `app/matchday-hub.tsx` ต้องตรวจจุดใช้โลโก้อื่นก่อนแก้ ไม่กระจาย mapping หลายชุด

## 2. ลำดับการส่งมอบ

| ลำดับ / ticket | งาน | ผู้ใช้จะเห็นอะไร | เงื่อนไขผ่าน |
|---|---|---|---|
| 1 · TEAM-01 | โลโก้ทุกทีม | ตารางและคู่แข่งจำง่ายทันที | ตาม checklist ด้านบน |
| 2 · TEAM-02 | เปิดดูทีมจาก Competitions | กดชื่อ/โลโก้แล้วเห็นหน้า Team Overview | กลับมาตารางได้โดยไม่เสียบริบท; ข้อมูลเป็นทีมที่เลือกจริง |
| 3 · DATA-01 | เชื่อมข้อมูลลีกกับโมเดลทีม/ฤดูกาล | ทุกหน้าชี้ทีมเดียวกัน ไม่เกิดทีมซ้ำ | preview mapping + ตรวจยอดก่อน/หลังใน validation; ไม่เขียนทับข้อมูลเดิมเงียบ ๆ |
| 4 · TEAM-03 | Squad ของทีมอื่น | แท็บนักเตะ พร้อมตำแหน่ง หมายเลข และข้อมูลที่มีจริง | ทดลอง 1 ทีมผ่านก่อนขยายครบ 18; มี coverage รายทีม |
| 5 · PLAYER-01 | Profile นักเตะทีมอื่น | กดชื่อนักเตะแล้วดูรายละเอียดรูปแบบเดียวกับหน้าเดิม | สังกัด/ฤดูกาลถูกต้อง; ไม่มีสิทธิ์แก้ทีมคู่แข่งโดยอัตโนมัติ |
| 6 · MATCH-01 | Match Report จริง | XI, สำรอง, เหตุการณ์ และสถิติที่เก็บได้ | ทดลอง 1 นัดครบวงจรก่อนขยาย; ยอดประตูตรงผล; ไม่ใช้ planned XI แทนตัวจริง |
| 7 · DATA-02 | กระบวนการอัปเดต | โปรแกรมและผลไม่ค้างอยู่ที่ snapshot เดิม | รันซ้ำไม่สร้างซ้ำ; รับมือเลื่อนแข่ง; rollback/บันทึกความเปลี่ยนแปลงได้ |

ไม่กำหนดจำนวนวันแบบรับประกันก่อนตรวจความพร้อมข้อมูล ใช้การส่งมอบเป็นชิ้นที่เปิดตรวจได้แทน

## 3. TEAM-02: หน้า Team Overview รุ่นแรก

เป็นรายละเอียดภายใต้ Competitions ไม่เพิ่มกลุ่ม sidebar ใหม่

- Header: โลโก้ ชื่อทีม ลีก/ฤดูกาล ปุ่มกลับขนาดมาตรฐาน
- Overview: อันดับ แข่ง ชนะ/เสมอ/แพ้ ได้/เสีย แต้ม ฟอร์ม
- Fixtures & results: โปรแกรมของทีมที่เลือก กดต่อไปดูแมตช์ได้
- Squad: แสดงเมื่อข้อมูลพร้อม; ถ้ายังไม่มีใช้ข้อความสั้น ไม่เติมชื่อหรือสถิติ
- ข้อมูลสนามแสดงเมื่อยืนยันได้ ไม่เหมารวมว่าสนามเหย้าของนัดหนึ่งคือสนามประจำถาวร

ใช้ข้อมูล standings และ matches ที่มีอยู่สร้างร่าง MD/ภาพให้ตรวจ ก่อนขยายหน้ารายละเอียดใหม่ การเพิ่มโลโก้ใน layout เดิมไม่ต้องออกแบบหน้าใหม่ทั้งชุด

## 4. DATA-01: งานเบื้องหลังที่ต้องทำคู่กัน

- ข้อมูลปัจจุบัน: 18 ทีม, ผล 36 นัด, โปรแกรมอนาคต 270 นัด; ตัวเลขนี้เป็นชุดไฟล์ที่เก็บเมื่อ 25 ก.ย. ไม่ใช่จำนวนที่ตรวจสดจาก DB
- ยังมีประเด็นชื่อ `MAHASARAKHAM CC FC` กับ `Mahasarakham SBT FC` ห้ามรวมเป็นทีมเดียวเพียงเพราะชื่อหรือโลโก้คล้ายกัน
- แสดงโลโก้ให้รายการทีมใน snapshot ได้โดยไม่แก้ canonical identity ที่ยังไม่ยืนยัน
- นำข้อมูลผ่านชั้น application/view model เมื่อเชื่อม DB ไม่ให้หน้า UI ผูกกับไฟล์ staging เป็นโครงสร้างถาวร
- ตรวจการจับคู่ match identity ก่อนผูกแผนโค้ชกับผลแข่ง; ไม่ใช้หมายเลข matchweek เป็น ID ข้ามลีก/ฤดูกาล
- เก็บข้อมูลที่มาไว้เบื้องหลังตาม `COACH_FACING_UI_RULES.md` ไม่คืนป้าย source ลงหน้าเว็บ

## 5. สิ่งที่ยังไม่ทำตอนนี้

- ไม่รื้อ Squad/Profile/Line Up/Tactical Board ที่ผู้ใช้ยอมรับแล้ว
- ไม่เพิ่ม Set Piece กลับมา
- ไม่ทำ player ratings, xG หรือรายงานวิเคราะห์โดยไม่มีข้อมูลจริง
- ไม่สร้างรูปนักเตะ/โลโก้สมมุติเพื่อให้หน้าดูครบ
- ไม่ขยาย Finances, Staff หรือโมดูลใหม่ระหว่างส่งมอบชุดทีมอื่น
- ไม่ deploy production, ซื้อข้อมูล หรือเปลี่ยนสิทธิ์ระบบโดยอัตโนมัติ

## 6. วิธีทำงานในฐานะ PM

1. เลือก milestone ที่พร้อม; งานข้อมูลทีมที่เป็นอิสระทำขนานเป็นชุดได้ตามคำสั่งเจ้าของ แล้วรวม QC ก่อนส่งมอบ
2. ตรวจข้อมูล/โค้ด → ลงมือ → automated tests → ทดลอง browser → อัปเดต MD นี้
3. รายงานสิ่งที่เสร็จและสิ่งที่ยังขาด ไม่ใช้คำว่า “ครบ” หากทดสอบไม่ครบ
4. หากติดข้อมูลของทีมหนึ่ง ให้แยกประเด็นและทำทีมอื่นที่ไม่ขึ้นต่อกันต่อ ไม่เดาข้อมูลแทน
5. ขอคำตัดสินเฉพาะค่าใช้จ่าย สิทธิ์การใช้ ตัวตนทีมที่คลุมเครือ หรือการเปลี่ยนขอบเขตสำคัญ

## 7. กระดานงานปัจจุบัน

| Ticket | สถานะ | หลักฐาน / สิ่งที่รอ |
|---|---|---|
| TEAM-01 | IMPLEMENTED | โลโก้ 18/18; shared component; tests 5 ผ่าน; browser ภาพโหลดครบ; ยังไม่ deploy |
| TEAM-02 | DESKTOP/iPAD QC PASS / REVIEW | คืนแถวและ focus ผ่านทั้งเมาส์/Enter; tests 10 รวม fallback ผ่าน; mobile readability/pinch ยังต้องตรวจบนเครื่องจริง ดู [QC](../../design-drafts/TEAM_OVERVIEW_V1.md) |
| DATA-01 | OFFLINE FIXTURE PREFLIGHT PASS | 306 นัด: 210 candidate-only / 96 ต้องตรวจ identity; จับคู่รายงาน 35 นัด; tests รวม 50 ผ่าน + build ผ่าน; ไม่มี live DB read/write ดู [Readiness](../../DATA_01_FIXTURE_READINESS.md) และ [Mapping](../../DATA_01_TEAM_MAPPING_REVIEW.md) |
| TEAM-03 | ALL 17 OPPONENTS READY / REVIEW | ครบ 17 ทีมคู่แข่ง 633 รายการ; เปิดและตรวจจำนวนแถวทุกทีมแล้ว พร้อมค้นหา/กรอง/เรียง; โปลิศเทโรใช้ Squad เดิม; ยังไม่ import ฐานข้อมูล ดู [Coverage และ QC](../../TEAM_SQUAD_COVERAGE.md) |
| PLAYER-01 | IMPLEMENTED / REVIEW | [รายละเอียดและ QC](../../design-drafts/OPPONENT_PLAYER_PROFILE_V1.md); เปิดโปรไฟล์ 17 ทีมและ Back/Forward ผ่าน; read-only ตามข้อมูลที่มี ไม่เติมอายุ/สัญญา/สถิติ |
| MATCH-01 | 35 REPORTS PUBLISHED LOCAL / QC PASS | MW1/2/4 ครบ + MW3 8 คู่; เพิ่ม OG/จุดโทษ/ใบเหลืองที่สอง; tests 56 ผ่าน + build ผ่าน; เหลือเมืองเลย–แพร่ 1 คู่ที่ประตูใน EN/TH ขัดกับสกอร์; ยังไม่ import DB/deploy ดู [Coverage](../../MATCH_REPORT_BATCH_COVERAGE.md) |
| DATA-02 | PLANNED | ทำหลัง mapping และ import ผ่าน |
| PIPE-03 | DB-BACKED PROFILE PILOT / PARTIAL | Validation retains 1 report + 8 performances; Profile reads authenticated API. Correction/additive writers passed live rollback tests. All 45 selections have corroborated TH/EN/roster evidence; the 37-player delta passed real SQL rollback rehearsal through performance enrichment, but is not committed. Canonical fixture crosswalk, team summaries and auto-refresh remain. See [Identity checkpoint](../../PIPE03_IDENTITY_IMPORT.md) and [Rehearsal](../2026-12-23/PIPE_03_POST_MATCH_REHEARSAL.md). |
| PIPE-01 | AUDITOR COMPLETE / COVERAGE PARTIAL | T2 306 นัด/35 reports/633 observations; 67 PDF references hash ตรง, legacy 4 references ขาด checksum; กลับมาดำเนินงานแล้ว ไม่ได้พัก; T1/T3/ถ้วยยังไม่ครบ ดู [Coverage](../2026-12-23/PIPE_01_SOURCE_COVERAGE.md) |

จุดตรวจรอบนี้: **ลองใช้ Match Report ใน Fixtures & reports / Competitions** — รายงาน 35 นัดเป็นข้อมูลจริง, ตัวจริง/สำรอง/เหตุการณ์ตรวจแล้ว, เลื่อนเฉพาะเนื้อหารายงานบน desktop/iPad emulation

งานถัดไป (ปรับตามขอบเขต 27 ก.ย. 2026): **PIPE-01 coverage inventory T1/T2/T3/บอลถ้วย → data contract → offline vertical slice → validation import → automated refresh** ตาม [แผน Post-match First](../../THAI_FOOTBALL_POST_MATCH_PLAN.md) เจ้าของยืนยันอัปเดตหลังจบนัดเป็นหลัก ไม่ทำ live score ระยะแรก; T2 เป็น pilot ไม่ใช่ขอบเขตทั้งหมด ยังคงทำ DATA-01 identity review ก่อน import ไม่ข้าม unresolved club identity และไม่เขียน live DB จนกว่าจะระบุฐานข้อมูลเป้าหมายและอนุมัติ import ชัดเจน ส่วน Match 27 พักแยกไว้จนมีหลักฐานแก้ไข ไม่เดาประตูหรือหยุดงานทีมอื่น

## ผลส่งมอบ TEAM-01

- เก็บภาพต้นฉบับเพิ่ม 17 ทีม และคง Police Tero เดิม ไม่มีการเปลี่ยน canonical identity
- Mapping และ URL อยู่ใน `data-staging/thai-league-2/2026-27/club-crests.json`
- `app/club-crest.tsx` ใช้ร่วมกันในตาราง โปรแกรม และ scoreboard; ภาพใช้ contain ไม่ตัดหรือยืด
- มี fallback เมื่อภาพเสีย; ยังไม่ได้จำลอง network failure ใน browser
- Automated tests 5 ผ่าน: coverage 18 ทีม, decode ภาพ, fixture consistency/provenance
- Browser: desktop 1440×900 โหลดตารางครบ 18 ภาพ; iPad landscape 1180×820 ตรวจภาพตาราง; portrait 820×1180 ตรวจ fixtures/scoreboard โหลด 70 ภาพ ไม่มีภาพเสีย ไม่มี page overflow และไม่ซ่อนโลโก้
- ไม่เพิ่มแถบ source หรือ toolbar; ไม่แก้ Squad/Profile/Tactics
- ข้อจำกัด: ตรวจผ่าน browser emulation ไม่ใช่ iPad จริง; การแสดงแบบย่อทั้งหน้าเดิมยังทำให้ตัวอักษรเล็กบน portrait
- ก่อน production ต้องตรวจสิทธิ์ redistribution ภาพ; การพบภาพสาธารณะไม่เท่ากับได้รับ license
