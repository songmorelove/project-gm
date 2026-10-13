# TEAM-03 · Khon Kaen United pilot

สถานะ: แบบอนุมัติและพัฒนา pilot แล้ว — read-only UI; ไม่ import DB

## ผลเก็บข้อมูล

[หน้าไทยลีกที่ตรวจ](https://thaileague.co.th/club-details/224?club=48&tournamentTeam=7139&tournament=226) เลือก 2026/2027 และ BYD SEAL 5 LEAGUE II 2026/27

- Players table มี 2 หน้า: 40 + 10 = 50 รายการ; หน้าที่สองปุ่ม Next disabled
- GK 5 / DF 16 / MF 19 / FW 10; มี MP มากกว่าศูนย์ 18 รายการ
- ฟิลด์ที่เก็บ: หมายเลข ชื่อตามเว็บ ตำแหน่ง รหัสประเทศ MP ประตู นาที
- ไม่ใช่รายชื่อ XI นัดเดียว แต่ยังไม่ยืนยันว่าเป็นรายการลงทะเบียนชุดใหญ่ทั้งหมด
- URL แสดง club=48, tournamentTeam=7139, tournament=226; เก็บเป็น source identifiers ไม่ประกาศว่า stable ข้ามฤดูกาล
- ไม่มี profile link ใน cell นักเตะที่เก็บ จึงยังไม่มี canonical player ID; ห้ามใช้หมายเลขเสื้อเป็น identity
- ไม่เก็บวันเกิด ส่วนสูง เท้าถนัด สัญญา หรือชื่อภาษาอังกฤษที่ไม่มีในตาราง

## QC ข้อมูล

ข้อมูลอยู่ที่ data-staging/thai-league-2/2026-27/khon-kaen-players.json

- Tests 2 ผ่าน: 50 รายการ/หมายเลขไม่ซ้ำ, checksum ของ selected fields ตรง DOM (2016732849)
- ประตูรายคนรวม 6 แต่ standings ของทีมเป็น 7; สาเหตุยังไม่ทราบ ไม่อ้างว่าเป็น own goal โดยไม่มีเหตุการณ์ยืนยัน
- Goal Against ของธณชัยในต้นทางแสดง -3; ไม่รวมฟิลด์นี้ใน normalized pilot
- Zero ในสถิติเก็บเป็นค่าที่หน้าเว็บแสดง ไม่ใช่การเติม unknown ให้เป็นศูนย์

## ร่าง Squad tab สำหรับตรวจ

เพิ่มแท็บที่สามใน Team Overview เฉพาะทีมที่มี dataset ผ่านการตรวจ ไม่เปลี่ยนหน้า Squad สโมสรของเรา

```text
← Competitions  [crest] Khon Kaen United             [เลือกทีม]
Overview    Fixtures & results    Squad

Players · 50              [ค้นหาชื่อ/หมายเลข] [All positions ▾]
No.   Player                              Position   Country
 2    จักรพงษ์ แสนมะฮุง                   DF         Thailand
 3    เพชรภูวดล ครสิงห์                   DF         Thailand
10    ROSALVO CANDIDO ROSA JUNIOR          FW         Brazil
...
```

- รุ่นแรกแสดงสี่คอลัมน์นี้ก่อน ไม่ใส่สถิติที่ยังมีข้อไม่ตรงกัน ไม่เพิ่มแบนเนอร์เทคนิค
- ใช้คำว่า Players ไม่ใช้ Registered first team; รวม 50 รายการตามตารางต้นทาง
- ค้นหาชื่อไทย/Latin/หมายเลข, filter GK/DF/MF/FW, sort หมายเลข/ชื่อ
- อ่านชื่อเต็มได้; เลื่อนเฉพาะตาราง, header คงที่, desktop/iPad รูปแบบเดิม
- แถวไม่มีปุ่ม profile จนมีรายละเอียดจริง; ไม่สร้างหน้าว่างหรือข้อมูลสมมุติ
- เป็น read-only; ไม่มีปุ่มเพิ่มลง XI ของ Police Tero หรือแก้ข้อมูลทีมอื่น
- คงข้อจำกัด mobile จากการย่อ desktop; ไม่อ้างว่าอ่านสบายจนทดสอบจริง

## รายชื่อที่เก็บครบสองหน้า

| No. | Player | Position | Country |
|---|---|---|---|
| 2 | จักรพงษ์ แสนมะฮุง | DF | TH |
| 3 | เพชรภูวดล ครสิงห์ | DF | TH |
| 4 | รณยศ มิ่งมิตรวัน | MF | TH |
| 5 | วสุศิวกิจ ภูสีฤทธิ์ | DF | TH |
| 7 | วีรพงศ์ อ้นเพียร | MF | TH |
| 10 | ROSALVO CANDIDO ROSA JUNIOR | FW | BR |
| 11 | วัฒนา ทองคำ | MF | TH |
| 14 | กิตติชัย ใยดี | DF | TH |
| 16 | ภาณุพล ญาติกระโทก | DF | TH |
| 17 | วีรวัฒน์ จิรภักสิริ | MF | TH |
| 19 | DAEHEE KWON | DF | KR |
| 21 | พงศภัค ตั้งทรัพย์ | MF | TH |
| 22 | จิระเดช ใต้จันทร์กอง | DF | TH |
| 24 | กิตติพัศ อินทวงษ์ | MF | TH |
| 26 | FLORIAN LAURENT MYCKAEL COSYN | MF | FR |
| 27 | องศา สิงห์ทอง | MF | TH |
| 28 | อชิตพล กินเสน | FW | TH |
| 29 | ณัฐภัทร มากท้วม | GK | TH |
| 36 | ธณชัย หนูราช | GK | TH |
| 37 | ธนารักษ์ อินพรมมา | DF | TH |
| 41 | ภูสิทธิ สุขร่วม | FW | TH |
| 42 | ธีรภัทร ทองห่อ | DF | TH |
| 43 | ศิรวิชญ์ คงประเสริฐ | FW | TH |
| 44 | ทักษิณ พรมคุณ | MF | TH |
| 45 | กฤตภาส พูนล้น | MF | TH |
| 46 | ธนชิต บุญเพ็ง | MF | TH |
| 47 | กรวิก โกฎหอม | FW | TH |
| 48 | วิทยา จิตเย็น | GK | TH |
| 49 | เอกรัตน์ ยมนา | MF | TH |
| 52 | ตรีกวินท์ อินทร์ประเสริฐ | DF | TH |
| 54 | ผลิตโชค จิตสมพงษ์ | FW | TH |
| 55 | ชัยณรงค์ บุญเกิด | GK | TH |
| 62 | ทรงภพ นุชิต | DF | TH |
| 64 | ธนวิน อินทร์ธรรมมา | MF | TH |
| 69 | ณัฐพงศ์ ทองจอก | DF | TH |
| 70 | ALLAN NORBERT JEAN-CLAUDE CARNEVA | MF | FR |
| 71 | สิทธิศักดิ์ ผาดาสิทธิ์ | FW | TH |
| 73 | ธีระศักดิ์ รอดห้วย | DF | TH |
| 76 | รพีภัทร ผาดไธสง | DF | TH |
| 77 | จักรี ปันคำ | MF | TH |
| 81 | กฤตภาส พิทักษ์ | GK | TH |
| 87 | เกษมสันต์ ปักเคธาติ | MF | TH |
| 88 | ธนพล กุลธานี | MF | TH |
| 90 | วชิรศักย์ ริ้วดำ | FW | TH |
| 91 | เสฏฐวุฒิ วงค์สาย | FW | TH |
| 92 | ชิษณุพงษ์ โชติ | MF | TH |
| 95 | สุรนาท วงรักษา | FW | TH |
| 97 | ธนทัต ลาภโชค | DF | TH |
| 98 | อรรถวุฒิ ศรีสว่าง | DF | TH |
| 99 | เจษฎา บาทชารี | MF | TH |

## ขั้นต่อไป

เมื่อผ่านร่างนี้: ทำ application read model ของ pilot → เพิ่ม Squad tab → ทดสอบค้นหา/กรอง/เปลี่ยนทีม/กลับ → ค่อยขยายทีมถัดไป

ไม่เขียนฐานข้อมูล ไม่รวม identity ของนักเตะจากชื่ออย่างเดียว

## ผลพัฒนาและ QC

- เพิ่ม application/team-players.ts แปลงเฉพาะ display fields; ไม่ส่งสถิติที่มีข้อแตกต่างเข้า UI
- แท็บ Squad แสดงเฉพาะ Khon Kaen United; เปลี่ยน Kasetsart แล้วไม่มีตารางหรือแท็บ Squad ค้าง
- ค้นหาไทย/Latin/หมายเลขตรงตัว, กรองตำแหน่ง, เรียงชื่อ/หมายเลข, empty state และ Reset filters
- Browser: rosalvo พบหมายเลข 10; หมายเลข 2 พบหนึ่งคน; GK พบ 5; no-match และ reset กลับ 50 ผ่าน
- Desktop 1440×900 และ iPad จำลอง 1180×820, 820×1180 ไม่มี body overflow; ตารางเลื่อนภายใน
- Tests 7 รายการ (pilot model + roster + team overview) และ TypeScript ผ่าน
- ข้อจำกัด: ยังเป็น observed Players table ไม่ใช่ registered-first-team assertion; ไม่มี player profile IDs; ไม่เพิ่ม profile link สมมุติ
- มือถือจอเล็กยังมีข้อจำกัดเดิมเรื่องการย่อ desktop; ไม่อ้างว่าผ่านอุปกรณ์จริง

