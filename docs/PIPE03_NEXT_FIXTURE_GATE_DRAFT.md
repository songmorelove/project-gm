# Draft — จากนัดนำร่องสู่ข้อมูลหลังแข่งทั้งลีก

29 กันยายน 2026 · **ร่างแผน ไม่ใช่อนุมัติ migration หรือ import**

ฐานรอบนี้มี 75 players และประวัตินัดพัทยา–แพร่ครบ 45 selections แล้ว ดู [ผลจริง](PIPE03_PUBLICATION_CLOSEOUT_2026-09-29.md) ขั้นต่อไปไม่ใช่เพิ่มชื่อทีมด้วยการเดา แต่ทำให้แมตช์และนักเตะอ้างถึงตัวตนเดิมได้อย่างปลอดภัยเมื่อข้อมูลไหลเข้าซ้ำ

## ขอบเขตและข้อจำกัดที่ต้องรักษา

- ปลายทาง: Thai League 1, 2, 3 และบอลถ้วยไทย โดยเน้นอัปเดตหลังจบนัด ไม่ทำ live-score ในรอบนี้
- ข้อมูลนำร่องจริงอยู่ใน validation เท่านั้น ห้ามตีความเป็นฐานทั้งประเทศพร้อมใช้
- รายชื่อนักเตะบนหน้า roster คือ observations; ไม่ใช่หลักฐานลงทะเบียนทั้งฤดูกาล และไม่กลายเป็นสมาชิก Squad ภายในสโมสรอัตโนมัติ
- รายงานจริงกับแผนของโค้ชเป็นคนละข้อมูล ห้ามเอา planned XI ไปเติม lineup ที่ยังไม่ทราบ
- ข้อมูลไม่มีต้องเป็น unknown ไม่ใช่ 0 โดยเฉพาะนาที แอสซิสต์ เรตติ้ง และยอดฤดูกาล
- ไม่เปลี่ยนหน้าตาที่อนุมัติแล้ว ไม่เพิ่มแถบ source บนหน้าโค้ช หลักฐานและการตรวจเก็บไว้เบื้องหลัง

## ลำดับส่งมอบ

| Gate | งาน | เงื่อนไขผ่าน |
|---|---|---|
| A · Pilot UI | ผ่านบัญชีจริงแล้ว 84 Profile: 45 history / 39 empty; pagination/Fit เพิ่มแล้ว | ดู [ผล QC และข้อจำกัด](PIPE03_HISTORY_PAGINATION_QC.md); ไม่ใช่การอนุมัติ gates ถัดไป |
| B · Fixture identity | ตรวจ 16 คู่ candidate ที่มีในฐานก่อน โดยไม่สร้าง ID จากชื่อหรือวันแข่ง | แต่ละ mapping มี edition + provider reference + canonical ID + ผู้ตรวจ/หลักฐาน; ปัญหาสะกดและ CC/SBT ไม่ถูกข้าม |
| C · Storage boundary | ร่าง public competition facts แยกจาก private club fixtures และระบุ audience | migration/สิทธิ์ผ่านการอนุมัติก่อนทำจริง; fixtures ส่วนตัว 17 นัดและแผนโค้ชไม่ถูกย้ายหรือเปิดเผย |
| D · Bounded batch | เสนอรายการ INSERT/UPDATE/NO_CHANGE/CONFLICT ที่ตรวจแล้วหนึ่งชุด | dry-run, rollback, exact receipt, replay 0, correction ไม่เพิ่มยอดซ้ำ |
| E · Post-match jobs | เปิดงานดึงข้อมูล/ตรวจ/เผยแพร่ภายใต้ขอบเขตที่อนุมัติ | retry ไม่ซ้ำ, งานซ้อนกันไม่ชน, ความผิดพลาดมีคิวตรวจ, ไม่เผยแพร่ partial โดยอ้างว่าครบ |

## ตัวตนแมตช์: ห้ามยึดชื่อคู่ทีมและวันแข่งเป็น ID

`source provider + competition edition + provider match reference` เป็นกุญแจจากต้นทางเมื่อยืนยัน semantics ได้ แล้วค่อยเชื่อม canonical match ID ที่ตรวจแล้ว วันแข่ง เวลา สนาม และสกอร์เป็นข้อมูลที่แก้ไขได้ ไม่ใช่เหตุผลสร้างแมตช์ใหม่ทันที

รายงาน 35 มี provider reference ที่ใช้นำร่อง แต่รายการโปรแกรมที่ไม่เปิดเผย reference ยังต้องตรวจต่อ ไม่สร้างหมายเลขขึ้นเองจากตำแหน่งแถว การเทียบ home/away เป็นเพียงคิวให้ตรวจ และไม่พอสำหรับบอลถ้วยที่สองทีมอาจเจอกันหลายรอบ/หลายเลก

ผลอ่านฐานวันที่ 29 กันยายน: 306 fixtures, 17 canonical matches, 16 pair candidates, 290 ไม่มีคู่ candidate, 96 ติด club identity review, ไม่มี date mismatch ใน 16 คู่เมื่อเทียบวันตาม Asia/Bangkok ทั้งหมด **ยัง canImport=false**

## เส้นทางข้อมูลที่ต้องได้

1. **เก็บต้นฉบับ** — URL/เวลาที่สังเกต/checksum/edition/provider key และสถานะเอกสาร ห้ามปะปน observed time กับเวลาที่แข่ง
2. **แปลงข้อมูล** — schema กลางของ fixture, result, selections และ events; เก็บ unknown ชัดเจน
3. **ตรวจ** — score/event totals, ทีมและฤดูกาล, รายชื่อไม่ซ้ำ, identity evidence, การเปลี่ยนข้อมูลจากครั้งก่อน
4. **จัดคิว** — unchanged จบงาน; trusted change เข้า reviewed delta; ambiguous identity หรือ partial report เข้า manual review
5. **เผยแพร่แบบ atomic** — revision/report/performances ที่สอดคล้องกัน, exact receipt, ไม่มี automatic retry เมื่อ COMMIT ไม่ทราบผลจนกว่าจะ reconcile
6. **อ่านผ่านสิทธิ์ผู้ใช้** — Profile/Match Report/Competitions รับ revision ปัจจุบันเดียวกัน; ไม่ส่ง service/database credential เข้า browser

## สิ่งที่ต้องออกแบบก่อนเปิดหลายแมตช์

Gate C มี [โครงสร้างว่างใน validation และผลทดสอบ](PIPE03_EVENT_BOUNDARY_IMPLEMENTATION.md) แล้ว; แนวคิดเดิมอยู่ใน [Storage draft](PIPE03_STORAGE_BOUNDARY_DRAFT.md). ยังไม่มี audience/data ใหม่หรือการสลับ adapter; Gate B/D ยังต้องตรวจตัวตนและ exact batch

- ตอนนี้ Profile bridge ผูกกับนัดนำร่อง 45 selections เท่านั้น ต้องเปลี่ยนเป็น reviewed, season-scoped identity repository ก่อนขยาย ไม่เพิ่มไฟล์ hardcode ต่อแมตช์ไปเรื่อย ๆ
- History API แบ่งครั้งละ 5 นัด เรียงก่อนแบ่งหน้าและตรวจ exact count แล้ว; ชุดจำลอง 106 นัดผ่าน ดู [ผล QC ปัจจุบัน](PIPE03_HISTORY_PAGINATION_QC.md). ยังไม่ใช่ snapshot export หรือประวัติครบทั้งฤดูกาล
- Public report pilot มี audience club เดียว ต้องออกแบบการอ่าน public facts สำหรับหลาย workspace โดยไม่เปิด private coaching data หรือแจก membership ปลอม
- การแก้ผลภายหลังต้องสร้าง revision/rebuild projection ไม่บวกยอดซ้ำ และต้องทดสอบกรณี scorer เปลี่ยน, own goal, เลื่อนแข่ง, ยกเลิก/แข่งขันใหม่ และรายงานถูกถอน
- ยังไม่มีหลักฐานครบในการคำนวณ minutes/assists/ratings/season totals ห้ามใช้เวลา substitution เป็นนาทีเล่นแบบเงียบ ๆ

## งานหลังจบนัด (ร่าง ไม่ได้เปิด scheduler)

ตรวจผลหลังเวลาจบโดยประมาณ แล้วรอรายงานทางการถ้ายังไม่มี เอกสารมาช้าไม่ควรทำให้ fixture/result หาย แต่ต้องแยก `result known / report pending / report reviewed` โดยไม่มีการรับประกันเวลาต้นทางที่ยังไม่ทราบ

ต้องมีคีย์ job ต่อ edition/match/revision, lease ป้องกันรันชน, retry แบบ backoff สำหรับข้อผิดพลาดชั่วคราว, คิว manual review สำหรับ identity conflict และ reconciliation สำหรับ commit acknowledgement ที่หาย ห้ามให้ข้อผิดพลาดถาวรวน retry ไม่สิ้นสุด

ตรวจซ้ำหลังเผยแพร่เพื่อรับ correction โดยช่วงเวลาจริงและโฮสต์/ค่าใช้จ่ายต้องสรุปก่อนเปิดใช้งาน ไม่มี Render service, cron หรือ automation ถูกสร้างจากเอกสารนี้

## Definition of done ของชุดถัดไป

มี mapping ที่ตรวจแล้ว ไม่ใช่เพียง candidate; exact diff และ rollback พร้อม; negative authorization ผ่าน; replay ไม่เพิ่มซ้ำ; correction ไม่ทำยอดเพี้ยน; UI อ่านจากข้อมูลจริงตรงคน/ตรงนัด; coverage แยกชัดระหว่างสิ่งที่เก็บได้ สิ่งที่ยืนยันแล้ว และสิ่งที่เผยแพร่แล้ว
