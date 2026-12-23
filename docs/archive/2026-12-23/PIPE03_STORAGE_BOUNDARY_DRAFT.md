# Draft decision — ฐานข้อมูลลีกกับข้อมูลส่วนตัวของสโมสร

29 กันยายน 2026 · **ข้อเสนอเพื่อคุย ไม่ใช่ migration ที่อนุมัติแล้ว**

อัปเดตหลังผู้ใช้ให้ดำเนินการ: ลงโครงสร้างว่างใน validation และทดสอบแยกสิทธิ์แล้ว ดู [Implementation / ผลตรวจ](PIPE03_EVENT_BOUNDARY_IMPLEMENTATION.md). ข้อเสนอนี้ยังไม่ใช่การอนุมัติ data batch ใหม่, audience เพิ่ม หรือ production; รายละเอียดร่างเดิมด้านล่างเก็บไว้เป็นเหตุผลของการออกแบบ

## สรุปให้ตัดสินใจ

แนะนำให้มี **ข้อมูลการแข่งขันกลางหนึ่งชุด** สำหรับ Thai League 1/2/3 และบอลถ้วยไทย แล้วให้แต่ละสโมสรมี **พื้นที่เตรียมแข่งส่วนตัว** ที่อ้างถึงนัดกลางนั้น ผลแข่ง/ตัวจริงที่เกิดขึ้นจริงจึงไหลเข้า Profile และ Competitions ได้ โดยไม่ปะปนกับ XI ที่โค้ชวางไว้หรือเผยแผนของสโมสรอื่น

นี่เป็นการรองรับ workflow เดิม `Match → Match Report → Update Player/Team → Review` ใน Architecture V1 ไม่เพิ่มโมดูลหรือ sidebar ใหม่ โค้ชใช้ Matchday/Profile; analyst ใช้ Opponents/Competitions; งานนำเข้าข้อมูลอยู่ใน system layer

## ทำไมต้องแยก

จาก schema ที่ตรวจใน repository:

- `project_gm_matches.club_scope_id` ต้องเป็นหนึ่งใน home/away และใช้สิทธิ์ `fixtures:read` ของสโมสรนั้น ตารางนี้รองรับ fixture context ภายใน ไม่ควรยัดการแข่งขันของทีมอื่นเข้าไปโดยแอบใช้ Police Tero เป็นผู้เข้าร่วม
- public-report pilot แยกอยู่ใน `project_gm_public_match_revisions` และ performances แล้ว แต่มี `reader_club_id` เพียงสโมสรเดียว ซึ่งเป็น audience ไม่ใช่ทีมเหย้าหรือเจ้าของข้อเท็จจริง
- การถอดเงื่อนไข club scope หรือเปิดอ่านทุกตารางจะกระทบข้อมูลส่วนตัว ไม่ใช่เพียงทำให้เห็นผลการแข่งขันเพิ่ม

ทางเลือกที่ไม่เลือก: คัดลอก public match หนึ่งนัดต่อ workspace เพราะจะทำ correction และ deduplication ยาก; หรือเปลี่ยน private fixture ให้ทุกคนอ่านได้ เพราะจะทำให้ขอบเขตสิทธิ์คลุมเครือ

## แบบข้อมูลที่เสนอ (ชื่อเชิงแนวคิด ยังไม่มี DDL)

| กลุ่ม | เก็บอะไร | ตัวตน / ขอบเขต |
|---|---|---|
| Competition edition | ลีก/ถ้วย ฤดูกาล รอบ/กลุ่ม/โซนที่ยืนยันแล้ว | ID กลางเดิม ไม่สร้าง edition จากข้อความชื่อคล้ายกัน |
| Competition match | คู่แข่งขัน โปรแกรม สถานะ วัน/เวลา สนาม | หนึ่ง canonical event; provider reference + edition มี reviewed mapping |
| Match revision | ผล รายงาน selections/events และ facts ที่ตรวจแล้ว | immutable revision + content hash; current revision เดียวต่อนัด |
| Player participation | คนไหนอยู่ในทีมวันนั้นและลงจริงหรือไม่ | match + revision + canonical player; unknown identity คงเป็น match-local observation |
| Reviewed identity registry | provider/edition observations ที่เชื่อมกับ club/player/match | evidence + reviewer + review version; ชื่อและเบอร์เสื้อไม่ใช่ primary identity |
| Club fixture context | นัดกลางที่สโมสรใช้เตรียมแข่ง | workspace club + competition match; เก็บแผน/notes แยกจาก public facts |
| Audience entitlement | workspace ใดอ่าน facts edition ใดได้ | explicit grant ระดับ edition ตามขอบเขตที่อนุมัติ ไม่ใช่ membership ของทีมคู่แข่ง |

```text
Official observation → review → Competition match / current report
                                  ├─ Competitions & Match Report
                                  ├─ Player match history
                                  └─ Club fixture context (อ้างถึงเท่านั้น)
                                       ├─ Planned XI / Tactical Board
                                       └─ Staff notes / Opponent analysis
```

เส้นเชื่อมไม่ได้ให้สิทธิ์โดยอัตโนมัติ: มีสิทธิ์อ่านผลแข่ง ≠ มีสิทธิ์อ่าน context ของโค้ช ไม่ส่ง salary, medical, internal documents หรือ recruitment notes ไปกับ public-player DTO

## ตัวตนและการแก้ไขย้อนหลัง

1. Program row ที่ไม่มี provider fixture reference เป็น observation เพื่อ review ไม่สร้าง reference จากลำดับแถวหรือวันแข่ง
2. ตรวจ edition, provider semantics, home/away และหลักฐานคู่กันก่อนผูก canonical ID; 16 pair candidates ที่มีอยู่ยังไม่ใช่ mapping ที่อนุมัติ
3. เลื่อนวัน/เวลา/สนามเก็บเป็น revision ของนัดเดิมเมื่อยืนยันว่าเป็น event เดิม ไม่สร้าง match ใหม่เพราะวันที่เปลี่ยน
4. Replay/abandoned/cancelled ต้องมีสถานะหรือความสัมพันธ์จากหลักฐาน ไม่ตีความว่าทุก rematch เป็นนัดเดิม
5. Report ใช้คีย์ตัวเองเมื่อ provider มีรายงานต่างจาก fixture ID; เก็บความสัมพันธ์ที่ตรวจแล้ว ไม่ถือว่า match number กับ schedule row number เท่ากัน
6. ผู้เล่นข้ามทีม/เปลี่ยนเบอร์ยังเป็นคนเดิมเมื่อ registry ยืนยัน; การลงทะเบียนและ shirt number มีช่วงเวลาและ club/edition scope ไม่อัปเดตประวัติเก่าตามทีมล่าสุด

## สิทธิ์ที่เสนอ

| ผู้เรียก | Facts ที่เผยแพร่แล้ว | Revision รอตรวจ / raw evidence | ข้อมูลโค้ชส่วนตัว | เขียน facts |
|---|---|---|---|---|
| ไม่เข้าสู่ระบบ | ปฏิเสธ | ปฏิเสธ | ปฏิเสธ | ปฏิเสธ |
| สมาชิก workspace ที่มี edition entitlement และ read permission | อ่านเฉพาะ edition ที่อนุมัติ | ปฏิเสธ | ตาม permission ของสโมสรตนเองเท่านั้น | ปฏิเสธ |
| ผู้ใช้ที่ถูกถอด membership/entitlement | ปฏิเสธคำขอใหม่ | ปฏิเสธ | ตามสิทธิ์ที่ยังเหลือ ไม่อาศัย cached UI | ปฏิเสธ |
| Reviewed ingestion worker | ตามขอบเขตงาน | เฉพาะงานที่อนุมัติ | ไม่มีความจำเป็นต้องอ่าน | เฉพาะ published delta ที่ผ่านเงื่อนไข |

“Public fact” หมายถึงประเภทข้อเท็จจริง ไม่ได้หมายถึงเปิด API ให้ anonymous โดยอัตโนมัติ ขอบเขต audience ต้องตกลงก่อนเปลี่ยนจาก pilot

การทำจริงต้องตรวจทั้ง grants และ RLS รวมทั้ง views ที่เปิดผ่าน API; service credential ต้องอยู่ server เท่านั้น และไม่ใช้แก้ปัญหาอ่านข้อมูลใน browser. แนวทางนี้สอดคล้องกับ [Supabase RLS / grants / views](https://supabase.com/docs/guides/database/postgres/row-level-security).

## นำเข้าหลังจบนัดโดยไม่ทำข้อมูลเดิมพัง

- แยก `fixture known`, `result known`, `report pending`, `report reviewed`, `identity resolved` เป็น coverage คนละแกน ไม่ให้ report มาช้าแล้ว fixture หาย
- เก็บ observed source, checksum, edition, provider keys, review version และ coverage เบื้องหลัง; UI ไม่ต้องมีแถบ source ซ้ำ
- Match Report แสดงชื่อที่สังเกตจากรายงานได้ตามขอบเขตที่อนุมัติ แต่จะเชื่อม Profile/คำนวณการใช้งานของคนจริงเฉพาะ identity ที่ยืนยันแล้ว ไม่สร้างคนใหม่จากชื่อคล้าย
- Publish report กับ performances ใน transaction เดียวกัน; correction เปลี่ยน current revision และ rebuild projection ไม่บวกยอดเดิมซ้ำ
- ก่อน commit ต้องมี exact diff, expected-current hash/revision, lock ขอบเขตนัด และ receipt; ถ้าไม่รู้ผล commit ให้ reconcile ห้าม retry แบบเดา
- Retry ใช้ backoff เฉพาะความผิดพลาดชั่วคราว; source changed/identity ambiguity/score conflict เข้า review queue ไม่ผ่านแบบเงียบ
- นาที/แอสซิสต์/เรตติ้งที่ไม่มีคง unknown ไม่เอาเหตุการณ์เปลี่ยนตัวมาคิดนาทีหรือสร้างเรตติ้งเอง
- Scheduling cadence, host, ค่าใช้จ่าย, อัตราการเรียกต้นทาง และขอบเขต auto-publish ยังต้องอนุมัติก่อนเปิดจริง ไม่มี scheduler ถูกสร้างจาก draft นี้

## แผนย้ายแบบ additive

1. ตกลงแนวคิดและ audience ก่อน; ยังไม่เปลี่ยน 17 private fixtures, master tactics หรือ fixture plans
2. ทำ reviewed registry และ candidate report สำหรับ 16 คู่เดิม ไม่ allocate ID จนหลักฐานครบ และไม่ข้ามกรณี CC/SBT
3. เสนอ migration ใหม่ + rollback + authorization tests แยกจาก applied migrations เดิม ไม่แก้ไฟล์ migration ที่เคยใช้แล้ว
4. ซ้อมบน validation: เพิ่ม public event/identity link โดยคง private fixture IDs และ references เดิมทั้งหมด; ตรวจ diff และอ่านกลับ
5. เปลี่ยน read adapter แบบมี gate ให้ pilot read model ยังถอยกลับได้; เลิก hardcode `committed-match35-identities` เมื่อ registry parity ผ่านครบ 45 คน
6. ขออนุมัติ bounded batch แล้วค่อยขยายครั้งละชุดที่ตรวจได้ ไม่ผูกจังหวะ migration กับการต้อง import ทั้งประเทศในครั้งเดียว

Foreign keys/uniqueness ต้องบังคับที่ฐาน ไม่พึ่ง application อย่างเดียว. ตรวจ index ของ player lookup, current revision, edition/date และ FK ตาม query plan จริง; ไม่เพิ่ม index หรือ partition โดยคาดเดาตัวเลขเร็วขึ้น. ดู [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html).

## QC ที่ต้องผ่านก่อนอนุมัติให้เขียน

- ผู้ใช้ A/B อ่าน public event เดียวกันได้เฉพาะ entitlement ที่อนุมัติ; ไม่มีทางอ่าน private plan ของอีก workspace ผ่าน joins, view, URL tampering หรือ RPC
- Anonymous, removed membership, cross-club writes และ client facts writes ถูกปฏิเสธ; views ไม่ข้าม RLS
- Event เดียวหลาย workspace ไม่สร้าง public match ซ้ำ; หลายเลก/หลายรอบที่มีคู่ทีมเดิมไม่ถูก merge
- Correction เปลี่ยน scorer/own goal/revision แล้ว Profile, Match Report และยอดที่อนุญาตให้คำนวณอ่าน revision เดียวกัน
- Withdrawn/partial report ไม่เผยข้อมูลเก่าว่า current; fixture และ unknown fields ไม่ถูกลบเพราะรายงานยังไม่ครบ
- Transaction ล้มทุกช่วง rollback; uncertain commit reconcile; replay เพิ่ม 0; หลัง backfill private fixtures 17 นัดและแผนเดิมตรงก่อนทำ
- Test ข้อมูลใหม่เป็น synthetic ที่แยกชัดหรือ source ที่ได้รับอนุมัติ ไม่ปนกับ football facts จริง

## สิ่งที่ต้องให้เจ้าของโปรเจกต์ตัดสินใจก่อนทำจริง

1. เห็นด้วยกับ **facts กลาง + private club context** โดยไม่เปิดข้อมูลโค้ชข้ามสโมสรหรือไม่
2. Audience รอบถัดไปควรคง Police Tero validation ก่อน (แนะนำ) หรือมี workspace เพิ่มที่ระบุชื่อแน่นอน
3. หลัง review/migration draft พร้อมแล้ว ต้องอนุมัติ exact bounded batch ก่อน commit; การอนุมัติแนวคิดนี้ยังไม่ใช่การเปิด production หรือ ingestion ทั้งลีก

ไม่จำเป็นต้องตัดสินใจเรื่องหน้าตาใหม่ในรอบนี้ จุดประสงค์คือให้ข้อมูลจริงไหลเข้า **หน้าเดิมที่ผ่านแล้ว** ได้โดยไม่สร้างฐานซ้ำและไม่ทำแผนโค้ชรั่ว
