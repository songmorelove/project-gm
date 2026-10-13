# Project GM — ใบตรวจรับรุ่นทดลอง

ทบทวน 4 ตุลาคม 2026 · ใช้เลือกเคสทดลองและบันทึกการยอมรับ ไม่ใช่ roadmap หรือ production approval

> **ขอบเขตใหม่ 7 ต.ค. 2026:** เจ้าของเลือก [รุ่นพรีเซนต์สี่หน้า / brief 0.5](design-drafts/PROJECT_GM_DESIGN_DRAFT.md) และ [เกณฑ์นำเสนอ](PILOT_RELEASE_PLAN.md) แล้ว ทิศทาง A/ข้อมูลสองฤดูกาลยืนยัน แต่ยังไม่มีการรับภาพละเอียดหรือรับ implementation ของรุ่นใหม่นี้ ผล Save/Open และ physical-device pending ด้านล่างเป็นหลักฐาน pilot เดิม ไม่ใช่คำสั่งเปิด Plans library กลับมา หรือผลผ่าน global club switch/temporary tactics/data coverage สองฤดูกาล

## เคสที่พร้อมให้ลองตามหลักฐาน

| งาน | สิ่งที่ลอง | หลักฐานและขอบเขต |
|---|---|---|
| Squad → Profile | Anipong มีประวัติ 4 นัด; Back → Chawin ต้องไม่ติดข้อมูลคนก่อน | [Profile QC](PIPE03_NEXT4_COMMITTED.md), บัญชีจริงเฉพาะตัวอย่าง |
| Line Up → Board | เปิด `QC · 1 Oct · Fresh XI 11 + Bench 9` r1 และ `QC · 1 Oct · Fresh XI early cross` r1 | [Fresh XI QC](PILOT_FRESH_LINEUP_QC_2026_10_01.md): จัดจากศูนย์ครบ 11+9, บอร์ด 16 วัตถุ, save/reload ผ่าน และต้นทางไม่เปลี่ยน |
| คู่แข่ง → Profile → Report | Phrae → Squad → Taku: 1 ประตู; Back → Overview → ผล Pattaya 0–3 Phrae: ประตูนาที 49 | [Opponent regression](PIPE03_NEXT4_COMMITTED.md), Kento 0 และเคส empty state ตรวจแยกแล้ว |
| หน้าจอ/การเลื่อน | Fit, อ่านชื่อและปุ่ม, เลื่อนเฉพาะตาราง | viewport emulation ตามขนาดใน QC ไม่ใช่ iPad เครื่องจริง |

รายงาน 30 กันยายนยังเก็บเป็น [หลักฐานเคสคัดลอกแผนเดิม](PILOT_AUTHENTICATED_QC_2026_09_30.md) ไม่ใช้ข้อความ “ยังไม่ได้จัดจากศูนย์” ของรอบนั้นแทนผล 1 ตุลาคม

## วิธีให้ผลตรวจรับ

### P1 toolbar / Plans — QC 4 ตุลาคม 2026

ขอบเขต: เปลี่ยน UI เฉพาะ Line Up–Board หลังเจ้าของสั่งลุย; ใช้ persistence เดิม ไม่แก้ schema/auth ไม่เพิ่ม folders/tags/autosave และไม่ทับแผนตัวอย่างเดิม ผู้ใช้เข้าสู่ระบบให้ก่อนตรวจ browser ภาพเว็บปัจจุบันอยู่ใน [Design draft](design-drafts/PROJECT_GM_DESIGN_DRAFT.md)

| ขั้นตอน / คาดหวัง | ผลที่สังเกต |
|---|---|
| เลือกชื่อใน Plans แต่ยังไม่ Open | เลือก QC3 · Line Up A แล้วชื่อแผนที่แก้อยู่ไม่เปลี่ยน |
| เปลี่ยนชื่อชั่วคราว → Open selected → Keep editing | ยืนยันก่อนทิ้ง draft; ยกเลิกแล้วชื่อชั่วคราว/Unsaved changes ยังอยู่ คืนชื่อเดิมโดยไม่ Save |
| Board draft → New Board → Keep editing | draft อยู่ครบ โฟกัสกลับปุ่ม Plans |
| เปิด QC3 · Line Up A → reload URL ที่มี lineUp | กลับมาแผนเดิม Saved · r2 หลังโหลดเสร็จ |
| Board Save a copy → Refresh library → เปิดต้นฉบับ → เปิดสำเนา | สร้างสำเนาแยก 1 แผน ไม่ทับ QC · 1 Oct · Fresh XI early cross r1; สำเนามีผู้เล่น 11 คนและข้อความ Early cross: CB far post; CM/CAM decoy runs |
| แก้ชื่อสำเนา → Save → reload หน้า → เปิด Board | QC · P1 Plans · 4 Oct · verified อ่านกลับเป็น Saved · r2 |
| Desktop 1440×900 / compact 1024×768 | toolbar ไม่ล้น; compact Plans/Save สูง 44 CSS px; Escape ปิด Plans ได้ |
| iPad emulation 1180×820 / 820×1180 | Plans เปิดและเลือกได้; layout สนามกับตารางยังชุดเดิม แนวนอนเลื่อนตารางถึงแถวล่างได้ (scrollTop ≈915) ขณะที่ document scrollTop=0 และไม่ล้นแนวนอน |

ระหว่าง QC แก้ CSS เก่าที่ซ่อน/ย้ายสถานะ, การคำนวณความกว้างรวม padding จนล้น และการคืนโฟกัสหลังยกเลิก ยังไม่ได้จับเวลาหรือทดสอบโค้ชอิสระ จึงไม่อ้างว่าลดเวลาได้เป็นตัวเลข

**ตรวจอัตโนมัติ:** logic regression เดิม 21 เคส + control-render tests ใหม่ 6 เคสผ่าน; TypeScript และ build ผ่าน การ render tests ตรวจ Loading/Saving/Read only ว่าปิด Save แต่เปิด Plans ได้ ไม่ใช่จำลอง server failure หรือสิทธิ์บัญชีจริง Lint แบบรวมไฟล์ยังพบกฎ React hooks เดิม 3 errors ใน coaching-library และ unused variables เดิม 2 warnings ใน Board; ไม่อ้างว่า lint ทั้งงานผ่าน

**ข้อจำกัด ณ รอบแรก:** ยังไม่ได้ตรวจ Empty/Error/Conflict ของ picker ใหม่และ physical iPad touch/ลากเส้น; การตรวจ fullscreen รอบแรกยังไม่มีหลักฐานภาพที่พอจะสรุป ส่วนที่ตรวจเพิ่มอยู่ด้านล่าง การรับโดยเจ้าของยังเปิดอยู่ ภาพ emulation ไม่แทนการทดสอบเครื่องจริง

#### ตรวจความทนทานต่อข้อผิดพลาด — รอบต่อเนื่อง 4 ตุลาคม 2026

ใช้ UI/component จริงผ่าน [isolated preview](../validation/p1-plans/preview.mjs) และ [transport จำลอง](../validation/p1-plans/transport.ts) ที่ `127.0.0.1:5217` ข้อมูลชื่อ Synthetic เท่านั้น; ไม่ส่งคำขอไปเซิร์ฟเวอร์สโมสร ไม่เขียนฐานข้อมูล ไม่ใช่ผลทดสอบ RLS/สิทธิ์บัญชีจริง รอบนี้ไม่สร้างหรือแก้แผนสโมสรเพิ่ม แท็บเว็บจริงเมื่อตรวจท้ายรอบขึ้น Access denied จึงไม่อ้างว่าทวน authenticated persistence ใหม่แล้ว

| เคสที่กดผ่าน browser | ผล / การแก้ |
|---|---|
| Line Up และ Board โหลดครั้งแรกไม่สำเร็จ | แสดง Plans unavailable / ข้อผิดพลาดใน Plans แทนการอ้างว่ารายการว่าง; Save ปิด เมื่อเครือข่ายกลับมา Refresh ได้โดยไม่ reload หน้า |
| Board กู้รายการได้ แต่ Line Up ยังโหลดไม่ได้ | Board กลับมาแก้ไขได้ตาม canWrite ของ library ตัวเอง; Load current XI ยังปิดจนต้นทางพร้อม ไม่ใช้การโหลด Line Up ล้มเหลวแทนสิทธิ์ Board |
| Refresh ล้มเหลวหลังมีรายการ | บอกว่ากำลังแสดงรายการที่โหลดไว้ก่อนหน้า; ชื่อร่าง Keep this recovered draft ยังอยู่ |
| รายการว่างจริง / อ่านอย่างเดียว | Empty ไม่ปนกับ load error; Open selected ปิดเมื่อไม่มีรายการ; read-only ปิด Save/ชื่อ/เครื่องมือ/มุมสนาม และไม่บอกว่ายังวาดได้ |
| ชื่อ Line Up ซ้ำ | แยกท้าย ID; เลือกและ Open รายการที่สองได้โดยใช้ ID ไม่ใช่ชื่อ |
| Line Up ถูกแก้จากอีกหน้าต่าง → Save 409 → Save a copy | ร่างยังอยู่ สำเนาได้ ID ใหม่ ต้นฉบับ revision ใหม่จากผู้แก้อื่นไม่ถูกทับ |
| Board Save 503 → ลองใหม่หลังเครือข่ายกลับมา | ชื่อ/ร่างยังอยู่; ไม่แสดง Saved ปลอม; บันทึกใหม่สำเร็จ r2 |
| Board Save 409 → Refresh | ไม่แทนร่างด้วยข้อมูลที่โหลด; แจ้งทาง Save a copy หรือเปิดเวอร์ชันที่บันทึกแทนการสั่ง reload หน้า |
| Server จำลองบันทึกสำเร็จแต่ response หาย | receipt เห็น POST หนึ่งครั้งและ record r2; UI ยังแจ้งไม่ยืนยันผล, Refresh เห็น Different saved version; Reopen → Keep editing เก็บร่าง, Reopen → Continue อ่าน r2 และล้าง error |
| Full screen → Plans → New Board → Keep editing | เข้า fullscreen เห็น Board เต็ม viewport, menu/dialog อยู่ภายใน fullscreen container; แก้พื้นหลัง dialog โปร่งให้อ่านชัด; ยกเลิกแล้วชื่อร่างอยู่ และปุ่ม Full screen ออกจากโหมดได้ |

**แก้ข้อมูลหลักฐาน fullscreen:** รอบแรกตรวจ flag ผ่าน browser evaluator แล้วไม่พบค่า แต่รอบต่อเนื่องมีภาพ fullscreen และตรวจ DOM ว่า dialog อยู่ใน Board container แล้ว จึงรับรองเฉพาะ in-app browser ที่ลองได้ ไม่เหมารวม Safari/iPad จริง

![Full screen confirmation — synthetic browser QC, 4 October 2026](design-drafts/assets/ta02-fullscreen-confirm-qc-2026-10-04.png)

**ตรวจอัตโนมัติรอบต่อเนื่อง:** 36/36 ผ่าน (21 regression เดิม + 6 control-render + 9 feedback/transport tests); TypeScript, build และ scoped lint ของไฟล์ที่แตะผ่าน แก้ refs-in-render และ unused variables ที่รายงานรอบแรกแล้ว ส่วน effect ที่ตั้ง write gate เมื่อ workspace เปลี่ยนมี suppression เฉพาะบรรทัดพร้อมเหตุผล ไม่อ้างว่า full-repo lint หรือทุก test ใน repo ผ่าน

**ยังเปิด:** การลองโดยเจ้าของ, physical iPad touch/ลากเส้น และการจำลอง failure/conflict กับ backend จริง คิวต่อยังอยู่ใน Roadmap ไม่เพิ่มคิวใหม่ในใบนี้

### ขั้นตอนสำหรับเจ้าของ

1. ลองเคสข้างบนโดยเปิดแผนที่บันทึกไว้ หากแก้แผนให้ใช้สำเนาเพื่อไม่ทับตัวอย่าง
2. ตรวจบนอุปกรณ์ที่จะใช้จริง โดยเฉพาะแตะลากบอร์ดและชื่อยาวบน iPad
3. ส่ง `หน้า / สิ่งที่ทำ / สิ่งที่คาด / สิ่งที่เกิด` พร้อมภาพ หรือระบุเคสที่ผ่าน
4. แยกผลรับ pilot กับอนุมัติ production; การอ่านคู่มือหรือบอกว่าทิศทางถูกไม่ได้ปิดทั้งสองเกณฑ์

## ข้อจำกัดที่ต้องเข้าใจก่อนรับ

- ประวัติที่ตรวจแล้วเป็น subset ไม่ใช่ทั้งฤดูกาล; ยอดฤดูกาลเดิมอ้างอิง 26 สิงหาคม ค่าไม่ทราบยังเป็น —
- ข้อมูล 4 นัดและตัวตนที่ยัง unresolved ดู [receipt / ขอบเขต batch](PIPE03_NEXT4_COMMITTED.md) ไม่ใช้จำนวนแถวเป็น coverage ทุกลีก
- แผนโค้ชไม่ใช่ lineup/เหตุการณ์จริง; การขยับบอร์ดไม่แก้ Line Up ต้นทาง
- ชื่อบนสนามอาจย่อ มีชื่อเต็มในตาราง/ชื่อ accessible ของปุ่ม
- ยังไม่รับรองทุกจอ ทุกคน ทุกเส้นทาง หรือการสัมผัสบนเครื่องจริง
- ไม่มี scheduler ที่อัปเดตหลังทุกนัด และยังไม่ใช่ production

## ผลรับโดยเจ้าของ

- [x] หลักฐานและข้อจำกัดพร้อมให้ทบทวน
- [ ] เจ้าของยอมรับขอบเขต pilot พร้อมระบุเคส/อุปกรณ์ที่ลอง
- [ ] ปิดข้อบกพร่องจากการทดลองที่กีดขวาง workflow
- [ ] อนุมัติ production แยกต่างหาก หากต้องการเผยแพร่

วันที่/ผู้ตรวจ/อุปกรณ์/ผล: ยังไม่มีบันทึกการรับ pilot ครบชุดในใบนี้

[เกณฑ์ pilot](PILOT_RELEASE_PLAN.md) · [งานถัดไปดู Roadmap เท่านั้น](PROJECT_PM_ROADMAP.md) · [ฉบับก่อนรีเช็ก](archive/2026-10-02/PILOT_OWNER_REVIEW_BEFORE_RECHECK.md)

รอบรีเช็กเอกสาร 2 ต.ค. ไม่ได้รัน browser/regression ใหม่; ผล P1 วันที่ 4 ต.ค. ข้างต้นเป็นการตรวจรอบใหม่ ไม่ถือเป็นการอนุมัติแทนเจ้าของ
