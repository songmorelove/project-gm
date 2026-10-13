# PIPE-03 — ประวัตินักเตะ: บัญชีจริง + แบ่งหน้า

29 กันยายน 2026 · local application / validation database เท่านั้น

## ส่งมอบรอบนี้

- เข้า Competitions → ทีม → Squad → Profile ด้วยบัญชีที่ผู้ใช้เข้าสู่ระบบไว้ และอ่านประวัติผ่าน user JWT จริง ไม่ใช่ fixture API
- เปิดครบ 84 Profile: พัทยา 54 คน + แพร่ 30 คน ได้ประวัติ 45 คน / ไม่มีประวัติ 39 คน / ไม่มี unavailable ผิดคาด
- ประวัติเป็นนัดพัทยา–แพร่ 20 กันยายน 2026 ผล 0–3; Taku Ito 1 ประตู และนิพิฐพนธ์ หาดจันทร์ 2 ประตู ตัวจริง/สำรองใช้/สำรองไม่ได้ลงแยกกัน ไม่เอา selection count ไปอ้างเป็น appearances
- เพิ่ม pagination ครั้งละ 5 นัด เรียงวันล่าสุดก่อนและผูกแถวกับ source reference/revision มี Previous / Next, ช่วงรายการ, retry และกลับหน้าล่าสุดเมื่อจำนวนข้อมูลเปลี่ยนจนหน้าที่เปิดไม่มีแล้ว
- เลื่อนเฉพาะกรอบประวัติ ความยาวรายการไม่ทำให้ทั้ง Profile หดลงเรื่อย ๆ; เปลี่ยนหน้าเริ่มเลื่อนที่ด้านบน และเปลี่ยนนักเตะเริ่มหน้าที่หนึ่ง
- รักษา keyboard focus หลังเปลี่ยนหน้า; เมื่อปุ่ม Next ใช้ไม่ได้ในหน้าสุดท้าย โฟกัสเข้าตารางแทนการหลุดไปต้นเว็บ
- แก้ ResizeObserver/Fit: ใช้ความสูง layout ที่ไม่ถูก zoom โดยไม่ reset zoom ทุกครั้ง, รวม notifications ต่อ animation frame, ยกเลิกงานค้างเมื่อ unmount
- นาที/แอสซิสต์ที่ API ยืนยันจะแสดงตามค่า รวมถึงศูนย์ที่ทราบจริง; null ยังเป็น “—” ข้อมูลนำร่องจริงยังไม่มีสองค่านี้ ไม่มีการอนุมานจากนาทีเปลี่ยนตัว

## ขอบเขต API และความปลอดภัย

`GET /api/player-match-history?player=PLY_000039&page=0`

- ตรวจ session และ `fixtures:read` ก่อนอ่าน provider; ใช้ publishable key + user JWT ไม่ส่ง database/service credential ไป browser
- อ่าน parent `project_gm_public_match_revisions` ที่ published และ reader club ตรง workspace พร้อม `!inner` performances ของผู้เล่นที่ขอ
- เรียง `report->>date.desc,source_reference.asc,revision.desc` ที่ provider **ก่อน** limit/offset ไม่ดึงบางส่วนมาจัดเรียงแล้วอ้างว่าเป็นประวัติล่าสุด
- Exact count / Content-Range ต้องตรงกับหน้าที่ขอ; identity, reader audience, publication, dates, scores, revision และ optional facts ตรวจซ้ำจาก response
- จำกัด 5 นัดต่อ request; page เป็น integer string 0–99999 เท่านั้น ไม่รับ query ซ้ำหรือ query syntax ที่ปะปนมาใน ID
- 401/403 ไม่เผยข้อมูล, provider/shape ผิดใช้ 503, หน้าที่หายไปใช้ 409 เพื่อเปิดล่าสุดใหม่; ทุก response `no-store`
- Schema เดิมมี unique current published source reference และ foreign key ของ performances อยู่แล้ว รอบนี้ไม่แก้ schema/RLS

แนวทาง query อ้างอิง [PostgREST JSON ordering](https://docs.postgrest.org/en/stable/references/api/tables_views.html#json-columns), [embedded filtering](https://docs.postgrest.org/en/stable/references/api/resource_embedding.html#top-level-filtering) และ [pagination/count](https://docs.postgrest.org/en/stable/references/api/pagination_count.html).

## หลักฐาน QC

| การตรวจ | ผล |
|---|---|
| บัญชีจริง: พัทยา + แพร่ 84 Profile | 45 history / 39 empty / 0 unexpected errors |
| ชื่อยาว, Back to Squad, reload deep link | เปิดข้อมูลคนเดิมและกลับรายการได้ |
| UI หลายหน้า | ชุดจำลอง 12 นัด แยก local fixture; 1–5 → 6–10 → 11–12 และย้อนกลับถูกต้อง |
| ประวัติเกินเพดานเดิม | unit fixture 106 นัด ทุกหน้าไม่มีแถวหาย/ซ้ำใน dataset คงที่ |
| ขนาดจอ fixture | 1440×900, 1180×820, 820×1180, 1024×768, 967×492: controls อยู่ใน viewport, document ไม่ overflow |
| การเลื่อน/คีย์บอร์ด | End เลื่อนเฉพาะ history; window scrollY = 0; เปลี่ยนหน้า reset scroll; Enter รักษา focus |
| Fit หลังแก้ | ไม่พบ ResizeObserver warning ในชุดตรวจซ้ำห้าขนาด |
| API จริงไม่มี session | 401, no-store, ไม่มี football data |
| Read-only validation audit | 45 selections; 22 starters / 10 used / 13 unused; 3 goals; facts ตรง projection; RLS on / client writes denied |
| Automated tests | final sequential regression 322/322, fail 0 / skipped 0 (628 seconds); focused latest 26/26; รวม Fit และ optional-stat tests ครบในรอบสุดท้าย |
| Build / lint | final `npx vinext build` ผ่านหลังแก้ Fit และ optional statistics; focused ESLint ผ่าน |

รอบแรกที่รัน regression พร้อมกันหลาย process ได้ 316/317: ENG015 จับเวลาเกิน 2 วินาทีระหว่างเครื่องทำงานหนัก ไม่ลดเกณฑ์หรือแก้ assertion; รัน sequential แล้ว test เดิมผ่าน พร้อมทั้ง suite 318/318. Whole-project tsc ยังมีสามปัญหา Cloudflare ambient types เดิม (`cloudflare:workers`, `Fetcher`, `D1Database`); ไม่อ้างว่า type-check ทั้งโปรเจกต์ผ่าน

## ยังไม่ใช่สิ่งที่เสร็จแล้ว

- 45 histories มาจาก **นัดนำร่องเดียว** ไม่ใช่ประวัติครบฤดูกาล/อาชีพ และ 633 roster observations ไม่ใช่จำนวน canonical players ที่ตรวจแล้ว
- การแบ่งหน้าเป็น fresh read ต่อหน้า ไม่ใช่ snapshot transaction ครอบทั้ง session; หากมี publication/correction ระหว่างเปิดหน้า ลำดับ/ยอดรวมอาจเปลี่ยนได้ ต้องเปิดหน้าล่าสุดใหม่เพื่อดูชุดล่าสุด ไม่ใช้ UI pagination นี้เป็น export ที่รับรอง completeness
- ไม่มีการ import นัดถัดไป, เปลี่ยน permission, เปิด scheduler, deploy production หรือสร้างข้อมูลฟุตบอลจำลองในฐานจริง
- ยังไม่คำนวณ season totals, minutes, assists หรือ ratings จากข้อมูลที่ไม่มี

## จุดต่อไป

Gate A ด้านบัญชีจริงไม่ติด login แล้ว งานถัดไปยังตาม [draft gate](PIPE03_NEXT_FIXTURE_GATE_DRAFT.md): ตรวจ fixture identity candidates → อนุมัติ public/private storage boundary → เสนอ bounded batch และอนุมัติก่อนเขียนจริง → จึงเปิด post-match jobs. ไม่ข้ามจาก UI ผ่านไปเป็นการ import ทั้งลีกอัตโนมัติ

เพิ่ม [Storage boundary draft](PIPE03_STORAGE_BOUNDARY_DRAFT.md) เพื่อให้คุยเรื่อง facts กลาง, private club context และ audience ก่อน migration. แนวทาง Supabase/Postgres ทำให้ร่างแยก grants/RLS และกำหนด deny tests ชัดเจน ไม่ใช้การเปิด private fixtures เพื่อแก้การอ่านทีมคู่แข่ง
