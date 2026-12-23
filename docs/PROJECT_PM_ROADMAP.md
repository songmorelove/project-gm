# PROJECT GM — แผนงานปัจจุบัน

> **Current plan (14 Oct 2026): [DEMO_PLAN.md](DEMO_PLAN.md).** This roadmap is kept as history.

อัปเดต 12 ตุลาคม 2026 หลังคุยเป้าหมายสมัครงาน · เริ่มอ่านที่ [สารบัญเอกสาร](README.md) · คิวปัจจุบันคือรุ่นพรีเซนต์สี่หน้า; P1–P5 เดิมเก็บเป็นประวัติ

## แผนรุ่นพรีเซนต์

เจ้าของจะสาธิตด้วย notebook เพื่อสมัครงานด้าน IT/data ที่ Police Tero ตั้งเป้าพร้อมส่งเมลภายใน **ตุลาคม 2026** เลือก **แนว A: พื้นสว่าง มืออาชีพ อ่านง่าย**, ภาษาอังกฤษก่อน, มี **Squad / Tactics / Opposition Report / Matchday** และ global club switch เปลี่ยนบริบททั้งเว็บ ค่าเริ่มต้น Tero ใช้ Opposition Report เป็นชื่อออกแบบแทน Team Report: เตรียมเจอคู่แข่งจริงนัดถัดไป หรือเลือกอีกทีมมาศึกษา ไม่ใช่ generic team dashboard

เป้าหมายข้อมูลคือ **Thai League 1/2/3 ทุกโซนและรอบ + FA Cup + League Cup, ฤดูกาล 2026/27 และ 2025/26** ใช้ข้อมูลฟรีเทียบสิ่งที่ทางการเผยแพร่ รวมทะเบียนผู้เล่นที่ยังไม่ลงสนามและเหตุการณ์รายนัด T2 เป็นลำดับแรก แต่ก่อนส่งเมลเจ้าของต้องการให้ทั้งขอบเขตพร้อมร่วมกัน ไม่ตัดลีก/ถ้วย/ปีก่อนเอง และไม่ถือว่าปริมาณ token หรือผล tests พิสูจน์ data availability

**สิ่งที่เปลี่ยนจากคิวเดิม:** Tactics/Board ยังจัดตัวและวาดได้ แต่เป็นงานทดลองชั่วคราว เริ่มรอบใหม่จาก XI นัดล่าสุด ซ่อน Save/Open/library; หน้าอื่นอ่าน/ค้น/กรองได้ ไม่เปิดระบบเขียนรายงานหรือโน้ต Competitions อยู่ใน Matchday ไม่เพิ่มเมนูหลัก ส่วน Planner/Scouting/Training/Staff/Finances และ module อื่นพักจากเดโมโดยเก็บโค้ด/ข้อมูลไว้ งานระบบและ lineage อยู่เบื้องหลัง

ขอบเขต/พฤติกรรมละเอียดอยู่ [Design brief 0.5](design-drafts/PROJECT_GM_DESIGN_DRAFT.md), เกณฑ์พร้อมอยู่ [Release criteria](PILOT_RELEASE_PLAN.md) วันที่เป้าหมายไม่ใช่การรับประกันส่งมอบ; ถ้าแหล่งฟรีขาดข้อมูลต้องรายงานช่องว่างและคุยเจ้าของ ไม่ประกาศครบหรือเติม fact เอง

## สถานะปัจจุบัน — เริ่มพัฒนารุ่นสี่หน้าแล้ว

- **DEMO-2 / ชุดบันทึก5รายพร้อมเสนออนุมัติ — 12 ต.ค.:** [Concrete write proposal](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-supplement-person-write-proposal--12-october-2026) จากread-only inventory04:14:56 Bangkok เสนอ **31inserts =5people/10observations/10officialName-DOB facts/3sources/3policies**, reuse3source-policy pairsเดิมครบทุกfield. Conditional IDs193–197ยังไม่จองหรือบันทึก;192peopleเดิม/121offline mappings/46fully-linked eventsคงเดิม. Focused regression241/241และdocs/ESLintผ่าน. คิวต่อคืออนุมัติซ้อมrollback-onlyเฉพาะ31แถวพร้อมfresh preflight ไม่ถือคำสั่งต่องานครอบคลุมdurable commit; อีก5missing pairs+1holdยังค้างและไม่มีpublication

- **DEMO-2 / เชื่อมคนที่บันทึกแล้วครบชุด — 12 ต.ค.:** [ขยายoffline selection mappingจาก61เป็น121/132](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-corroborated-person-selection-mapping--12-october-2026) โดยคง61เดิมครบและใช้exact committed observationsของ60ใหม่. เชื่อมactorครบ46/51events; draft121แถวคือ65starters/24used subs/32unused subs ไม่ใช่121appearances. **186/186testsผ่าน;0DB reads/writes/allocations/publicationรอบนี้**. เหลือ10missing pairs+1Patcharapol spelling hold; historical DB bindingsยัง0. คิวต่อคือหลักฐาน11รายการ ไม่สร้าง/commitคนเดิมซ้ำ

- **DEMO-2 / บันทึก60คนเพิ่มสำเร็จ — 12 ต.ค.:** เจ้าของอนุมัติcommit v2เฉพาะvalidationแล้ว เพิ่มจริง **310แถว / 0updates / 0deletes**:60people/120observations/120officialName-DOB facts/5sources/5policies; reuse3source-policy pairsเดิม. [อ่านกลับอิสระเวลา03:25:29.032 Bangkok](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-corroborated-person-commit--12-october-2026) ยืนยันทุกแถวและbaselineเดิมครบ คนจาก132เป็น192 (`PLY_000133–PLY_000192` มีจริงแล้ว);64ตารางอื่นและschema/สิทธิ์คงเดิม. Focused tests174/174ผ่าน. **ไม่มีUI/publicationหรือhistorical selection bindingsใหม่**. ขั้นต่อไปต่อoffline mappingจาก60คนที่บันทึกแล้ว ไม่ซ้อม/commit310แถวซ้ำ;10missing pairs+1spelling holdยังต้องหลักฐาน

- **DEMO-2 / ซ้อม60คนและrollbackผ่าน — 12 ต.ค.:** [ซ้อม310แถวบนvalidationแล้วอ่านกลับอิสระ](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-corroborated-person-rehearsal--12-october-2026) เวลา03:00:21.357 Bangkok ยืนยัน **0committed rows**, inventory8ชุด/ตารางอื่น64ตาราง/schemaคงเดิม; คนยัง132. ตรวจพบv1ใช้fact field `fullName` ไม่ตรงschemaก่อนexecute จึงทำv2เป็น `officialName` โดยคงทุกID/valueและ310แถวเท่าเดิม ไม่แก้frozen v1. Tests162/162ผ่าน. **ซ้อมเสร็จ ไม่ซ้ำซ้อมโดยไม่มีdrift; ขั้นต่อไปต้องอนุมัติcommit v2เฉพาะvalidationแยก** ไม่มีUI/publication/membership/selection bindingเพิ่ม

- **DEMO-2 / ข้อเสนอเพิ่ม60คนพร้อมตรวจรับ — 12 ต.ค.:** [เตรียม concrete write proposal แล้ว](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-corroborated-person-write-proposal--12-october-2026) จาก read-only inventory เวลา02:46:08 Bangkok: เสนอ **310 inserts** =60people/120observations/120name-DOB facts/5sources/5policies; reuse3source-policy pairsเดิมโดยไม่แก้ไข. เสนอID133–192แต่ยังไม่จองหรือบันทึก. Tests147/147ผ่านรวมกรณีreuseตรงทุกfield, collision, exact replayและpartial batch. **0DB writes/0UI publication**; คิวต่อคืออนุมัติชุดนี้แล้วซ้อมrollback-onlyพร้อมfresh schema/protected-table checks ไม่ถือapproval57คนเก่าครอบคลุม60คนนี้

- **DEMO-2 / ชุดเสนอคนเพิ่มเติม — 12 ต.ค.:** [ตรวจคู่เอกสารและ canonical collision แล้ว](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-corroborated-person-proposal--12-october-2026) ได้ **60 provisional people / 120 observation stubs**, ยัง0allocated IDs/DB writes. ใช้ inventory validation สดเวลา02:32:07 Bangkok:132คน/17aliases/196observations. แยกชื่อวันเกิดซ้ำ4คนจาก2กลุ่มด้วยแถวที่ปรากฏพร้อมกันในสองนัด; จึงพิจารณา Yannarit จากheldเดิมเป็นข้อเสนอแยกคนได้ ไม่mergeกับYannasit. คิวหลักฐานเหลือ10ยังขาดคู่+1Patcharapol spelling hold; 61mappingsเดิมไม่เปลี่ยน. Regression132/132ผ่าน; ขั้นต่อไปsource-record/policy reuseและexplicit write proposal ไม่ถือว่า60คนนี้อยู่ในDBแล้ว

- **DEMO-2 / หลักฐานนักเตะเพิ่มเป็นชุด — 12 ต.ค.:** [เก็บ Starting Lists ทางการอีก 5 นัดและตรวจครบ 10 หน้า](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-additional-starting-list-corroboration--12-october-2026), สกัด 219 selections. คิว 71 ที่ยังไม่เชื่อมแบ่งเป็น **59 มี exact second-document pair / 10 ยังไม่พบคู่ในชุดนี้ / 2 held เดิม**; ใน 59 มี 3 รายการที่ยังต้องตรวจ same-DOB collision. เป็นหลักฐานเพิ่ม ไม่ใช่อนุมัติคนใหม่; mappings เดิมยัง 61/132, historical DB bindings ยังไม่เพิ่ม และเว็บยังไม่มีข้อมูลเพิ่มจากรอบนี้. Focused regression 112/112 + Python 6/6 ผ่าน; ไม่ย้อนสร้างหรือ commit 57 คนเดิม

- **DEMO-2 / T2 selection mappingจากคนที่บันทึกแล้ว — 11 ต.ค.:** [เตรียมoffline previewครบสามนัด](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-committed-person-selection-mapping--11-october-2026): 4linksเดิม+57ใหม่ = **61/132selections**; อีก71ยังunresolved. เก็บเหตุการณ์51รายการครบและเชื่อมactorได้ครบ21รายการ แยกเข้า/ออกของsubstitutionและไม่ทิ้งactorที่ยังunknown. Draft61แถวมี31starters/13used subs/17unused subs ไม่ตีความว่า61appearances. **97/97testsผ่าน;0DB reads/writesหรือUIpublicationในรอบนี้**. คิวต่อคือcorroborationของ71ที่เหลือ ไม่commitคนชุดเดิมหรือสร้างpreviewเดิมวนซ้ำ

- **DEMO-2 / T2 person commit สำเร็จ — 11 ต.ค.:** เจ้าของอนุมัติให้บันทึกชุดเดิมเฉพาะ validation แล้ว เพิ่มจริง **311 แถว / 0 updates / 0 deletes**: 57 people + 114 observations + 114 name/DOB facts + 13 sources + 13 policies. [อ่านกลับอิสระเวลา 16:02:03.962 Bangkok](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-person-commit--11-october-2026) ยืนยัน exact delta ทุกแถว นักเตะจาก75เป็น132คน (`PLY_000076–PLY_000132` มีจริงแล้ว), baselineเดิมและ64ตารางอื่นคงเดิม พร้อมschema/สิทธิ์เดิม. **ไม่มีpublication/UI change** และ historical event-selection bindingsยัง0; ขั้นต่อไปเตรียมselection/performance mappingจากคนที่มีจริง ไม่ซ้อมหรือcommit311แถวนี้ซ้ำ. ผลrollback-onlyก่อนหน้าเก็บแยกเป็นหลักฐาน ไม่เขียนทับ

- **DEMO-2 / T2 concrete person write proposal — 11 ต.ค. (ก่อนซ้อม/commit):** [ข้อเสนอที่ตรึงไว้](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-concrete-person-write-proposal--11-october-2026) จาก inventory03:12:56 Bangkok เสนอ57คน/311แถว; IDยังไม่จองและ0DB writesเป็นสถานะ ณ ตอนเสนอเท่านั้น. ข้อจำกัด9sourcesมีเวลาเก็บระดับวันและmatch29ไม่มีdirectPDF URLยังคงเดิม. ผลซ้อมและcommitที่อนุมัติภายหลังอยู่checkpointด้านบน ไม่แก้flags/hashesของfrozen proposalให้เหมือนเป็นreceipt

- **DEMO-2 / T2 combined person proposal — 11 ต.ค.:** [รวมข้อเสนอเป็น57รายการแล้ว](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-cross-season-person-proposal--11-october-2026): ตรวจ7different-match pairsเพิ่มกับretained inventory75people/17aliases/82observationsและคิวเต็ม128 ไม่พบexact name/DOB/alias/observed-name collision. รวม50เดิม+7ใหม่เป็น57provisional people/114observation stubs/114name-DOB fact stubs; 2Songmaยังมีexplicit manual classification. พัก2เดิมคือPatcharapolและYannarit; อีก69ยังไม่มีreviewed second pairในarchiveที่ตรวจ. Snapshotยังเป็นread-onlyเวลา01:02:34 Bangkok ไม่ใช่DB readใหม่ในรอบรวม. **ยัง0allocated IDs / 0DB writes / historical DB bindings0ตามbaselineเดิม; 4 reviewed local linksและคิว128ไม่เปลี่ยน**. DEMO-2 ยัง PARTIAL ไม่มีข้อมูลเพิ่มบนเว็บ; ขั้นต่อไปคือsource-record/policyและexplicit write proposal ไม่ย้อนตรวจ7คู่เดิมซ้ำ

- **DEMO-2 / T2 2025/26 shared events committed — 10 ต.ค.:** หลังเจ้าของอนุมัติเฉพาะสามนัด บันทึกจริง **6 inserts / 0 updates / 0 deletes** ลง validation แล้ว [อ่านกลับตรวจครบทุกแถว](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-shared-event-commit--10-october-2026) เวลา **16:00:04 Bangkok**. มี shared events 37039/37038/37037 และผล revision1 แล้ว; สองตารางเป้าหมายจาก8เป็น11แถว โดย baseline เดิมไม่เปลี่ยน, foundation13 + protected19 คงเดิม. ยังไม่มี player/performance/report/private-fixture/audience ใหม่ และฤดูกาลย้อนหลังยังไม่เปิดใน UI. คิวต่อคือ person identity ของ selections ไม่ใช่ซ้อม/commit หกแถวนี้ซ้ำ

- **DEMO-2 / T2 2025/26 shared-event rehearsal — 10 ต.ค. (ก่อน commit):** [ซ้อมสามนัดบน validation และย้อนคืนแล้ว](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-shared-event-rehearsal--10-october-2026): **3 event identities + 3 result revisions = 6 tentative inserts / 0 committed rows ของรอบซ้อม**. บังคับ constraints/เทียบทุกแถวก่อน `ROLLBACK`; อ่านใหม่เวลา 14:47:10 Bangkok ยืนยันสองตารางเป้าหมายคืน baseline, foundation 13 ตารางและข้อมูลสำคัญอีก 19 ตารางไม่เปลี่ยน. ผล commit ที่เจ้าของอนุมัติภายหลังแยกด้านบน ไม่เขียนทับ receipt รอบซ้อมหรือถือว่า approval ครอบคลุม audience

- **DEMO-2 / T2 2025/26 shared event crosswalk — 10 ต.ค.:** [เตรียมสามนัดบน foundation ที่มีจริงแล้ว](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-shared-event-crosswalk--10-october-2026): fresh read-only DB 08:45 Bangkok ยืนยัน edition/หกทีม/ordered provider IDs และไม่พบ identity/report-link collision. ได้ **3 proposed event identities / 0 writes**, ผูก source hashes และ regenerate PDF extraction ตรงชุดเดิม. ยังไม่สร้าง event/player/report, ไม่เปิด audience/ฤดูกาลเก่าใน UI และ 132 selections ยังรอ person identity; รอบนี้ไม่ได้เพิ่มข้อมูลที่ผู้ใช้เห็น

- **DEMO-2 / T2 2025/26 foundation committed — 10 ต.ค.:** หลังเจ้าของอนุมัติเฉพาะชุด foundation บันทึกจริง **66 inserts / 0 updates / 0 deletes** ลง validation และ [อ่านกลับยืนยันครบ](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-foundation-commit--10-october-2026) เวลา 06:34:26 Bangkok. มี football season 2025/26 / T2 edition 208 / participants 18 ทีมแล้ว; reuse 17 clubs + Trat ใหม่ พร้อมรายละเอียด prior SBT. แถวเดิมใน foundation 13 ตารางไม่ถูกแก้และ fingerprint ข้อมูลสำคัญอีก 21 ตารางคงเดิม. ยังไม่มี players/matches/events/reports ปีเก่าเพิ่ม ไม่เปิดฤดูกาลใน UI หรือเปลี่ยนสิทธิ์. คิวต่อคือ explicit event crosswalk ของสามนัด ไม่รันชุด 66 แถวซ้ำ

- **DEMO-2 / T2 2025/26 foundation rehearsal — 10 ต.ค. (ก่อน commit):** [ซ้อมบน validation จริงและย้อนคืนผ่าน](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-foundation-rehearsal--10-october-2026): insert ชั่วคราวครบ **66 แถว**, บังคับ deferred constraints และตรวจ exact delta ก่อน `ROLLBACK`; อ่านใหม่อีก transaction ยืนยัน foundation 13 ตารางคืน baseline และ fingerprint ข้อมูลสำคัญ 21 ตารางคงเดิม. **Committed rows ของรอบซ้อม = 0**; approval/commit ที่เกิดภายหลังแยกเป็น checkpoint ด้านบน ไม่เขียนทับ receipt รอบซ้อม

- **DEMO-2 / T2 2025/26 foundation proposal — 10 ต.ค.:** [ชุดเพิ่มข้อมูลแบบ offline](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-foundation-proposal--10-october-2026) พร้อมตรวจแล้ว: เทียบ official bilingual participants ทั้ง 18 กับ canonical inventory สด 05:24 Bangkok ได้ **17 existing clubs + 1 proposed Trat**, พร้อม football season 2025/26 / edition 208 / 18 participants. Delta **66 proposed inserts / 0 conflicts / 0 updates/deletes**, exact replay เป็น 66 no-ops และ partial/conflicting replay ต้องหยุด; focused tests **97/97 ผ่าน**. Mahasarakham SBT พิจารณาเฉพาะปีเก่า ไม่แก้ CC ปีปัจจุบัน; ไม่มี global provider aliases, person/event bindings หรือ DB writes และเว็บยังไม่มีข้อมูลปีเก่าเพิ่ม. Dry-run 3 นัด / 132 selections และ 5 person candidates เดิมยังเป็นคิวต่อ ไม่ใช่ผล import

- **DEMO-2 / T2 2025/26 event review batch 02 — 10 ต.ค.:** ตรวจ 14 PDFs ครบ 28 หน้าและผูก manual review กับ bytes/แถวจริงแล้ว: **312 selections / 182 event rows → 119 candidate events** (61 substitutions, 28 goals รวม penalty/own goal, 30 yellows) พร้อมแยก 1 direct red และ 1 unresolved. **3 นัดผ่าน extraction checks / 4 นัดพักตรวจ** เรื่องชื่อไม่ตรง ประตูกำกวม และ direct-red contract; ดู [ผลและข้อจำกัด](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-event-review-batch-02--10-october-2026). ทุกนัดยัง `canImport=false`, ไม่มี identity binding หรือข้อมูลเพิ่มในเว็บ/DB

- **DEMO-2 / T2 2025/26 extraction — 9 ต.ค.:** ตัวอ่านเดิมอ่าน 6 PDFs ได้ครบ 131 selection rows / 94 event rows และจับคู่เปลี่ยนตัว 30 ครั้ง; สองนัดผ่าน checks ของชุดตัวอย่าง นัดชิงยังแยก 10 shootout observations + 1 unresolved event ไม่บวกเป็นประตู. เก็บ [candidate/manual review และข้อจำกัด](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-extraction-compatibility--9-october-2026) ไว้แล้ว ทุกนัด `canImport=false` ไม่ได้เติมเว็บ/ฐานข้อมูล
- **DEMO-2 / T2 2025/26 report availability batch 02 — 9 ต.ค.:** เพิ่ม 7 นัด / 14 PDFs และตรวจภาพครบ 28 หน้า รวม ledger สะสม **10 นัด / 20 เอกสาร มีตัวอย่างครบ 18 ทีม**; 20/624 result slots archived อีก 604 ยังไม่ตรวจ และ 2 slots ของ unresolved 35804 แยกเดิม. เก็บ original ledger/review/candidate ไม่เขียนทับ ณ ขั้น availability ตัวอ่านตารางอ่านชุดใหม่ได้ 312 selection rows / 182 event rows; manual review เสร็จใน follow-up 10 ต.ค. ด้านบน; ดู [หลักฐานชุดเพิ่ม](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-report-availability-batch-02--9-october-2026). ครบทีมในตัวอย่างไม่ใช่ครบฤดูกาล และยังไม่ได้เติมเว็บ/DB
- **DEMO-2 / T2 2025/26 inventory — 9 ต.ค.:** เดิน official edition 208 ครบ 8 หน้า / 313 IDs = รอบลีก 307 + playoff 6; results อีก 8 หน้า / 312 IDs = ลีก 306 + playoff 6. ทั้ง 18 participant mappings ตรงกัน ไม่มี match ID ซ้ำ; ID 35804 เป็น record เดียวที่ไม่อยู่ใน results ต้องเก็บ unresolved ไม่ลบหรือสร้างผลเอง มี [หลักฐานและ offline auditor](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-inventory--9-october-2026) แล้ว ผ่านเฉพาะ inventory ภายใน filter ไม่ใช่รายงาน/ทะเบียนครบหรือข้อมูลที่เว็บอ่านเพิ่ม
- **DEMO-3 / Tero Profile — 9 ต.ค.:** เพิ่ม exact roster-row bindings 15/33 จากการตรวจแถวใหม่และอ่านหลักฐาน publication เดิมแบบ SELECT-only แยกกัน; อีก 18 ยังไม่เชื่อม รวม artifact ทั้งสามทีม 60 bindings โดยคง Pattaya/Phrae 45 เดิมและ own-Tero baseline 30 คน ไม่สร้าง player/แก้ชื่อหรือเบอร์/เขียน DB ดู [หลักฐานและข้อจำกัด](TEAM_SQUAD_COVERAGE.md#tero-exact-row-history-links--9-october-2026) ผล QC รอบนี้อยู่ด้านล่าง
- หลังเจ้าของอนุมัติให้ลุยต่อ เริ่ม **DEMO-3 ชิ้นแรก**: เมนูหลักเหลือ Squad / Tactics / Opposition Report / Matchday และเพิ่ม `/#opposition` บนโครงเดิม; routes/data ของ module ที่พักยังอยู่ ไม่ลบข้อมูล
- Opposition Report มี Next opponent / Explore opponent, Briefing / Lineups / Players / Matches; เลือกคู่แข่งอื่นไม่เปลี่ยนทีมหลักและไม่ยืมวัน/สนามของนัดจริง ผู้เล่นเปิด Profile ต่อได้ รายงานใช้ reader/revision guard เดิม; Lineups เริ่มจากนัดล่าสุดและเลือกนัดก่อนหน้าที่มีรายงานได้ พร้อมวันที่ของนัดนั้น ไม่เดา formation/captain/assists
- **DEMO-3 ชิ้นต่อมา — บริบททีมหลัก:** เพิ่ม Main club / Season ใน shell และเมนูจอเล็ก ใช้ public club IDs แยกจาก Account workspace; เลือก 18 ทีม T2 แล้ว Squad/Profile, Opposition Report และ Matchday/Competitions ใช้ทีมเดียวกัน ลิงก์/Back/reload พกบริบทไปด้วย การเปลี่ยนทีมล้างผู้เล่น/คู่แข่ง/แมตช์ที่เลือกไว้ของทีมเก่าโดยไม่เปลี่ยนสิทธิ์บัญชี
- **ขอบเขต runtime รอบนี้:** อ่าน catalogue/rosters/report slice ที่มีอยู่ของ T2 2026/27 เท่านั้น ไม่ใช่ข้อมูลสดครบสองฤดูกาล/ทุกลีก; 2025/26 ยังเลือกไม่ได้และ deep link ไปปีที่ไม่มีข้อมูลแสดง empty state ไม่ใช้ข้อมูลปีปัจจุบันแทน leaders ที่มี coverage พอ และ cross-competition context ยังไม่เสร็จ
- **Temporary Tactics/Board ชิ้นแรก:** public context ทุกทีมใช้ editor ทดลองจากรายชื่อนัดที่อ่านได้ ไม่เปิดแผน workspace เดิม; ปรับ formation/สลับตัว/วาด/Undo/Redo ได้ ซ่อน Save/Open/library/File และไม่เรียก API เก็บแผน ไม่เขียน storage; แผนเก่าและ legacy editor ยังอยู่โดยไม่ลบ การเลือกผู้เล่นรอบนี้จำกัดคนในรายงานนัดนั้น ไม่ merge ทะเบียนจากชื่อ/เบอร์เอง
- อายุงานทดลองรอบนี้คือหน้า Tactics ที่เปิดอยู่: Line Up ↔ Board คงงาน, Reset ต้องยืนยัน, ออกจากหน้า/รีโหลดเริ่มใหม่; BFCache หรือกลับมาข้ามวันกรุงเทพฯ ต้องเริ่มรอบใหม่ การคงงานข้าม Profile/หน้าอื่นตามข้อเสนอเดิมยังไม่ได้ทำ; authenticated normal-path QC ผ่าน Tero/Phrae/Pattaya บน desktop/iPad จำลองแล้ว ไม่ใช่ owner acceptance ของทุก state
- งานรุ่นสี่หน้าไม่เปลี่ยนสิทธิ์ฐานข้อมูล เปิด scheduler ซื้อบริการ ส่งอีเมล หรือ deploy; การนำเข้าข้อมูล foundation ที่อนุมัติภายหลังระบุขอบเขตและผลใน checkpoint ด้านบน ไม่รวม player/event publication
- [DEMO-2 source audit 7 ต.ค.](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md): พบ edition IDs ครบสิบรายการ–ฤดูกาลและ count metadata; เปิด PDF ตัวอย่างปัจจุบัน T3/FA/League Cup เพิ่มแล้ว **ยังไม่ครบ registrations/assists/report availability/ทุก stage**; จำนวนทีมบอลถ้วยที่ประกาศกับที่ลง provider ยังต่างกัน และ T3 สองปีใช้โครงรอบต่างกัน ไม่อ้างว่าพร้อมนำเข้าครบประเทศ
- หลักฐานก่อนเปลี่ยนขอบเขตยังใช้ประกอบได้: [catalog freshness QC](PIPE03_COMBINED_PUBLICATION.md#catalog-revalidation-and-missing-visibility--7-october-2026) ผ่าน normal-path desktop/iPad จำลองและ 44/44 focused tests; นี่ไม่ใช่ QC global club switch/temporary plans/ข้อมูลทั้งประเทศสองฤดูกาล
- snapshot/manifest/batch และ unresolved identity เดิมไม่ถูกลบ ไม่ replay import เพียงเพราะเปลี่ยนแผน; coverage ณ วันพรีเซนต์ยังต้องตรวจใหม่
- **DEMO-2 reconciliation รอบแรก + DEMO-3 แก้ช่องว่างรายชื่อ:** ตรวจ local 18 ทีม / 666 roster observations เทียบ 35 รายงาน / 1,525 matchday selections แล้ว พบ 4 selections ไม่มีคู่เทียบใน snapshot และไม่สร้าง identity เอง; เชื่อม Tero 33 observations ให้ดูเป็นคู่แข่งได้แล้ว โดยยังเก็บ canonical Squad/Profile เดิมแยก ดูผล/ข้อจำกัดด้านล่าง

## ลำดับปัจจุบันและจุดตัดสินใจ

รหัส **DEMO-1–5** แทนคิว P1–P5 สำหรับรุ่นนำเสนอ ไม่ได้สร้าง pipeline ชุดใหม่ งานภาพกับ source audit ทำคู่ขนานได้ แต่ development ต้องรอภาพ/พฤติกรรมที่อนุมัติ และการเผยแพร่ข้อมูลยังผ่านขอบเขตสิทธิ์เดิม

| ลำดับ | งาน / ประโยชน์ | เกณฑ์ผ่านและสถานะ |
|---|---|---|
| **DEMO-1 · ขอบเขตและภาพเสนอ** | สรุปบทสนทนาเป็น brief เดียว แล้วเสนอ shell/global switch และภาพสี่หน้า + Profile/Board/Competitions/Report | **ตอนนี้:** หน้าอื่นรับทิศทางแล้ว คงไว้ขัดทีละส่วน; Opposition Report r2 ปรับตาม feedback ให้เตรียมเจอคู่แข่ง ไม่ใช่ดูทีมเฉย ๆ; ข้อเสนอ session/default/switch states และภาพ Fixtures/รอบถ้วยยังต้องขัด ไม่ใช้ภาพ Save/Open เก่าแทนภาพอนุมัติ |
| **DEMO-2 · ตรวจแหล่งและความครบสองฤดูกาล** | inventory รายการ/edition/ทุกทีม/ทะเบียน/โปรแกรม/รายงาน/fields พร้อมดูความเสถียรและเวลาที่แหล่งเผยแพร่จริง เริ่ม T2 แต่สำรวจรายการอื่นคู่ขนาน | **PARTIAL:** audit สิบ editions; T2 ปีก่อนมี filtered inventory 313 IDs / 312 results และ archive 29/624 EN slots (10คู่เดิม+9Starting Lists) มีตัวอย่างครบ18ทีม; event reviewตัวอย่าง10นัดเสร็จแต่ยังมีheld issues. บันทึกคนสองชุด57+60แล้วในvalidation รวม192คน; offline mapping121/132แล้ว เหลือ11unresolved (5มี31-row write proposalรออนุมัติซ้อม/ยังไม่บันทึก/5ขาดคู่/1hold) และhistorical DB selection bindingsยัง0 ไม่ใช่ข้อมูลครบหรือเผยแพร่แล้ว. เหลือfixture/player identity review, direct-red contract, availability595slots, editionอื่น/ทะเบียนคนไม่ลงเล่นและassists ก่อนอ้างcompletenessหรือเปิดbulk import |
| **DEMO-3 · ทำสี่หน้าและบริบททีมร่วม** | หลังรับภาพ พัฒนา incremental: shell/global club → Squad/Profile → Tactics/Board ชั่วคราว → Opposition Report → Matchday/Competitions/Report; ตรวจหน้าละ workflow | เปลี่ยนทีม/ฤดูกาลแล้วทุกหน้าอ่านถูกบริบท, Next opponent มาจากโปรแกรมจริง/Explore ไม่สร้างแมตช์, เดินหน้า–กลับ/response ช้าไม่ปนทีม, ทดลองแผนไม่เขียน DB, ไม่มีเมนูหลงจากขอบเขต; reuse ของที่ผ่านแล้ว |
| **DEMO-4 · เติมข้อมูลและอัปเดตหลังเกม** | หลัง source/mapping/target พร้อม ขยายจาก pipeline เดิมเป็น batches หลายทีม, เชื่อมสองฤดูกาลและยอดรวม, ตามผล/รายงาน/การแก้ไขทางการ | source approvals + dry-run/diff + controlled publication + readback/replay + UI parity ครบตามแต่ละ batch; การรันอัตโนมัติต้องมี runtime/ความถี่/monitoring และอนุมัติแยก ไม่มี SLA ที่เดาเอง |
| **DEMO-5 · ซ้อมนำเสนอและตรวจรับรวม** | สาธิต Tero → สโมสรอื่น → ย้อนฤดูกาล → คู่แข่ง → แมตช์ → ทดลองแผน บน notebook เจ้าของ | ผ่าน [เกณฑ์นำเสนอ](PILOT_RELEASE_PLAN.md) ทั้ง UI/data/freshness และเจ้าของรับ; ถ้าข้อมูลไม่ครบตาม scope ให้คุย ไม่ลดเหลือ T2 หรือหนึ่งฤดูกาลเพื่อปิดงาน |

DEMO-3 และ DEMO-4 เดินคู่ขนานหลัง dependencies ของแต่ละชิ้นพร้อมได้ ไม่ต้องรอข้อมูลทุกลีกครบก่อนเริ่มออกแบบ; แต่การส่งมอบรวมต้องตรงเป้าหมายทั้งสองฤดูกาล หลังพักคุยเรื่องลำดับพัฒนา เจ้าของอนุมัติให้เดินต่อแบบ **เป้าหมายผู้ใช้ → ตรวจข้อมูลพร้อมออกแบบ UX → data/API contract → ทำเส้นทางใช้งานให้ครบ → QC/ขัดภาพ** ลง public viewing context และ temporary Tactics ชิ้นแรกบนข้อมูลที่มีแล้ว หลัง authenticated normal-path QC ผ่าน คิวตรงหน้าคือ **reconcile ทะเบียนนักเตะ T2 กับรายชื่อรายนัดและ coverage สองฤดูกาล**: ระบุ official observation/canonical binding ที่มีจริง ช่องว่างชื่อ/เบอร์/สถิติ และ dry-run ก่อนนำเข้า ไม่ merge จากชื่อเองหรือทำอันดับจาก subset ระหว่างนั้นให้เจ้าของลองอายุร่าง/รายชื่อเลือกของโหมดทดลอง; การคงร่างข้ามหน้ายังเป็นข้อเสนอ ไม่ถามโครงสี่หน้าซ้ำ ไม่กลับไปขยาย Plans/Save/Open ตามคิวประวัติ และไม่ตัด T1/T3/ถ้วย/ปีก่อนออกจากเป้าหมายรวม

### Roster reconciliation — 7 ตุลาคม 2026

- ใช้ [preview เดิมแบบทั้งลีก](../scripts/preview-match-player-links.mjs) เพิ่ม `--league --summary` ไม่สร้าง ingestion pipeline ซ้อน: read-only/offline, แยก edition/club/snapshot/hash/date, ไม่ merge ชื่อหรือเบอร์, snapshot ซ้ำ/เปลี่ยนไม่รับ binding เดิม; [ผลและรายการช่องว่าง](TEAM_SQUAD_COVERAGE.md#t2-roster-reconciliation--7-october-2026)
- 18 ทีม / 666 observations / 35 archived reports / 1,525 selections: exact candidates 326, ชื่อหรือเบอร์ต้องตรวจ 1,195, ไม่มี candidate 4; ตัวเลขไม่ใช่ unique players/appearances/ทะเบียนครบ และ 45 roster bindings คือหลักฐาน Pattaya/Phrae เดิม ไม่ได้สร้าง canonical match links ใหม่
- แก้ omission ใน public roster reader: main club Phrae → Explore Police Tero → Players/Profile อ่าน 33 rows ได้ ไม่เพิ่ม navigation หรือ write controls; snapshot Tero ใช้ 30 ก.ย. แยกจาก 17 ทีม 25 ก.ย. และประเทศ TL แสดง Timor-Leste
- canonical own-Tero Squad ยัง 30 baseline players (cutoff 26 ส.ค.) ไม่ถูกเปลี่ยน: พบข้อแตกต่าง #1 Chawin/Rattanai และ Thanakrit #40/#14 จึงต้องพิสูจน์ identity/effective dates ก่อนย้ายประวัติหรือแทนรายชื่อ ข้อมูล Tactics ยังเป็นรายชื่อตามรายงานนัด ไม่ผูกเข้าคนเดิมโดยเดา
- ตรวจ [official Tero สองฤดูกาล](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#police-tero-roster-spot-check--7-october-2026) เพิ่ม: ปัจจุบัน 33 rows ยืนยัน observation เดิม; ปีก่อนแม้ใช้ tournamentTeam ที่ถูกกลับมีเพียงหกแถว จึงยังไม่รับรองทะเบียน/coverage ไม่ใช้ฤดูกาลปัจจุบันเติมปีก่อน
- focused regression รอบ implementation **101/101 ผ่าน**, typecheck/build และ changed-file ESLint ผ่าน; component regression ครอบคลุม Phrae → Tero Players → Profile → Back, own-club boundary เดิม, snapshot references และรูปแบบปี `2026/27`/`2026/2027` ที่ต้องไม่ถูกนับเป็น missing roster โดยผิดพลาด; docs checker 0 errors/0 warnings และ diff check ผ่าน ทั้งหมดไม่ใช่ full-suite/release acceptance ขณะนั้น browser QC รอ Login ต่อมา owner เข้าแล้วและตรวจ normal path ผ่านตามรายการถัดไป
- **Authenticated follow-up:** desktop 1440×900 เลือก Phrae → Opposition → Explore Tero → Players แสดง 33 → เปิด Rattanai #1 → reload URL (snapshot 30 ก.ย.) → Back คง Phrae/Tero และไม่มี biography/history ของ Chawin ปน; ค้น Pedro → Profile → Back คงคำค้นและ focus พร้อมประเทศ Timor-Leste iPad จำลอง 1180×820 กด End ในตารางเลื่อน 1,691px/page Y 0 ถึง Suriya #99; เปิด Profile/Back คืนแถว/focus/scroll เดิม แล้ว Back to next opponent คืน Kanchanaburi นัด 9 ต.ค. ตาม catalog เดิม ไม่ใช่ physical iPad/touch หรือความสดของโปรแกรม
- ขนาด document เท่ากับ viewport ทั้งสองขนาดและ error log ที่อ่านว่าง คืน Tero Squad/viewport เดิมแล้ว **ข้อสังเกต UX ยังไม่ปิด:** Profile ซ้อนใต้ header ของ Opposition ใช้ Fit จนตัวอักษรเล็กและเหลือที่ว่างขวา แม้ข้อมูล/ปุ่มยังทำงาน จึงไม่เรียกว่าผ่านความอ่านง่ายหรือ owner acceptance ทั้งหน้า
- [Fresh official roster recheck](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#muangthongchiangmai-roster-gap-recheck--7-october-2026) Muangthong 30 / Chiangmai 35 rows ยังไม่พบ #39/#70 ที่อยู่ในรายงาน; เก็บ source discrepancy ไม่สร้างคน/ลบ selection หรือคัดลอกสถิติใหม่เข้าระบบ
- เพิ่ม [Tero review packet](TEAM_SQUAD_COVERAGE.md#tero-roster-binding-review-packet) ใน preview เดิม (`--tero-review`): 33 observations มี 15 canonical candidates จาก 48 match selections ที่เคยตรวจแล้ว อีก 18 ยังไม่มี reviewed canonical link แต่ **roster bindings ที่อนุมัติยังเป็น 0/33** เพราะการรับรอง match identity เดิมไม่ได้ครอบคลุม snapshot-row นี้; ทุกแถว review-only ไม่เปลี่ยน Squad/Profile/history เอง เก็บ bilingual/PDF/hash และข้อแตกต่างเบอร์เสื้อไว้ครบ
- focused tests ของ review packet/registry/reader/artifact/local evidence/candidate รอบนี้ **23/23 ผ่าน** และ scoped ESLint ผ่าน; default Pattaya/Phrae preview ยัง 84 observations / 45 linked / 39 unresolved ไม่ใช่ผล full suite หรือ fresh DB receipt/readback และไม่ได้ทำให้ข้อมูลปัจจุบันครบขึ้น
- ไม่แก้ raw snapshots, receipt/manifest, canonical roster, สิทธิ์, DB, scheduler หรือ deployment

**คิวตรงหน้า:** foundation66, shared event/result6แถวของ37039/37038/37037 และ **person/source batches311+310แถว** ได้รับอนุมัติ บันทึกจริง และอ่านกลับครบแล้ว. เพิ่มcanonical people57+60คน รวมvalidation192คนตามreceipt แต่ยังไม่ได้ผูกhistorical selectionsในDB. จาก132selectionsมี4reviewed local linksเดิม+57คนชุดแรก+60คนชุดถัดมา=**121mappingsแบบoffline**; อีก11แบ่งเป็น5มีconcrete write proposal31แถวแล้วรออนุมัติซ้อม,5ยังขาดคู่เอกสาร,1spelling hold. เชื่อมactorครบ46/51eventsโดยไม่ทิ้งอีก5. **Historical event-selection bindingsในDBยัง0** ไม่ตีความว่าไม่มีcanonical people. ไม่replaycommitสองชุดหรือวนสร้างpreviewเดิมโดยไม่มีdrift; DEMO-2ยังPARTIALและยังไม่เพิ่มข้อมูลที่ผู้ใช้เห็นจากbatchนี้

1. **รออนุมัติซ้อม31แถวเฉพาะvalidation:** [Supplement write proposal](../data-staging/thai-league-2/2025-26/edition-208-supplement-person-write-proposal-20261012.json) เตรียมครบแล้ว (5people/10observations/10facts/3sources/3policies;reuse3source-policy pairs). หลังอนุมัติ ตรวจfresh inventory/schema/protected-table fingerprintsก่อนrollback-only rehearsal และอ่านกลับอิสระ; commitต้องอนุมัติแยกหลังซ้อม ไม่สร้างproposalเดิมวนซ้ำโดยไม่มีdrift. อีก5missing pairs+Patcharapol holdยังค้นหลักฐานต่อได้ ไม่มีmembership/DBselection bindings/publicationเพิ่มจากชุดนี้
2. **เตรียม report/performance write เมื่อidentityครบตามขอบเขต:** มี121draft selectionsและ51source eventsในpreviewแล้ว;46eventsระบุตัวactorครบ อีก5ยังมีactorไม่ครบ. ไม่เผยแพร่รายงานสามนัดที่ยังมี11unresolved. ตรวจtarget revisions/hashes/dependenciesและfresh inventoryก่อนเสนอwrite batch;minutes/assistsยังunknown ไม่ทำอันดับ/season totalsจากsubset ไม่เปิดaudience/ฤดูกาลในUIเอง
3. **คิว evidence ที่ยังค้าง:** Original 37042/37386 อยู่ในคิวของมัน; 37031 ต้อง direct-red contract, 37045 ชื่อ #98 และ 37041 NETIPONG/NETIPHONG รอ evidence, 37032 order1 unresolved. Ledgerเดิม20 EN documents +corroboration Matchday33อีก5 +Matchday32อีก4 Starting Listsไม่ซ้ำ = **29/624 result document slots** ที่เก็บแล้ว; อีก595ยังไม่ตรวจ (ไม่ใช่29รายงานครบคู่). Final #312 ambiguity/shootout และ ID35804 แยก unresolved. T1/T3/สองถ้วย/ทั้งสองปีและทะเบียน/assists ยังเป็นเป้าหมายเดิม ไม่ปิด DEMO-2/DEMO-4

Foundation, event และ person commit receipts เป็นหลักฐานถาวร ไม่ใช่ absent-baseline อีกแล้ว; ไม่มี automatic delete/retry path. ถ้าผลเขียนใดไม่ชัดต้อง reconcile live complete/absent/partial ก่อน และการย้อนถาวรต้องอนุมัติใหม่หลังตรวจ row images/ทุก incoming dependency. Canonical person/source facts ไม่ใช่ membership, historical selection binding หรือสิทธิ์เผยแพร่

### T2 previous-season extraction — 9 ตุลาคม 2026

- Reuse shared PDF reader เดิมและเพิ่ม checksum/context-gated offline CLI พร้อม manual icon review; candidate เก็บ provider ID แยก printed Match No. และไม่รับ metadata/event-type defaults ของปีปัจจุบันมาใช้กับปีเก่า
- 37042/301 และ 37386/307 ผ่าน extraction checks ชุดนี้; 37385/312 ยังมี 1 unresolved และ 10 shootout observations แยก ไม่พร้อมทั้งนัด. ทั้งสามยังต้องมี fixture/player identity review ก่อน publication และไม่สร้าง minutes/assists/อันดับจาก subset
- รายละเอียด original PDFs, candidate, วิธีทำซ้ำและ QC อยู่ [source audit](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-extraction-compatibility--9-october-2026). รอบนี้แก้เฉพาะ offline extraction/data/docs ไม่เปลี่ยน runtime/auth/DB หรือหน้าเว็บ

### T2 previous-season report availability — 9 ตุลาคม 2026

- เพิ่ม [dated ledger](../data-staging/thai-league-2/2025-26/edition-208-report-availability-observation.json) และ [offline auditor](../scripts/audit-report-availability.mjs) ผูก exact inventory SHA-256; 3 นัด / 5 ทีม / 6 เอกสาร EN เก็บ bytes/hash และตรวจภาพครบ 12 หน้า ไม่ตีความปุ่ม enabled หรือ request timeout ว่าเปิดได้/เอกสารไม่มี
- ผลจริง `integrityOk=true`, 6 available+archived / 618 result slots not_checked; อีก 2 slots ของ 35804 แยก unresolved. คู่เอกสาร Tero 37389 ที่เคยอ่านยังอยู่ในหลักฐานเดิม แต่ยังไม่ได้เพิ่มเข้า ledger ใหม่นี้ ไม่ประกาศ coverage ย้อนหลังแทนการบันทึก attempt/archive
- พบ edge cases ที่ต้องตรวจ parser ก่อนขยาย: bench ต่อหน้าสอง/จำนวนไม่เท่ากัน, final shoot-out แสดงนาที 0 และเหตุการณ์เวลาเพิ่ม; รายละเอียดและเอกสารต้นฉบับอยู่ [source audit](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#t2-previous-season-report-availability--9-october-2026). นี่คือ availability/context QC ไม่ใช่ structured event approval
- ไม่เปลี่ยน runtime/DB/auth/publication/scheduler/deploy และไม่รัน application build ซ้ำสำหรับ offline CLI/data/docs; `canImport=false`, `allScopeComplete=false` คงเดิม

### T2 previous-season inventory — 9 ตุลาคม 2026

- ตรวจ source แบบอ่านอย่างเดียวครอบคลุมทั้ง 18 ทีม: inventory 313 provider IDs / 2 stages, results 312 IDs; รอบลีก 306 results มีคู่เหย้า–เยือนไม่ซ้ำและทีมละ 17 home + 17 away; playoff 6 ไม่ใช่ 7. เก็บทั้ง ID 35804 และ 34526 ของคู่ Mahasarakham–Kasetsart เพราะเป็นคนละ record ไม่อนุมานการแทนที่เอง
- เก็บ [selected-field observation](../data-staging/thai-league-2/2025-26/edition-208-inventory-observation.json) + [offline auditor](../scripts/audit-edition-inventory.mjs); ถอดข้อมูลตรวจ checksum กับ browser แล้วตรงกัน ไม่มี raw-byte archive/เวลาตรวจแยกหน้า จึงไม่เรียก atomic snapshot. ตรวจครบเฉพาะ `only_valid_match=true` ไม่ใช่ยืนยันแมตช์นอก filter
- ตัวตรวจและ tests ไม่ fetch/เขียนไฟล์/DB ไม่ hardcode จำนวนแมตช์ต่อฤดูกาล และคง `canImport=false`, report availability/registrations unknown. ไม่มี runtime/auth/API/schema/publication/scheduler/deploy changes ในรอบนี้ จึงไม่รัน application build ซ้ำ
- Focused auditor tests **19/19 ผ่าน**: รวม dated edition 208 observation, pagination/ID/count/type failures และกัน participant-source ผิดฤดูกาล/วันที่เสีย/ขอบเขตขัดกันที่พบจาก independent review; scoped ESLint 0 errors/warnings, docs checker 165 MD / 13 active / 1,013 links (234 external ไม่ได้ตรวจ online) ผ่าน 0 errors/warnings. เป็น offline regression ไม่ใช่ full application suite หรือ report-content QC

### Tero exact-row binding — 9 ตุลาคม 2026

- **เพื่ออะไร:** main club อื่น → Explore Tero → Players → Profile เปิดประวัติของคนเดิมที่มีหลักฐานแล้วได้ ไม่สร้างสำเนานักเตะหรือยกข้อมูล Chawin ไปให้ Rattanai #1
- บันทึก review `TERO_ROSTER_EXACT_ROWS_20261009` ครบ 15 mappings และคงความต่างเบอร์เสื้อ 3 คน/ชื่อไทย Suriya; proposal `--tero-review` เดิมยัง 0 approved ตามหน้าที่ ไม่แก้ผลในอดีตให้เป็น approval ใหม่
- อ่าน validation DB จริง 9 ต.ค. 01:55 Bangkok: original NEXT4 manifest ตรง, events/reports 4 ชุด current/published revision 1, performance payloads 70 และ canonical name/DOB 15 คนตรงทั้งหมด; read-only transaction/6 parameterized SELECTs/local timeouts/rollback ตามแนวทาง Supabase ไม่มี replay/import/DDL/DML หรือ audience changes
- runtime artifact v2 เพิ่ม Tero 15 bindings สถานะ `REVIEWED_SNAPSHOT_EXISTING_PUBLICATION` แยกจาก legacy `COMMITTED_VALIDATION` ไม่มี receipt ปลอม; exact dataset/snapshot/row guard เดิมยังทำงาน อ่านประวัติผ่าน authenticated API/revision guard เดิม ไม่เปลี่ยนสิทธิ์
- focused regression **156/156 ผ่าน** ใน 16 test files: read-only audit, exact proof/row guards, legacy parity, Anipong → Rattanai → Suriya/late response, Profile/history/fit, navigation และ public/private boundary; typecheck/build/scoped ESLint ผ่าน ไม่ใช่ full suite หรือ UI acceptance
- offline league reconciliation ยัง 18 ทีม / 666 observations / 35 รายงาน / 1,525 selections โดย reviewed roster bindings เป็น 60 และ canonical selection links ที่ preview สร้างยัง 0; registration total ยัง null/allScopeComplete false ตรวจเอกสาร 165 MD / 13 active / 998 links ผ่าน 0 errors/0 warnings และ diff check ผ่าน (มี CRLF warnings เดิม)
- **Browser QC รอบแรกติด Login; follow-up หลังเจ้าของเข้าสู่ระบบ 9 ต.ค.:** ตรวจเว็บจริงที่ localhost:3000 ด้วยบัญชีเดิม ไม่ใช้ fixture reader แทน API: main club Phrae → Explore Tero → Players 33 → Anipong #18 แสดง 4 reviewed matches / Started ทั้งสี่แถว; Thanakrit #14 แสดง 2 แถว (15 ก.ย. Substitute used, 6 ก.ย. Unused substitute) และ reload deep link คงคน/ทีม/สองแถว; Rattanai #1 แสดงไม่มีประวัติ ไม่รับแถวหรือ biography ของ Chawin/คนก่อนหน้า
- **Desktop 1440×900:** Back จาก Anipong คืนคำค้น/ตำแหน่ง GK/การเรียงชื่อและ focus เดิม; End ใน Match history rows เลื่อนเฉพาะตารางประมาณ 197px โดย content/page Y เป็น 0 การคืน filter นี้เป็น navigation ใน session เดิม ไม่อ้างว่าคง filter หลัง reload
- **iPad landscape จำลอง 1180×820:** เปิด Suriya #99 แสดง 4 reviewed matches / Unused substitute ทุกแถว ไม่ตีความเป็นลงสนาม 4 นัด; End เลื่อนเฉพาะ history ประมาณ 207px และ Back คืน Players table ประมาณ 1,691px/focus Suriya; Browser Back → Forward เปิดคนเดิมได้ เปลี่ยน Main club เป็น Tero ล้าง nested Profile และกลับ Next opponent ตาม catalog เดิม ขนาด document เท่า viewport ทั้งสองขนาด, console error log ที่อ่านว่าง, คืน viewport และเปิด Tero Opposition ไว้แล้ว
- **ขอบเขต QC:** ตรวจภาพ/อ่านชื่อและปุ่มของตัวอย่างที่ระบุ ไม่ใช่ครบ 15 คนหรือ physical iPad/touch; pagination/error/retry ยังอาศัย automated coverage เดิม ไม่ใช่ owner acceptance หรือรับรอง freshness/season totals ข้อมูลว่างยังเป็น —; ไม่แก้ runtime/DB ในรอบ browser follow-up นี้
- **DEMO-2 ต่อเนื่อง:** เปิด PDF ทางการของ Nongbua–Tero 9 พ.ค. 2026 (Match No. 310) สำเร็จทั้งสองชนิด พบ Tero 11+12 selections, captain marker, DOB และ match events รวมใบแดง/stoppage-time; ไม่พบ assists ในคู่เอกสารที่ตรวจ ยังไม่รับรองทะเบียนปีก่อนหรือความครบทั้งรายการ ดู [ข้อจำกัดและขั้นถัดไป](archive/2026-12-23/PIPE_01_SOURCE_COVERAGE.md#tero-prior-season-report-sample--9-october-2026)
- **ตรวจเอกสารรอบ follow-up:** 165 MD / 13 active / 1,003 links (231 external ไม่ทดสอบโดย checker), 0 errors / 0 warnings; scoped diff check ผ่าน รอบนี้เปลี่ยนเฉพาะเอกสารจึงไม่รัน build ซ้ำ ผล 156 tests/build ข้างบนเป็นรอบ implementation ก่อนหน้า ไม่ใช่ผลทดสอบใหม่หรือการรับรองแหล่งข้อมูลครบ

### Opposition Profile focus — 7 ตุลาคม 2026

- **DEMO-3 ขัดความอ่านง่าย:** ระหว่างเปิด Profile ยุบชุดเลือกคู่แข่ง/hero/tabs ชั่วคราว เหลือหัว Opposition Report, บริบททีมหลัก/คู่แข่งแบบสั้น และ Back to Players; กลับแล้วคืนรายการเดิม ไม่สร้าง route/state ใหม่ ไม่ remount ตาราง ไม่แก้ standalone Squad/Profile หรือระบบ Fit กลาง
- ใช้ presence ของ `.tp-profile-shell` เป็นเงื่อนไข CSS จึงครอบคลุม click/deep link/Back/Forward และ invalid player ที่ต้องกดกลับได้; ยังคง contained overflow ภายใน dossier เป็น fallback เมื่อเนื้อหาเปลี่ยน ไม่เปิดการเลื่อนทั้งหน้าเพิ่ม
- ปรับ visual fixture เดิมให้ใช้ empty-history component จริงโดยไม่ส่ง player ID จึงไม่มี API request; fixture ใช้ข้อมูล public ที่เก็บไว้และ simulated readers ไม่ใช่ session จริงหรือผลการอ่านประวัติจากฐานข้อมูล
- Browser fixture desktop 1440×900: Rattanai Profile จาก zoom 0.566/กว้าง 566px เป็น 1.0/1,000px หลังยุบ header; iPad จำลอง 1180×820 ประมาณ 0.925 ชื่อ Pedro แบบยาวและข้อมูล Timor-Leste ยังครบ กด Back คืนคำค้น PEDRO/ตำแหน่ง FW/เรียงชื่อและ focus เดิม; ล้างตัวกรองแล้ว End ถึง Suriya #99 เลื่อนเฉพาะตาราง 1,743px/page Y 0 เปิด–กลับคืนแถว/focus/scroll และ Forward เปิด Profile แบบ focus ได้
- ใน fixture ตรวจ document เท่ากับ viewport ที่ 1440×900, 1180×820, 820×1180, 967×492 และ 390×844 ปุ่ม Back อยู่ในกรอบ และ Profile landscape หมุนล้อแล้ว page/content Y ยัง 0 **นี่ไม่ใช่รับรองว่าอ่านง่ายทุกขนาด:** กรอบเตี้ย 967×492 ยัง Fit ประมาณ 0.41 และโทรศัพท์ 390px ประมาณ 0.325; ไม่เปลี่ยนโครงข้อมูล/ตัด fields เพื่ออ้างว่าผ่าน ไม่ใช่ physical-device QC หรือ typography parity กับ standalone Profile ทุกตัวอักษร
- focused model/route/component/fit/history/context/roster regression **74/74 ผ่าน**, navigation/rendered HTML เพิ่ม **7/7 ผ่าน**; typecheck, build และ scoped ESLint ผ่าน เพิ่ม regression คง query/position/sort/scroll/focus ผ่าน Back/Forward และ invalid/empty/foreign-player deep links โดยไม่ผูกคนใหม่
- **สถานะเมื่อจบรอบ 7 ต.ค.:** authenticated follow-up ยังรอ Login จึงไม่ใช้ผล fixture แทนบัญชีจริง ต่อมาเจ้าของเข้าสู่ระบบและตรวจ normal path ได้ตามผล 8 ต.ค. ด้านล่าง ไม่มีการแก้ auth/สิทธิ์/ข้อมูลเพื่อผ่าน gate
- เก็บงานแล้ว: invalid player link ใน browser fixture ยังแสดง Back และคืน Players 33/controls เดิมได้; error log ที่อ่านว่าง ปิดแท็บและ server ทดสอบ port 4301 คืน viewport ปกติ โดยไม่หยุดเว็บจริง port 3000 และไม่เปลี่ยนข้อมูลบัญชี
- **Authenticated follow-up — 8 ต.ค.:** กู้ local server port 3000 หลังพบว่าไม่รัน แล้วเจ้าของ Login; desktop 1440×900 เปิด Tero → Explore Phrae → Players → Kento แสดง **3 reviewed matches** (ไม่ใช่ยอดฤดูกาล), Profile zoom 1.0/document เท่ากับ viewport กด End เลื่อนเฉพาะประวัติ 87px โดย page/content Y 0; Back คืน KENTO/MF/name-sort/focus เดิม และ Forward เปิด Profile เดิมได้
- iPad จำลอง 1180×820: Kento แสดง 3 นัด/zoom ประมาณ 0.975 และ reload จาก deep link ยังเป็นผู้เล่น/คู่แข่งเดิม จากนั้น Explore Pattaya → Tiago ชื่อยาวแสดงครบและอ่าน **4 reviewed matches**, End ถึงนัด 5 ก.ย. ที่มี 1 ประตูโดย page/content Y 0; unknown minutes/assists/rating ยังเป็นขีด ไม่เติมศูนย์ กรอบ document ไม่ล้น viewport นี่ไม่ใช่ physical iPad หรือ pagination/error visual QC
- สลับ main club เป็น Phrae ล้าง Profile ทีมเก่า → Explore Tero → Rattanai #1 แสดงข้อมูล observation และ empty history ไม่ยืม Chawin; Back คืนคำค้น/focus ล้างคำค้นแล้ว End ถึง Suriya #99 เปิด–กลับคืน table scroll ประมาณ 1,615px/focus เดิม โดย page Y 0 ไม่มี binding ใหม่ใน browser รอบนี้
- พบและแก้ keyboard focus หลัง Try again/Back to latest: ผลสำเร็จคืน focus ไปแถวประวัติ, ผลว่างไป section ที่มีชื่อ, ล้มเหลวซ้ำไปปุ่ม retry; เปลี่ยนผู้เล่นระหว่างรอไม่ย้าย focus เข้าผู้เล่นใหม่ เพิ่ม deterministic component tests แยกจาก browser QC โดยไม่จำลอง failure บนฐานข้อมูลจริง
- Regression รอบ 8 ต.ค. **60/60 ผ่าน** ครอบคลุม Profile/history/navigation/fit/roster gate รวม 13 focus cases ใหม่; typecheck/build/scoped ESLint ผ่าน (ไม่ใช่ full suite) browser error log ที่ตรวจว่าง ทบทวนหลักฐาน Tero 15 ข้อเสนอและเพิ่มตัวเทียบชื่อ baseline โดยคง 0 approved bindings ตาม [coverage follow-up](TEAM_SQUAD_COVERAGE.md#tero-roster-binding-review-packet) ไม่เปลี่ยน API/auth/DB/publication
- ถัดไปให้เจ้าของรับความอ่านง่ายบน notebook และดำเนิน exact roster review/publication evidence ตามคิวด้านบน; pagination/error/retry มี automated coverage แต่ยังไม่รับรองด้วยภาพ browser ใน nested Profile ไม่เปิด Save/Open, ingestion, scheduler หรือ deployment ในชิ้น UX นี้

### Temporary Tactics/Board — 7 ตุลาคม 2026

- เลือกผลจบล่าสุดที่มีใน catalog ของทีมและฤดูกาล ไม่ข้ามนัดที่ยังไม่มี XI ไปใช้ชุดเก่าเอง; ผู้ใช้เลือกนัดก่อนหน้าได้โดยมีวัน/คู่แข่งกำกับ reader ใช้ current revision/visibility guard เดิม; saved archive เปิดได้เมื่อผู้ใช้กดเลือกหลังผล unavailable เท่านั้น ไม่ fallback เมื่อ error/auth failure
- editor แยกจาก report reader เพื่อไม่ให้ข้อมูล refresh/revision ใหม่ล้างการทดลอง; late callback ถูกกันด้วย context/reader remount + generation/reference/revision/visibility/status guard ยกเลิก Reset แล้วงานเดิมยังอยู่
- ตัวจริงต้องครบ 11 ไม่ซ้ำ รายชื่อสำรองเก็บครบตามรายงาน (พบถึง 12 คน) ไม่บังคับตัดเหลือ 9; แผนผังตั้งต้น 4-3-3 เป็น experimental ไม่ใช่ formation ทางการ ไม่เดา biography/season totals หรือ identity เข้า canonical roster
- offline audit ของ snapshot เดิม: 18 ทีมมี seed ได้จากรายงานของผลล่าสุดที่บันทึกไว้ทั้งหมด แต่วันแข่งล่าสุดในไฟล์คือ 19–20 ก.ย. ไม่ใช่รับรองข้อมูลล่าสุด ณ 7 ต.ค. ไม่ดึง/นำเข้าข้อมูลใหม่ในงานนี้
- focused regression **78/78 ผ่าน** ครอบคลุม seed, 360 formation transitions/900 mixed edits, boundary, Board tools, tab retention, Reset/cancel, response ช้า, BFCache และข้ามวัน; legacy tactics/selection/documents/rendered HTML/worker อีก **25/25 ผ่าน**; typecheck/build รอบสุดท้ายและ changed-file ESLint ผ่าน ไม่ใช้ผลนี้แทน browser/owner acceptance
- Browser fixture แยก (public records ที่บันทึกไว้ + simulated readers, API ถูกปิด): desktop 1440×900 เปลี่ยน 4-2-3-1 สลับ Kei Sano เข้า XI, วาด early cross/วิ่งเข้าเสาไกล, Undo/Redo และสลับ Line Up ↔ Board คงเส้น; เปลี่ยน XI ไม่ทับ Board เอง, ยกเลิก Load current XI คงงาน, ยืนยันโหลดเปลี่ยนตัวบน Board และ Undo คืนทั้งผู้เล่น/เส้นเดิมได้; Reset ยกเลิกคงงานและยืนยันเริ่ม loader/Line Up รอบใหม่
- Fixture ของ Phrae แยกเริ่ม 11 ตัวจริง + 11 สำรองตามนัด 20 ก.ย.; iPad จำลอง 1180×820 เลื่อนตารางด้วย PageDown จาก 0 → 488 โดย page/content scroll คง 0; ที่ 820×1180 ปุ่มและ Board อยู่ในกรอบ และ 390×844 ไม่มี document overflow ทั้ง Line Up/Board แต่ยังไม่รับรองความอ่านง่ายบนโทรศัพท์จริง
- Club-switch interaction รอบ fixture แรกค้างที่ browser-control ระหว่าง native confirmation; รอบเก็บงานเปลี่ยนเป็นกล่องยืนยันของเว็บ ใช้รูปแบบเดียวกับ Reset และระบุทีม/ฤดูกาลปลายทาง ทีม/URL ไม่เปลี่ยนก่อนยืนยัน ยกเลิกคงแผน และคำยืนยันที่ตอบช้าหลังเปลี่ยนหน้า/กด Back/เลือกใหม่ไม่พาไปบริบทเก่า ไม่ใช้ native confirm ใน public club switch แล้ว
- Follow-up regression **122/122 ผ่าน** (รวมเคสเดิม ไม่บวกเป็นยอดใหม่สะสม): เพิ่ม provider/dialog tests 16 เคสสำหรับ cancel/confirm, queued approval, away-and-back, no-op cancellation, latest request, unmount และค่าเริ่มต้นของกล่อง Reset เดิม; typecheck/build และ ESLint ไฟล์ที่แก้ผ่าน ไม่มี auth/API/schema/storage changes
- Browser follow-up บน fixture: Tero 4-2-3-1 → เลือก Phrae → Keep this practice คง Tero/formation/URL; ยืนยันจึงเริ่ม Phrae 4-3-3 ด้วย XI 11 + สำรอง 11 และ Board ไม่มีผู้เล่น Tero; Escape ยกเลิกได้, Back ระหว่างรอเปลี่ยนทีมคืน URL เดิม ไม่ใช้ทีมที่ยังไม่ได้ยืนยัน กล่องอยู่ครบในกรอบ iPad จำลอง 1180×820 และกดยืนยันได้ (ยังไม่ใช่ physical-device/authenticated QC)
- หลังรอบ fixture ปิดแท็บทดสอบ/หยุด server และคืน viewport เดิมแล้ว; ขณะนั้นเว็บจริงยังอยู่ Login จึงยังไม่รับ authenticated QC ต่อมาเจ้าของ Login แล้วตรวจ normal path ผ่านตามหลักฐานด้านล่าง ไม่ย้อนเปลี่ยน fixture evidence ให้เป็นเว็บจริง
- **Authenticated QC บน port 3000:** Squad Tero → Tactics โหลดรายงาน 19 ก.ย. XI 11 + สำรอง 10; เปลี่ยน 4-2-3-1/Kei Sano เข้า AM แล้ว Board มีผู้เล่นที่เลือก วาด early cross 1 เส้น, วิ่ง CB/กองกลาง 3 เส้น และข้อความ; Undo/Redo คืนข้อความ และ Line Up ↔ Board คงผู้เล่น/เส้น/ข้อความครบ
- Cancel Reset และ Cancel main-club switch คงงานเดิม; Confirm Reset โหลด XI ตั้งต้น 4-3-3 และล้างเส้น/ข้อความ โดย Undo ของ Board รอบใหม่ disabled จากนั้น Tero → Phrae โหลดรายงาน 20 ก.ย. XI 11 + สำรอง 11 ไม่มีผู้เล่น Tero ติดไป
- iPad จำลอง 1180×820: ตาราง Phrae PageDown เลื่อน 533px โดย page scroll คง 0; เปิด drawer → เลือก Pattaya → ยกเลิกคง Phrae → ยืนยันจึงปิด drawer/โหลด Pattaya XI 11 + สำรอง 12 พร้อม Board ทีมใหม่ สนามอยู่ในกรอบและหมุนล้อเมาส์แล้วกรอบสนามไม่เปลี่ยน/page ไม่เลื่อน นี่ไม่ใช่ physical iPad/touch acceptance
- พบทางเข้าเขียนงานนอกขอบเขตจาก own-club Profile → Player actions → Scouting/Training จึงซ่อนเมนูเฉพาะ public presentation context; legacy/no-provider และ parked routes/สิทธิ์เดิมยังอยู่ ไม่ลบหรือปิดระบบหลังบ้าน Browser เปิด Chawin อ่าน Profile และ Back ได้ โดยไม่มีสองลิงก์นี้แล้ว
- Regression หลังแก้ Profile **62/62 ผ่าน** (boundary/dialog/context/temporary state+Board/rendered HTML/worker; ไม่ใช่ full suite), typecheck/build ผ่าน; browser error log ไม่พบ error ในรายการที่ตรวจ คืน viewport และเปิด Tero Tactics ค่าเริ่มต้นไว้ ไม่บันทึกแผนหรือเปลี่ยนข้อมูลจริง
- Scope งานนี้ไม่เปลี่ยน auth/RLS/schema/API หรือ scheduler ไม่เขียนแผนลง DB และไม่แตะข้อมูลแผนเก่า ชุดรายชื่อครบทั้ง roster/การคงร่างข้ามหน้า/ข้อมูลสดทุกลีกยังเป็นงานค้าง ไม่ปิด DEMO-3 ทั้งหมด

### หลักฐานบริบททีมหลัก — 7 ตุลาคม 2026

- ตรวจความพร้อมก่อนเชื่อม: 18 public club IDs มาจาก provider ไม่ใช่ canonical club IDs หรือ tenant IDs; roster ทีมอื่น 17 ทีมมี 633 แถวสังเกต ไม่ใช่จำนวนคนไม่ซ้ำ/ทะเบียนครบ และมี roster-to-player bindings ที่ตรวจแล้ว 45 แถวใน Pattaya/Phrae จึงไม่เดา identity จากชื่อ
- Squad Tero ใน workspace เดิมยังเป็น baseline 30 คน ณ 26 ส.ค.; observation ทางการภายหลัง 33 แถวยังไม่ถูก merge/นำเข้าจากงานนี้ ทีมอื่นใช้ roster reader/Profile ที่มีอยู่และเว้นข้อมูลที่ไม่มีหลักฐาน ไม่อ้างว่าตัวสลับทำให้ข้อมูลใหม่หรือครบขึ้น
- Focused regression **129/129 ผ่าน**: context/URL, invalid/unsupported season, navigation, Squad/Profile, Opposition, Matchday/catalog/revision และ public/private boundary; typecheck และ build ผ่าน ไม่รัน full suite เดิมซ้ำ
- หลัง build ตรวจ rendered HTML/worker/context/boundary อีก **23/23 ผ่าน** (มี context tests ซ้ำกับชุดก่อน ไม่บวกเป็นจำนวนเคสใหม่); ตรวจ anonymous HTML แบบ in-process อีก 5 URL ของ valid/invalid club และ season ยัง Access denied ทุกกรณี ไม่มี outbound request ไม่มี server หรือข้อมูลทดสอบค้าง
- Changed-file ESLint ชุด public context/Squad/guard/shell/client/tests: 0 errors และ 5 existing unused warnings; `matchday-hub.tsx` ยังมี baseline `react-hooks/set-state-in-effect` ที่ reports-query initializer ซึ่งไม่ได้แก้ใน slice นี้ ไม่อ้างว่า lint ทั้ง repo ผ่าน
- Browser ผ่านบัญชีจริง: desktop 1440×900 เลือก Phrae → Next opponent Kanchanaburi → Squad → Kento → Back คืนคำค้น/focus → Matchday → Competitions ยังเป็น Phrae; เปิด `/tactics` ของ Phrae แสดง unavailable ไม่เปิดแผน Tero
- iPad จำลอง 1180×820 เปิด Main club ใน drawer เลือก Pattaya; เปิด TIAGO → เปลี่ยนเป็น Tero ล้าง profile เก่า → Browser Back คืน TIAGO → reload ยังเป็น Pattaya/TIAGO และแสดง 4 reviewed matches ไม่ใช่ season totals
- URL ฤดูกาล 2025/26 ของ Pattaya แสดง empty state และปุ่มกลับ 2026/27 ใช้ได้ ไม่แสดง roster ปีนี้ใต้ปีก่อน; ตัวเลือกปีก่อนยัง disabled ตาม data availability จริง
- Public Squad ตรวจกรอบ 820×1180 และ 390×844: document ไม่เกิน viewport; จอเล็กเลื่อนแนวนอนภายในตารางและ PageDown ทำให้ table scroll เปลี่ยนโดย page scroll คง 0 เมนู Main club เปิดได้ ตรวจด้วย viewport จำลอง ไม่ใช่ physical-device acceptance
- คืน viewport เดิมและเปิด Opposition Report ของ Tero หลัง QC; browser console ไม่พบ error ในรายการที่ตรวจ Docs checker ผ่าน (ตรวจ links/inventory ไม่ใช่ fact audit)
- ไม่แก้ auth/RLS/API/schema ไม่ commit/import ข้อมูล ไม่เปิด scheduler/deploy และไม่เปลี่ยนแผนเก่าที่บันทึกไว้ ผลชิ้นนี้ไม่ใช่การปิด DEMO-3 ทั้งหมดหรือพร้อมนำเสนอครบ scope

### หลักฐานการตรวจชิ้นแรก — 7 ตุลาคม 2026

- TypeScript และ build ผ่านระหว่างพัฒนา; focused model/navigation/route/report tests ผ่าน พร้อม component tests สำหรับ Next/Explore, profile back, wrong-season, invalid selection, report revisions และเลือก XI ย้อนหลัง
- Browser fixture แยกที่ `127.0.0.1:4301` ใช้ component จริงกับไฟล์ public ที่บันทึกไว้และตัวอ่านจำลอง ไม่มี session/DB/API writes; ตรวจ 1440×900, 1180×820, 820×1180 และ 390×844: เปลี่ยนคู่แข่งคง Tero, Explore ไม่แสดงวันแข่งเดิม, Profile back, roster search, รายชื่อ/รายงาน และ table scroll โดยหน้าไม่เลื่อนตาม ทดสอบนี้ไม่ใช่ authenticated/physical-device QC
- จุดตรวจแรกเว็บจริงยังอยู่หน้า Login; หลังเจ้าของเข้าสู่ระบบได้ตรวจ `127.0.0.1:3000/#opposition` ผ่านบัญชีจริงแล้ว: Next ของ Tero → Nakhonratchasima, เปิด XI ที่มีอยู่ 11 คนพร้อมกัปตัน (ผ่านปุ่ม View saved report เมื่อไม่มี current report), Players → Carlos → Browser Back คืน Next ได้ โดยไม่เปลี่ยนสโมสรหลักหรือแต่งข้อมูลที่ขาด
- Explore Pattaya ไม่ยืมวัน/สนามของนัดถัดไป; ค้น TIAGO ได้ 1/54 แถว เปิดโปรไฟล์เห็น 4 reviewed matches ไม่ใช่ยอดรวมฤดูกาล กลับแล้วยังคงคำค้นและ focus คนเดิม; เปิด Pattaya–Tero 11 ก.ย. ได้ current report 0–3 พร้อมประตู/เปลี่ยนตัว/ใบเหลือง และ Back คืน focus แถวแมตช์เดิม
- พบและแก้ legacy shell minimum ทำให้จอ 820×1180 มีพื้นที่เลื่อนเกิน 40px โดยจำกัด CSS เฉพาะ Opposition Report; ลด minimum ของ panel สำหรับกรอบเว็บเตี้ย และเพิ่ม shell ancestors/mobile header ใน visual fixture ให้สะท้อนเว็บจริง ตรวจซ้ำขนาด 820×1180, 1180×820, 390×844 และกรอบเว็บ 669×552 ไม่มี document overflow; iPad แนวนอนเลื่อนตารางได้โดย page scroll คง 0 ทั้งหมดเป็น viewport จำลอง ไม่ใช่ physical-device QC
- Full regression รอบแรก: **680/682 ผ่าน**; อีกสองเคสใน `application-boundary.test.mjs` ล้มจาก Vite module-load timeout ระหว่างโหลด static Squad data จากนั้นรันไฟล์นี้แยก **3/3 ผ่าน** โดยไม่เปลี่ยน source/ลด assertions ไม่อ้างว่ารอบ full suite แรกผ่านทั้งหมด
- Focused model/route/component regression รอบเก็บงาน **31/31 ผ่าน** (component 12 เคส รวมคืน focus ไปแถวแมตช์และ Reset to latest lineup); changed-file ESLint ผ่าน ไม่มีการเปิดบริการทดสอบค้างเป็น server พรีเซนต์
- รอบ authenticated QC หลังแก้ shell รัน focused model/route/component/navigation ซ้ำ **37/37 ผ่าน**, typecheck, changed-file ESLint, build และ docs check ผ่าน; browser console ไม่พบ error ในเคสที่ตรวจ Independent read-only review ไม่พบ critical wrong-club/stale-route/report-state เพิ่ม ไม่รัน full regression เดิมซ้ำและไม่ขยายผลนี้เป็นการรับรองสี่หน้าหรือข้อมูลทั้งประเทศครบ
- เครื่องมือ fixture อยู่ [preview.mjs](../validation/presentation/preview.mjs); รันแยกด้วย `node validation/presentation/preview.mjs` ไม่ใช่ server สำหรับพรีเซนต์จริง

## กติกาสำหรับรอบใหม่

- Global club switch เป็น public viewing context ไม่ใช่ membership/tenant switch; ไม่ขยายสิทธิ์/เปิดข้อมูลภายในเพื่อให้ dropdown ใช้ได้
- ทดลอง Tactics ไม่แตะ actual lineups/results หรือแผนเก่าที่บันทึกไว้ การซ่อน UI ไม่ใช่คำสั่งลบข้อมูล
- คงข้อมูลจริงที่ตรวจแล้วไว้; unknown ไม่ใช่ 0, identity ไม่เดาจากชื่อ/เบอร์, ไม่ใช้รายงาน subset แทนอันดับทั้งลีก
- อัปเดตหลังแหล่งทางการเผยแพร่ผล แล้วเติมรายละเอียด/รับ correction; แยก source latency กับเวลาที่ระบบเราประมวลผล ไม่มีการเริ่มรันเบื้องหลังจากเอกสารนี้
- Notebook/English/แนว A เป็นหลัก; mobile/iPad ใช้โครงข้อมูลเดียวกันและตรวจตามขอบเขต แต่ physical iPad และ full offline ไม่เป็นเงื่อนไขเพิ่มเองสำหรับการสมัครงานครั้งนี้
- ส่งความคืบหน้าแบบ `ทำอะไร → เพื่ออะไร → อยู่ DEMO ไหน → หลักฐาน/สิ่งค้าง → ต่ออะไร` ไม่ใช้จำนวน tests แทนเปอร์เซ็นต์ความพร้อม
- เก็บ scope/ภาพใน brief, คิวในไฟล์นี้, เกณฑ์ใน release, ผลจริงใน evidence เดิม ไม่สร้างเอกสาร “ล่าสุด” แข่งกัน

---

<details>
<summary>ประวัติ P1–P5 และหลักฐานก่อนเปลี่ยนเป้าหมาย 7 ต.ค. — ไม่ใช่คิวพัฒนาปัจจุบัน</summary>

ข้อความต่อไปนี้รักษาบริบทของ checkpoint เดิม ส่วนที่สั่ง Save/Open, pilot หนึ่งสโมสร หรือขยาย module อื่นไม่ใช่ข้อกำหนดของรุ่นพรีเซนต์ ใช้ DEMO-1–5 ด้านบนเลือกงาน และใช้หลักฐานตามวันที่โดยไม่เปลี่ยนให้เหมือนตรวจ scope ใหม่แล้ว

## ทิศทางที่ตกลงล่าสุด

พัฒนาต่อแบบ incremental เก็บส่วนที่ใช้งานดีไว้ ไม่เริ่มเขียนใหม่ทั้งระบบ เป้าหมายใกล้คือโค้ชหนึ่งสโมสรใช้แผนที่บันทึกไว้ต่อได้มั่นใจ และอ่านข้อมูลรายนัดที่ยืนยันแล้วถูกคน เป้าหมายระยะยาวยังเป็นไทยลีก 1/2/3 และบอลถ้วย อัปเดตหลังจบนัด ไม่ใช่ live score

**ทิศทางเจ้าของ 4 ต.ค.: UX/UI คือจุดขาย** คุณภาพการใช้งานเป็นผลลัพธ์หลัก ไม่ใช่งานตกแต่งหลังข้อมูลครบทุกลีก เริ่ม P1 ที่ Line Up → Tactical Board: รักษาโครงที่ผ่านแล้ว ขัดชื่อแผน ปุ่ม สถานะ และการกลับมาทำต่อด้วยภาพเสนอ/ผลทดลองใช้ งานข้อมูล P2 แบบ offline เดินคู่ขนานได้; การรอ iPad เครื่องจริงไม่ปิดทางเตรียมข้อมูล

**สิ่งที่ทำในรอบนี้:** หลังเจ้าของ Login ได้ตรวจ [catalog revalidation ผ่านเว็บจริง](PIPE03_COMBINED_PUBLICATION.md#catalog-revalidation-and-missing-visibility--7-october-2026) แล้ว: Refresh รายการ/รายงานคงนัดที่เลือก ตัวกรอง และแถว Lineups; Phrae → รายงาน → กลับ → เปิดซ้ำยังถูกนัด ตรวจ desktop 1440×900, iPad จำลอง 1180×820 และ compact 1024×768 ไม่มี horizontal overflow ตามเคสที่ตรวจ; Matchweek/เดือนที่เลือกไม่เปลี่ยนหลัง Refresh และรายการ All clubs มี 306 แถว รัน tests เฉพาะเรื่องซ้ำ **44/44**; ผล **99/99 + typecheck/build** เป็นรอบ implementation ก่อนหน้า ไม่ใช่รันซ้ำรอบนี้ กรณีสูญเสียการอ่าน/timeout/แก้ revision ยังเป็น synthetic tests ไม่ได้ถอนสิทธิ์หรือแก้ผลจริง **จุดพัก:** เจ้าของขอคุยก่อนเริ่มงานชุดถัดไป จึงหยุดที่ checkpoint นี้ ไม่ปิด P3 ทั้งหมดหรือ pilot ไม่เปิด scheduler/production

แผนนี้ระบุลำดับและเกณฑ์จบ ไม่ใช่อนุมัติการแก้หน้าจอทุกข้อ การนำเข้าชุดใหม่ การเปิด scheduler หรือ production

## สิ่งที่มีหลักฐานแล้ว

| ส่วน | สถานะและหลักฐาน |
|---|---|
| ภาพรวมเว็บ | [คู่มือระบบพร้อมภาพปัจจุบัน](PROJECT_GM_SYSTEM_GUIDE_2026_10_01.md) อธิบายสิ่งที่มีจริงและส่วนที่ยังไม่ครบ |
| Squad / Profile / คู่แข่ง | ตัวอย่างบัญชีจริง Anipong, Chawin, Taku, Kento ผ่านตาม [หลักฐาน](PIPE03_NEXT4_COMMITTED.md) ไม่ใช่ตรวจทุกคน |
| Line Up → Board | สร้าง XI 11 + สำรอง 9 จากศูนย์ บอร์ด early cross บันทึก/เปิดกลับผ่าน [QC 1 ต.ค.](PILOT_FRESH_LINEUP_QC_2026_10_01.md) |
| ข้อมูล local T2 | ตรวจไฟล์ซ้ำ 2 ต.ค. ด้วย [offline audit](../scripts/audit-football-coverage.mjs): snapshot ที่สังเกต 25 ก.ย. มี 306 โปรแกรม / 36 ผล / 35 รายงาน และ roster ฝ่ายตรงข้าม 17 ทีม / 633 แถวสังเกต ไม่ใช่ทะเบียนยืนยันหรือคนไม่ซ้ำ |
| ชุดบันทึก 4 นัด | Commit ใน validation แล้ว: 70 performances / 37 คนเดิม อ่านกลับและ replay ผ่าน ตัวเลขเฉพาะ batch ไม่ใช่จำนวนทั้งหมดในฐานข้อมูล ดู [receipt และ runbook](PIPE03_NEXT4_COMMITTED.md); ไม่รัน initial import เดิมซ้ำ |
| ชุดเพิ่มเติม 3/7/18/23 | Commit ตามอนุมัติ 5 ต.ค.: 80 performances / 42 คนเดิม; [receipt](../data-staging/thai-league-2/2026-27/expansion-publication-receipt.json), [readback/replay](../data-staging/thai-league-2/2026-27/expansion-publication-readback.json) และ browser QC ตัวอย่างผ่าน เป็นคนที่อาจซ้ำกับ batch ก่อน ไม่บวกเป็นจำนวนคนรวม |
| P3 วงจรฐานข้อมูล | [Rollback rehearsal 5 ต.ค.](PIPE03_COMBINED_PUBLICATION.md#p3-published-baseline-lifecycle--5-october-2026) ผ่าน correction/retry/late report และ RLS ของ current revision; ไม่ใช่ durable correction หรือการตรวจ Report UI หลัง correction |
| P3 การอ่าน Report / Profile | [Consumer checkpoint](PIPE03_COMBINED_PUBLICATION.md#p3-published-report-consumer--5-october-2026): published reader และ follow-on เปิด–กลับ–เปิดซ้ำผ่านบัญชีจริง desktop/iPad จำลองแล้ว; correction ใช้ automated tests ไม่ commit ผลจำลอง ไม่ใช่ canonical discovery หรือ standings สด |
| ข้อมูลที่ยังขาด | 106 unresolved selections ใน batch ไม่ใช่ 106 คนใหม่; ไทยลีก 1/2/3 และถ้วยยังไม่ครบ |
| สิ่งที่ยังไม่ยืนยัน | ความลื่นไหลของการกลับมาทำงานต่อ, physical iPad touch, การรับ pilot ครบชุดโดยเจ้าของ; ยังไม่มีหลักฐานบั๊กร้ายแรงที่เปิดอยู่ในเอกสารตัวอย่างเหล่านี้ ไม่ใช่รับรองว่าเว็บไม่มีบั๊ก |
| การเผยแพร่ | ยังไม่ใช่ production release และยังไม่มี scheduler อัปเดตหลังทุกนัด |

35 รายงาน local ไม่เท่ากับ 35 นัดที่ผูกประวัตินักเตะในฐานข้อมูลครบแล้ว และ snapshot วันที่ 25 ก.ย. ไม่ใช่ coverage ณ วันนี้ ผล audit รอบแผนไม่พบข้อผิดพลาดใน inventory และตรวจ hash เอกสาร 71 รายการผ่าน; เป็นการตรวจไฟล์เดิม ไม่ใช่ดึงข้อมูลใหม่ ตรวจความหมายทุก fact หรืออ่านฐานข้อมูลสด

## ลำดับงานและเกณฑ์จบ

รหัส P1–P5 เป็นรายการงานใน Roadmap นี้ ไม่ใช่สถานะใหม่ของ PIPE-01–06 ใน draft เก่า P1 พัฒนาเฉพาะ toolbar/Plans ของ TA-01/02 แล้ว ยังไม่ใช่อนุมัติทุกหน้าหรือรับ pilot ทั้งชุด P2 ปิด batch ที่เลือกแล้ว; P3 ผ่าน writer/retry แบบ rollback และ reader ของรายงานที่เปิดได้ เหลือ canonical catalog/list consistency; P4–P5 ยังเป็นคิว

| ลำดับ | งานและประโยชน์ที่ผู้ใช้จะเห็น | จบเมื่อ / เงื่อนไขเริ่ม |
|---|---|---|
| P1 · พัฒนา TA-01/02 และตรวจรับ | **UX โค้ชที่เป็นจุดขาย** — toolbar/Plans ใช้งานจริงแล้ว รอเจ้าของลองและเก็บ state/device ที่ยังขาด ก่อนใช้มาตรฐานเดียวกันกับ workflow หลัก | แต่ละชิ้นมี baseline → แบบที่รับรอง → implementation → interaction/visual QC → owner acceptance; ไม่จบการขัดเพียงเพราะไม่พบ crash และไม่รื้อของดีเพื่อให้มีงาน |
| P2 · batch ที่เลือกผ่านแล้ว | **เพิ่มข้อมูลที่ใช้ได้จริงใน T2** — ประวัติถูกคนจากชุด 3/7/18/23 บันทึกและอ่านได้แล้ว; unresolved ยังอยู่ตามหลักฐาน | ผ่าน baseline/identity/อนุมัติ/commit/readback/replay และ consumer QC ของ batch นี้ ไม่ใช่ทั้งลีกครบหรือทุก profile ผ่าน |
| P3 · catalog freshness QC เส้นทางปกติผ่าน | **อัปเดตหลังเกมแบบควบคุมได้** — รายการ/รายงาน Refresh แล้วคงตำแหน่งงาน ผ่านบัญชีจริง desktop/iPad จำลองตามเคสที่บันทึก | หยุดคุยกับเจ้าของก่อนชุดถัดไป; missing/recovery/timeout/correction ยังเป็น synthetic tests ไม่ใช่ hosted lifecycle QC ไม่ถือว่าทั้ง P3 หรือทุกลีกครบ; scheduler ยังไม่เปิด |
| P4 · ขยายขอบเขต | **T1 / T3 / ถ้วย** — ใช้โครงเดิมกับการแข่งขันชนิดอื่น | ระบุรายการ/ฤดูกาล/ประเภทถ้วยให้ชัด หลัง P2 เลือกตัวอย่างหนึ่งรายการที่สำคัญและมีแหล่งอนุมัติ ตรวจ edition/กลุ่ม/รอบ/เลกและนักเตะให้ผ่านก่อนขยาย batch; หนึ่งตัวอย่างไม่เท่ากับครบฤดูกาล สำรวจ inventory ทำคู่ขนานได้ |
| P5 · หลัง P3 และอนุมัติการรัน | **อัปเดตหลังนัดอัตโนมัติแบบจำกัดวง** — ลดงานเฝ้ารัน | กำหนดแหล่ง/วิธี/ความถี่/target/ผู้ดูแลที่อนุมัติ พร้อม retry/backoff, คิวตกค้าง, แจ้งปัญหา, pause/recovery และ receipt reconciliation; เริ่ม T2 ที่พิสูจน์แล้ว ไม่ต้องรอ P4 ครบทุกลีก และไม่เปิดรายการใหม่อัตโนมัติ |

**ข้อบกพร่องร้ายแรงแทรกคิวได้:** ผิดสโมสร ผิดนักเตะ แผนหาย หรือบันทึก/เปิดไม่ได้ ต้องตรวจและแก้ก่อนงานขัด UI; ไม่ใช้ข้อสงสัยที่ยังทำซ้ำไม่ได้เป็นเหตุรื้อทั้งระบบ

## P1 — ขัด UX/UI ทีละ workflow

ลำดับภายใน P1 นี้เป็นคิว UI แห่งเดียว ไม่เพิ่มคิวซ้ำใน draft:

1. **TA-01 / TA-02 · Line Up → Board:** พัฒนา toolbar/Plans จาก v0.4 แล้ว; รอบแรกตรวจ authenticated save/open/URL reload และรอบต่อเนื่องตรวจ Empty/Error/Conflict/response หายด้วย transport จำลอง รวมถึง Full screen ใน in-app browser ผ่าน ดูใบตรวจรับ ถัดไปให้เจ้าของลองหน้าจอจริงและ physical iPad touch; ยังไม่รับรอง failure กับ backend จริงหรือปิด owner acceptance ไม่เพิ่ม folders/tags ก่อนปิดชิ้นนี้
2. **SQ-01 / SQ-02 · Squad → Profile:** นำมาตรฐาน Back, Fit, ชื่อเต็มและบริบทกลับรายการมาใช้ โดยเก็บตารางและ composition ที่ผ่านแล้ว ตรวจ Profile คู่แข่งร่วมเมื่อใช้ component เดียวกัน
3. **MD-01 / MD-02 / MD-07 / MR · Matchday → Competitions → Report:** ขัดความอ่านง่าย การเลือกแมตช์/filter และทางกลับ ตัดหัวข้อซ้ำ; ไม่เพิ่ม zoom toolbar หรือความสามารถเขียนรายงานที่ยังไม่รองรับ
4. **ส่วนที่รองรับ workflow เดิม:** ค่อยส่งต่อส่วนประกอบที่ผ่านแล้วไป Planner/Scouting/Training และ entry screens ตามปัญหาที่พบ ไม่เปิดหน้า DEV ทุกหน้าพร้อมกัน

ชิ้นถัดไปเริ่มเมื่อชิ้นก่อนมี decision ชัด; ถ้ารอเจ้าของดูแบบ ให้เดินงานอ่าน/เตรียมข้อมูล P2 ที่ไม่ขัดไฟล์และไม่ใช้สิทธิ์เขียนใหม่ต่อ ไม่ถือว่าการรอเป็นอนุมัติแบบ

### ชิ้นแรก — Line Up / Tactical Board

**ผู้ใช้/ปัญหา:** โค้ชกลับมาใช้แผนที่เคยบันทึก ต้องไม่สับสนระหว่าง Line Up ที่เลือก, Board ที่เปิด และสถานะงานที่ยังไม่บันทึก เป็นคำถามการใช้งานที่ต้องตรวจ ไม่ใช่บั๊กที่ยืนยันแล้ว

**ขอบเขตชิ้นแรก:** `/tactics` เท่านั้น ใช้ตัวอย่างและ revision ใน [ใบตรวจรับ](PILOT_OWNER_REVIEW.md) เริ่มจากอ่าน/เปิดของเดิม; การทดลองแก้ให้ใช้สำเนาที่ตั้งชื่อชัดและอยู่ในงานที่ได้รับอนุมัติ ไม่ทับตัวอย่างเดิม แบบและข้อเสนออยู่ใน [Design brief](design-drafts/PROJECT_GM_DESIGN_DRAFT.md)

1. เปิด Line Up ที่ตั้งใจ → อ่าน XI/สำรอง ชื่อแผน และสถานะ Saved/Draft
2. เลือก Board ที่ตั้งใจแยกต่างหาก → ตรวจต้นทางและ revision ไม่สมมุติว่าเปลี่ยน Line Up แล้ว Board ซิงก์ตามเอง
3. กลับ Line Up และเปิดซ้ำ/รีโหลด URL ที่ระบุ `lineUp` → ยังเป็นแผนที่เลือก; bare `/tactics` ใช้ค่าเริ่มต้นตามพฤติกรรมที่ตกลงแล้ว
4. บันทึก `ขั้นตอน / คาดหวัง / สิ่งที่เกิด / viewport / คลิกและเวลาที่ใช้ / จุดที่ต้องช่วย` แยกบั๊กจากจุดขัดความชัดเจน แล้วร่างภาพ desktop TA-01/02 + iPad adaptation + state panels เป็นแพ็กเดียว ไม่เพิ่มเครื่องมือบอร์ดหรือเปลี่ยน navigation ทั้งเว็บ
5. รับรองแบบเวอร์ชันที่ชัดก่อน dev → ทำเฉพาะส่วนต่าง → เทียบภาพและทดลองงานเดิม ตรวจ persistence/source isolation ใหม่เมื่อสิ่งที่แก้กระทบมัน เก็บผลและคำตอบเจ้าของในใบตรวจรับ ไม่สร้าง handoff ซ้ำ

**หน้าจอ:** desktop 1440×900 เป็นหลัก; compact 1024×768 และ iPad landscape emulation 1180×820 ตรวจตามผลกระทบของการแก้ รักษา layout/ข้อมูลชุดเดียว การอ่านชื่อ ปุ่ม และการเลื่อนภายในตาราง ไม่เพิ่ม wheel zoom ที่เจ้าของไม่ต้องการ

**เกณฑ์จบชิ้นแรก:** เจ้าของรับภาพและงานที่ปรับ; โค้ชระบุแผน/สถานะ/ที่บันทึกได้ เลือกและเปิดกลับถูกงาน ไม่ทับแผนผิด อ่านชื่อ/กดปุ่ม/เลื่อนแถวล่างได้ หากประเมินว่า baseline ดีอยู่แล้ว ต้องมีผลเทียบเกณฑ์และการยอมรับ ไม่จบเพียงว่าไม่มีบั๊ก ไม่ต้องจัด XI 11+9 จากศูนย์ซ้ำเพื่อให้มีงานทำ physical iPad touch ยังตรวจแยก ไม่ยกผล emulation มาแทน

**ยังไม่รวม:** sync สองทาง, จำแผนล่าสุดข้ามอุปกรณ์, กู้ unsaved draft, Set Piece, เครื่องมือ Board ใหม่, Planner import หรือการเชื่อมแผนกับ Fixture อัตโนมัติ

**คำขอจัดระเบียบแผน 4 ต.ค.:** Save → เปิดดู → แก้ไขเป็นแกน P1 อยู่แล้ว ขัดให้เข้าถึง library เดิมง่ายและไม่เปิดผิดงานก่อน ส่วน folder/tag/search/favorite/archive หรือการจัดกลุ่มขั้นสูงเป็นข้อเสนอหลังรับ P1 ไม่เริ่มทันทีและไม่สร้าง backend ซ้ำ ต้องสำรวจจำนวนแผน/วิธีค้นจริงก่อนเลือกเพิ่ม; การตั้งชื่อสำเนาและการแยกเอกสารชื่อซ้ำต้องอยู่ในเกณฑ์ตรวจ Plans ไม่ใช้ชื่อแทน id

## P2 — ขยายข้อมูลโดยไม่หลงกับจำนวนไฟล์

1. เติมช่องว่างใน inventory เดิม ไม่เริ่ม PIPE-01 ใหม่: ต่อ competition/season/stage ระบุวันสังเกต จำนวนที่คาดหรือ `unknown` และแยก **โปรแกรม/ผล → รายงาน local → identity ที่ยืนยัน → ชุดที่บันทึก → ข้อมูลที่ UI อ่านจริง** ช่องใดยังไม่ตรวจสดต้องระบุวันที่หลักฐาน ไม่คำนวณเปอร์เซ็นต์จากไฟล์ที่มีอย่างเดียว
2. กลุ่มแรกคือ 6 กลุ่มชื่อของ Police Tero ที่ชนกับคนเดิมใน [identity queue](archive/2026-12-23/PIPE03_REMAINING_IDENTITY_QUEUE.md) เตรียม evidence packet แบบ offline แล้ว 4 ต.ค.: 21 selections ใน 4 นัด / PDF ไทย–อังกฤษ 8 ไฟล์ ทั้งหกยัง unresolved เพราะขาดหลักฐานเชื่อมชื่อเต็มกับคนเดิม จึงพักเฉพาะกลุ่มนี้ ไม่ใช้วันเกิด/ชื่อคล้าย/เบอร์เสื้อเพื่อ merge **ชุดที่เลือกแทนและปิดแล้ว:** รายงาน 3/7/18/23 ผ่าน review และ owner approval → preflight สด → controlled commit → receipt/readback/replay → authenticated Profile/Report QC วันที่ 5 ต.ค. ตาม [หลักฐาน](archive/2026-12-23/PIPE03_REMAINING_IDENTITY_QUEUE.md#authorized-publication-and-consumer-qc--5-october-2026) ไม่รัน initial publication ซ้ำ อีก 96 selections ยัง unresolved และไม่เปิด production/audience เพิ่ม
3. ทุกกลุ่มต้องลงผลอย่างใดอย่างหนึ่ง: เชื่อมคนเดิมพร้อมหลักฐาน / เสนอสร้างตัวตนให้ทบทวนแยก / ยัง unresolved พร้อมสิ่งที่ขาด ถ้าหลักฐานไม่พอไม่ต้องบังคับให้ผ่านหรือวนรันตรวจชุดเดิมซ้ำ
4. หลัง review ค่อยเลือก manifest หนึ่งชุด ระบุ new report หรือ correction, target, expected delta, หลักฐานและการอนุมัติให้ชัด สำหรับรายงานที่เชื่อมแล้วต้องใช้ **versioned combined publication** ตาม [ทางเผยแพร่ที่มีอยู่](PIPE03_COMBINED_PUBLICATION.md) ไม่เอา identity ใหม่ไปรัน legacy import ทับ revision เดิม
5. ทดสอบชุดที่เลือก → เผยแพร่เมื่อมีอำนาจครบ → อ่าน receipt จาก connection ใหม่ → replay ไม่ซ้ำ → ตรวจ Profile/Report และยอดที่ได้รับผลกระทบ ไม่เปลี่ยนยอดฤดูกาลเดิมเป็นยอดจาก subset โดยเงียบ ๆ บันทึก coverage เพิ่มจริงและเวลาที่ใช้ก่อนเลือกก้อนถัดไป

ชุดที่หลักฐานครบเดินต่อได้ ไม่รอแก้ทุก unresolved selection หรือ Match 27 ที่ขัดแย้งอยู่ แต่เก็บเหตุผลที่พักไว้ ไม่ลบประตูเพื่อให้ตรงสกอร์และไม่อ้างว่ารายงานนั้นครบ รวมการทำงานหลายทีมใน batch ได้เมื่อผ่าน review ไม่จำเป็นต้องพัฒนาทีละหน้า/ทีละทีม

**P3/P5 ใช้ foundation เดิม:** event/report/performance publication, revision, replay และ receipt มีอยู่แล้ว งานคือปิดช่องว่างและพิสูจน์การใช้งานต่อเนื่อง ไม่สร้าง pipeline คู่ขนาน ถ้า COMMIT ไม่ทราบผลต้อง reconcile ก่อน ไม่ retry แบบเดาสุ่ม

### P3 — ปิด reader แล้ว ต่อ canonical fixture catalog

1. **ผ่านแล้ว:** Report API ภายใต้ `fixtures:read` / reader club / user token เดิม ตรวจ reference, revision, hash, shape และ exact count; no-store ไม่มี service role หรือ audience เพิ่ม Profile ใช้ published model เดียวกัน แต่ไม่อ้างว่าอ่านคนละหน้าเป็น atomic snapshot
2. **ผ่านแล้ว:** loading/error/retry ไม่แสดงสำเนาเก่าเงียบ ๆ; successful RLS-empty หมายถึงไม่มี revision ที่อ่านได้ ไม่พิสูจน์ว่าไม่เคยมีข้อมูล ผู้ใช้เลือกเปิด Saved report ได้เองและตรวจใหม่ได้
3. **ผ่านแล้ว:** correction จำลองผ่าน reader/component; score/date/venue ในหัวแมตช์ที่เลือกเปลี่ยนตาม report โดยไม่ทำ locator หลุด; สลับแมตช์/late response/reopen/null stats ผ่าน ตรวจ Report 3 และ Profile Tiago จริงโดยไม่ commit synthetic fact
4. **ผ่าน automated + authenticated browser QC:** ตรึง local snapshot anchors 306 นัด/35 report references; runtime ใช้ reference เดิมแม้ score/date เปลี่ยน และส่ง published facts ที่เปิดอ่านกลับรายการใน workspace เดียวกัน ผ่าน correction/return/reopen tests และบัญชีจริง desktop/iPad จำลอง (correction ไม่ commit) พร้อมรองรับ explicit target ที่ไม่มี archived payload ไม่ลบอีก 271 นัดที่ยังไม่ผูก report ตัวเลขนี้ไม่ใช่ canonical mapping ครบทั้งลีกหรือ background sync
5. **เปิดใช้ใน validation และผ่านบัญชีจริง 6 ต.ค.:** nested single-request transport จำกัด readable set 500 events; route ผูก reviewed edition/9 participants จาก committed manifests และ audience ที่เจ้าของอนุมัติแล้ว ได้ `available` 8 events ผ่าน shape/hash/scope/projection โดยไม่เพิ่ม banner หน้าเว็บ เปิดรายงานทั้ง 8 ได้ และ All clubs ยังครบ 306 fixtures การแก้ navigation/History API ผ่าน QC แบบควบคุมแล้ว จุดต่อคือ reviewed new-event/no-report bindings, withdrawal และ freshness; ไม่อนุมาน ID จากคู่ทีม/วันที่/ลำดับแถวหรือเลื่อน candidate ทั้งลีกเป็น approved ช่วงนี้ standings/form ยังไม่เปลี่ยน
6. ตารางอันดับ/ฟอร์มและยอดฤดูกาลยังเป็น snapshot แยก ต้องกำหนด projection และ coverage ก่อนเปลี่ยน ไม่ใช้ subset ที่ตรวจแล้วแทนทั้งฤดูกาล เมื่อ consumer consistency ครบค่อยประเมินปิด P3 และเสนอการรันอัตโนมัติ P5 แยก ไม่เปิด scheduler ในรอบนี้

## เมื่อไรเรียกว่า “พร้อมใช้งาน”

- **Pilot หนึ่งสโมสร:** เกณฑ์ [Pilot release](PILOT_RELEASE_PLAN.md) ผ่านและเจ้าของรับใน [Owner review](PILOT_OWNER_REVIEW.md) พร้อมอุปกรณ์/ข้อจำกัดที่ลอง ไม่ต้องรอข้อมูลทุกลีกหรือ scheduler แต่ยังไม่ปิดรายการ physical-device แทนเจ้าของ
- **ข้อมูลครบตามเป้าหมาย:** ต้องมีขอบเขตรายการ/ฤดูกาลและ denominator ที่ยืนยัน แล้ววัด field coverage จริง ไม่ใช่แค่มีโลโก้หรือรายชื่อทุกทีม
- **Production:** อนุมัติแยก พร้อม operating/recovery และสิทธิ์ที่ตรวจตามขอบเขต ไม่มีวันส่งมอบใหม่ที่ยืนยันจากการขัดแผนนี้ ประเมินช่วงงานถัดไปจากผล P1 และ batch P2 แรก ไม่ใช้จำนวน tests เป็นความคืบหน้าเปอร์เซ็นต์

## กติกาทำงานให้เดินหน้าเร็วขึ้น

- เปิดงานเปลี่ยนพฤติกรรมหลักครั้งละ 1 workflow หรือ 1 manifest; งานอ่านหลักฐาน/QC/identity ที่ไม่แก้ไฟล์หรือข้อมูลชุดเดียวกันทำคู่ขนานได้
- ถ้ารอ iPad/owner feedback ให้ทำ P2 แบบ offline หรือสำรวจ P4 ต่อ ไม่ถือว่า pilot ผ่านและไม่ใช้การรอเป็นสิทธิ์เขียน DB
- แยก **บั๊กทำซ้ำได้ / friction ที่เสนอขัด / ความสามารถใหม่** ทุกครั้ง; ปิดงานที่มีหลักฐานผ่านแล้ว ไม่ยก “Next” จากรายงานเก่ามาเป็นคิวใหม่
- ส่งงานด้วย `ทำอะไร → เพื่ออะไร → อยู่ P ไหน/ผ่านเกณฑ์ใด → อะไรยังค้าง → ทำอะไรต่อ` พร้อมไฟล์หรือหลักฐานที่ตรวจได้ ไม่ตอบเพียงว่า tests ผ่าน
- เก็บสถานะและลำดับในไฟล์นี้; acceptance อยู่ใบตรวจรับ; หลักฐานรายละเอียดอยู่ QC/receipt เดิม ไม่เขียนแผนหลายสำเนา

## ขอบเขตที่ไม่เปิดกลับเอง

- Tactics มี Line Up และ Tactical Board; ไม่คืน Set Piece เพราะพบแผนเก่า
- ไม่เติมข้อมูลฟุตบอลที่ไม่ทราบ และไม่เปลี่ยนแผนโค้ชให้เป็นข้อมูลการแข่งขันจริง
- ไม่ใช้จำนวน tests เป็นเปอร์เซ็นต์ความพร้อมทั้งระบบ
- ไม่ถือว่าหน้า DEV ใช้งานครบแล้ว

## อ่านต่อเฉพาะเรื่อง

- เกณฑ์รุ่นทดลอง: [Pilot release](PILOT_RELEASE_PLAN.md)
- ใบตรวจรับ: [Owner review](PILOT_OWNER_REVIEW.md)
- แบบและเหตุผล UX/UI: [Design draft 0.4](design-drafts/PROJECT_GM_DESIGN_DRAFT.md) — ไม่ใช่คิวงานอีกชุด
- เป้าหมายข้อมูลระยะยาว: [Post-match first](THAI_FOOTBALL_POST_MATCH_PLAN.md)
- ขอบเขตผลิตภัณฑ์: [Architecture](PROJECT_GM_ARCHITECTURE_V1.md)
- [Roadmap ก่อนจัดระเบียบ — ประวัติเท่านั้น](archive/2026-10-02/PROJECT_PM_ROADMAP.md)

กติกาอัปเดต: แก้สถานะปัจจุบันในไฟล์นี้ ไม่ต่อย่อหน้า “ล่าสุด” ซ้อนกัน หลักฐานรายละเอียดอยู่ในไฟล์ QC/receipt เดิมและลิงก์มาหา ไม่คัดตัวเลขไปหลายที่

</details>
