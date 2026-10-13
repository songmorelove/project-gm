# เริ่มพัฒนาและตรวจงาน — checkout ปัจจุบัน

ทบทวนจาก package/scripts/CI 2 ตุลาคม 2026 · [สารบัญ](README.md)

เอกสารนี้เลือกคำสั่งที่เกี่ยวกับ local checkout ไม่ใช่ deployment runbook ไม่เปลี่ยน environment หรือรันคำสั่งใดจากการอ่านไฟล์นี้

## หลักที่ใช้อ้างอิง

- Node ขั้นต่ำดู [package.json](../package.json); เวอร์ชัน CI ดู [.node-version](../.node-version)
- คำสั่งจริงดู package scripts และ [.github/workflows/ci.yml](../.github/workflows/ci.yml) ไม่คัดรายการ CI ทั้งหมดมารักษาซ้ำ
- checkout นี้อยู่ที่ `outputs/project-gm`; `outputs/eng019-clean-candidate` เป็น snapshot เก่า ห้ามสลับเพราะชื่อดูพร้อมกว่า
- เก็บ configuration/secret ในไฟล์ ignored ตาม environment ที่ได้รับอนุมัติ อย่าเปิดพิมพ์ค่าใน log หรือเอกสาร และอย่าตีความ “ไม่ต้องมี credentials” ของ baseline เก่าเป็นสถานะเว็บตอนนี้

## เว็บ local บน Windows

ตรวจว่ามี server ของงานนี้อยู่แล้วหรือไม่ก่อนเริ่มตัวใหม่ อย่าหยุด process อื่นเพื่อแย่ง port

```powershell
.\node_modules\.bin\next.cmd dev --webpack --hostname 127.0.0.1 --port 3000
```

คำสั่งนี้มาจาก [บันทึกแก้ preview/login](LOGIN_PREVIEW_RECOVERY.md) ไม่ใช้ vinext production preview เป็นตัวเปิดเว็บ local จนกว่าปัญหา asset routing จะตรวจแก้แยกแล้ว ข้อความนี้ไม่ใช่ผลทดสอบ server ใหม่ในรอบเอกสาร

## ตรวจตามชนิดงาน

| เปลี่ยนอะไร | ตรวจอย่างน้อย |
|---|---|
| เอกสาร MD เท่านั้น | `node scripts/check-docs.mjs`; อ่านทวนสถานะ/หลักฐาน ไม่ต้อง build เว็บ |
| ตัวตรวจเอกสาร | `node --test tests/check-docs.test.mjs` และรัน checker บน repo |
| TypeScript/logic | tests เฉพาะเรื่อง + `npm run typecheck` และ build ตามผลกระทบ |
| UI | checks ข้างต้นตามความเสี่ยง + ลองหน้าจอ/interaction จริง อย่าใช้ screenshot แทน persistence |
| ข้อมูล/สิทธิ์/DB | อ่าน gate และ runbook ของเรื่องนั้นก่อน; เอกสารนี้ไม่อนุมัติ import/migration/ขยายสิทธิ์ |

ตัวตรวจเอกสารทำงาน offline/read-only: ค่าเริ่มต้นให้ลิงก์เสียในคู่มือปัจจุบันและไฟล์ตกหล่นจากทะเบียนเป็น error; ลิงก์เสียในประวัติเป็น warning ใช้ `node scripts/check-docs.mjs --all` เมื่อต้องการตรวจเข้มทั้งชุด หรือ `--help` เพื่อดูตัวเลือก ไม่ตรวจเว็บภายนอกหรือรับรองข้อเท็จจริงในเนื้อหา

คำสั่ง build ปัจจุบันคือ `npm run build` → [Node launcher](../scripts/build-local.mjs): Windows เรียก installed vinext CLI และมี timeout; ระบบอื่นใช้ Bash wrapper เดิม คำว่า build ผ่านไม่ได้แปลว่า deploy หรือ browser QC ผ่าน

Lint บน Windows ใช้ underlying executable:

```powershell
.\node_modules\.bin\eslint.cmd . --ignore-pattern dist --ignore-pattern .next
```

Full Node regression เมื่อขอบเขตต้องการ (CI ใช้ concurrency 1; อย่ารันซ้ำทั้งชุดเพียงเพราะแก้ Markdown):

```powershell
node --test --test-concurrency=1 tests/*.test.mjs
```

`npm test` ทำ build ก่อน tests ตาม package.json ส่วน conventional build, Python และ browser regression ใน CI มีขั้นตอนเพิ่ม ดู workflow ไม่ถือว่าคำสั่งข้างบนแทนครบทุก gate

## เอกสารประวัติ

[Development baseline](DEVELOPMENT_BASELINE.md) บอกวิธีกู้ ENG-001 ในเวลานั้น ไม่ใช่ข้อกำหนด CI/auth/setup ปัจจุบัน  
[Starter README](archive/2026-10-02/README_BEFORE_RECHECK.md) เก็บคำแนะนำ Sites เดิม ไม่ใช่สิทธิ์สั่ง publish ในงานนี้
