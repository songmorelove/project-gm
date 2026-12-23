# PIPE-01 — Thai football source coverage

## Presentation coverage audit — 7 October 2026

สถานะ **DISCOVERY / PARTIAL — ยังไม่รับรองข้อมูลครบ** สำหรับ [รุ่นพรีเซนต์สี่หน้า](../../design-drafts/PROJECT_GM_DESIGN_DRAFT.md): Thai League 1/2/3 ทุกโซน/รอบ, FA Cup และ League Cup, **2026/27 + 2025/26** ใช้ข้อมูลฟรี T2 เป็นลำดับทำงานแรก ไม่ใช่ขอบเขตส่งมอบที่ลดเหลือ T2

รอบนี้ตรวจ official UI/public requests และ PDF ตัวอย่างแบบอ่านอย่างเดียว ไม่ import DB ไม่เปิด scheduler ไม่เปลี่ยนสิทธิ์ และไม่เผยแพร่ raw collection ใหม่ มีทางเข้าทั้งสิบ editions แต่ยังไม่มีหลักฐานทะเบียนผู้เล่นรวมคนไม่เคยลงสนาม/รายงานทุกนัด/assists ครบทั้งขอบเขต จึงยังสรุปวันพร้อมหรือเปอร์เซ็นต์ความครบไม่ได้

### นิยามตัวเลขและหลักฐาน

- `published clubs` คือจำนวน unique club IDs จาก public tournament-team dropdown ในรอบตรวจนี้ ไม่เท่ากับจำนวนทีมที่ประกาศเข้ารายการเสมอ
- `listed matches` คือค่า count ของ public match endpoint อ่าน page 1; ยังไม่เดิน pagination ครบ/ตรวจ match-ID uniqueness/ยกเลิก/เลื่อน/ทุก stage ตัวเลขไม่ใช่รายงานที่เปิดสำเร็จ
- `listed results` คือ count เมื่อใช้ `match_status=results` ยกเว้น T1 ปัจจุบันที่นับ 24 การ์ดใน UI; ไม่ใช่ผลที่ตรวจเทียบ PDF ครบแล้ว `ไม่ตรวจ` ไม่ใช่ศูนย์
- `announced entrants` เป็นจำนวนในประกาศการแข่งขัน ใช้เป็นฐานเทียบ ไม่ใช้ชื่อที่ซ้ำในข่าวแทน stable club IDs
- Season **33 = 2026/27**, **32 = 2025/26** ตรวจจาก [current edition metadata](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-public/?latest_activated_season=True&show_in_public_website=True) และ [previous-season metadata](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-public/?show_in_public_website=true&season_id=32) พร้อม season selector ไม่ใช้ `/results/224` เพียงอย่างเดียวเป็น identity
- ห้ามใช้ `max_team` เป็น denominator: T1 ปัจจุบัน field นี้คืน 55 ขณะที่ participant endpoint คืน 16

### สิบรายการ–ฤดูกาลที่พบ

| รายการ / season / tournament ID | สโมสรที่ provider แสดง | นัดที่แสดง / ผลที่แสดง | ขอบเขตที่พิสูจน์และช่องว่าง |
|---|---:|---|---|
| **T1 2026/27 · 33/224** | [16](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=224) | [240 listed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=224&only_valid_match=true&page=1); 24 result cards ใน UI ถึง 20 ก.ย. | stage ตัวอย่าง 1202, ปุ่ม Starting List/Report พบ; PDF content/standing/registered roster ยังไม่ตรวจครบ |
| **T2 2026/27 · 33/226** | [18](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=226) | [306 listed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=226&only_valid_match=true&page=1) / [36 results](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=226&tournament_team=&stage=&match_day=&match_status=results&only_valid_match=true&page=1&show_have_photo_field=true) | stage ตัวอย่าง 1203; 36 results มี next=null แต่ไม่รับรอง PDF; 306 เป็น inventory ที่ลงตอนตรวจ ไม่ใช่รับรองรอบ playoff ในอนาคต |
| **T1 2025/26 · 32/207** | [16](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=207) | [240 listed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=207&only_valid_match=true&page=1); results count ไม่ตรวจ | stage ตัวอย่าง 1051; UI แสดง Matchday 30 Kanchanaburi 0–1 Ratchaburi 10 พ.ค. 2026 และปุ่มเอกสาร; historical roster/PDF/อันดับยังไม่รับรอง |
| **T2 2025/26 · 32/208** | [18](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=208) | [313 listed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=208&only_valid_match=true&page=1); results count ไม่ตรวจในรอบ 7 ต.ค. | stage ตัวอย่าง 1054; [follow-up 9 ต.ค.](#t2-previous-season-inventory--9-october-2026) เดินครบแล้ว: 307 รอบลีก + 6 playoff, results 312 ไม่ใช่ 313 รายงาน |
| **T3 2026/27 · 33/228** | [69](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=228) | [728 listed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=228&only_valid_match=true&page=1) / [82 results](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=228&only_valid_match=true&match_status=results&page=1) | ประกาศ 69 ทีมและ 6 โซน; 728 เท่ากับสูตรเหย้า–เยือนรอบภูมิภาค ไม่ใช่หลักฐานว่าลงโปรแกรม championship ครบแล้ว; เปิด PDF ตัวอย่าง 4 ต.ค. ได้ |
| **T3 2025/26 · 32/209** | [68](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=209) | [756 listed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=209&only_valid_match=true&page=1) / [752 results](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=209&only_valid_match=true&match_status=results&page=1) | 4 records ไม่อยู่ใน results filter ยังไม่ทราบเหตุผล; UI มี 6 โซน, Champions League Groups A/B/C และ Championship ต่างจากปีปัจจุบัน |
| **FA Cup 2026/27 · 33/230** | [66](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=230) | [18 listed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=230&only_valid_match=true&page=1) / [18 results](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=230&only_valid_match=true&match_status=results&page=1) | ประกาศ 82 ทีม; ที่ลงตอนตรวจเป็น Qualification Round ต้อง reconcile ทีมและรอบต่อไป ไม่ถือว่า 18 นัดคือทั้งรายการ |
| **FA Cup 2025/26 · 32/213** | [96](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=213) | [94 listed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=213&only_valid_match=true&page=1) / [94 results](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=213&only_valid_match=true&match_status=results&page=1) | 96 entrants เทียบสูตร elimination ธรรมดาจะได้ 95 แต่ยังไม่ทราบ walkover/withdrawal/missing record; ห้ามสรุปว่า scrape ขาดหนึ่งนัดก่อนตรวจ |
| **League Cup 2026/27 · 33/231** | [48](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=231) | [31 listed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=231&only_valid_match=true&page=1) / [29 results](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=231&only_valid_match=true&match_status=results&page=1) | ประกาศ 79 ทีม; ที่ลงเป็น Qualifiers 1st/2nd; 48 เทียบ 49 T3 ที่ประกาศยังต้อง reconcile นอกเหนือจาก T1/T2 ที่เข้าทีหลัง; 2 records ไม่มี results-filter status |
| **League Cup 2025/26 · 32/214** | [80](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=214) | [79 listed](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=214&only_valid_match=true&page=1) / [79 results](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=214&only_valid_match=true&match_status=results&page=1) | ตัวเลขเข้ากันกับ entrants แต่ยังไม่พิสูจน์รายงาน/roster/fields ครบ |

HTTP 200 ของรายการข้างต้นอ่านผ่าน browser โดยไม่ login; API root ที่ตอบ 403 ไม่ได้ถูก bypass ไม่มีการ exhaust match pagination ในรอบนี้ การเข้าถึงสำเร็จครั้งเดียวไม่ใช่ SLA หรือ public API contract ที่รับรองว่าไม่เปลี่ยน

### โครงรอบและทีม — หลักฐานแยกจาก count ของ provider

- **T3 2026/27:** [ประกาศ 10 ส.ค. 2026](https://www.fathailand.org/news-detail/elw0q) ระบุ North/Central/Northeast/West โซนละ 12, East 11, South 10 รวม 69; สองอันดับแรกแต่ละโซนเข้า 12 ทีม แบ่งสองกลุ่มละหก เล่นทีมละสี่นัดไม่เจอทีมโซนเดียวกัน ก่อน semifinal/final/third place เลื่อนชั้นสามทีม ต้องเก็บ format ตาม edition ไม่ hardcode ใช้ทุกปี
- **T3 2025/26:** [ประกาศสนับสนุน 27 ก.พ. 2026](https://www.fathailand.org/news-detail/8J5Hk) ยืนยัน 68; UI พบ Groups A/B/C และรอบ Championship สองเลก ตัวอย่าง final Uttaradit 2–3 Nara 7 มิ.ย. และ Nara 1–1 Uttaradit 14 มิ.ย. ยังไม่ reconcile จำนวนทีม/แมตช์แต่ละโซนของปีนี้
- **FA 2026/27:** [ประกาศ 24 ส.ค.](https://www.fathailand.org/news-detail/BDYcx) 82 = 16 T1 + 12 T2 + 32 T3 + 13 Semi-pro + 9 FA Membership; qualifiers 18 เกม/30 byes และ T1 เข้ารอบ 64 เป็นการอธิบายโครงที่ประกาศ ไม่ใช่รับรองว่า provider ลงทีมครบแล้ว
- **FA 2025/26:** [ประกาศจับสลาก 29 ส.ค. 2025](https://fathailand.org/news-detail/JHANF?language=th) 96 = 16 T1 + 14 T2 + 39 T3 + 11 Semi-pro + 16 Amateur; qualifiers 32 เกม/16 byes อ่านรายละเอียดผ่าน search-index ของหน้าทางการ; direct fetch ต่อมาตอบ 403 ไม่ bypass ส่วน [ข่าวนัดชิง](https://www.fathailand.org/news-detail/pjuWM) ระบุแข่ง 31 พ.ค. 2026
- **League Cup 2026/27:** [ประกาศ 24 ส.ค.](https://fathailand.org/news-detail/zzF6y?language=th) 79 = 16 T1 + 14 T2 + 49 T3; qualifier สองรอบ → playoff กับ T2 → 16 T1 เข้ารอบ 32 ข่าวมีชื่อ Kamphaengphet ซ้ำในรายชื่อภาคเหนือ ต้องเทียบ IDs/ประกาศแก้ไข ไม่ dedup แล้วเปลี่ยนจำนวน entrants เอง
- **League Cup 2025/26:** [ข่าวจับสลากทางการ 25 ก.ย. 2025](https://thaileague.co.th/v1/news-index/สมาคมฯ-จดพธจบสลากการแขงขนฟตบอล-เมองไทย-คพ-ฤดกาล-202526-รอบคดเลอก/) ระบุ 51 T3 → 19 ทีมไปรวม 13 T2 → 16 ผู้ชนะพบ 16 T1 จึงรวม 80; [ข่าวแชมป์](https://www.fathailand.org/news-detail/jObAZ) เผยแพร่ 25 พ.ค. ระบุนัดชิง 24 พ.ค. 2026

ข่าวบางหน้าเผยแพร่คนละวันกับวันที่กิจกรรมภายใน และ PDF ใช้วันแข่ง ไม่ใช่ timestamp วันที่รายงานพร้อมให้โหลด จึงห้ามใช้วันเหล่านี้คำนวณ post-match publication latency โดยตรง

### รายงานที่เปิดอ่านเนื้อหาจริงในรอบนี้

เข้าผ่าน [Results](https://thaileague.co.th/results/224) แล้วตรวจ season/tournament/date ก่อนกด PDF; ลิงก์ `/media/tmp/` ด้านล่างอาจหมดอายุ ต้องเก็บ originating context และ match identity สำหรับการเก็บหลักฐานรอบนำเข้าที่อนุมัติ ไม่ถือว่าลิงก์ชั่วคราวเป็น durable archive

| ตัวอย่างปัจจุบัน | สิ่งที่อ่านยืนยัน | สิ่งที่ยังสรุปไม่ได้ |
|---|---|---|
| [T3 Match 17 · Chiangmai 4–2 Phitsanulok · 4 ต.ค. 2026](https://competition.tl.prod.c0d1um.io/media/tmp/ff084a4e-c4d5-4b8b-9c4f-6daa49a26db5.pdf) | XI + สำรอง 12 ต่อทีม, คนสำรองไม่ลง, ลูกศรเปลี่ยนเข้า–ออกพร้อมนาที, ประตูรวม own goal 31′/penalty 79′, ใบเหลือง Polwat Pinkong 82′ | ไม่พบ field assists; captain มี legend แต่ยังไม่ยืนยัน marker รายคน (`C.MATHAWIN` เป็นชื่อบนเสื้อ ไม่ใช่กัปตัน); ไม่ได้ตรวจตัวอย่างแดง/เหลืองสอง |
| [FA Cup Match 17 · Nara 1–0 Chiangmai United · 23 ก.ย. 2026](https://competition.tl.prod.c0d1um.io/media/tmp/0cdd3b86-53f4-4323-aba6-17d7e2feadce.pdf) | XI, สำรอง 12/5, substitutions/unused bench, Elson Quincy Hooi ยิง 63′ | ไม่สรุปจำนวนใบเป็นศูนย์เพียงเพราะไม่เห็นในตัวอย่าง; assists/captain ไม่ยืนยัน |
| [League Cup Match 29 · Nakhonsi 1(5)–1(4) Nara · 13 ก.ย. 2026](https://competition.tl.prod.c0d1um.io/media/tmp/0c0db3ad-c8c3-45c3-9b43-5fa3a4891ab8.pdf) | XI, สำรอง 12/9, substitutions, Kongpop Artserm 21′/Elson 55′, ใบเหลืองที่มองเห็น, ผลยิงจุดโทษและ penalty sequence | บางแถว shoot-out แสดง 0′ พร้อมสัญลักษณ์ goal **ห้ามนับเป็นประตูปกตินาที 0**; assists/captain ไม่ยืนยัน |

PDF ของทั้งสามรายการฤดูกาลก่อนยังไม่ได้เปิดตรวจในรอบนี้ ปุ่ม Download หรือจำนวน results ไม่ใช่หลักฐานเนื้อหารายงาน การมี unused bench ยืนยันได้เฉพาะ matchday squad ไม่ครอบคลุมนักเตะที่ไม่มีชื่อทุกนัด

T1 current: revisit [Buriram club](https://thaileague.co.th/club-details/224?club=11&tournamentTeam=7112&tournament=224) รอบนี้โหลด fixtures/results แต่ tournament selector ว่างและไม่มี player rows จึงไม่ใช้การไม่แสดงครั้งเดียวสรุปว่าทางการไม่มี roster; หลักฐาน player/stat columns รวม Total Assist เป็นการอ่าน **27 ก.ย.** ในประวัติด้านล่าง ไม่ใช่ตรวจสดครบทุกคน

T2: [local report coverage](../../MATCH_REPORT_BATCH_COVERAGE.md) และ [roster observations](../../TEAM_SQUAD_COVERAGE.md) วันที่ 25–26 ก.ย. ยังเป็นหลักฐานเดิม: 35/36 reports accepted, 633 observations/17 opponent clubs, own club แยก; ไม่ใช่ registration หรือ unique players และยังไม่ reconcile กับการเผยแพร่ทุกนัดล่าสุด การมี column Total Assist ใน UI T1 ไม่ได้พิสูจน์ assists รายคนครบทุกลีก/ปี

### Police Tero roster spot-check — 7 October 2026

ตรวจเพิ่มเติมแบบอ่านอย่างเดียวที่ [หน้า Tero ปัจจุบัน](https://thaileague.co.th/club-details/224?club=94&tournamentTeam=7141&tournament=226) หลังเลือก **2026/2027 → BYD SEAL 5 LEAGUE II 2026/27** ชัดเจน: พบ 33 Players rows และชื่อ/เบอร์/ตำแหน่งกว้าง/ประเทศตรงกับ observation 30 ก.ย. ที่เก็บไว้ ตัวอย่าง #1 RATTANAI SONGSANGCHAN และ #2 SPHON NOIWONG แสดง MP 0 (รายหลัง On Bench 4) จึงครอบคลุมบางคนที่ยังไม่ลงสนาม แต่ไม่พิสูจน์ทะเบียนครบทุกคน รายงานนี้ไม่คัด season totals ใหม่เข้า runtime

ตารางมี MP, goals, cards, minutes, lineups/bench/substitutions, goals against, total assists, clean sheets, penalties/own goals/POTM แต่ไม่มี DOB/height/foot/effective registration dates หรือ explicit player ID ในแถวที่ตรวจ ไม่พบ player hyperlinks; filename รูปไม่ใช่หลักฐาน ID นักเตะ ตัวเลข/หัวตารางยังไม่เท่ากับตรวจ field completeness หรือความสดรายคน

ปีก่อน: [official team dropdown edition 208](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=208) ให้ Tero `club_id=94`, `tournamentTeam=6433`; เปิด [URL ตาม ID ปีก่อน](https://thaileague.co.th/club-details/224?club=94&tournamentTeam=6433&tournament=208) แล้วเลือก **2025/2026 → BYD SEAL 5 LEAGUE II** พบเพียงหกแถว ไม่มี pagination controls ในหน้าที่สังเกต (#18 ANIPONG, #30 SONGKHRAMSAMUT, #35 ISAAC, #40 THANAKRIT, #58 SPHON, #99 SURIYA) ผลเหมือนการเปลี่ยนฤดูกาลจาก URL ปัจจุบัน จึงไม่อธิบายว่าเป็นเพียงผิด tournamentTeam และไม่ใช้หกเป็นจำนวนผู้เล่นที่ลงทะเบียนทั้งหมด

[Documents ทางการ](https://thaileague.co.th/documents/224) ในการตรวจครั้งนี้: ฤดูกาลปัจจุบันไม่แสดงเอกสาร; ปีก่อนมีเก้ารายการกฎระเบียบรวม T2 ไม่พบทะเบียนในรายการที่เปิดดู ไม่สรุปว่าไม่มีทะเบียนที่อื่น URL club โดยตรงเคยเริ่มด้วย tournament selector ว่างและไม่มีแถว; ต้องเลือก season/tournament ใน UI ให้ถูกก่อนนับ ไม่ใช้ URL เพียงอย่างเดียวยืนยันบริบท

ผลนี้เป็น spot-check Tero **ไม่ใช่ตรวจสดครบ 18 ทีม** และไม่ได้ download/import/แก้ DB; [offline reconciliation 18 ทีม](../../TEAM_SQUAD_COVERAGE.md#t2-roster-reconciliation--7-october-2026) ใช้ snapshot เดิม 25/30 ก.ย. กับ 35 archived reports แยกจากการตรวจเว็บสดนี้

### Tero prior-season report sample — 9 October 2026

**Sample inspected / coverage still partial.** ตรวจผ่าน [Results ทางการ](https://thaileague.co.th/results/224) โดยเลือก **2025/2026 → BYD SEAL 5 LEAGUE II → All Stages / All Match Day / All Clubs**, หน้า 1; รอทั้งตัวกรองและผลเปลี่ยนเสร็จแล้วจึงเปิดคู่ **Nongbua Pitchaya FC 3–1 Police Tero FC, 9 May 2026, 18:00, Pitchaya Stadium, Match No. 310** ใต้หัวข้อ Semi-finals นี่คือหมายเลขที่พิมพ์ใน PDF ไม่ใช่ canonical/provider match ID และไม่ได้อธิบาย count 313 ทั้ง edition

เปิด **Starting List EN (2 หน้า)** และ **Match Report EN (2 หน้า)** ใน PDF viewer ของเว็บ ตรวจทั้ง text layer และภาพตาราง/สัญลักษณ์:

| สิ่งที่พบในคู่นี้ | การใช้และขอบเขต |
|---|---|
| Tero ตัวจริง 11 + สำรอง 12; Starting List ต่อส่วนสำรองไปหน้า 2 | ยืนยัน matchday selections ของนัดนี้ ไม่ใช่ทะเบียนทั้งฤดูกาล; ต้องอ่านข้ามหน้า ไม่ตัด bench ที่ 9 คน |
| เลขเสื้อ ชื่อเต็ม ตำแหน่งกว้าง Jersey Name และ DOB | เก็บเป็น dated source observations ก่อน review identity; bindings 15 คนของ snapshot 30 ก.ย. 2026 ไม่ครอบคลุมแถวปีก่อนโดยอัตโนมัติ |
| Starting List ทำเครื่องหมาย `(C)` ที่ #35 ISAAC HONNY พร้อม legend Captain | เป็น captain observation ของนัดนี้ ไม่ใช่รับรองกัปตันประจำสโมสรหรือทุกนัด |
| Competition Statistic: MP / Min / GF / GA / Y / 2Y / R มีค่าบางช่องและช่องว่าง | เป็นค่าที่เอกสารแสดง ไม่ใช่ match-only facts; ยังไม่พิสูจน์ cutoff/การ regenerate/ความครบรวมรอบ playoff ห้ามใช้เป็น season totals ใหม่หรือเปลี่ยนช่องว่างเป็นศูนย์ |
| Report ระบุผู้ยิง เวลา และสัญลักษณ์ประตู: ฝั่งเจ้าบ้าน 4′, 24′, 72′ และ Tero #35 ที่ 74′ | ตัวอย่างนี้รวมเป็น 3–1 ตรงการ์ดผล; ยังไม่ใช่การทดสอบ own goal/penalty/shoot-out ทุกชนิด |
| ใบเหลืองและใบแดง: #33 CAIO RODRIGUES DA CRUZ ฝั่ง Nongbua ที่ 90+8′ เป็นสี่เหลี่ยมแดงในภาพ | ต้องตรวจ glyph/สีด้วย ไม่อ่าน text layer ของเวลาอย่างเดียว; ยังไม่แปลงสีแดงอย่างเดียวเป็น direct-red versus second-yellow dismissal และ header/legend 2Y ไม่ใช่พบเหตุการณ์ second yellow ในคู่นี้ |
| ลูกศรเข้า–ออกมีเวลา เช่น Tero #10 เข้า / #3 ออกที่ 38′; #45 เข้า / #18 ออกที่ 90+6′ | ใช้แยกตัวจริง/สำรองใช้/สำรองไม่ได้ใช้ภายหลังตรวจคู่เหตุการณ์; ไม่ถือว่าสำรองทุกคนลงสนามและไม่คำนวณ minutes โดยเดา |
| Timeline มี 45+1′, 90+6′, 90+8′, 90+12′ และข้ามหน้า | เก็บ base/stoppage แยกกัน; ในเอกสาร Additional Time พิมพ์ครึ่งหลัง 3 นาที แต่ยังมีเหตุการณ์ 90+12′ จึงไม่ใช้ช่องนี้เป็นเวลาสิ้นสุดจริงหรือรีบสรุปว่าเอกสารผิด |
| ไม่พบ field/event assists ใน Starting List + Report ตัวอย่างนี้ | เป็นข้อจำกัดของคู่นี้เท่านั้น ไม่ใช่พิสูจน์ว่าไม่มี assists ในเว็บไซต์/รายการอื่น; ไม่เติม 0 หรือทำอันดับแอสซิสต์จากชุดนี้ |

**ผลต่อช่องว่างรายชื่อ:** matchday list นี้มี 23 คน มากกว่าหกแถวใน Players view ที่ตรวจ 7 ต.ค. มีแถวชื่อ/เบอร์ต่างจากหกแถวนั้น เช่น #3 ADISAK SOSUNGNOEN, #7 VALDOMIRO SOARES EGGRES และ #45 JIRUNPONG THAMMASIHA จึงต้องรักษาสองชนิด observation แยกกัน ไม่ใช้หกเป็น registration denominator และไม่แทนรายชื่อย้อนหลังด้วยรายชื่อปัจจุบัน การเทียบนี้ไม่ใช่ canonical identity approval

ลิงก์ที่ viewer เปิดในรอบตรวจ: [Starting List EN](https://competition.tl.prod.c0d1um.io/media/tmp/2-fd64b411-b463-409d-853d-acb98512ec96.pdf), [Match Report EN](https://competition.tl.prod.c0d1um.io/media/tmp/358c2be8-1e48-4608-bdae-a11c8608d784.pdf) อยู่ใต้ `/media/tmp/` อาจหมดอายุหรือสร้างชื่อใหม่; ใช้ entry page + filter + คู่แข่ง/วัน/Match No. ข้างต้นเพื่อทำซ้ำ รอบนี้เป็น browser inspection ไม่ได้เก็บ immutable PDF bytes/checksum หรือสร้าง import packet วันแข่งขันไม่ใช่เวลาเผยแพร่เอกสาร และเปิดได้วันนี้ไม่ใช่ SLA

web reader เปิด provider/PDF ไม่สำเร็จ แต่ viewer ทางการเปิดเนื้อหาได้ จึงบันทึกเป็นข้อจำกัดช่องทางอ่าน ไม่ถือว่าเอกสารหายหรือ bypass access control ไม่มี database write, canonical binding ใหม่, season aggregate, scheduler หรือ runtime data refresh ในรอบนี้

**Follow-up:** inventory edition 208 ตรวจครบ pagination ภายใน filter ที่ใช้แล้วตามหัวข้อถัดไป ยังต้องตรวจ report availability, ปีก่อน T1/T3/สองถ้วย, ทะเบียนคนไม่ลงสนาม, assists และเงื่อนไขการใช้งานแหล่งก่อนอ้างความครบหรือ bulk import

### T2 previous-season inventory — 9 October 2026

**ผ่านเฉพาะ filtered inventory gate; DEMO-2 ยัง PARTIAL.** อ่าน public HTTP 200 JSON ที่ browser แสดงจาก [inventory edition 208](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=208&only_valid_match=true&page=1), ตาม `next` จน `null` ครบ **8 หน้า / 313 provider match IDs ไม่ซ้ำ** (40×7 + 33) แล้วเดิน [results filter](https://competition.tl.prod.c0d1um.io/thaileague/api/match-day-match-public/?tournament=208&only_valid_match=true&match_status=results&page=1) แยกอีก **8 หน้า / 312 IDs ไม่ซ้ำ** (40×7 + 32) ทุกหน้าของแต่ละชุดมี count คงที่ ลิงก์ previous/next ต่อกัน และไม่มี ID ข้าม edition

[Participant dropdown](https://competition.tl.prod.c0d1um.io/thaileague/api/tournament-team-dropdown-public/?tournament=208) มี 18 tournament-team IDs เชื่อม 18 club IDs; home/away ของทั้ง 313 records resolve ได้ทั้งหมด ไม่ใช้ชื่อทีมเป็น identity. Stage labels ด้านล่างมาจาก fields ใน match records ไม่ใช่อ้างว่าตรวจ independent stage registry แล้ว

| Stage ที่พบ | Inventory IDs | IDs ใน results filter | วันที่ใน inventory |
|---|---:|---:|---|
| 1054 · T2 | 307 | 306 | 15 ส.ค. 2025 – 25 เม.ย. 2026 |
| 1195 · Play-Off Round | 6 | 6 | 2–23 พ.ค. 2026 |
| รวมภายใน filter | **313** | **312** | 15 ส.ค. 2025 – 23 พ.ค. 2026 |

- ทั้ง 312 results IDs ตรงกับชุด raw `match_status=2` ใน observation นี้พอดี และทุกแถวมี `is_ca_approve=true`; นี่เป็น set comparison ไม่ใช่ประกาศความหมาย numeric status code ให้ทุก edition
- รอบลีก 306 results มี home/away ordered pairs ไม่ซ้ำครบ 306 คู่; แต่ละทีมมี 17 home + 17 away ในชุดนี้ ไม่ใช้สูตร 18×17 แทนการเดินหน้าและตรวจ IDs
- Playoff IDs คือ `37386`, `37387`, `37389`, `37388`, `37384`, `37385`; record `37389` มี Match No. 310 / Nongbua–Tero / 9 พ.ค. สอดคล้องกับบริบท PDF ตัวอย่างด้านบน ไม่ใช้หมายเลข 310 เป็น provider ID หรือสร้าง canonical mapping อัตโนมัติ
- ทั้ง 313 records มี `is_cancel=false` ภายใน `only_valid_match=true` เท่านั้น ไม่ได้ตรวจ population ที่ filter ตัดออก จึงไม่สรุปว่าฤดูกาลไม่มีแมตช์ยกเลิก/invalid records

**หนึ่ง record ที่ต้องเก็บแยก ไม่ auto-dedup:** คู่ Mahasarakham SBT → Kasetsart (`6437 → 6434`) พบสอง provider IDs ใน stage 1054:

| Provider ID | วันที่ / Match No. | Raw status / approved | ผลการตรวจ |
|---|---|---|---|
| `35804` | 30 ส.ค. 2025 / null | `0` / false | เป็น ID เดียวที่อยู่นอก results filter; เก็บ unresolved ไว้ ไม่สร้างผลเสมอหรือยืนยันว่าเลื่อน/ถูกแทนที่ |
| `34526` | 11 ต.ค. 2025 / 28 | `2` / true | อยู่ใน results filter; เป็นคนละ provider ID ไม่ลบ/รวมกับ 35804 จากชื่อคู่แข่ง |

**หลักฐานที่เก็บและวิธีทำซ้ำ:** [selected-field observation JSON](../../../data-staging/thai-league-2/2025-26/edition-208-inventory-observation.json) เก็บ 12 fields ต่อ record, participant mapping, stage labels, pagination URLs และ results IDs; บันทึก `observedOn=2026-10-09`, `recordedAt=2026-10-09T02:48:28Z` ไม่ใช่ raw response-byte archive และไม่ได้เก็บ timestamp แยกทุกหน้า จึงไม่พิสูจน์ atomic snapshot. ตรวจ length/FNV-1a transcription checksum เทียบค่าที่อ่านผ่าน browser แล้วตรงกันทั้ง rows/results IDs/participants/สอง page-link chains; checksum นี้ไม่ใช่ลายเซ็นรับรองจาก provider

ใช้ [offline auditor](../../../scripts/audit-edition-inventory.mjs) จาก project root:

```text
node scripts/audit-edition-inventory.mjs data-staging/thai-league-2/2025-26/edition-208-inventory-observation.json
node --test tests/edition-inventory.test.mjs
```

Auditor ตรวจ schema/dates, participant-source edition, declared scope, pagination/filters/counts, duplicate/conflicting IDs, participant/stage references และ results reconciliation โดยไม่ network/write; ผล observation นี้ `integrityOk=true`, `inventoryCompleteWithinFilter=true`, `issues=[]` แต่ `canImport=false`, `allScopeComplete=false`, registrations/report availability/status semantics ยัง unknown. ตัวตรวจไม่ hardcode 313/306 หรือกฎรอบแข่งขัน; focused tests **19/19 ผ่าน** รวม dated observation หนึ่งเคสและ synthetic malformed/pagination/scope/provenance cases แยกจากหลักฐานจริง ไม่ใช่ full-suite หรือการรับรองว่าทางการไม่แก้ข้อมูลภายหลัง

| Gate หลังจบรอบนี้ | สถานะ |
|---|---|
| Inventory/participants ภายใน filter ของ edition 208 | ตรวจครบตาม observation ข้างต้น |
| `35804` เป็น cancellation/replacement/reschedule แบบใด | ยังไม่ทราบ ไม่มี explicit lineage ที่ตรวจยืนยัน |
| Starting List/Match Report ที่เปิดได้จริงจาก 312 results | Follow-up batch 02 ด้านล่าง: 20 เอกสาร EN ของ 10 นัดเปิดและเก็บต้นฉบับได้ มีตัวอย่างครบ 18 ทีม อีก 604 slots ยังไม่ตรวจ; ไม่ใช้ 312 เป็นจำนวนรายงาน |
| ทะเบียนผู้เล่นรวมคนไม่ลงเล่น / identity / assists / rankings | ยังไม่ครบหรือยังไม่พิสูจน์ ไม่สร้างจาก inventory |
| Runtime 2025/26 / DB / scheduler / post-match freshness | ไม่เปลี่ยนในรอบนี้ |

**Follow-up:** เริ่ม ledger และ controlled sample แล้วตามหัวข้อถัดไป; การขยาย availability/ตรวจ parser ต่ออยู่ใน [Roadmap](../../PROJECT_PM_ROADMAP.md) ไม่เปิด bulk fetch หรือ import จากผล inventory อย่างเดียว

### T2 previous-season report availability — 9 October 2026

ตรวจเพิ่มแบบเจาะจง **3 นัด / 5 ทีม / 6 เอกสาร EN** ครอบคลุมรอบลีก, semifinal และ final ไม่ใช่สุ่มตัวอย่างหรือรับรอง availability ทั้งฤดูกาล เลือกผ่าน [Results UI](https://thaileague.co.th/results/224): `2025/2026 → BYD SEAL 5 LEAGUE II → All Stages / All Match Day / All Clubs`, หน้า 1 แล้วเปิด Starting List และ Match Report จากการ์ดของแต่ละนัด

| Provider ID / printed Match No. | รอบ / วันที่ / คู่แข่งขัน | ต้นฉบับที่เก็บและตรวจทุกหน้า |
|---|---|---|
| `37042` / 301 | ลีก Matchday 34 · 25 เม.ย. 2026 · Phrae United – Nakhonpathom United | [Starting List EN](../../../data-staging/thai-league-2/2025-26/report-samples-20261009/37042-starting-list-en.pdf) · [Match Report EN](../../../data-staging/thai-league-2/2025-26/report-samples-20261009/37042-match-report-en.pdf) |
| `37386` / 307 | Semifinal นัดแรก · 2 พ.ค. 2026 · Chainat Hornbill – Pattani FC | [Starting List EN](../../../data-staging/thai-league-2/2025-26/report-samples-20261009/37386-starting-list-en.pdf) · [Match Report EN](../../../data-staging/thai-league-2/2025-26/report-samples-20261009/37386-match-report-en.pdf) |
| `37385` / 312 | Final นัดสอง · 23 พ.ค. 2026 · Pattani FC – Nongbua Pitchaya FC | [Starting List EN](../../../data-staging/thai-league-2/2025-26/report-samples-20261009/37385-starting-list-en.pdf) · [Match Report EN](../../../data-staging/thai-league-2/2025-26/report-samples-20261009/37385-match-report-en.pdf) |

ทั้งหกไฟล์มีไฟล์ละ 2 หน้า รวม **12 หน้าที่ render และตรวจภาพแล้ว / 1,095,880 bytes** ตรวจชนิดเอกสาร, Match No., วันและคู่แข่งขันตรงกับ inventory; ฤดูกาลมาจากบริบทที่เลือก ไม่อ้างว่าพิมพ์อยู่ทุก PDF. เก็บ exact print URL ที่เห็นใน viewer, bytes, SHA-256, เวลาดาวน์โหลดและเวลาจบการตรวจใน [availability ledger](../../../data-staging/thai-league-2/2025-26/edition-208-report-availability-observation.json) ผูกกับ SHA-256 ของ inventory เดิม ไม่เปลี่ยน bytes ของ inventory

การรับไฟล์ใช้ public GET ของ URL ที่สังเกตจริงพร้อม TLS verification และ exclusive-create ไม่เขียนทับไฟล์เก่า: curl ติด Schannel credential error ในเครื่อง แต่ Node fetch ได้ HTTP 200 จึงไม่ตีความว่าแหล่งไม่มีเอกสาร; Phrae Report viewer โหลดสำเร็จหลัง control wait แรก timeout. URL ใน `/media/tmp/` อาจหมดอายุ/สร้างใหม่ จึงเก็บ original bytes ไว้ตรวจซ้ำ แต่ checksum ไม่ใช่ลายเซ็นจาก provider หรือใบอนุญาตแจกจ่าย เวลาตรวจ/เวลาใน PDF metadata ไม่ใช่เวลาที่แหล่งเผยแพร่ครั้งแรก

**ผลนับตาม ledger นี้:**

- 312 results IDs × 2 ชนิด EN = **624 document slots**: available และ archived 6, `not_checked` 618; ยังไม่มี slot ที่ตรวจแล้วสรุป unavailable. อีก 2 slots ของ ID `35804` แยกเป็น unresolved/outside results และยังไม่ตรวจ
- คู่เอกสาร Nongbua–Tero `37389` ที่เคยเปิดรอบก่อนยังอยู่ในหลักฐานด้านบน แต่ไม่ได้เพิ่มเข้า ledger รอบนี้ เพราะไม่ได้เก็บต้นฉบับ/attempt record ในรูปแบบเดียวกัน; ตัวเลข 618 จึงหมายถึงยังไม่บันทึกตรวจใน ledger ไม่ได้ลบหลักฐานเดิม
- การเปิดอ่านสำเร็จ, เก็บ bytes และ parse เป็น football facts แยกกันทั้งหมด รอบนี้ยังไม่ parse/อนุมัติ identity หรือ events, ไม่ใช่ 3 รายงานพร้อมเผยแพร่ และไม่ใช้ยอดชุดย่อยทำอันดับลีก

**ข้อสังเกตสำหรับตรวจ parser ต่อ:** รายชื่อสำรองต่อหน้าสองและจำนวนไม่เท่ากัน (คู่ final 12/8, semifinal 12/9, ลีก 12/12); final มีสกอร์ `2(5)–1(4)` และแถวยิงจุดโทษตัดสินนาที `0′` ต้องแยกจากประตูระหว่างเกม มีเวลาเหตุการณ์หลังนาที 90/100 และ stoppage time จึงห้ามเดาระยะเวลาการเล่นจาก Additional Time หรือบวก shoot-out เป็น goals. ไม่พบช่อง assists ในหกเอกสารที่ตรวจ แต่ยังไม่ใช่หลักฐานว่าแหล่งอื่น/ทั้งรายการไม่มี assists

[Offline availability auditor](../../../scripts/audit-report-availability.mjs) reuse inventory auditor เดิม ขยาย unlisted slots เป็น `not_checked`, แยกสถานะปัจจุบันกับประวัติที่เคยเปิด/เก็บได้ และตรวจ context, ลำดับเวลา, ทุกหน้าที่ตรวจ, archive path/size/hash/PDF signature รวมถึง URL หรือ bytes เดียวกันที่ถูกอ้างเป็นคนละเอกสาร ไม่ดึง network/อ่าน secrets/เขียน DB และไม่ parse เนื้อหา PDF แทนการตรวจด้วยคน:

```text
node scripts/audit-report-availability.mjs data-staging/thai-league-2/2025-26/edition-208-report-availability-observation.json data-staging/thai-league-2/2025-26/edition-208-inventory-observation.json
node --test tests/report-availability.test.mjs tests/edition-inventory.test.mjs
```

ผลจริง `integrityOk=true`, `issues=[]`, `reportAvailabilityComplete=false`, `canImport=false`, `allScopeComplete=false`. Focused tests **40/40 ผ่าน** (availability 21 + inventory 19) รวม dated archives/CLI, inventory byte drift และ synthetic malformed/conflicting inputs; scoped ESLint ผ่าน. Independent review พบกรณี URL เดียวต่างรูป, bytes เดียวอ้างต่างนัด, opened flag ไม่มี URL และ malformed JSON coercion ซึ่งแก้และเพิ่ม regression แล้ว. Docs checker 165 MD / 13 active / 1,025 links (235 external ไม่ได้ตรวจ online), 0 errors/warnings; ไม่ใช่ full application suite หรือ release acceptance

Runtime/DB/auth/publication/scheduler ไม่เปลี่ยน ไม่มีข้อมูลปีก่อนเพิ่มบนหน้าเว็บ และยังไม่ปิด registrations/assists/source policy/ความเร็วอัปเดตหลังเกม ปิดแท็บแหล่งข้อมูลชั่วคราวหลังตรวจแล้ว; รอบนี้ไม่ทำ authenticated application QC และไม่ใช้ผลตัวตรวจ offline แทนความพร้อมของเว็บ

### T2 previous-season extraction compatibility — 9 October 2026

**Offline extraction review เท่านั้น:** ใช้ original PDFs หกไฟล์ด้านบน ไม่ fetch เพิ่ม/ไม่เปลี่ยน availability ledger. Main render และตรวจภาพครบ 12 หน้าอีกครั้ง (Report 130 DPI / Starting List 110 DPI) แล้วผูก [manual icon review](../../../data-staging/thai-league-2/2025-26/edition-208-extraction-review.json) กับ exact ledger/inventory hashes และ raw-text SHA-256 + page/table/row/minute/side/shirt ของแต่ละเหตุการณ์ ไม่ใช้ชุดประเภทเหตุการณ์หรือ fixture metadata ของปี 2026/27 กับปีเก่า

| Provider ID / Match No. | รายชื่อ home / away | แถวเหตุการณ์ดิบ | ผลแปลงที่ยังเป็น candidate |
|---|---|---:|---|
| 37042 / 301 | 11+12 / 11+12 | 21 | 8 substitutions + 2 goals + 3 yellows; ผ่าน checks ของชุดนี้ |
| 37386 / 307 | 11+12 / 11+9 | 28 | 10 substitutions + 4 goals + 4 yellows; ผ่าน checks ของชุดนี้ |
| 37385 / 312 | 11+12 / 11+8 | 45 | 12 substitutions + 3 goals + 7 yellows; แยก 10 shootout observations และ 1 unresolved row; **ยังไม่ผ่าน extraction ทั้งนัด** |

รวม **131 matchday selection rows** (ไม่ใช่ 131 unique players/appearances), **94 raw event rows**, จับคู่ on/off 30 substitutions โดยไม่ทำแถวทิ้ง. [ผล candidate ที่สร้างซ้ำได้](../../../data-staging/thai-league-2/2025-26/edition-208-extraction-candidate.json) เก็บ names/positions/starter/captain/raw DOB/row locations, header/date/score จาก PDF และ provider ID แยกจาก printed Match No.; ไม่มี canonical identity bindings และทุกนัด `canImport=false`

**จุดที่ห้ามแปลงเป็น fact เกินหลักฐาน:**

- Final page 1 มี 10 แถวนาที `0′` พร้อมบริบทสกอร์ `2(5)–1(4)`/player annotations จึงแยกเป็น shootout observations ไม่รวม goals; ยังไม่สรุปผลยิงแต่ละคนหรือลำดับยิงจริงจากลำดับแถว
- Final page 2 แถวที่ 30 ในลำดับรวม: Marlon #26 นาที 81 มีสัญลักษณ์คล้ายประตู แต่ไม่ปรากฏเป็นประตูใน player annotation/สกอร์ที่พิมพ์ ไม่ตั้งชื่อว่าเป็นประตูหรือถูกริบประตูเอง; เก็บ `unresolved` แม้ประตูที่ยืนยันอีกสามแถวรวมได้ 2–1
- คง source row order และ `45+5`, `90+11`, `91`, `100` ตามพิมพ์ ไม่แปลงเป็น elapsed minutes หรือยืนยันช่วงต่อเวลา/ระยะเวลาแมตช์จากตัวเลขอย่างเดียว. Starting List competition-stat columns ไม่ถูกนำมาเป็นรายนัด; assists/minutesPlayed/formation/matchDuration ยัง null
- ชุดจริงนี้ไม่มีตัวอย่าง direct red/second yellow ที่ตรวจยืนยัน; tests จำลองพิสูจน์ว่าเก็บ direct red แยกและไม่ทำให้กลายเป็น yellow/goal ได้ แต่ไม่ใช่ field coverage ของฤดูกาล. Runtime event contract เดิมยังไม่รองรับ direct red หรือ shootout และ publication binding เดิมยังเป็น edition 226 ไม่ได้ขยายในงานนี้

**สิ่งที่ reuse:** เพิ่ม `read_pdf_observations()` ใน [extractor เดิม](../../../scripts/extract-round4-reports.py) แล้วให้ legacy caller ใช้ projection เดิม; เก็บชื่อและแถวสำรองต่อหน้าโดยไม่ classify icon อัตโนมัติ. [Compatibility CLI](../../../scripts/extract-report-compatibility.py) เรียก availability auditor เดิมก่อนอ่านไฟล์, ตรวจ bytes ซ้ำ/ขอบเขต/หัวเอกสาร/ชื่อทีมตรงเต็ม/หน้าและจำนวนแถว, บังคับ manual row-bound classification และตรวจคู่เปลี่ยนตัว/ผู้เล่นซ้ำ/สกอร์ไม่ตรงไว้เป็นข้อผิดพลาดหรือ review issues. Output ไป stdout เท่านั้น ไม่มี import/write/network; checksum ไม่ได้แทนการอ่านสัญลักษณ์ด้วยคน

```text
python scripts/extract-report-compatibility.py --ledger data-staging/thai-league-2/2025-26/edition-208-report-availability-observation.json --inventory data-staging/thai-league-2/2025-26/edition-208-inventory-observation.json --review data-staging/thai-league-2/2025-26/edition-208-extraction-review.json
python -m unittest discover -s validation/eng005/python -p "test_report_*.py"
```

บน Windows ใช้ Python ของ bundled runtime ตามเครื่อง; JSON stdout escape Unicode เพื่อไม่ล้มเมื่อ terminal code page ไม่รองรับชื่อ/อักขระต้นฉบับ ข้อมูลหลัง JSON decode ไม่ถูกตัดหรือเปลี่ยนภาษา

**QC รอบ extraction:** Python suite `validation/eng005/python` **52/52 ผ่าน** (49 reader/compatibility + 3 worker เดิม); มี archived candidate equality, CLI จริงภายใต้ `python -O`/code page cp1252 และ exact legacy round-4 output comparison 7 นัด โดยแยก wording ของ lineage review ที่ต่างอยู่ก่อน refactor ออกอย่างชัดเจน. Legacy round-3 และ round-1/2 CLI smoke ให้ 9 และ 18 candidates ตามเดิม ไม่ใช่ exact-output comparison ของทุกนัด. Focused Node regression **91/91 ผ่าน** ครอบคลุม post-match revisions/import preview/match-report batch/availability/inventory; docs checker 165 MD / 13 active / 1,032 links (235 external ไม่ได้ตรวจ online), 0 errors/warnings. ไม่ใช่ full application suite หรือ browser QC; ไม่รัน application build เพราะ runtime ไม่เปลี่ยน

ยังไม่มี runtime/UI/DB/auth/schema/publication/scheduler/deploy change. Candidate สองนัดที่ checks ผ่านไม่เท่ากับอนุมัติ fixture/player mapping หรือนำเข้าข้อมูล; availability ยัง 6/624 slots ไม่เพิ่มจากการอ่านไฟล์เดิม งานต่ออยู่ใน [Roadmap](../../PROJECT_PM_ROADMAP.md)

### T2 previous-season report availability batch 02 — 9 October 2026

เพิ่มคู่เอกสารจาก [Results UI ทางการ](https://thaileague.co.th/results/224) ภายใต้ `2025/2026 → BYD SEAL 5 LEAGUE II → All Stages / All Match Day / All Clubs`, หน้า 1 เหมือนเดิม เลือก 7 นัดที่เพิ่ม 13 ทีมซึ่งยังไม่มีตัวอย่างใน ledger แรก โดยใช้ inventory IDs เดิม ไม่เดา download endpoints. ชุดนี้เป็น minimum edge coverage ของทีมที่เหลือ (อย่างน้อย 7 นัด) ไม่ใช่ random sample หรือความครบฤดูกาล

| Match ID / printed no. | Date / round | คู่แข่งขันตาม PDF | XI / bench (home; away) | Raw event rows |
|---|---|---|---|---:|
| 37045 / 298 | 25 Apr / MD34 | CHANTHABURI FC — POLICE TERO FC | 11/12; 11/11 | 27 |
| 37041 / 302 | 25 Apr / MD34 | MAHASARAKHAM SBT FC — KHON KAEN UNITED | 11/10; 11/12 | 25 |
| 37039 / 304 | 25 Apr / MD34 | KASETSART FC — CHIANGMAI UNITED | 11/11; 11/12 | 28 |
| 37038 / 305 | 25 Apr / MD34 | BANGKOK FC — TRAT FC | 11/12; 11/9 | 24 |
| 37037 / 306 | 25 Apr / MD34 | NONGBUA PITCHAYA FC — RASISALAI UNITED | 11/12; 11/10 | 28 |
| 37032 / 293 | 19 Apr / MD33 | PATTAYA UNITED — SISAKET UNITED | 11/12; 11/11 | 24 |
| 37031 / 294 | 19 Apr / MD33 | SONGKHLA FC — NAKHONSI UNITED | 11/12; 11/12 | 26 |

เก็บ 14 PDFs / **2,559,332 bytes / 28 หน้า** ใน [batch 02 originals](../../../data-staging/thai-league-2/2025-26/report-batch02-20261009/) ผ่าน exact print URLs ที่เปิดจาก viewer แล้ว normal TLS-verified GET / exclusive-create. Render ด้วย Poppler 100 DPI และ main ตรวจทุกหน้าทั้งชนิดเอกสาร/เลขนัด/วัน/ทีมเรียง home-away/หน้าต่อเนื่อง. Keyboard activation ใช้หลัง mouse locator เลื่อนแต่ไม่ activate; ไม่ตีความ UI timeout หรือปุ่ม enabled ว่าเอกสารมี/ไม่มี

[Cumulative ledger batch 02](../../../data-staging/thai-league-2/2025-26/edition-208-report-availability-batch02.json) เก็บ 6 entries เดิมโดยค่า/เวลาไม่เปลี่ยน พร้อม predecessor filename/SHA-256 `e70f5509fbb638bbaaa22efcbfd9cff59b74faa6b8532dba3df5347f2ba7d907`; ไม่เขียนทับ original ledger/manual review/candidate หรือ inventory. รวม **20 PDFs / 40 หน้าที่ตรวจ / 3,655,212 bytes / 10 นัด / 18 ทีม**; 20/624 result slots available+archived, **604 not_checked** และ unresolved 35804 อีก 2 slots ยังแยกไว้. คำว่า 18 ทีมหมายถึงมีตัวอย่างคู่รายงาน ไม่ใช่ทะเบียนครบหรือรายงานครบทีมทั้งปี

**Raw extraction check:** shared reader อ่าน 7 คู่ได้ **312 selection rows (154 XI + 158 bench), 182 unclassified event rows**; ทุกฝั่งมี XI 11/กัปตันหนึ่ง marker และ event shirt อยู่ใน match-side selection. นี่ไม่ใช่ canonical identity review, ไม่ classify จากลำดับ/สีข้อความเอง, ไม่จับคู่ substitutions หรืออนุมัติ goal/card totals ให้ชุดนี้. Competition Statistic ใน Starting List เป็นยอดพิมพ์สะสม ไม่ใช่สถิติของแมตช์นั้น

**พบและเก็บข้อจำกัด:**

- 37037 Starting List พิมพ์ชื่อ home ตัด `FC` ขึ้นบรรทัดถัดไป; 37038 ทั้งสองชนิดพิมพ์ venue คร่อมบรรทัดวันที่ Main ตรวจภาพยืนยันคู่แข่งขันเดิม ไม่ใช่ PDF ผิดนัด; ปรับ header reader เฉพาะรูปสองบรรทัดของ home suffix `FC` และ venue prefix / date-time / `Stadium` ที่ตามด้วย metadata boundary ที่ถูกชนิดแล้ว ยังคง exact ordered teams, date, match number, score และ paired venue/kickoff checks; unknown layout/ข้อความเกินยัง reject ไม่มี match-specific bypass
- 37041 away #5: Starting List `NETIPONG SANMAHUNG`, event order 24 / page 2 / table 1 / row 12 เป็น `NETIPHONG SANMAHUNG`; คงทั้งสองค่ารอ identity review ไม่ normalize ให้เป็นคนเดียวโดยอัตโนมัติ
- 37038 มี own-goal notation ใน player summary, 37031 มี direct-red/penalty notation และ 37032 มีข้อความ event ซ้ำผู้เล่น/นาทีแต่สัญลักษณ์ต่างกัน; ต้องดูรูปต่อ row และเทียบ summary/score ก่อนทำ manual review แยกชุด ไม่ deduplicate raw rows จากข้อความเหมือนกัน
- ณ ขั้น availability 9 ต.ค. ชุดใหม่ยังไม่มี byte-bound event review; [follow-up 10 ต.ค.](#t2-previous-season-event-review-batch-02--10-october-2026) ด้านล่างเพิ่ม manual review/candidate แยกชุดแล้ว ไม่ใช้ review เดิมสามนัดรับรองเจ็ดนัดนี้. Final #312 ที่กำกวม, TH versions, assists, canonical mapping, registrations และเวลาหลังเกมที่ทางการเผยแพร่ยังไม่ปิด

```sh
node scripts/audit-report-availability.mjs data-staging/thai-league-2/2025-26/edition-208-report-availability-batch02.json data-staging/thai-league-2/2025-26/edition-208-inventory-observation.json
node --test tests/report-availability.test.mjs tests/edition-inventory.test.mjs
```

Availability CLI และ independent review ให้ `integrityOk=true`, `issues=[]`, `reportAvailabilityComplete=false`, `canImport=false`, `allScopeComplete=false`. Focused availability/inventory tests **42/42 ผ่าน** รวม original evidence hash/entry equality, all-club sample vs season denominator และ CLI ตรวจ bytes จริง. Predecessor เป็น lineage metadata ที่ regression test ผูกกับไฟล์เดิม ไม่ใช่ generic chain validation ใน availability CLI. ยังไม่มี runtime/UI/DB/auth/schema/publication/scheduler/deploy change; งานต่อเป็น manual event review/identity dry-run ตาม [Roadmap](../../PROJECT_PM_ROADMAP.md)

**QC หลัง header adaptation:** Python suite `validation/eng005/python` **61/61 ผ่าน** (37 compatibility + 21 PDF reader + 3 worker เดิม), รวม real wrapped PDFs, negative header/paired venue cases, original candidate equality, optimized CLI และ legacy round-4 parity. Focused Node regression **93/93 ผ่าน** ของ post-match revisions/import preview/match-report batch/availability/inventory (รวม 42 ด้านบน ไม่บวกซ้ำ). Scoped ESLint ผ่าน; independent review ไม่พบ actionable issue ใน ledger/header guards. Docs checker **165 MD / 13 active / 1,036 links / 236 external skipped**, 0 errors/warnings; ไม่ใช่ full application suite/owner acceptance และไม่รัน application build เพราะ runtime ไม่เปลี่ยน. ปิดแท็บ research ชั่วคราวและลบเฉพาะ PNG renders 28 ไฟล์ที่สร้างซ้ำจาก original PDFs ได้แล้ว ต้นฉบับทั้งสองชุดยังเก็บครบ

### T2 previous-season event review batch 02 — 10 October 2026

ต่อจาก availability batch 02 ใช้เฉพาะ **14 PDFs ที่เก็บไว้แล้ว / 28 หน้า** ไม่ fetch เพิ่ม Main ตรวจ 37045/37038/37032/37031 ที่ 120 DPI และ parallel reviewer ตรวจ 37041/37039/37037 ที่ 140 DPI เทียบภาพ event glyph กับ player summary/score และ exact extracted rows เก็บ [manual review](../../../data-staging/thai-league-2/2025-26/edition-208-extraction-review-batch02.json) และ [offline candidate](../../../data-staging/thai-league-2/2025-26/edition-208-extraction-candidate-batch02.json) แยกจาก original สามนัด ไม่เขียนทับ PDF/ledger/inventory/review/candidate เดิม

**ผลชุดเพิ่ม:** 312 selections = 154 starters + 158 bench (ไม่ใช่ unique players หรือ appearances); 182 raw event rows เก็บครบ → **119 in-play candidate events** = 61 substitutions + 24 ordinary goals + 2 penalty goals + 2 own goals + 30 yellows. อีก **1 direct-red observation** แยกเป็น unsupported และ **1 unresolved observation**; ไม่มี shootout ในเจ็ดนัดนี้. เปลี่ยนตัวแต่ละครั้งเก็บ source rows สองแถวพร้อม locator จึงตรวจกลับได้ครบ 182 ไม่ deduplicate ข้อความซ้ำ

| Provider match / printed no. | ผล extraction checks | สิ่งที่ต้องคง/ตรวจต่อ |
|---|---|---|
| 37045 / 298 · Chanthaburi–Tero | HOLD | Home #98: Starting List `TIRAPON THANACHARTKUN` แต่ Match Report summary `THINNANAT KEERATIVACHARAWIT (TIRAPON)`; ไม่มี event ของคนนี้ จึงต้องเก็บ document issue แยก ไม่ใช้ event-name gate อย่างเดียว. Away #9 ที่ 29′ เป็น penalty goal ตาม (P) |
| 37041 / 302 · Mahasarakham–Khon Kaen | HOLD | Event order 24 / away #5 ที่ 90′ เป็น on; `NETIPONG SANMAHUNG` / `NETIPHONG SANMAHUNG` ต่างกัน คงทั้งสองชื่อโดยไม่สร้าง alias |
| 37039 / 304 · Kasetsart–Chiangmai | PASS · extraction only | ยืนยัน 3–4; คง order 7 ที่ 45+6 หลังแถว 46/48/49 ตามเอกสาร ไม่เรียงใหม่หรือเดาเวลาเล่น |
| 37038 / 305 · Bangkok–Trat | PASS · extraction only | Home #14 Sakda Koomgun ที่ 83′ มี (OG) ใน summary; attribution อยู่ผู้เล่นเดิมแต่ให้ประตู away → 1–1 |
| 37037 / 306 · Nongbua–Rasisalai | PASS · extraction only | 6 goals / 10 substitution pairs / 2 yellows ตรง score 3–3 และ selections |
| 37032 / 293 · Pattaya–Sisaket | HOLD | Order 1 home #9 ที่ 6′ มี glyph คล้ายประตู แต่ summary มีเฉพาะประตู 75′; นับเพิ่มจะขัด score 3–3 จึงเก็บ unresolved + SOURCE_EVENT_CONFLICT ไม่สร้าง cancelled-goal fact. Away #3 ที่ 49′ (OG) ให้ประตู home; goal/yellow ข้อความซ้ำที่ 71′ และ 75′ อยู่ครบ |
| 37031 / 294 · Songkhla–Nakhonsi | HOLD | Away #24 ที่ 45+3 เป็น direct red จริง เก็บแยกเพราะ runtime contract ยังไม่รองรับ; away #21 ที่ 85′ เป็น penalty goal ตาม (P) ไม่แปลง red เป็น second yellow |

**เกณฑ์ข้อมูลที่เพิ่ม:** offline compatibility reader รับ optional `documentIssues` แบบจำกัด codes/หลักฐาน/references ชนิด PDF + หน้าที่อยู่จริง + side/player ที่อยู่ใน selection, ต่อ issue เข้า output และทำให้ checks ไม่ผ่าน แม้ชื่อที่ขัดกันไม่มี event; ไม่แก้ชื่อให้ตรงกันเอง. เพิ่ม dismissed-player state guard ป้องกัน bench player ที่ถูกไล่ออกก่อนลงถูกยอมรับว่าเข้าเล่น/ยิงได้ภายหลัง. Own-goal/penalty accounting เดิมใช้ได้ ไม่ขยาย runtime event contract ในรอบนี้

Manual review ผูก SHA-256 ของ cumulative ledger `03fa54bf2cc4d5bbbc1d0e349c5aea72489a20666f63fdfb3188607354dd4336` และ inventory `1a35a96aee1502854d776f3642e27a16ab654ab1134f3a427492ea75d0ca15a0`; candidate ผูก exact review bytes และทุก decision ผูก order/page/table/row/minute/side/shirt + raw-text hash. Candidate เก็บ `identityBindings=[]`, assists/minutesPlayed/formation/matchDuration เป็น null และ `canImport=false` ทุกนัด

```sh
python scripts/extract-report-compatibility.py --ledger data-staging/thai-league-2/2025-26/edition-208-report-availability-batch02.json --inventory data-staging/thai-league-2/2025-26/edition-208-inventory-observation.json --review data-staging/thai-league-2/2025-26/edition-208-extraction-review-batch02.json
python -m unittest discover -s validation/eng005/python -p "test_*.py"
node --test tests/post-match-revisions.test.mjs tests/post-match-import-preview.test.mjs tests/match-report-batch.test.mjs tests/report-availability.test.mjs tests/edition-inventory.test.mjs
node scripts/check-docs.mjs
```

**QC รอบ 10 ต.ค.:** Python suite **77/77 ผ่าน** (42 compatibility + 21 reader + 11 batch 02 candidate + 3 worker), รวม fresh candidate equality, exact raw-row conservation, document-issue/invalid-reference/dismissed-player negatives, duplicate goal/yellow text และ original artifact SHA equality. Focused Node regression **93/93 ผ่าน** ตามคำสั่งด้านบน; availability CLI ยัง `integrityOk=true`, `issues=[]`. Independent read-only review ตรวจ hashes/PDF bytes/row coverage และรัน original extraction เท่าเดิม ไม่พบ issue หลังแก้ evidence prose ของ 37038 ให้ตรงชื่อ Sakda Koomgun ตามภาพจริง. Docs checker **165 MD / 13 active / 1,041 links / 236 external skipped**, 0 errors/warnings; scoped whitespace/conflict-marker check ทั้ง 7 ไฟล์ผ่าน (รวม untracked files ที่ git diff ไม่ครอบคลุม). ไม่ใช่ full application suite/owner acceptance และไม่รัน app build เพราะ runtime ไม่เปลี่ยน. ลบเฉพาะ PNG renders ชั่วคราว 28 ไฟล์/สองโฟลเดอร์หลังตรวจเสร็จ สร้างซ้ำจาก original PDFs ที่เก็บครบได้

**สถานะ:** เสร็จเฉพาะ visual event review และ offline extraction ของตัวอย่างชุดนี้; 3 pass / 4 hold ไม่ใช่ publication approval. Availability คง 20/624 result slots archived / 604 unchecked + 2 excluded unchecked ของ 35804 ไม่เพิ่มเพราะ classify ข้อมูลเดิม. ไม่มี canonical identity/import/publication/UI/auth/DB/scheduler/deploy เปลี่ยน และไม่อ้างอันดับ/season totals จาก subset. คิวต่ออยู่ [Roadmap](../../PROJECT_PM_ROADMAP.md)

### T2 previous-season identity dry-run — 10 October 2026

เพิ่ม [offline adapter](../../../scripts/preview-extraction-identities.mjs) และ [identity-screening packet](../../../data-staging/thai-league-2/2025-26/edition-208-identity-dry-run-batch02.json) ของสามนัดที่ผ่าน extraction โดย reuse `reviewPlayerObservations`, fixture crosswalk preview และ performance import preview เดิม ไม่สร้าง pipeline นำเข้าใหม่. CLI ตรวจ exact input SHA, regenerate candidate จาก original PDFs ด้วย Python reader เดิม แล้วเทียบ semantic fingerprint และตรวจ input bytes หลังจบอีกครั้ง; context/ledger/inventory/เอกสารไม่ตรงต้องหยุด ไม่เติม defaults ของปีปัจจุบัน

| Provider / printed match | Tournament-team → provider-club (home / away) | Selections | Candidate events / substitutions |
|---|---|---|---|
| 37039 / 304 | 6434 → 126 / 6439 → 127 | 45 | 19 / 9 |
| 37038 / 305 | 6436 → 27 / 6443 → 116 | 43 | 14 / 10 |
| 37037 / 306 | 6429 → 119 / 6444 → 196 | 44 | 18 / 10 |

รวม **132 selections = 66 starters + 66 bench**, 51 candidate events รวม 29 substitutions. Provider match IDs แยกจาก printed match numbers; team/club relationships มาจาก participant mappings ของ edition 208 ไม่เดาจากชื่อทีม. Substitution เก็บ source rows/order/minuteRaw เดิมครบ ไม่คำนวณ minutes played/assists หรือเรียง source events ใหม่

เทียบกับ [person observation เดิม](../../../data-staging/thai-league-2/2026-27/next-player-inventory-observation.json) **75 records ณ 30 ก.ย. 2026** พบ 5 candidate selections: 4 exact normalized name/fullname + valid DOB และ 1 DOB-only (Patcharapol). อีก 127 ไม่พบคู่ใน reference นี้ **ไม่เท่ากับ 127 คนใหม่**. Snapshot นี้ไม่ใช่ทะเบียน 2025/26 ไม่ exhaustive และไม่ได้อ่าน DB สด. Packet เก็บ reference name/fullname/DOB/record fingerprint คู่กับ PDF hash/page/table/row/raw name; ทุกแถว `canonicalPlayerId=null`, `membershipVerified=false`, `canImport=false`. อ่านภาพ Starting List หน้า 1 ของทั้งสามนัดซ้ำเพื่อ spot-check การถอดชื่อ/วันเกิดทั้งห้าแถว แต่ไม่ถือว่าพิสูจน์ตัวบุคคลข้ามแหล่งแล้ว

แก้ identity reviewer ให้วันเกิดว่าง/invalid ไม่ถูกนับว่าเท่ากัน; ชื่อตรงอย่างเดียวยังเป็นเพียง candidate และ DOB-only ไม่ได้รับอนุมัติอัตโนมัติ. ไม่มี alias/การย้ายทีม/หมายเลขเสื้อที่อนุมานเพิ่ม

**ผล dry-run:** ทั้งสามนัด `REVIEWED_EDITION_REQUIRED` และ import preview `BLOCKED / REVIEWED_FIXTURE_CROSSWALK_REQUIRED`; **132 unresolved selections / 0 import rows / 0 writes / 0 ID allocations / 0 bindings**. นี่คือ preview ที่ยังไม่ได้รับ approved edition/club/fixture mappings (`{}` และ import `fixture:null`) ไม่ใช่การตรวจ registry ที่อนุมัติแล้วหรือคำยืนยันว่า DB สดไม่มี mapping. สี่นัดที่ extraction ยังพักไว้คง issues เดิมครบ ไม่ส่งต่อเพราะอยากให้ยอดผ่าน; availability ยัง 20/624 archived และ 604 unchecked

ทำซ้ำด้วย Python ที่ติดตั้ง pdfplumber (แทน placeholder ด้วย executable จริง):

```sh
node scripts/preview-extraction-identities.mjs --candidate data-staging/thai-league-2/2025-26/edition-208-extraction-candidate-batch02.json --ledger data-staging/thai-league-2/2025-26/edition-208-report-availability-batch02.json --inventory data-staging/thai-league-2/2025-26/edition-208-inventory-observation.json --review data-staging/thai-league-2/2025-26/edition-208-extraction-review-batch02.json --canonical data-staging/thai-league-2/2026-27/next-player-inventory-observation.json --matches 37039,37038,37037 --python "<Python executable with pdfplumber>" --summary
node --test tests/extraction-identity-review.test.mjs tests/player-identity-review.test.mjs tests/fixture-crosswalk-preview.test.mjs tests/post-match-import-preview.test.mjs tests/post-match-revisions.test.mjs tests/next-batch-identity-review.test.mjs tests/selection-evidence-review.test.mjs tests/expansion-selection-review.test.mjs tests/report-availability.test.mjs tests/edition-inventory.test.mjs
node scripts/check-docs.mjs
```

**QC:** focused Node regression ตามคำสั่งข้างบน **122/122 ผ่าน**, scoped ESLint ผ่าน และ whitespace/conflict-marker check ทั้ง 7 ไฟล์ของรอบนี้ผ่าน รวม untracked files. Docs checker **165 MD / 13 active / 1,046 links / 236 external skipped**, 0 errors/warnings (ตรวจ links/inventory ไม่ใช่ factual completeness). Real CLI regeneration/replay ตรงกับ packet ที่บันทึกไว้. Loader unit tests ใช้ subprocess double สำหรับ negative paths; ไม่อ้างว่า unit test นั้นแทน real PDF regeneration. ไม่รัน Python suite ซ้ำในรอบนี้เพราะไม่ได้แก้ Python; ผล 77/77 ด้านบนเป็นรอบ event review ก่อนหน้า. ลบเฉพาะ PNG renders ชั่วคราว 3 ไฟล์และโฟลเดอร์ว่างที่ใช้ spot-check แล้ว สร้างซ้ำจาก original PDFs ที่เก็บครบได้

ไม่มี source fetch, runtime/UI/auth/schema/DB/publication/scheduler/deploy change และไม่รัน app build ซ้ำสำหรับ offline-only adapter. คิวต่อคือ independent person evidence และ reviewed fixture crosswalk ตาม [Roadmap](../../PROJECT_PM_ROADMAP.md)

### T2 previous-season canonical foundation review — 10 October 2026

ต่อจาก offline screening ตรวจ **project-gm-validation / `fkfzuvuiqlvioamcnyqe`** ผ่าน Supabase MCP ด้วย [SQL SELECT-only](../../../validation/pipe03-edition208-canonical-inventory.sql): `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY`, timeout เฉพาะ transaction แล้ว `ROLLBACK`. ไม่อ่าน auth/credentials หรือเปลี่ยน session settings ถาวร. Supabase/Postgres skills ทำให้เลือก transaction-local read-only และตรวจ official [pooling guidance](https://supabase.com/docs/guides/troubleshooting/resolving-cannot-execute-update-in-a-read-only-transaction-on-transaction-pooler-connections-ef582c) ก่อนทำงาน; changelog Markdown เปิดไม่ได้จึงอ่านหน้า HTML แทน ไม่มี feature/schema implementation

[Observation ที่เก็บ](../../../data-staging/thai-league-2/2025-26/edition-208-canonical-observation-20261010.json) มีเวลาฝั่ง DB **2026-10-09 20:34:30 UTC = 10 ต.ค. 03:34:30 Bangkok** พร้อม exact executed query และ scope. ผลเป็น snapshot ณ เวลานั้น ไม่ใช่ระบบติดตามสด: **1 football season (2026/27), 3 edition details, 103 clubs, 75 players, 8 shared events**; private matches 17 อยู่ edition ปัจจุบัน. ไม่พบ football season/edition 2025/26 หรือ provider event keys 37039/37038/37037 ใน collections ที่อ่านครบ. ข้อมูล person สี่ fields ของทั้ง 75 records มี fingerprint เท่า snapshot 30 ก.ย. จึงไม่ได้พบผู้เล่นเพิ่ม/เปลี่ยนชื่อจากการอ่านสดครั้งนี้

เพิ่ม [offline foundation reviewer](../../../scripts/review-edition-foundation.mjs) และ [gap report](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-gap-review-20261010.json): ตรวจ scope/project/read-only/date/timezone, ความสัมพันธ์ reference, exact report/selection keys และ compare กับ canonical snapshot. ไม่เรียก DB/network/เขียนไฟล์จาก CLI. Exact name หรือ season-label match เป็น candidate เท่านั้น แม้มี stored provider event ก็ไม่ถือว่า reviewed mapping อัตโนมัติ. Source identities/aliases ถูกอ่านเฉพาะ 5 candidate IDs; ศูนย์ใน subset นี้ไม่ใช่คำอ้างว่าทั้งระบบไม่มี identities

**ผลตรวจสโมสรแบบ manual เพิ่มจาก exact-name screening:** สามทีมภาษาอังกฤษตรงมี candidate ใน CLI; Bangkok/Rasisalai เป็นอีกสอง candidate จากหลักฐานภาษาไทยที่ต้องตรวจ provider linkage ต่อ ไม่เพิ่ม heuristic แปลชื่อเข้าโค้ด

| Provider club | Candidate canonical club | หลักฐานและสิ่งที่ยังไม่รับรอง |
|---|---|---|
| 126 Kasetsart | CLB_ENG008_007 | Seed OBS_ENG013_032 + Thai/English provider relation ทีม 7131 ของปีปัจจุบัน |
| 127 Chiangmai United | CLB_ENG008_015 | มี explicit reviewed crosswalk ใน edition 226; ไม่ย้าย participant approval ไป 208 เอง |
| 27 Bangkok FC | CLB_ENG013_064 | Seed OBS_ENG013_082 บางกอก เอฟซี; **ไม่ใช่ CLB_ENG013_005 Bangkok United** ยังต้องตรวจ provider linkage |
| 116 Trat | ยังไม่พบ | ไม่พบ canonical candidate ใน inventory/หลักฐานที่ตรวจ ไม่ allocate ID จากชื่อ |
| 119 Nongbua | CLB_ENG008_009 | Seed OBS_ENG013_031 + Thai/English provider relation ทีม 7142 ของปีปัจจุบัน |
| 196 Rasisalai | CLB_ENG013_007 | Seed OBS_ENG013_007 ราษีไศล ยูไนเต็ด; ยังต้องตรวจ provider linkage |

อ้างอิง [participant review](../../../supabase/seeds/eng013-participants.review.json), [provider reference details](../../../data-staging/thai-league-2/2026-27/next-provider-reference-details.json), [Chiangmai crosswalk](../../../data-staging/thai-league-2/2026-27/expansion-canonical-decisions.json) และ provider participant IDs ของ [edition 208 inventory](../../../data-staging/thai-league-2/2025-26/edition-208-inventory-observation.json). Seed labels/crosswalk จาก 2026/27 ใช้ช่วยหา canonical club ไม่ใช่หลักฐานรับรองทะเบียนเข้าร่วม 2025/26; ทั้งหกยังไม่มี approved prior-season binding. DB provider club aliases ที่อ่านครบเป็น 0 ไม่ได้ลบล้าง reviewed crosswalk ที่เก็บในไฟล์

**ผลตรวจ person candidates:**

| Candidate | สิ่งที่มีหลักฐานเดิมแล้ว | สิ่งที่ยังค้างสำหรับ selection ปี 2025/26 |
|---|---|---|
| PLY_000018 Theerapat | EN/TH report 6/10 และ canonical ID ใน retained publication readback | ยังไม่รับรอง Kasetsart #8 เป็น cross-season binding |
| PLY_000041 Karn | EN/TH report 35, reviewed bilingual delta และ committed receipt 29 ก.ย. | ยังไม่รับรอง Kasetsart #89 |
| PLY_000013 Patcharapol | EN/TH reports 6/10/20, DOB ตรง baseline | `INTANEE` / `Inthanee` ยังเป็น collision เดิม ไม่มี approved alias/link |
| PLY_000046 Supravee | EN/TH report 35, reviewed bilingual delta และ committed receipt 29 ก.ย. | ยังไม่รับรอง Bangkok #2 |
| PLY_000035 Kento | Report 35 และ explicit existing canonical binding; initial commit 27 ก.ย. | ยังไม่รับรอง Nongbua #10; ไม่ใช้ receipt ของ 37 คนวันที่ 29 ก.ย. เป็น initial allocation ของคนนี้ |

หลักฐาน: [EN selections](../../../data-staging/thai-league-2/2026-27/next-selection-dob-observations.json), [TH selections](../../../data-staging/thai-league-2/2026-27/next-selection-local-observations.json), [Theerapat readback เดิม](../../../data-staging/thai-league-2/2026-27/tero-existing-publication-readback.json), [bilingual delta](../../../data-staging/thai-league-2/2026-27/round4-card-1/reviewed-identity-delta.json), [committed receipt](../../../data-staging/thai-league-2/2026-27/round4-card-1/identity-publication-record.json), [Kento binding](../../../application/reviewed-match-identities.mjs) และ [unresolved queue](PIPE03_REMAINING_IDENTITY_QUEUE.md). Independent local reviewer ตรวจ hash ของ EN/TH PDFs ทั้ง 8 ไฟล์ใน reports 6/10/20/35 และ delta fingerprint ตรง committed manifest; เป็นการตรวจหลักฐานเดิม ไม่ใช่ fresh report/publication readback หรือ independent publisher. Stored Facebook URL ของ Patcharapol ที่เดิมดึงไม่สำเร็จไม่ถูกนับเป็น corroboration

Fresh DB มีทั้งห้า canonical IDs แต่ไม่มี stored provider-player identity/alias สำหรับห้าคนนี้. จึงคง **132 selections unresolved / 0 approved links / 0 import rows / 0 DB writes**; การมี identity ที่รับรองแล้วในรายงานปีปัจจุบันไม่ใช่การยืนยันการย้ายทีม/ทะเบียนย้อนหลัง. หลักฐานทั้ง source PDFs, inventory, original screening packet และ publication เดิมไม่เปลี่ยน ไม่มี UI/auth/schema/grant/scheduler/deploy change

```sh
node scripts/review-edition-foundation.mjs data-staging/thai-league-2/2025-26/edition-208-identity-dry-run-batch02.json data-staging/thai-league-2/2025-26/edition-208-canonical-observation-20261010.json
node --test tests/edition-foundation-review.test.mjs tests/extraction-identity-review.test.mjs tests/player-identity-review.test.mjs tests/fixture-crosswalk-preview.test.mjs tests/fixture-database-review.test.mjs
node scripts/check-docs.mjs
```

**QC รอบนี้:** focused tests ตามคำสั่งด้านบน **57/57 ผ่าน** (foundation 21, extraction 19, person 7, fixture crosswalk 5, fixture DB review 5), scoped ESLint ผ่าน และ whitespace/conflict-marker check ทั้ง 7 ไฟล์ของรอบนี้ผ่าน. Independent read-only reviewer ยืนยัน persisted gap report เท่ากับ regenerated output, captured SQL ตรงไฟล์ SQL, fingerprints ของ 75 person records เท่าเดิม และ scope/counts ตรงเอกสาร. Docs checker **165 MD / 13 active / 1,064 links / 237 external skipped**, 0 errors/warnings. ไม่รัน app build/browser QC เพราะ runtime/UI ไม่เปลี่ยน; ไม่อ้างผลนี้ว่า football identity/completeness ผ่านหรือพร้อมเผยแพร่

คิวต่อเปลี่ยนเป็น foundation proposal บน schema เดิมก่อน event crosswalk ตาม [Roadmap](../../PROJECT_PM_ROADMAP.md); ไม่วนตรวจ snapshot เก่าแล้วเรียกว่าข้อมูลพร้อมนำเข้า

### T2 previous-season foundation proposal — 10 October 2026

**จุดประสงค์:** ให้ข้อมูล 2025/26 มี season/edition/club participants ของปีตัวเองก่อนเชื่อมรายงาน ไม่ยืม 2026/27 และไม่สร้างทีมซ้ำ. ชุดนี้เป็น **reviewed offline proposal ไม่ใช่ commit approval**; `canImport=false`, DB writes 0 และยังไม่ทำให้ UI เลือกปีก่อนหรืออ่านรายงานเพิ่มได้

**หลักฐานรอบนี้**

- [Official selected-field observation](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-provider-observation-20261010.json): เปิด public participant response 18 แถว HTTP 200 เวลา 05:19:53 Bangkok และ metadata season32/edition208 เวลา 05:20:24 วันที่ 10 ต.ค.; provider team ID / club ID / EN / TH ตรง inventory เดิมทุกทีม. หน้า Trat ยืนยันชื่อทีม และเลือก **2025/2026 → BYD SEAL 5 LEAGUE II** จริงเวลา 05:25:24; หน้าเริ่มต้นแสดงปีปัจจุบันแม้ query208 จึงไม่ถือ route `/224` เป็นหลักฐาน season
- เป็น DOM selected fields พร้อมเวลาแต่ละหน้า ไม่ใช่ raw response-byte archive หรือ atomic source snapshot. `max_team=18` เป็นเพียง field ที่เก็บมา; denominator รอบนี้มาจาก **18 unique participant/club IDs** ที่ตรวจครบและเทียบ inventory ไม่ใช่ใช้ max_team เป็นสูตรทั่วไป
- [Canonical observation](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-observation-20261010.json) อ่าน validation `fkfzuvuiqlvioamcnyqe` เวลา **05:24:03 Bangkok**, repeatable-read/read-only/10s timeout/ROLLBACK ตาม [SQL ที่บันทึกไว้](../../../validation/pipe03-edition208-foundation-proposal-observation.sql). เก็บ transport/executedQuery/13 complete football-reference collections: 103 clubs, 102 details, 102 aliases, 105 evidence, 22 sources, 1 season, 3 editions; ไม่อ่าน auth/credentials/people. ไม่มี Trat/ตราด ในชื่อ clubs/details/aliases และไม่มี historical season/edition นี้ ณ เวลาตรวจ
- [Explicit review](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-review-20261010.json) ผูก SHA-256 ของ canonical/provider/inventory/retained identities/SBT review. 16 existing clubs มี exact Thai identity จากหลักฐานเดิมและ bilingual208 ใหม่; prior SBT ใช้ชื่อ canonical เดิมพร้อม prior-season evidence แยกเฉพาะ 208; Trat เสนอ identity ใหม่. ไม่ใช้ exact-name matcher อนุมัติเอง และไม่ถือ seed ที่เป็นปีปัจจุบันเป็น membership ของปีเก่า
- Bangkok FC คือ `CLB_ENG013_064` ไม่ใช่ Bangkok United; Nakhonpathom spelling ของ provider ไม่เขียนทับชื่อ canonical. **SBT ไม่แก้ CC / OBS_ENG013_019**, ไม่ลด unresolved1 ของ current T2 edition. Provider links ทั้ง18อยู่ใน scoped review packet เท่านั้น ไม่สร้าง global provider aliases

**Delta บน schema เดิม**

[Offline planner](../../../scripts/plan-edition-foundation.mjs) + [checksum-bound CLI](../../../scripts/preview-edition-foundation.mjs) ให้ [persisted proposal](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-delta-20261010.json) **66 proposed inserts / 0 conflicts / 0 updates/deletes**:

| กลุ่มข้อมูล | แถวใหม่ที่เสนอ | ขอบเขต |
|---|---:|---|
| Source records / foundation evidence | 2 / 20 | PublicFact; verification หมายถึงตรวจหลักฐานใน proposal นี้ ไม่ใช่สิทธิ์ commit |
| Football season / competition edition / edition details | 1 / 1 / 1 | 2025/26; reuse Thai League 2; workspace `season_id=NULL` |
| Club / missing club details / Thai aliases | 1 / 2 / 2 | Trat ใหม่ + extension ของ SBT เดิม; aliases ไม่มี provider namespace |
| Participants / participant evidence | 18 / 18 | expected18 / unresolved0 สำหรับ208เท่านั้น; ordinal เรียง provider team ID ไม่ใช่อันดับลีก |

ID ที่เสนอเป็น candidate labels ยังไม่ได้สร้างในฐานข้อมูล. Reuse 17 clubs, competition และ Thailand เดิมโดยไม่แก้แถว. เพิ่ม club_details สองแถวจะทำให้ Trat/ปีเก่า SBT ปรากฏใน shared reference catalogue ตาม policy เดิม; ไม่เพิ่ม workspace membership, player access หรือ event audience. ไม่มี stages/groups/players/fixtures/events/reports/logos/grants/schema/scheduler/deploy ใน delta นี้

**Preflight / replay / rollback ที่ต้องทำก่อนลงจริง**

1. ต้องมี scoped approval ก่อน commit; ปัจจุบันไม่มี writer/executor ในสอง CLI นี้. ทำ parameterized insert-only transaction ใน validation เท่านั้น, local lock/statement timeout และ deterministic locks; freeze input hashes และอ่าน baseline สดก่อนเขียน ไม่ถือ snapshot05:24เป็น freshness guarantee
2. ตรวจ PK, natural keys, semantic season label/year (schema ไม่ได้ unique season label), edition competition/season, club identity, complete inventories, exact row images และ reviewed18 accounting. ไม่ใช้ `ON CONFLICT DO UPDATE` หรือ ENG008/ENG013 generator เก่าที่ผูกปีปัจจุบัน
3. ซ้อม insert แล้วบังคับ deferred constraints ก่อน ROLLBACK; ตรวจ preserved rows/coverage ของปีปัจจุบัน, player/fixture/event/audience counts ไม่เปลี่ยน. Rehearsal ยัง **ไม่ได้รันใน DB** ในรอบนี้
4. Pure simulation: ทั้ง66แถวตรงครบ = no-op; มีบางแถวอยู่หรือเนื้อหาต่าง = conflict ต้อง reconcile ไม่เติมต่อเงียบ ๆ. Timestamp Z/+00:00 ที่เป็น instant เดียวกันถือเท่ากัน; ชื่อ/IDs/ข้อมูลอื่นต้องตรง
5. Post-commit rollback ต้องมี receipt ของแถวที่ insert จริง, ตรวจ full row images และ **ทุก incoming FK รวม CASCADE** จาก live schema/data ก่อนลบ. หากมี later events/registrations/audiences/records อ้างอิงให้หยุด ไม่ลบตาม cascade. ลำดับย้อน: participant evidence → participants → Thai aliases → missing club details → new Trat → edition details → edition → season → evidence → sources. ห้ามลบ reused17clubs/competition/country หรือปรับสิทธิ์. สิ่งที่ artifact เก็บตอนนี้เป็น planned keys/order ไม่ใช่ rollback receipt หรือคำยืนยันว่าไม่มี dependencies

**QC และวิธีทำซ้ำ**

```powershell
node scripts/preview-edition-foundation.mjs data-staging/thai-league-2/2025-26/edition-208-foundation-review-20261010.json
node --test tests/edition-foundation-plan.test.mjs tests/edition-foundation-review.test.mjs tests/extraction-identity-review.test.mjs tests/player-identity-review.test.mjs tests/fixture-crosswalk-preview.test.mjs tests/fixture-database-review.test.mjs
```

Focused **97/97 tests ผ่าน**: new planner40 + previous foundation21 + extraction19 + person7 + crosswalk5 + DB-review5. รวม exact/partial replay, wrong season/club/source, truncated inventory, future timestamp, checksum drift, retained identity/SBT boundary และ SQL parity. Scoped ESLint ผ่าน. Independent read-only review ตรวจ regenerated delta ตรง persisted output และ regression ของสอง guard ที่พบแล้วผ่าน. ไม่รัน app build/browser UI QC เพราะไม่มี runtime/UI เปลี่ยน; tests เหล่านี้ไม่ใช่การรับรอง DB rehearsal/ข้อมูลทั้งฤดูกาล/DEMO-2 หรือ DEMO-4 เสร็จ. คิวต่อให้ยึด [Roadmap](../../PROJECT_PM_ROADMAP.md)

### T2 previous-season foundation rehearsal — 10 October 2026

**ผล:** ซ้อม foundation 66 แถวบน validation `fkfzuvuiqlvioamcnyqe` จริงผ่าน แล้ว `ROLLBACK`; **committed rows = 0**. นี่เป็น follow-up ของ offline proposal ด้านบน ไม่ใช่ publication, commit approval หรือการเปิดข้อมูลปีเก่าใน UI

**หลักฐานการรันจริง**

- [Preflight](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-rehearsal-preflight-20261010.json) เวลา **05:51:36.081 Bangkok**: read-only/repeatable-read; foundation 13 ตารางตรง frozen baseline ของ proposal ทุกแถว. ข้อมูลสำคัญอีก 21 ตารางเก็บเฉพาะจำนวนและ MD5 ของ full-row JSON ที่เรียงลำดับบน server ไม่ดึง raw player/access rows มาใส่ artifact
- [Schema review](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-rehearsal-schema-review-20261010.json) ผูก exact schema hash: ordinary tables 13, ไม่มี defaults/generated/identity/rewrite rules, custom triggers 3 ที่ตรวจ function bodies แล้ว, validated constraints 71 / incoming FKs 67, plain-column btree indexes 34 ไม่มี expressions/predicates และ internal RI triggers 186 ยัง enabled/origin. RLS/policies/ACLs ถูกตรวจเทียบ ไม่แก้หรือขยายสิทธิ์
- [SQL ที่รัน](../../../validation/pipe03-edition208-foundation-rehearsal.sql) ผ่าน Supabase MCP execute_sql: lock foundation tables ตามลำดับ, ตรวจ baseline/schema/protected fingerprints ซ้ำก่อน INSERT, ใช้ exact frozen inputs และ parameterized recordset บนชนิดข้อมูลจริง. **10 INSERT targets / 66 แถว**, บังคับ `SET CONSTRAINTS ALL IMMEDIATE`, ตรวจทั้ง 13 ตารางว่าเพิ่มเฉพาะ delta และตรวจ protected fingerprints ก่อนออก [inside receipt](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-rehearsal-inside-20261010.json) เวลา **05:54:54.241** แล้วจบด้วย `ROLLBACK`
- [Independent postflight](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-rehearsal-postflight-20261010.json) เวลา **05:55:06.030** มาจาก MCP อีก call/transaction ที่ read-only ตาม [observation SQL](../../../validation/pipe03-edition208-foundation-rehearsal-observation.sql), ไม่ใช้ค่า inside transaction แทน rollback proof. [Verified receipt](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-rehearsal-receipt-20261010.json) ตรวจ foundation คืนครบ, protected 21 ตารางและ schema ไม่เปลี่ยน พร้อม hashes ของ inputs/observations/SQL

ฐานหลังย้อนคืนยังเป็น 103 clubs / 102 club details / 102 aliases / 105 foundation evidence / 22 sources / 1 football season / 3 editions / 103 participants / 102 participant evidence; จำนวนที่ยังต่างกันระหว่าง participants กับ evidence ของชุดเดิมไม่ได้ถูกแก้ทับ. Protected checks รวม players, aliases/positions/identities/evidence, squad memberships, matches/events/revisions/report links/performances, audiences, memberships/roles และ stages/groups/group memberships **เฉพาะ 21 ตารางที่ระบุในตัวซ้อม** ไม่ใช่ทุก application/auth table หรือการทดสอบ RLS ด้วยบัญชีผู้ใช้

**ตัวซ้อมและข้อจำกัด**

- [Rollback-only renderer/verifier](../../../scripts/rehearse-edition-foundation.mjs) ไม่มี connection/credentials/executor หรือ commit mode. ผูก exact input/schema hashes, ไม่รับ arbitrary proposal; transaction ใช้ `pg_catalog,public`, statement timeout 10s / lock timeout 3s / idle-in-transaction timeout 30s และไม่ติดตั้ง schema/functions แบบถาวร
- [Focused tests](../../../tests/edition-foundation-rehearsal.test.mjs) ตรวจ typed full-row comparison, fixed targets/columns, replay/drift/tampered metadata, disabled hooks, receipt เวลา/สถานะผิด, missing evidence และ post-rollback drift. เคสล้มเหลวเหล่านี้เป็น **offline regression ไม่ใช่ live failure-injection**; ผลซ้อมจริงรองรับ normal path ของ exact batch เท่านั้น
- ไม่เปลี่ยน proposal/review/ledger เดิม, ไม่มี durable foundation/player/event/report writes, ไม่แก้ SBT/CC ของปีปัจจุบัน ไม่เพิ่ม event audiences/global provider aliases ไม่เปลี่ยน runtime/UI หรือเปิด scheduler/deploy. ไม่รัน browser/build ซ้ำเพราะไม่มี app code เปลี่ยน
- ขั้นต่อไปขออนุมัติ **commit foundation 66 แถวบน validation เท่านั้น**: football season 2025/26 / T2 edition 208 / participants 18 ทีมและหลักฐานตาม proposal, 17 clubs เดิม + Trat ใหม่ / missing details ของ Trat และ prior SBT. การเพิ่ม reference catalogue ไม่ใช่การให้ workspace/player access. หลัง commit/readback จึงทำ explicit event crosswalk 37039/37038/37037; actual matches/players/events/publication ยังไม่อยู่ใน approval นี้ และยังไม่ถือว่าข้อมูลทั้งฤดูกาลครบ

```powershell
node --test tests/edition-foundation-rehearsal.test.mjs tests/edition-foundation-plan.test.mjs tests/edition-foundation-review.test.mjs tests/extraction-identity-review.test.mjs tests/player-identity-review.test.mjs tests/fixture-crosswalk-preview.test.mjs tests/fixture-database-review.test.mjs
node scripts/rehearse-edition-foundation.mjs --observation-sql
```

QC รอบปิดงาน: focused regression **123/123 ผ่าน** (rehearsal/artifact integrity 26 + ชุด proposal/extraction/identity เดิม 97). Scoped ESLint ผ่าน; docs checker **165 MD / 13 active / 1,081 links, 0 errors / 0 warnings** (237 external links ไม่ตรวจ online). ผลนี้ไม่ใช่ full application suite, browser QC หรือการรับรองข้อมูลครบสองฤดูกาล

คำสั่งท้ายพิมพ์เฉพาะ SQL อ่านข้อมูล ไม่ต่อฐานหรือรัน DML; การรัน retained rehearsal SQL ซ้ำต้อง revalidate baseline/schema ใหม่ ไม่ใช้ receipt รอบนี้เป็น freshness guarantee

### T2 previous-season foundation commit — 10 October 2026

**ผลหลัง owner approval:** บันทึก foundation **66 inserts / 0 updates / 0 deletes** บน validation `fkfzuvuiqlvioamcnyqe` และอ่านกลับผ่านแล้ว. เป็นการลงข้อมูลฤดูกาล/edition/ทีม/หลักฐานเท่านั้น **ไม่ใช่การนำเข้าผู้เล่น แมตช์ เหตุการณ์ รายงาน หรือการเปิดฤดูกาลเก่าในหน้าเว็บ**. ผล proposal/rehearsal ด้านบนและ artifact เดิมเป็นหลักฐานก่อน commit คงไว้ไม่เขียนทับ

**ขอบเขตที่อนุมัติและวิธีบันทึก**

- เจ้าของตอบอนุมัติใน task นี้ต่อคำขอ “66 แถวลงฐาน validation ถาวร เฉพาะฤดูกาล/ทีม/หลักฐาน ไม่รวมนักเตะหรือผลการแข่งขัน”; เก็บ [approval record](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-commit-approval-20261010.json) ผูก exact input และ successful rehearsal digest. เป็นบันทึกคำอนุมัติที่ตรวจเทียบกับบทสนทนา ไม่ใช่ไฟล์ที่ผู้ใดแก้แล้วเพิ่มอำนาจเองได้
- [Commit renderer/verifier](../../../scripts/commit-edition-foundation.mjs) ตรวจ pinned approval/rehearsal hashes และ reuse guards ของ rollback renderer เดิมโดยไม่แก้ artifact รอบซ้อม. ไม่มี DB executor, generic batch mode, automatic retry, UPDATE/DELETE หรือ rollback-delete path. SQL เพิ่ม `synchronous_commit=on`, จำกัด preflight อายุไม่เกิน 15 นาทีจากนาฬิกา DB และใช้ approval-bound marker แยกจาก rehearsal
- อ่าน [fresh preflight](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-commit-preflight-20261010.json) เวลา **06:31:24.157 Bangkok** หลังอนุมัติ: schema/baseline ยังตรงชุดที่ซ้อม. [SQL ที่บันทึกจริง](../../../validation/pipe03-edition208-foundation-commit.sql) ตรวจ baseline/schema อีกครั้งภายใต้ deterministic locks, ทำ 10 INSERT targets, บังคับ deferred constraints, ตรวจ exact delta ใน 13 foundation tables และ protected fingerprints 21 ตาราง แล้วจึง `COMMIT`
- [Inside marker](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-commit-inside-20261010.json) เวลา **06:34:08.904** ยืนยัน 66 แถวผ่าน checks ก่อน commit; marker เพียงอย่างเดียวไม่พิสูจน์ว่าลงถาวร. MCP call จบโดยไม่มี error จากนั้นอ่าน [postflight](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-commit-postflight-20261010.json) เวลา **06:34:26.396** ในอีก read-only/repeatable-read transaction ด้วย observation SQL เดิม
- [Verified durable receipt](../../../data-staging/thai-league-2/2025-26/edition-208-foundation-commit-receipt-20261010.json) ตรวจทุกแถวว่าเท่ากับ baseline + approved delta, ไม่ใช่ดู count อย่างเดียว; เก็บ actual inserted images ทั้ง66, hashes ของ before/inside/after/SQL/approval และ `independentReadback=true`. Schema/ACL/RLS/trigger/index definitions และ fingerprints ของ 21 protected tables คงเดิม ไม่อ้างว่าตรวจ raw rows ของทุก application/auth table หรือบัญชีผู้ใช้ครบ

| ข้อมูลอ้างอิง | ก่อน | หลัง | เพิ่ม |
|---|---:|---:|---:|
| Source records / evidence | 22 / 105 | 24 / 125 | 2 / 20 |
| Football seasons / competition seasons / edition details | 1 / 3 / 3 | 2 / 4 / 4 | 1 / 1 / 1 |
| Clubs / club details / aliases | 103 / 102 / 102 | 104 / 104 / 104 | 1 / 2 / 2 |
| Participants / participant evidence | 103 / 102 | 121 / 120 | 18 / 18 |

เกิด `FSE_PIPE03_2025_26`, `CPS_PIPE03_T2_2025_26`, `CLB_PIPE03_TRAT` และ reviewed participants18. Reuse17clubs/ThaiLeague2/Thailand โดยไม่เปลี่ยนแถวเดิม; workspace `season_id=NULL`. ความต่าง participants/evidence หนึ่งแถวของ current edition เดิมยังคงอยู่ ไม่แก้ `OBS_ENG013_019` หรืออนุมาน CC/SBT continuity. Provider links18ยังเป็น edition-scoped review ไม่เพิ่ม global provider aliases. Trat/prior SBT details เพิ่ม reference visibility ตาม policy เดิม แต่ไม่มี workspace membership, player access หรือ event audience ใหม่

**QC / การรันซ้ำ / คิวต่อ**

- Focused regression **149/149 ผ่าน**: commit/artifact integrity 26 + proposal/rehearsal/extraction/identity เดิม123. Scoped ESLint และ diff check ผ่าน. Docs checker **165 MD / 13 active / 1,090 links, 0 errors / 0 warnings**; 237 external links ไม่ตรวจ online. ไม่ใช่ full application suite หรือการรับรองข้อมูลครบสองฤดูกาล
- [Commit tests](../../../tests/edition-foundation-commit.test.mjs) ตรวจ authority/payload/targets/ordering, partial/full replay, stale timestamps, altered schema, missing/forged marker และ postread ที่ขาด/เกิน/แก้แถวเดิม. เคสเชิงลบใช้ offline fixtures ไม่ใช่ live failure-injection; actual commit/readback ด้านบนเป็น normal path ของ batch เดียว
- ชุดนี้ลงแล้ว **ห้าม replay INSERT** แม้ artifact proposal เดิมยัง `canImport=false` และบอก absent ณ วันที่จับ snapshot. Commit renderer ต้อง reject เมื่อใช้ postflight ที่มีแถวครบเป็น preflight ใหม่. หาก acknowledgment ไม่ชัดให้อ่านสดแยก complete/absent/partial/conflicting ก่อนตัดสินใจ ห้ามลองเขียนซ้ำเพื่อดูว่าผ่านหรือไม่
- ไม่มี automatic reversal: ถ้าต้องย้อนถาวรต้องตรวจ actual inserted images และทุก incoming FK รวม CASCADE จาก schema/data สดก่อน ภายใต้คำอนุมัติใหม่ ไม่ลบ reused rows หรือย้ายสิทธิ์
- ต่อไปเตรียม event crosswalk 37039/37038/37037 และ identity review บน foundation ใหม่นี้; ยังไม่อนุมัติ import รายงาน/ผู้เล่น ไม่สร้างสถิติ/assists/อันดับฤดูกาลจาก subset และยังไม่ปิด DEMO-2/DEMO-4. Runtime/UI/auth/schema/scheduler/deploy ไม่เปลี่ยนในรอบนี้ จึงไม่อ้าง browser/build QC ใหม่

### T2 previous-season shared event crosswalk — 10 October 2026

**เตรียม crosswalk สามนัดแล้ว ไม่ใช่ import:** ชุดนี้ข้ามช่องว่าง edition/club ที่เคยขาด โดยเทียบกับ foundation ที่ commit จริง และเสนอ shared event identities แยกจาก private workspace fixtures. [Review manifest](../../../data-staging/thai-league-2/2025-26/edition-208-event-crosswalk-review-20261010.json) ผูก source bytes / receipt / observation; [ผล preview](../../../data-staging/thai-league-2/2025-26/edition-208-event-crosswalk-preview-20261010.json) ได้ **3 candidates / 0 collisions / 132 selections ที่ยังไม่ผูกคน / 0 writes**. IDs ด้านล่างยังเป็นข้อเสนอ ไม่ใช่ event ที่มีในฐานข้อมูล

| Provider match / printed no. | คู่ทีมตามลำดับ | Proposed shared event |
|---|---|---|
| 37039 / 304 | Kasetsart → Chiangmai United | `EVT_PIPE03_TL208_37039` |
| 37038 / 305 | Bangkok FC → Trat | `EVT_PIPE03_TL208_37038` |
| 37037 / 306 | Nongbua Pitchaya → Rasisalai | `EVT_PIPE03_TL208_37037` |

ทั้งสามอยู่ `CPS_PIPE03_T2_2025_26`, local date 25 เม.ย. 2026. `providerEventKey` ใช้ 37039/37038/37037 แต่ report scope ใช้เลขพิมพ์ 304/305/306. Bangkok FC คือ `CLB_ENG013_064` ไม่ใช่ Bangkok United; provider tournament-team/stage/match-day IDs ไม่ใช่ canonical IDs. Venue เก็บข้อความที่พิมพ์ ไม่ใช่ canonical venue binding; เก็บ kickoff `18:00` แยกและให้ `kickoffAt=null` จนมี timezone review ไม่แปลง UTC โดย default

**หลักฐานและ guard**

- [SELECT-only observation](../../../data-staging/thai-league-2/2025-26/edition-208-event-observation-20261010.json) เวลา **08:45:17.503 Bangkok** บน validation เดิม, repeatable-read / read-only / role อ่านข้าม RLS ได้. [SQL ที่ใช้](../../../validation/pipe03-edition208-event-observation.sql) อ่าน foundation 13 ตารางและ shared identity/link tables ทั้งหมดรวม unpublished ไม่กรองเฉพาะ provider keys ที่อยากพบ: events8 / event revisions8 / report revisions9 / report links8 / private links0 / edition audiences1. ไม่อ่าน payload ของ private tactics หรือข้อมูล login
- ทุกแถว foundation จาก post-commit checkpoint ยังอยู่ครบ รวม 66 inserts และ parent rows เดิม; exact edition participation/evidence ของทั้งหกทีมตรง provider team IDs. ไม่พบ proposed IDs/provider tuples/report scopes ทั้งสามใน snapshot; **ไม่มี audience ของ edition208**. นี่เป็นการตรวจ ณ เวลานั้น ไม่ใช่ lock/สิทธิ์ให้ import ในอนาคต
- [Offline checker](../../../scripts/preview-historical-event-crosswalk.mjs) reuse shared-event contract เดิม; ตรึง digest ของ actual foundation commit receipt และตรวจ input hashes. Loader รัน extractor เดิมจาก PDF bytes แล้วเทียบ candidate/identity packet ทั้งชุด พร้อม recheck input/PDF hashes หลังรัน. Actual bundled Python regeneration ผ่าน; ไม่มี source fetch หรือ PDF visual review ใหม่มาแทนการตรวจภาพเดิม
- หากพบ event/provider tuple แม้ unpublished, revision/report/link เดิม จะคืน `RECONCILIATION_REQUIRED` และไม่ออก initial revision tokens; ไม่ reuse ตามชื่อ/คู่ทีม/วันที่ และไม่เอา shared event ID ไปใส่ private `matchId`. Refresh เวลา DB observation ไม่เปลี่ยน identity evidence hash. `READY` ของ shared contract หมายถึงรูปแบบ candidate ผ่านเท่านั้น; outer `canImport=false`, canonical event/player bindings ว่าง, ไม่มี import command หรือ executor
- เก็บ old identity dry-run / foundation receipts / source candidates เดิมไม่เขียนทับ. สคริปต์ CLI ใช้ observation อายุไม่เกิน 6 ชั่วโมง; replay เพื่อเทียบหลักฐานย้อนหลังใน tests ระบุ `asOf` ของผลเดิม ไม่ใช่อ้างว่า snapshot เก่ายังสด

```powershell
node scripts/preview-historical-event-crosswalk.mjs data-staging/thai-league-2/2025-26/edition-208-event-crosswalk-review-20261010.json --python "<Python executable with pdfplumber>"
```

**QC:** focused Node regression **125/125 ผ่าน** (crosswalk ใหม่30 + shared-event/extraction/foundation เดิม95); [tests](../../../tests/historical-event-crosswalk.test.mjs) ครอบคลุม wrong edition/ordered clubs/provider namespace, unpublished/orphan collision, truncated/malformed snapshots, tampered receipt/PDF, extraction regeneration และ input race. Process failures/negative mutations ใช้ synthetic doubles แยกจาก actual Python normal-path regeneration. Scoped ESLint ผ่าน; docs checker 0 errors/0 warnings. ไม่ใช่ full app suite, fresh visual PDF review หรือ data coverage acceptance; ไม่รัน app build/browser QC เพราะไม่มี runtime/UI เปลี่ยน

**ขอบเขตที่ยังไม่ผ่าน:** ยังไม่ได้ลง event/report/player rows, ไม่อนุมัติ player identity จาก 132 selections, ไม่เปิด audience/2025/26 ใน runtime/UI, ไม่แก้ assists/season totals หรือประกาศครบฤดูกาล. คิวถัดไปให้ยึด [Roadmap](../../PROJECT_PM_ROADMAP.md); ไม่ replay foundation66 หรือเปิด publication เพียงเพราะ preview ผ่าน

### T2 previous-season shared-event rehearsal — 10 October 2026

**ซ้อม validation จริงผ่าน / ย้อนคืนแล้ว / ยังไม่อนุมัติ commit:** ต่อจาก crosswalk สามนัดด้านบน ได้ [delta ที่ตรวจแล้ว](../../../data-staging/thai-league-2/2025-26/edition-208-event-delta-20261010.json) เพียง **3 shared event identities + 3 initial result revisions = 6 แถว**. ไม่มีการสร้างผู้เล่น รายงานรายคน private fixture หรือ audience; เว็บยังไม่มีข้อมูลปีเก่าเพิ่มจากรอบนี้

| Provider / printed match | ผลที่ใช้ซ้อม | Revision / ขอบเขต |
|---|---|---|
| 37039 / 304 | Kasetsart 3–4 Chiangmai United | 1; 25 Apr 2026 |
| 37038 / 305 | Bangkok FC 1–1 Trat | 1; 25 Apr 2026 |
| 37037 / 306 | Nongbua Pitchaya 3–3 Rasisalai | 1; 25 Apr 2026 |

ใช้ IDs/ordered clubs/evidence hashes จาก frozen crosswalk เดิม ไม่ match ใหม่จากชื่อหรือวันแข่ง. `kickoff_at=null` ยังคงไว้; venue เป็นข้อความเอกสาร. สองชนิดแถวใช้ `published=true` **ภายใน transaction ที่ย้อนคืนเท่านั้น** เพื่อทดสอบ constraints/index contract จริง ไม่เพิ่ม audience หรือทำให้ผู้ใช้เห็นระหว่างซ้อม. `created_at` ใส่ preflight time ชัดเจนเพื่อเทียบ exact row images เป็นเวลา metadata ไม่ใช่เวลาแข่งหรือเวลา commit ในอนาคต

**ตรวจ schema ก่อนแตะข้อมูล:** [initial read-only preflight 14:33 Bangkok](../../../data-staging/thai-league-2/2025-26/edition-208-event-rehearsal-preflight-20261010.json) ตรวจสองตารางเป้าหมาย/columns/defaults/generated/identity, trigger bodies, incoming/outgoing foreign keys, rules, indexes, RLS/ACL/policies. พบเพียง custom UPDATE guards สองตัว, built-in RI triggers 14 ตัว, btree indexes 8 ตัวรวม simple `published` predicates สองตัว และไม่มี rules/generated/identity columns. มี defaults `published=false`/`created_at=now()` แต่ renderer ใส่ทุกค่าชัดเจน ไม่เรียก defaults. ไม่พบ INSERT hook ที่มี external side effect ใน schema ที่ตรวจ; digest ตรึงใน [renderer/verifier](../../../scripts/rehearse-historical-events.mjs). ไม่ใช่การ audit security ทั้งฐานหรืออนุมัติ migration/upgrade

**ผลจริงและหลักฐานแยกช่วง**

- [Run preflight](../../../data-staging/thai-league-2/2025-26/edition-208-event-rehearsal-run-preflight-20261010.json) **14:45:25.547 Bangkok** อ่านซ้ำหลัง tests/review ด้วย [read-only SQL](../../../validation/pipe03-edition208-event-rehearsal-observation.sql): events8 / event revisions8 / reports9 / report links8 / private links0 / audiences1; ทั้งสามนัด absent, ไม่มี edition208 audience, foundation ตรง committed checkpoint
- [SQL ซ้อมที่รันจริง](../../../validation/pipe03-edition208-event-rehearsal.sql) มี repeatable-read transaction, statement/lock/idle timeouts, live-clock guard 15 นาที และล็อก **events → revisions** ตามลำดับ normal writers. ตรวจ schema/baseline ก่อน DML, INSERT เฉพาะสองตารางอย่างละสามแถว, `SET CONSTRAINTS ALL IMMEDIATE`, exact after-images = baseline + candidate และตรวจ schema/foundation/protected อีกครั้งก่อน terminal `ROLLBACK`. ไม่มี executor/commit flag/UPDATE/DELETE/DDL หรือ permission changes ในเครื่องมือนี้
- [Inside result](../../../data-staging/thai-league-2/2025-26/edition-208-event-rehearsal-inside-20261010.json) **14:46:52.959 Bangkok** ยืนยัน 6 tentative inserts และ checks ผ่านภายใน transaction; ผลนี้อย่างเดียวไม่ใช่หลักฐานว่า rollback หรือ commit สำเร็จ
- [Independent postflight](../../../data-staging/thai-league-2/2025-26/edition-208-event-rehearsal-postflight-20261010.json) **14:47:10.974 Bangkok** เป็นคำสั่ง read-only ใหม่แยกจากรอบซ้อม. Exact rows ของสองตารางเป้าหมายกลับมา events8/revisions8, ไม่มีสาม IDs ใหม่ค้าง, foundation 13 ตารางเหมือนเดิมและ fingerprints ของข้อมูลสำคัญอีก 19 ตารางตรงเดิม. รวม protected tables32 **ไม่ใช่ทุกตารางในฐานข้อมูล**; reports/links/audiences/schema ที่ตรวจไม่เปลี่ยน
- [Verified receipt](../../../data-staging/thai-league-2/2025-26/edition-208-event-rehearsal-receipt-20261010.json) สถานะ `VALIDATION_EVENT_REHEARSAL_ROLLED_BACK`, **committedRows=0 / canCommit=false** ผูก preflight/inside/postflight/plan/schema/crosswalk hashes และ byte SHA ของ SQL. ไม่มีการเขียนทับ foundation commit receipt หรือ crosswalk เก่า

**Replay/QC:** fresh collision reader รวม unpublished/drafts และ counts ทุก collection; malformed key/type/duplicate rows ต้องหยุด. ทุกหกแถวตรงกันจริงจึงเป็น `ALREADY_PRESENT`/0 inserts แต่ renderer ยังไม่รันซ้ำ; partial batch, orphan/draft/unpublished rows, changed identity/facts และ report/private links ต้อง reconcile ไม่เติมแถวที่ขาดเอง. Node tests ใช้ synthetic negatives แยกจาก actual DB evidence ข้างบน; loader ตรวจ frozen JSON/PDF bytes เดิม ไม่ได้ regenerate extraction หรืออ่านภาพ PDF ใหม่ในรอบนี้

Focused regression **126/126 ผ่าน** ในหกไฟล์ (ชุด rehearsal ใหม่ [27 tests](../../../tests/historical-event-rehearsal.test.mjs) + crosswalk30 + shared-event/foundation contracts69); รวมการ regenerate saved plan/receipt/SQL bytes จากหลักฐานจริงแบบ offline. Scoped ESLint ผ่าน, docs checker 0 errors/0 warnings. ไม่ใช่ full application suite, browser/PDF visual QC หรือหลักฐานความครบของข้อมูล; ไม่รัน app build เพราะไม่มี runtime/UI เปลี่ยน

**ข้อจำกัด ณ checkpoint รอบซ้อม:** หกแถวนี้ยังไม่ durable และไม่สร้าง season visibility, player history หรืออันดับใน UI; 132 selections ยังไม่ผูกคน. การซ้อมไม่เป็นการอนุมัติ commit หรือความครบทั้งฤดูกาล. **Follow-up:** เจ้าของอนุมัติและบันทึกจริงภายหลังตามหัวข้อถัดไป เก็บ receipt รอบซ้อมไว้เดิม ไม่เปลี่ยนศูนย์ committed rows ของรอบซ้อมให้เป็นหก

### T2 previous-season person evidence — 10 October 2026

**ผล:** 132 selections ในสามนัดที่มี shared events แล้ว เทียบกับ canonical inventory75คน ได้5 candidate selections; ตรวจเอกสารเฉพาะแถวที่เกี่ยวข้องแล้ว **4 corroborated candidates / 1 held spelling variant / 0 approved historical bindings / 0 DB writes**. ไม่ใช่ import ผลงานหรือยืนยันทะเบียนปีเก่าทั้งฤดูกาล

| Historical selection · 25 Apr 2026 | Canonical candidate | เอกสารปัจจุบันที่ตรวจ | ผลเฉพาะ evidence |
|---|---|---|---|
| 37039 Kasetsart home8 · THEERAPAT KAEWPHUNG · 26 Dec 2000 | PLY_000018 | Tero report6 home8 · 6 Sep 2026; EN/TH + published performance | Corroborated candidate |
| 37039 Kasetsart home89 · KARN JORATES · 9 Jan 1997 | PLY_000041 | Pattaya report35 home7 · 20 Sep 2026; EN + verified name/DOB + published performance | Corroborated candidate |
| 37038 Bangkok home2 · SUPRAVEE MIPRATHANG · 19 Jul 1996 | PLY_000046 | Pattaya report35 home39 · 20 Sep 2026; EN + verified name/DOB + published performance | Corroborated candidate |
| 37037 Nongbua home10 · KENTO NAGASAKI · 5 Jun 1990 | PLY_000035 | Phrae report35 away7 · 20 Sep 2026; EN + verified name/DOB + published performance | Corroborated candidate |
| 37039 Kasetsart home24 · PATCHARAPOL INTANEE · 12 Oct 1998 | PLY_000013 · Patcharapol Inthanee | Tero report6 home24 EN/TH มีชื่อและDOBตรงเอกสารย้อนหลัง แต่ยังไม่มี canonical alias/publication linkage ของคนนี้ในสองรายงานที่อ่าน | Held name variant |

ชื่อ/วันเกิดตรงเป็นหลักฐานประกอบกับ current published identity ไม่ใช่การอนุมัติข้ามฤดูกาลอัตโนมัติ. เบอร์และสโมสรต่างกันเก็บตามเอกสารแต่ละนัด ไม่มีการเดาวันย้ายทีม/registration interval. Raw `KENTO NAGASAKI A` มีตัวAเป็นสัญลักษณ์ **ASIA** แยกจากชื่อและcaptain; legendใช้SสำหรับASEAN. แก้คำอธิบายเดิมที่เขียนว่าASEANตาม [dated visual erratum](../../../data-staging/thai-league-2/2025-26/edition-208-collision-visual-review-20261010.json) โดยไม่เขียนทับfrozen evidence packetsหรือเปลี่ยนidentity links. Patcharapol ชื่อไทยในเอกสารปัจจุบันไม่ถูกสร้างเป็น canonical alias

**หลักฐานตรวจซ้ำ:**

- [Person observation](../../../data-staging/thai-league-2/2025-26/edition-208-person-observation-20261010.json): SELECT-only `2026-10-10T09:40:40.765753Z` (16:40 Bangkok), playersครบ75; observations/facts/source-identities/aliases/membership evidenceกรองเฉพาะ5candidateIDs. พบ5verified observations+6name/DOB factsสำหรับKarn/Supravee/Kento; ไม่พบsource-player IDs/aliases/membership evidenceของทั้งห้าในขอบเขตนี้ ไม่ใช่การยืนยันว่าไม่เคยสังกัดทีมใด. [SQLที่ใช้](../../../validation/pipe03-edition208-person-evidence-read.sql)
- [Existing publication observation](../../../data-staging/thai-league-2/2025-26/edition-208-person-publication-observation-20261010.json): SELECT-only `2026-10-10T09:43:42.836140Z` (16:43 Bangkok), current published revision1 ของreport6/35 มี4canonical performancesตรงdocument hash/ชื่อ/ฝั่ง/เบอร์จริง. นี่เป็นอีกtransaction ไม่เรียกว่าatomic snapshotร่วมกับperson observation. [SQLที่ใช้](../../../validation/pipe03-edition208-person-publication-read.sql)
- [Visual review](../../../data-staging/thai-league-2/2025-26/edition-208-person-visual-review-20261010.json): renderใหม่และดู6หน้า คือhistorical starting-list EN ของ37039/37038/37037 หน้า1 และcurrent report6 EN/TH +report35 EN หน้า1; ตรวจเฉพาะ5candidate rows ไม่อ้างว่าตรวจevent iconsทุกหน้าใหม่. SHAผูกJSON/PDFกับแถวและpage coverage
- [Generated evidence packet](../../../data-staging/thai-league-2/2025-26/edition-208-person-evidence-review-20261010.json) และ [ตัวตรวจแบบ offline](../../../scripts/review-historical-person-evidence.mjs): แสดงhistorical/current factsเคียงกัน, canonicalPlayerIdยังnull, membershipVerified=false, transferDate=null และcanonicalBindingsว่าง. Actual event receiptใช้ยืนยันแมตช์สามรายการ ไม่ให้สิทธิ์ผูกคน

**Verification:** ตัวตรวจบังคับชุดinventoryครบตามreview, ชื่อ/DOB/current publicationและreport hash, historical event/ordered clubs/date/score, document row/page/bytes, เวลาที่อ่านฐานและvisual coverage; ไม่รับmetadataที่เขียนทับแถวเอกสาร. ทดสอบด้วย `node --test tests/historical-person-evidence.test.mjs tests/extraction-identity-review.test.mjs tests/historical-event-crosswalk.test.mjs tests/historical-event-commit.test.mjs`; รันpreviewซ้ำด้วย `node scripts/review-historical-person-evidence.mjs --summary`. เป็นoffline evidence work ไม่มีruntime/schema/auth/permission/deploy change จึงไม่รันapplication buildหรืออ้างbrowserQCใหม่

ผลรอบนี้ **91/91 tests ผ่าน** (person evidence22 + extraction19 + crosswalk30 + event commit20), scoped ESLintผ่าน, generated packetตรงผลregenerateทุกfield. Independent reviewพบและแก้กรณีinventoryถูกตัด/เวลาเป็นไปไม่ได้/visual coverageหาย รวมถึงcrosswalk date-scoreและmetadata override; ไม่เปลี่ยนข้อสรุปเป็นidentity approval. Docs checker165MD/13active/1,129links ผ่าน0errors/0warnings (237externalไม่ตรวจonline)

ขอบเขตทั้งประเทศสองฤดูกาลยังไม่ครบ; 127 selectionsที่ยังไม่มีcandidateไม่ได้หมายถึง127คนใหม่ รายงานสามนัดยังไม่พร้อมนำเข้า/เปิดUIเพราะidentity coverageไม่ครบ. คิวเดียวอยู่ใน [Roadmap](../../PROJECT_PM_ROADMAP.md)

### T2 previous-season scoped selection review — 10 October 2026

**ผลรอบ offline นี้:** 132 selections → **4 reviewed local links + 128 unresolved selections**; มี draft performances4แถว แต่ **0 persisted bindings / 0 DB writes / 0 publishable reports**. เป็นการตรวจทางวิศวกรรมเฉพาะสี่แถวจากperson evidenceด้านบน ไม่ใช่เจ้าของอนุมัติwrite scopeใหม่ ไม่สร้างplayer/alias/membership/transferหรือเปิดaudience/ข้อมูลบนUI

| แมตช์ · ผู้เล่น | Source club / shirt | ผลจำลองเฉพาะนัด |
|---|---|---|
| 37039 · Theerapat Kaewphung → PLY_000018 | Kasetsart / 8 | Starter, appeared, goals0 |
| 37039 · Karn Jorates → PLY_000041 | Kasetsart / 89 | Starter, appeared, goals1 |
| 37038 · Supravee Miprathang → PLY_000046 | Bangkok / 2 | Unused substitute, ไม่เพิ่มappearance, goals0 |
| 37037 · Kento Nagasaki → PLY_000035 | Nongbua / 10 | Starter, appeared, goals0 |

Minutes/assistsยังnull; ไม่สร้างยอดใบเหลือง/ใบแดงหรือseason rankingจากsubsetนี้. ใช้event IDsที่commitแล้วแต่ไม่สร้างprivate fixtures. `localProjectionRevision:1` เป็นrevisionในตัวจำลองเท่านั้น ส่วน `reportDatabaseRevision:null` หมายถึงยังไม่ตรวจ ไม่ใช่อ้างว่าDBไม่มีรายงาน. Countsรายนัดคือ37039:45/2/43,37038:43/1/42,37037:44/1/43 (selections/reviewed/unresolved)

**ตรวจซ้ำได้:** [Exact review manifest](../../../data-staging/thai-league-2/2025-26/edition-208-selection-identity-review-20261010.json) ผูก7input fingerprints,4evidence-row/canonical-record hashes,sourceReference/side/shirt/date/club/eventตรงแถว; เวลาตรวจ `2026-10-10T10:05:22.486Z` (17:05 Bangkok). [ตัวเตรียม](../../../scripts/prepare-historical-selection-review.mjs) reuse `reviewSelectionEvidence` และ `projectPostMatch`, ตรวจว่าผลสุดท้ายตรงexact4references ไม่ปล่อยdecisionแบบseason/club/nameไปจับselectionอื่น. Loaderตรวจbytesของhistorical PDFทั้ง6ฉบับรวมmatch reportsที่ใช้คำนวณgoals/substitutions, sourceJSONและperson evidenceเดิม; ไม่มีการrenderภาพใหม่หรืออ่านฐานใหม่. [Saved preview](../../../data-staging/thai-league-2/2025-26/edition-208-selection-review-preview-20261010.json) แยกreviewedBindings/draftPerformancesจากcanonicalDB bindingsชัดเจน

**คิวที่เหลือ:** [Queue artifact](../../../data-staging/thai-league-2/2025-26/edition-208-unresolved-selection-queue-20261010.json) จาก [ตัวจัดกลุ่ม](../../../scripts/preview-historical-unresolved-selections.mjs) เก็บทุกselection/hash/page/table/rowไว้ครบ; keyคือexact edition+providerClub+sourceName+DOB ไม่normalizeชื่อหรือmergeคน. สี่corroboratedrowsยังอยู่ในseparateReviewของqueueตามสถานะevidenceเดิม; scopedreviewของสี่แถวอยู่คนละartifact ไม่เขียนทับประวัติ

| Source club | รอตรวจ selections | ไม่มี exact inventory candidate | Held candidate |
|---|---:|---:|---:|
| Bangkok | 22 | 22 | 0 |
| Trat | 20 | 20 | 0 |
| Nongbua | 22 | 22 | 0 |
| Kasetsart | 20 | 19 | 1 |
| Chiangmai | 23 | 23 | 0 |
| Rasisalai | 21 | 21 | 0 |
| **รวม** | **128** | **127** | **1** |

พบ3DOB collision sets/6observations แยกไว้: JAKKRAWUT/JAKKRIT SONGMA (1996-01-13), YANNASIT/YANNARIT SUKCHAROEN (1998-01-20), NATCHANON/NATTAPON YONGSAKOOL (2001-02-14). วันเกิดตรงกันไม่ใช่หลักฐานว่าคนเดียวกัน และ128source groupsไม่เท่ากับ128คนใหม่. Patcharapolยังheldเช่นเดิม

ทำซ้ำแบบofflineด้วย `node scripts/prepare-historical-selection-review.mjs --summary` และ `node scripts/preview-historical-unresolved-selections.mjs --summary`. Testsอยู่ [selection review](../../../tests/historical-selection-review.test.mjs) และ [unresolved queue](../../../tests/historical-unresolved-selections.test.mjs); ไม่มีruntime/schema/auth/permissionเปลี่ยน จึงไม่รันapplication buildหรืออ้างbrowserQCรอบใหม่. คิวถัดไปยึด [Roadmap](../../PROJECT_PM_ROADMAP.md) ไม่replayfoundation/event commitsหรือถือว่าdatedobservationsเป็นfreshpreflight

**QC:** focused regression **154/154 ผ่าน** (selection review20 + unresolved queue17 + person evidence22 + extraction19 + event crosswalk30 + event commit20 + selection evidence18 + post-match revisions8). ครอบคลุมexact four refs/held variant, unused bench,source drift,วันที่ผิด,การแก้candidateพร้อมre-hash,hashของPDFทั้ง6ฉบับ และsaved preview/queueเท่ากับผลregenerateทุกfield. Scoped ESLintและdocs checkerผ่าน; docs165MD/13active/1,137links,0errors/0warnings (237externalไม่ตรวจonline). ไม่ใช่full application suiteหรือการรับรองว่าข้อมูลครบทั้งฤดูกาล

### T2 cross-season candidate batch — 10 October 2026

**ผลตรวจแบบหลายทีม:** ใช้คิว128 historical selections เทียบเอกสารปัจจุบันที่เก็บไว้35รายงานและทะเบียน18ทีม/666observations. Strict DOB extractor อ่านผ่าน30รายงาน/1,307selections อีก5รายงาน/218selectionsพักไว้ทั้งรายงาน ได้ **52 candidate selections จาก158 current observations / 76ไม่พบname+DOBคู่เทียบในsubsetที่อ่านได้**. ทั้ง52ตรงชื่อแบบliteralด้วย ไม่ต้องซ่อมการสะกด; แบ่งเป็น51canonical-unknown + Patcharapol held1. ยังไม่ใช่52approved identitiesหรือ52ผู้เล่นที่เพิ่มบนเว็บ และไม่ได้ลด128unresolved canonical bindings

| Historical club | คิวเดิม | Name+DOB candidates | ไม่พบคู่ในextracted subset |
|---|---:|---:|---:|
| Bangkok | 22 | 2 | 20 |
| Trat | 20 | 8 | 12 |
| Nongbua | 22 | 13 | 9 |
| Kasetsart | 20 | 9 | 11 |
| Chiangmai | 23 | 17 | 6 |
| Rasisalai | 21 | 3 | 18 |
| **รวม** | **128** | **52** | **76** |

- [Consolidated extraction observation](../../../data-staging/thai-league-2/2025-26/edition-208-current-season-dob-extraction-20261010.json) เก็บreport/PDF paths+hashes,ชื่อทีม/วันที่/source reference,ทุกแถวที่อ่านผ่าน และ5errorsชัดเจน. ใช้ [DOB extractorเดิม](../../../scripts/extract-next-selection-dobs.py) ทีละfolder ไม่ข้ามassertionหรือเก็บpartial DOBจากรายงานที่failed; ไม่มีsource fetchหรือPDFvisual approvalของ52candidatesในขั้นนี้
- [Comparison script](../../../scripts/preview-historical-cross-season-candidates.mjs) และ [saved preview](../../../data-staging/thai-league-2/2025-26/edition-208-cross-season-candidates-preview-20261010.json) เก็บทั้ง128แถวและหลักฐานคู่เทียบ ไม่สร้างperson IDs/alias/transfer/membership. Name normalizationจำกัดNFC/case/whitespace ไม่ถอดเสียงหรือซ่อมการสะกด; รันซ้ำด้วย `node scripts/preview-historical-cross-season-candidates.mjs --summary`
- ห้ารายงานที่ไม่ผ่านคือ `match-36`, `round1-card-27`, `round2-card-23`, `round3-card-15`, `round4-card-4`. Errorคือจับแถวชื่อ/เบอร์ในPDFไม่สำเร็จ ไม่ใช่ข้อสรุปว่าแหล่งข้อมูลไม่มีนักเตะ; 23historicalselectionsมีname-only leadsในรายงานกลุ่มนี้ แต่ไม่ให้น้ำหนักเท่าname+DOB. ทั้ง23อยู่ใน52candidatesที่มีหลักฐานจากรายงานอื่นแล้ว จึงยังไม่เพิ่มคู่เทียบให้76ที่เหลือ
- ทะเบียน666แถวที่เก็บไว้ไม่มีDOBหรือprovider-player IDs. พบname-only roster matches6รายการ รวมPatcharapol; แยกจาก52name+DOBcandidates และไม่นับซ้ำเป็นcanonical evidenceเพิ่ม

**ตรวจภาพเฉพาะจุด:** [Collision visual review](../../../data-staging/thai-league-2/2025-26/edition-208-collision-visual-review-20261010.json) บันทึกการดูstarting-list37037/37038หน้า1ที่renderใหม่: Nongbua#16/#17เป็นสองแถวสำรองคนละตำแหน่ง, Bangkok#45เป็นGKตัวจริง/#28เป็นDFสำรอง, Rasisalai#8/#77เป็นสองแถวตัวจริง. ทั้งสามคู่เป็นคนละsource selectionแม้DOBตรงกัน ไม่ยืนยันวันเกิดจริง/ความเป็นญาติหรือสร้างcanonical identity. หกแถวยังอยู่ในคิว128; frozen queueเก็บcollision observationsเดิม ส่วนdatedreviewนี้เพิ่มผลตรวจแยกจากqueue

ตรวจlegend37037พบคำอธิบายเดิมผิด: **A=ASIA, S=ASEAN**. แก้proseในเอกสารนี้และเก็บerratumอ้างถึงfrozen person evidenceสองไฟล์; ไม่เขียนทับไฟล์ที่มีhashผูกอยู่และไม่เปลี่ยนชื่อKentoหรือสี่local linksเดิม

**ทะเบียนย้อนหลังตรวจสดหนึ่งทีม:** [Bangkok spotcheck](../../../data-staging/thai-league-2/2025-26/edition-208-bangkok-roster-spotcheck-20261010.json) เปิด [หน้าไทยลีก](https://thaileague.co.th/club-details/224?club=27&tournamentTeam=6436&tournament=208) แล้วเลือก2025/2026ผ่านUIจริง พบ5แถว/ไม่พบpaginationหรือลิงก์player-profileในตารางที่ตรวจ เทียบกับ23selectionsในstarting listนัดสุดท้าย. URLที่ใส่edition208ตอนเปิดยังแสดงselector2026/2027ก่อนเปลี่ยน จึงไม่ใช้queryเพียงอย่างเดียวรับรองseason. ไม่ลบรายชื่อที่ไม่พบ ไม่รับรองทะเบียนครบ และไม่importseason statsที่แสดงบนหน้า

รอบนี้ไม่มีDB read/write, schema/auth/audience/runtime/deploy change; web researchและbrowserดูแหล่งทางการเท่านั้น ไม่ใช่QCหน้าแอป. PatcharapolมีEN/THข้ามรายงานอยู่แล้ว แต่ยังขาดหลักฐานเชื่อมcanonical `Inthanee` กับreported `INTANEE` จึงไม่ทำaliasเอง. ลำดับต่อไปอยู่ [Roadmap](../../PROJECT_PM_ROADMAP.md)

**QC:** focused regression **93/93 ผ่าน** (cross-season candidates11 + collision evidence4 + selection review20 + unresolved queue17 + person evidence22 + extraction19). Saved previewตรงกับผลregenerateทุกfield, inputsไม่ถูกแก้, source files91pathsไม่ซ้ำ, wrong-season/name/DOB/row/contextและfailed partial extractionถูกปฏิเสธ. Independent read-only reviewไม่พบmaterial issue; scoped ESLintและdocs checkerผ่าน (165MD/13active/1,146links, 0errors/0warnings; 238externalไม่ตรวจonline). ไม่ใช่full application suiteหรือการรับรองว่า52ตัวตนผ่านvisual review/พร้อมpublish

### T2 cross-season visual review — 11 October 2026

**ตรวจภาพครบ52คู่เทียบ / ยังไม่อนุมัติcanonical identity.** [Preparation checklist](../../../data-staging/thai-league-2/2025-26/edition-208-cross-season-visual-checklist-20261011.json) เลือกcurrent pages10หน้าครอบคลุม52รายการและอีก1หน้าสำหรับheaderของcontinuation โดยใช้ [ตัวเตรียมรายการ](../../../scripts/prepare-cross-season-visual-checklist.mjs); พบcurrent table/row locatorครบ52 แต่ตัวchecklistเองยัง `NOT_REVIEWED`. ชุดหน้าเป็นgreedy cover ไม่อ้างว่าน้อยที่สุด และเลือกเพียงหนึ่งcurrent observationต่อhistorical selection

[Manual visual record](../../../data-staging/thai-league-2/2025-26/edition-208-cross-season-visual-review-20261011.json) เวลา **00:29:28 Bangkok, 11 ต.ค.** ผูกhash checklist/previewและ13PDFs: historical37037/37038/37039ครบ6หน้า + current10PDFs/11หน้า รวม17full-page rendersที่130DPI. ผู้ตรวจดูชื่อเต็ม/DOB/เบอร์/ฝั่งทีม/club/headerของ52historical rowsเทียบ52selected current rows ครบและไม่พบข้อแตกต่างของชื่อ/DOB. อีก106current matching observationsในpreview158ไม่ถือว่าผ่านvisual reviewรอบนี้; สถิติ/ตำแหน่ง/captain/การลงสนามบนหน้าPDFไม่ได้ถูกนำเข้า

- รายชื่อสำรองหน้าสองและcaseเดิมของ `Teeradon Poonsawat` / `chonnaphat wongkham` คงเดิม; markersแยกจากชื่อคน ไม่ใช้เป็นalias
- เบอร์เสื้อหรือทีมต่างฤดูกาลไม่ได้ให้transfer dateหรือmembership interval. JAKKRAWUT/JAKKRITยังเป็นคนละselectionแม้DOBตรงกัน และไม่รับรองวันเกิดจริงจากการอ่านเอกสารซ้ำ
- **51รายการ** พร้อมสำหรับขั้นfresh canonical inventory/person decision ไม่ใช่51approved/new persons. **Patcharapol1** ยืนยันเฉพาะsource `INTANEE` ข้ามฤดูกาล; canonical `Inthanee` ยังheld ไม่สร้างaliasเอง
- คิวcanonicalยัง128unresolved และ76รายการยังไม่พบname+DOBคู่เทียบในextracted subsetเดิม. สี่local linksก่อนหน้าคงเดิม; ไม่มีDB read/write, allocation, publication, runtimeหรือaudience change และไม่แก้frozen preview/checklist/queueเพื่อทำให้ดูเหมือนอนุมัติแล้ว

**แก้การอ่านห้ารายงานครบแบบadditive:** [Failure visual review](../../../data-staging/thai-league-2/2025-26/edition-208-current-extraction-failure-review-20261011.json) ตรวจ6แถวที่ติดขัดจาก5starting-list pagesและmatch36 match-reportหน้า1. พบหนึ่งretained transcription (`SURACHET` แต่สองPDFพิมพ์ `SURACHETT`), หนึ่งcase-only (`Sirawut Kengnok`/`SIRAWUT KENGNOK`), และสี่แถวSatun#36ที่ชื่อไทยตรงกันแต่pypdfอ่านเป็น `36ชาติเวท...` ไม่มีช่องว่างที่regexเดิมบังคับ. ชื่อไทยในJSONไม่ได้เสียหาย; ไม่พบofficial-source conflictในหกแถวที่ตรวจนี้ ไม่เหมารวมถึงทุกแถวในรายงาน

[Bounded supplement extractor](../../../scripts/extract-reviewed-selection-dob-supplement.py) ผูกreview/report/PDF hashesและอนุญาตแค่หกexact row conditions ไม่แก้ตัวอ่านเดิม/ชื่อในreport/aliasทั่วระบบ. ได้ [supplement218แถว](../../../data-staging/thai-league-2/2025-26/edition-208-current-season-dob-supplement-20261011.json): 212original strict-pattern rows + 6reviewed rows; **ไม่ใช่218visual approvals**. Original failed snapshotยังเก็บ5failuresตามจริงของรอบก่อน; สองชุดอ่านรวมกันครบ35archived reports / 1,525selections โดยไม่มีซ้ำ/ตกหล่น ไม่ใช่ครบทุกนัดทั้งฤดูกาล

เทียบชื่อจากPDFและDOBของsupplementกับ128historical selections ได้23matching observationsใน23รายการที่อยู่ใน52candidateเดิมแล้ว เพิ่มcandidateใหม่ **0**. กลุ่มไม่พบคู่จึงยัง76; ไม่เพิ่มcanonical links/appearancesหรือข้อมูลบนเว็บ. รายงานตรวจเพิ่มใช้แหล่งที่เก็บไว้ ไม่ใช่fresh network/recheckข้อมูลล่าสุด

**QC:** focused Node regression **108/108 ผ่าน** (cross-season candidates11 + checklist6 + visual record5 + supplement integration4 + collision4 + selection20 + unresolved17 + person22 + extraction19) และ [Python supplement tests](../../../validation/eng005/python/test_reviewed_dob_supplement.py) **6/6 ผ่าน**. Saved supplementเท่ากับregenerateทุกfield; ตรวจ hashes, exact row conditions, report drift, missing/duplicate/DOB drift,1525unique referencesและcandidate delta0. Independent read-only reviewของ52คู่/17หน้าไม่พบmaterial issue. Scoped ESLintและdocs checkerผ่าน:165MD/13active/1,153links,0errors/0warnings (238externalไม่ได้ตรวจonline). Automated checksยืนยันความสอดคล้องของrecord ไม่ใช่ตัวแทนการดูภาพ/full app QC/การอนุมัตินำเข้า

### T2 cross-season person proposal — 11 October 2026

**ขั้นperson proposalแบบoffline ไม่ใช่ผลนำเข้าหรือข้อมูลใหม่บนเว็บ.** ตรวจmetadataสดยืนยันproject `fkfzuvuiqlvioamcnyqe` / `project-gm-validation` แล้วใช้ [SELECT-only inventory query](../../../validation/pipe03-cross-season-person-inventory-read.sql) ในrepeatable-read/read-only transactionที่จำกัด10วินาทีและจบด้วยROLLBACK. [Snapshot](../../../data-staging/thai-league-2/2025-26/edition-208-cross-season-canonical-inventory-20261011.json) เวลา **11ต.ค.01:02:34 Bangkok** มี75people,17aliases,82observations,0source identities,0alias evidence; เป็นครบห้าตารางอ้างอิงตัวตนที่query ไม่ใช่inventoryของsource policies/membership/publicationและไม่แตะauth. ใช้แนวทางSupabase/Postgresแยกการอ่านสั้นๆออกจากงานประมวลผลoffline

[Proposal CLI](../../../scripts/propose-historical-cross-season-people.mjs) รับ52source pairsที่ตรวจภาพแล้ว เทียบกับชื่อ/full name/DOB,aliases,observed namesและalias evidenceจากทะเบียนสด พร้อมตรวจname/DOBชนกับ **คิวเต็ม128**. [Saved proposal](../../../data-staging/thai-league-2/2025-26/edition-208-cross-season-person-proposal-20261011.json) เก็บprovisional keysและexact source references/hashes ไม่จองหรือออกcanonical IDs:

- **48รายการ:** ไม่พบexact inventory/global-queue hit; เป็นข้อเสนอคนใหม่ ไม่ใช่หลักฐานว่าไม่มีชื่อสะกดอื่นในโลกหรือรับรองcanonical identityแล้ว
- **2รายการSongma:** JAKKRAWUT/JAKKRIT มีDOBเดียวกัน แต่37037p1แสดง#16/#17คนละแถวสำรอง และ37385p1แสดงทั้งสองชื่อเป็นตัวจริง. Main reviewerดูfull pagesแล้วและให้เก็บเป็นสองprovisional peopleโดยยังคงcollisionflag ไม่mergeจากDOBหรืออ้างความเป็นญาติ. นี่คือmanual source-person classificationสำหรับข้อเสนอเท่านั้น
- **2รายการheld:** Patcharapolตรงcanonical `PLY_000013` เฉพาะDOBแต่ยังขาดspelling bridge. YannaritชนDOBกับYannasit#45ในคิวBangkokนัดเดียวกัน ซึ่งอยู่นอก52source pairs; ยังไม่ให้manual person dispositionในข้อเสนอนี้ แม้recordก่อนหน้าแยกสองsource selectionsไว้แล้ว. การตรวจเพียง52จะมองข้ามcollisionนี้ จึงเพิ่มregressionข้ามชุดย่อย
- รวม **50provisional people /100proposed observation stubs /100name+DOB fact stubs**. ทุกคนยังcanonical ID=null/identityApproved=false; memberships,source-player identities,aliases,performancesและpublication proposalsเป็นว่าง. nationality/height/foot/transfer datesไม่ถูกเติมเอง และยังต้องresolve source records/policiesกับฐานข้อมูลก่อนเสนอwrite batch. CLIรันซ้ำด้วย `node scripts/propose-historical-cross-season-people.mjs --summary` ได้ข้อเสนอจากdated snapshot ไม่ใช่การอ่านฐานสดใหม่ทุกครั้ง

**หลักฐานเพิ่มนอก52:** เปรียบเทียบอีก7retained historical reports/311selections พบคู่ชื่อ+DOBใหม่7รายการNongbua จาก37037homeวันที่25เม.ย.กับ37385awayวันที่23พ.ค. เก็บ [different-match visual review](../../../data-staging/thai-league-2/2025-26/edition-208-different-match-visual-review-20261011.json) หลังmain reviewerตรวจ2PDFs/3full pagesที่130DPI: Alex Mermoz #13, Jardel #99, Pakorn #69, Pantakan #3, Phanthakan #41, Suchin #83 และThanawut #14; ชื่อเต็ม/DOB/เสื้อ/ฝั่ง/สโมสร/headerตรงกัน. เป็นสองนัดจากpublisherเดียว ไม่ใช่independent publishersหรือcanonical verification. ทั้ง7ยังอยู่นอกข้อเสนอ50และรอinventory/global-queue screen; 37385ยังมีunresolved event/shootoutเดิม ไม่อนุมัติทั้งรายงาน

52cross-season +7different-match = **59reviewed source-pair selections**, อีก69ในคิว128ยังไม่มีคู่เทียบที่ตรวจแบบนี้จากarchiveที่ใช้. ไม่เขียนทับfrozen52review/128queue ไม่สร้างDB bindings และไม่เปลี่ยน4local linksเดิม. ไม่มีsource fetchใหม่, schema/auth/audience/UI/runtime/deploy change. การอ่านSupabaseมีเฉพาะinventory; proposalและPDFreviewเป็นofflineทั้งหมด. ลำดับถัดไปอยู่ [Roadmap](../../PROJECT_PM_ROADMAP.md)

**QC:** [proposal tests](../../../tests/historical-cross-season-person-proposal.test.mjs)11 + [different-match/inventory tests](../../../tests/historical-different-match-review.test.mjs)4 รวมกับfocused regressionเดิม108 เป็น **123/123 ผ่าน**. ครอบคลุมfull128collision, third-person shared DOBที่ต้องปิดmanual exception, canonical/alias/observed-name hits, source-byte/path drift, exact saved-artifact regenerationและno-write boundaries. Independent read-only auditคำนวณ52เทียบ128ซ้ำตรงกันทั้งหมด ตรวจ102source hashesตรงbytesและไม่พบmaterial issue. Scoped ESLintผ่าน; docs checker165MD/13active/1,161links,0errors/0warnings (238externalไม่ได้ตรวจonline). ไม่รันapplication build/browser QCเพราะไม่มีruntime/UIเปลี่ยน และผลtestsไม่ใช่การรับรองข้อมูลครบฤดูกาลหรืออนุมัติwrite batch

**Follow-up: รวม57person proposals — 11ต.ค.** [Combined CLI](../../../scripts/propose-historical-person-batch.mjs) ใช้screeningเดิมเทียบ7different-match rowsกับretained inventoryและ128queueทั้งหมด ไม่พบexact core/alias/observed-name/alias-evidence/global-queue hits. [Combined artifact](../../../data-staging/thai-league-2/2025-26/edition-208-person-batch-proposal-20261011.json) รวม50เดิมโดยไม่แก้เนื้อหา+7ใหม่ = **57provisional people /114observation stubs /114name-DOB fact stubs**, held2เดิม และpending69; ทั้งสามกลุ่มรวม128referencesพอดีไม่มีซ้ำ/ตกหล่น. เพิ่ม7รายโดยระบุหลักฐานเป็นสองนัดใน2025/26 ไม่ปลอมเป็นcurrent-season/rosterและไม่สร้างmembership. File hashes106รายการตรงกับinputs; frozen50proposal/visual reviews/queueคงเดิม

รอบรวมนี้ **ไม่มีDB read/write หรือPDF visual reviewใหม่** ใช้recordที่ตรวจแล้วและsnapshot01:02:34 Bangkokอย่างชัดเจน; ไม่อ้างความสดใหม่หรือเปลี่ยนผลของ37385ทั้งรายงาน. [Combined tests](../../../tests/historical-person-batch.test.mjs)ครอบคลุมcollisionนอกทั้ง59rows,ทุกช่องทางชื่อในinventory,wrong-side/name/DOB/page-row,duplicated source selection,approval/scope drift,prior proposal drift,hash bindingและdeterministic output. คิวถัดไปคือsource-record/policy resolutionและexplicit write proposalตามRoadmap ไม่ใช่ทำscreen7เดิมซ้ำ

**QCรอบรวม:** testsใหม่9/9 และfocused regressionรวม **132/132 ผ่าน**; scoped ESLintผ่านแบบ0warnings. Saved57proposalตรงกับregenerateและ106source hashesตรงbytes. Docs checker165MD/13active/1,165links ผ่าน0errors/0warnings (238externalไม่ได้ตรวจonline). ไม่มีruntime/UIเปลี่ยนจึงไม่อ้างapplication build/browser acceptanceรอบใหม่; ข้อเสนอไม่ใช่ผลนำเข้าและยังไม่ปิดDEMO-2

### T2 concrete person write proposal — 11 October 2026

**ขอบเขต: เตรียมข้อมูล offline เพื่ออนุมัติ ไม่ใช่ import หรือ publication.** อ่าน metadata ยืนยัน validation project `fkfzuvuiqlvioamcnyqe` / `project-gm-validation` เป็น ACTIVE_HEALTHY แล้วรัน [inventory query](../../../validation/pipe03-historical-person-write-inventory-read.sql) แบบ repeatable-read/read-only, timeout10วินาที, จบด้วยROLLBACK. [Snapshotใหม่](../../../data-staging/thai-league-2/2025-26/edition-208-person-write-inventory-20261011.json) เวลา **11ต.ค.03:12:56 Bangkok** ครบ8ตารางที่ใช้ตรวจ: people75, aliases17, observations82, sourceIdentities0, aliasEvidence0, sources24, policies2, facts90. ไม่อ่านauth ไม่เขียนข้อมูล และไม่เขียนทับsnapshot01:02:34เดิม; ไม่ใช่full-schema/publication inventory

[ตัวสร้างข้อเสนอ](../../../scripts/propose-historical-person-write.mjs) regenerate combined57เดิม ตรวจhashesและscreenใหม่กับทะเบียนล่าสุด+คิวเต็ม128. ไม่พบexisting exact name/DOB/alias/observed-name hitsเพิ่ม; Songmaยังใช้explicit offline distinct-person dispositionเดิม ไม่ถือว่าsharedDOBพิสูจน์identity. [Concrete proposal](../../../data-staging/thai-league-2/2025-26/edition-208-person-write-proposal-20261011.json) มี110input hashesและข้อเสนอแยกคนพร้อมreview reference/ตำแหน่งแถวในPDF:

| ตาราง | Proposed inserts | ขอบเขต |
|---|---:|---|
| Players | 57 | เสนอรหัส `PLY_000076`–`PLY_000132`; ยังไม่จอง/allocate, เก็บเฉพาะชื่อและDOBที่มีหลักฐาน; ช่องอื่นnull |
| Player observations | 114 | คนละสองเอกสาร, source_player_id=null; ไม่แปลงshirt numberเป็นprovider player ID |
| Player fact evidence | 114 | officialName+dobจากhistorical observation; ไม่เติมnationality/height/footเอง |
| Source records | 13 | 4historical+9current English Starting Lists; ไม่ชน24sourcesเดิมและไม่reuseแบบเดา |
| Source identity policies | 13 | namespaceแยกedition/match; proposed OfficialApprovedมีผลได้เฉพาะเมื่อเจ้าของอนุมัติvalidation use ไม่ใช่license |
| **รวม** | **311** | **0 updates / 0 deletes / 0 DB writes ในรอบนี้** |

**รายละเอียดlineageที่ต้องเห็นก่อนอนุมัติ:** 4historical sourcesใช้recorded archive-write timestampsจริง; 9current sourcesมีแค่`observedOn=2026-09-26`. ข้อเสนอเก็บในคอลัมน์timestampเป็น`2026-09-26T00:00:00Z`ตามday-precision storage conventionที่ระบุในmetadataและpolicy referenceชัดเจน — **ไม่อ้างว่าเที่ยงคืนคือเวลาดาวน์โหลดจริง**. Current match29ไม่มีdirect PDF URLในarchiveเดิม จึงคง`directDocumentUrl=null`และใช้recorded official entry URLเป็นsource_url; ตัวเอกสารระบุด้วยlocal path+SHA256+row ไม่สร้างURLขึ้นเอง. อีก12เอกสารมีrecorded direct URLs แต่ยังไม่ได้ตรวจว่ายังเปิดได้วันนี้ และtemporary URLอาจหมดอายุ. ไม่มีsource fetch/PDF visual reviewใหม่ในรอบนี้

สถานะ`Verified`ในproposed observation/fact rowsและ`OfficialApproved`ในpolicyเป็น **ค่าที่เสนอหลังอนุมัติเท่านั้น**; top-level `canImport=false`, `identityApproved=false`, decisionsทุกคน`approved=false`. Review basis `IndependentEvidence`ใช้สองmatch documentsจากpublisherเดียว ไม่อ้างindependent publishers. `observed_at`ใช้เวลาตรวจภาพที่บันทึกไว้ ไม่ใช่match kickoff; `last_updated_at`ใช้proposal inventory timestamp ไม่ใช่provider publication time. Held2/Patcharapol–Yannaritและpending69ไม่ถูกรวม ไม่มีmembership/alias/source-ID/performance/selection binding/report/audience/runtime changes; historical event-selection bindingsในDBยัง0ตามbaselineเดิม

**Offline safety tests:** exact proposalเป็น311inserts; ทั้งbatchตรงเดิมเป็น311no-ops; บางแถวมีแล้ว/conflicting rows/baselineเปลี่ยนแม้แถวอื่นต้องหยุด ไม่upsertหรือซ่อมข้อมูลโดยเดา. เทียบUTC timestamp formattingโดยไม่ทิ้งnonzero microseconds. [Tests](../../../tests/historical-person-write.test.mjs)ยังครอบคลุมfresh collisionsทุกช่องทาง, source ID/URL/namespaceชน, metadatawrongmatch/hash/date, explicitlegacyURLreason, foreign keysทุกobservation/fact, queryread-onlyและsavedartifact regeneration. เป็นsimulationในmemory ไม่ใช่SQL rehearsalหรือconstraint validationบนDB

**คิวต่อ:** ขออนุมัติperson/source decisionsและrollback-only rehearsalของ311แถวบนvalidation โดยคงข้อจำกัดlineageข้างต้นไว้. ก่อนซ้อมต้องอ่านinventory/schemaสด สร้างwrite SQLที่guardbaselineภายในtransactionและตรวจconstraints/exact delta; ก่อนcommitต้องมีauthorizationและfresh preflightแยก. ไม่มีproduction/auth/schema/audience approvalแฝง และไม่เปิด2025/26ในเว็บเพียงเพราะเตรียมคนชุดนี้ได้

**QCรอบข้อเสนอ:** testsใหม่14/14 และfocused regressionรวม **146/146 ผ่าน**; scoped ESLint0warnings. Saved proposalตรงกับregenerateและ110input hashesตรงbytes; whitespace/conflict-marker checkของ5ไฟล์ใหม่ผ่าน. Docs checker165MD/13active/1,171links,0errors/0warnings (238externalไม่ได้ตรวจonline). ไม่มีruntime/UIเปลี่ยนจึงไม่รันapp build/browser QC และไม่อ้างว่าSQL constraints/ข้อมูลครบฤดูกาล/production readinessผ่านจากผลofflineเหล่านี้

### T2 person rehearsal rolled back — 11 October 2026

**ซ้อมบน validation จริงสำเร็จและย้อนคืนแล้ว — ไม่ใช่บันทึกถาวร.** เจ้าของตอบ “อนุมัติ ครับผม” ต่อคำขอซ้อม311แถวแบบrollback-only; [approval record](../../../data-staging/thai-league-2/2025-26/edition-208-person-rehearsal-approval-20261011.json) ตรึงproposal SHA256และขอบเขต5ตาราง ไม่รวมcommit/publication/schema/auth. เวลาในrecordเป็นเวลาที่agentบันทึก ไม่ใช่timestampข้อความเจ้าของ. Frozen person proposal/57decisions/ข้อจำกัดวันที่ระดับวันและmatch29 missing direct URLยังอยู่เดิม ไม่แก้ไฟล์เก่าให้เหมือนอนุมัติcommitแล้ว

อ่านmetadataสดยืนยัน `project-gm-validation` / `fkfzuvuiqlvioamcnyqe` ACTIVE_HEALTHY, Postgres17.6.1.166. [SELECT-only observation SQL](../../../validation/pipe03-edition208-person-rehearsal-observation.sql) เก็บ8inventory tablesเต็ม+64ตารางอื่นเป็นcount/MD5 (รวม72application tables), schema/ACL/RLS/policies/constraints/indexes/trigger functionsของ5write targets. ไม่อ่านauth schemaหรือแสดงเนื้อหาprivate rowsจาก64ตาราง. [Schema preflight03:30](../../../data-staging/thai-league-2/2025-26/edition-208-person-rehearsal-preflight-20261011.json) และ [main schema review](../../../data-staging/thai-league-2/2025-26/edition-208-person-rehearsal-schema-review-20261011.json) ยืนยัน35columnsไม่มีsequence/default/generated expression,13plain btree indexes,ไม่มีrewrite rules และ2user triggersใช้validation SELECT/exception/date-castเท่านั้น ไม่มีexternal write hook. ไม่ปิดtrigger/RLSหรือเปลี่ยนสิทธิ์

[ตัวสร้างและverifier](../../../scripts/rehearse-historical-people.mjs) รับเฉพาะfrozen approved311rowsและschemaที่ตรวจแล้ว. [Run preflight03:34:56.320 Bangkok](../../../data-staging/thai-league-2/2025-26/edition-208-person-rehearsal-run-preflight-20261011.json) ยืนยันbaselineตรงข้อเสนอแล้วจึงรัน [SQLซ้อมจริง](../../../validation/pipe03-edition208-person-rehearsal.sql): transactionrepeatable-read, timeout10s/lock3s/idle30s, lock5targetsตามลำดับsource→policy→person→observation→fact, preflightต้องไม่เกิน5นาที, ตรวจbaseline/schema/protected rowsภายในtransactionก่อนINSERT. บังคับ`SET CONSTRAINTS ALL IMMEDIATE` และเทียบทุกแถวกับbaseline+typed proposed rows ก่อนterminalROLLBACK. ไม่มีUPDATE/DELETE/upsert และไม่มีcommit mode

| ตาราง | ก่อนซ้อม | ภายในtransaction | หลังrollback |
|---|---:|---:|---:|
| Players | 75 | 132 | 75 |
| Player observations | 82 | 196 | 82 |
| Player fact evidence | 90 | 204 | 90 |
| Source records | 24 | 37 | 24 |
| Source identity policies | 2 | 15 | 2 |

[In-transaction receipt03:36:00.397](../../../data-staging/thai-league-2/2025-26/edition-208-person-rehearsal-inside-20261011.json) ยืนยัน **311tentative inserts / constraintsForced / exactDelta / protectedUnchanged / schemaUnchanged**. [Independent SELECT-only postflight03:36:01.013 Bangkok](../../../data-staging/thai-league-2/2025-26/edition-208-person-rehearsal-postflight-20261011.json) และ [verified rollback receipt](../../../data-staging/thai-league-2/2025-26/edition-208-person-rehearsal-receipt-20261011.json) เทียบเนื้อหา8ตารางและ64fingerprintsคืนเดิม พร้อมschemaเดิม ไม่ใช่เช็กแค่count. Receiptผูกproposal/preflight/inside/postflight/approval/schema/executed-SQL hashesครบ; **committedRows=0** และไม่มีID reservationถาวร

**ผลต่อผลิตภัณฑ์:** เว็บเดิมไม่เปลี่ยน ยังไม่เพิ่มperson/membership/performance/reportในข้อมูลที่เผยแพร่; historical event-selection bindingsยัง0และ4local linksคงเดิม. Held2และpending69ยังค้าง; การซ้อมไม่รับรองข้อมูลครบฤดูกาลหรือสิทธิ์เผยแพร่. ขั้นต่อไปคืออนุมัติcommit311แถวเดิมเฉพาะvalidationพร้อมfresh preflight ไม่ใช่replayfoundation/event writesหรือซ้อม57คนซ้ำโดยไม่มีdrift. ใช้แนวทางSupabase/Postgresแยกread/preparationออกจากshort write transaction และอ่านกลับหลังrollback; [PostgreSQL17 transaction reference](https://www.postgresql.org/docs/17/tutorial-transactions.html)

**QC:** [rehearsal tests](../../../tests/historical-person-rehearsal.test.mjs) ใหม่11/11รวมsyntheticfailure casesและactualretained receipt/SQL regeneration; focused regression **157/157ผ่าน**. ครอบคลุมwrongapproval/project/scope,expiredpreflight,baseline/schema drift,partial/replayed IDs,missingprotectedtable,wronginsertcountและsurvivingpost-rollback rows. ไม่รันapplication build/browser QCเพราะruntime/UIไม่เปลี่ยน; DBconstraint/rollback checksข้างต้นเป็นผลรันจริง ไม่ใช่ผลunit testsแทนDB

Scoped ESLintผ่านแบบ0warnings; docs checker **165MD /13active /1,185links /0errors /0warnings** (239externalข้ามการตรวจonline). SQLที่บันทึกตรงกับที่สร้างและSHA256ในreceipt; source proposalและ110input hashesเดิมยังregenerateได้ตรง ไม่เขียนทับผลการซ้อมfoundation/eventsหรือข้อเสนอเดิม

### T2 supplement person write proposal — 12 October 2026

ต่อจาก5person proposalsเป็น [concrete write proposal](../../../data-staging/thai-league-2/2025-26/edition-208-supplement-person-write-proposal-20261012.json) ด้วย [bounded offline builder](../../../scripts/propose-supplement-person-write.mjs). ใช้Supabase skillและread-only/repeatable-read transactionเพื่อเก็บ [inventory8ชุด](../../../data-staging/thai-league-2/2025-26/edition-208-supplement-person-write-inventory-20261012.json) สดเวลา **04:14:56 Bangkok วันที่12ต.ค.** (`2026-10-11T21:14:56Z`): 192people/316observations/324facts/42sources/20policies/17aliases/0aliasEvidence/0sourceIdentities. Queryเดิมมีtimeout10วินาทีและROLLBACK; ไม่ใช้credentialsในไฟล์ ไม่แก้schema/auth/RLS

| ชนิดแถว | เสนอเพิ่ม | ใช้เดิมโดยไม่แก้ |
|---|---:|---:|
| นักเตะ | 5 | — |
| ข้อสังเกตชื่อจากสองเอกสารต่อคน | 10 | — |
| officialName / dob facts | 10 | — |
| เอกสารต้นทาง | 3 | 3 |
| Source identity policies | 3 | 3 |
| รวม | **31 inserts** | **0 updates /0 deletes** |

ทั้ง5คนคือLeslie/Vorameth/Adisak/Suphot/Panupong ตามข้อเสนอที่ตรึงไว้. Conditional IDs `PLY_000193–PLY_000197` **ยังไม่ได้จองหรือสร้าง**. ใช้exact source/policy pairsของprinted304/305/306เดิม; เพิ่มเฉพาะprinted282/285/286ที่รองรับคนในชุดนี้ ไม่เพิ่มprinted284เพียงเพราะมีPDFอยู่ในarchive. ชื่อfactใช้schema field `officialName` ไม่ย้อนใช้`fullName`ของproposal60คนv1ที่ถูกแทนที่แล้ว

ตรวจfresh name/DOB/alias/observed-name collisionsใหม่พร้อมsource-ID/URL/policy-namespace uniqueness และoriginal archive metadata;ใช้เดิมได้เมื่อทุกfieldตรง ไม่upsert. ทุกobservationผูกPDF SHA256/page/table/rowและmatch-local reference. `observed_at`ใช้เวลาperson collision inventory04:03:37เป็นจุดอ้างอิงreview ไม่อ้างเป็นเวลาเปิดภาพหรือเวลาที่providerเผยแพร่; visual reviewยังมีdate precision. State `Verified`/policy `OfficialApproved`เป็นค่าที่เสนอแบบมีเงื่อนไข **ไม่ใช่อนุมัติด้วยตัวเองหรือlicenseแจกจ่าย**

Proposal bytes SHA256: `8c839d10a912fa280faf81575b71e4c5878ec7db73a26dcb9e507b438c4cee6f`. [Tests](../../../tests/supplement-person-write.test.mjs) 17เคสผ่าน รวมexact replay31no-ops, partial insert/row conflict/baseline drift, reused sourcesเปลี่ยนเพียงfieldเดียว, duplicate natural keys, metadata drift, unreviewed inputและdeterministic regeneration; scoped ESLintผ่าน. รวมfocused regression **241/241ผ่าน**, docs checker0errors/0warnings. Proposalตรึง129input hashes; receiptsและ61/121mapping previewsเดิมยังregenerateตรง ไม่มีruntime/UIchangeจึงไม่อ้างbuild/browserQCใหม่

**ยัง0DB writes/allocations/selection bindings/publication**;121mappingsและ46/51fully-linked eventsคงเดิม. อีก5missing pairs+1Patcharapol spelling holdยังไม่แก้. ขั้นต่อไปต้องอนุมัติproposal31แถวเฉพาะvalidation แล้วตรวจfresh schema/protected tablesและซ้อมrollback-only; durable commitต้องอนุมัติแยกหลังมีผลซ้อม/readback. ไม่รัน57/60คนเดิมซ้ำและไม่อ้างว่าข้อมูลสามนัด/ทั้งลีกพร้อมเผยแพร่แล้ว

### T2 supplement person collision review — 12 October 2026

ตรวจ5คู่จาก supplement กับ [fresh read-only canonical inventory](../../../data-staging/thai-league-2/2025-26/edition-208-supplement-person-inventory-20261012.json) เวลา **04:03:37 Bangkok วันที่12ต.ค.** (`2026-10-11T21:03:37Z`) บน `project-gm-validation`. ใช้ [queryเดิม](../../../validation/pipe03-cross-season-person-inventory-read.sql) ใน repeatable-read/read-only transaction, timeout10วินาทีและROLLBACK; ได้192people/17aliases/316observations/0aliasEvidence/0sourceIdentities ไม่อ่านcredentialsหรือเปลี่ยนschema/สิทธิ์

[Offline proposal](../../../data-staging/thai-league-2/2025-26/edition-208-supplement-person-proposal-20261012.json) จาก [ตัวตรวจ](../../../scripts/propose-supplement-historical-people.mjs) เสนอ **5provisional people /10observation stubs**: Leslie Adjei Ablorh, Vorameth Yodsanit, Suphot Wonghoi, Panupong Phuakphralap และAdisak Seebunmee. ไม่พบexact normalized name/fullName/DOB/alias/observed-name/alias-evidence collisionในinventoryนี้ และไม่พบname/DOB collisionกับอีก127selectionsในคิว132ทั้งหมด. ผลนี้ไม่พิสูจน์ว่าไม่มีคนเดียวกันภายใต้การสะกดที่ต่างออกไป

ตรวจคู่เอกสารทั้งสองฝั่งกับPDF hashes/แถว/ชื่อ/DOB/ทีม/เบอร์/ตำแหน่งตามแถวและreviewเดิมครบ; reuse visual evidenceก่อนหน้า ไม่อ้างว่าเปิดภาพใหม่รอบนี้. Original132selections, baseline121mappingsและ46/51fully-linked eventsคงเดิม. อีก **5missing pairs+1Patcharapol hold** ยังเป็นretained queue ไม่ล้างชื่อraw-prefixed NutthawatหรือmergePatcharapolกับPLY_000013

**0DB writes /0allocated or reserved IDs /0canonical bindings/publication**. Proposalนี้ยังไม่ใช่concrete insert batchหรือapproval. ก่อนเขียนต้องตรวจsource-record/policy reuse, เตรียมexact write proposalพร้อมfresh dependency preflight และขออนุมัติเฉพาะชุดใหม่; ไม่replay311/310แถวเดิม. ข้อมูลที่แสดงบนเว็บไม่เปลี่ยน และarchiveยัง29/624slotsไม่ใช่coverageใหม่

**Verification:** [24tests](../../../tests/supplement-person-proposal.test.mjs) ครอบคลุมcollisionทุกช่องชื่อ/DOB, inventoryขาดชุด/ผิดproject/ไม่read-only/ก่อนevidence/อนาคต, source-row/hash/page drift, reproducibilityและno-write boundary. รวมชุดregressionเดิม **224/224ผ่าน**, scoped ESLint0errors/warnings; person receiptsและ61/121previewsเดิมยังregenerateตรง. ไม่เปลี่ยนruntime/UIจึงไม่อ้างapplication build/browserQCใหม่. ใช้Supabase skillตรวจprojectและจำกัดtransactionให้อ่านอย่างเดียว ไม่ได้ใช้skillเป็นauthorityเพิ่มข้อมูล

### T2 remaining-person corroboration supplement — 12 October 2026

ต่อตามคิว11รายชื่อโดยเปิด [Results ทางการ](https://thaileague.co.th/results/224), เลือก **2025/2026 → BYD SEAL 5 LEAGUE II → Match Day32 → All Clubs**. เก็บ Starting List ENเพิ่ม4ฉบับจากปุ่มของแต่ละคู่ ไม่เดาdownload endpoints: provider37025/37023/37022/37021 ตรงprinted Match No.282/284/285/286 ตามinventory edition208เดิม. [Acquisition manifest](../../../data-staging/thai-league-2/2025-26/edition-208-corroboration-supplement-acquisition-20261012.json) เก็บdirect URLs/bytes/SHA256/ordered club IDsและarchive times03:47:49.991–03:47:50.230 Bangkok; URLเป็นtemporary documents ไม่ถือเป็นdurable identityหรือSLA

ใช้skill PDF: Poppler renderและview_imageตรวจครบ **8หน้า**, headers/date/ordered teams/แถว/DOB/ตัวจริง–สำรองและcontinuation footers. [Visual review](../../../data-staging/thai-league-2/2025-26/edition-208-corroboration-supplement-visual-review-20261012.json) ผูกmanifest/extraction hashes. [Extraction](../../../data-staging/thai-league-2/2025-26/edition-208-corroboration-supplement-extraction-20261012.json) จาก [adapter](../../../scripts/extract-historical-corroboration-supplement.py) reuseตัวอ่านตารางเดิมและตรวจagainstinventory; ได้ **175selections /88starters**, ไม่ใช่175appearancesหรือทะเบียนครบ. หน้าสองของKasetsart–Tratมีเพียงหัวตารางและstaff footer ยังต้องตรวจให้ปิดตารางครบ ไม่เพิ่มplayer rowจากheader

| Pending selection | คู่เอกสารเพิ่ม | ผล |
|---|---|---|
| LESLIE ADJEI ABLORH · Kasetsart #14 | 37039 →37025 | exact name/DOB/club pair |
| VORAMETH YODSANIT · Kasetsart #76 | 37039 →37025 | exact name/DOB/club pair |
| SUPHOT WONGHOI · Trat #3 | 37038 →37025 | exact name/DOB/club pair |
| PANUPONG PHUAKPHRALAP · Nongbua #95 | 37037 →37022 | exact name/DOB/club pair |
| ADISAK SEEBUNMEE · Bangkok #33 | 37038 →37021 | exact name/DOB/club pair |

[Offline supplement preview](../../../data-staging/thai-league-2/2025-26/edition-208-corroboration-supplement-preview-20261012.json) จาก [bounded matcher](../../../scripts/preview-historical-corroboration-supplement.mjs) แบ่งคิว11เป็น **5exact pairsรอperson review /5ยังไม่มีคู่ในชุดนี้ /1Patcharapol spelling hold**. ไม่พบsame-club DOB collisionสำหรับ5pairsในเอกสาร4ฉบับนี้เท่านั้น **ยังไม่ใช่fresh canonical collision check**. อีก5คือSakarin Sanajag, Bas van der Heijden, Thanakrit Laorkai, raw-prefixed Nutthawat Laksanangam และTeerapol Anupan; ไม่ใช้absenceใน4ฉบับสรุปว่าไม่มีหลักฐานที่อื่น. Patcharapolไม่mergeกับPLY_000013จากการสะกดคล้าย

**ยัง0canonical approvals/allocated IDs/DB reads/writes/bindings/publication**. 121offline mappingsและ46/51fully-linked eventsเดิมไม่เปลี่ยน; คนในvalidationยัง192ตามreceiptรอบก่อน ไม่ใช่freshDBcount. ต้องตรวจfresh inventoryชื่อ/DOB/alias/source observationsและตัดสิน5pairsก่อนเสนอperson write;อีก5missing+1holdค้นหลักฐานเฉพาะจุดต่อ ไม่replay60คนเดิม. Archiveสะสม20paired documentsเดิม +5Matchday33 Starting Lists +4Matchday32 Starting Lists = **29/624 EN result document slots**, อีก595ยังไม่ตรวจ;ไม่ได้หมายถึง29complete report pairs

**Verification:** Node focused regression **200/200ผ่าน** รวม [14supplement tests](../../../tests/historical-corroboration-supplement.test.mjs), original61/121previewsและperson proposals/receiptsยังreproduce. [Python supplement tests](../../../tests/test_historical_corroboration_supplement.py) ตรวจPDF regeneration/88XI/continuation footer/duplicate shirts/DOB/headers/team orderร่วมกับชุดเดิม **12/12ผ่าน**; scoped ESLintผ่านและdocs checker0errors/0warnings. ไม่มีruntime/UIchange ไม่อ้างbuild/browserQCของเว็บProject GM. PowerShell downloadเจอTLS client errorจึงใช้Node HTTPSfetchปกติได้HTTP200 โดยไม่ปิดcertificate verification; initialfailedattemptsไม่มีPDFและไม่ใช้zero-bytemetadataเป็นหลักฐาน

### T2 corroborated person selection mapping — 12 October 2026

หลัง commit60คนรอบก่อน ใช้ [offline adapter](../../../scripts/prepare-corroborated-person-selections.mjs) ตรวจ receipt/readback และ source hashesเดิม แล้วขยาย [preview61รายการเดิม](../../../data-staging/thai-league-2/2025-26/edition-208-committed-person-selection-preview-20261011.json) เป็น [preview121รายการ](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-selection-preview-20261012.json) โดยไม่เขียนทับหลักฐานเก่า. รอบนี้ **0DB reads / 0DB writes / 0allocated IDs / 0publication**; retained person inventoryเป็นเวลา03:25:29.032 Bangkok ไม่ใช่fresh preflight และevent evidenceเป็นอีกเวลาหนึ่ง

| Provider match / printed Match No. | รายชื่อทั้งหมด | เชื่อมoffline | ยังไม่เชื่อม | เพิ่มรอบนี้ | เหตุการณ์ที่เชื่อมผู้เกี่ยวข้องครบ |
|---|---:|---:|---:|---:|---:|
| 37039 / 304 | 45 | 40 | 5 | 13 | 17/19 |
| 37038 / 305 | 43 | 40 | 3 | 30 | 12/14 |
| 37037 / 306 | 44 | 41 | 3 | 17 | 17/18 |
| **รวม** | **132** | **121** | **11** | **60** | **46/51** |

รักษา61decisions/bindingsเดิมครบและผูก60ใหม่กับcommitted person/observation/แถวStarting Listแบบexact; ไม่mergeจากชื่อคล้ายหรือDOBเดียวกัน. เหลือ10 `NO_EXACT_PAIR_IN_ACQUIRED_DOCUMENTS` และ1 `RETAINED_IDENTITY_HOLD` (Patcharapol). Yannasit/YannaritและNatchanon/Nattaponยังเป็นคนละcanonical IDsตามหลักฐานเดิม

121draft rowsแบ่งเป็น **65starters +24used substitutes +32unused substitutes** จึงมี89appearance draftsที่เชื่อมคนแล้ว ไม่ใช่121appearancesและไม่ใช่ยอดครบฤดูกาล. เก็บ51source eventsเดิมทุกแถวพร้อมminutes text/coordinates/document hashes;5eventsที่actorยังไม่ครบยังอยู่ ไม่ทิ้งหรือเติมชื่อ. นาทีลงเล่น/assistsยังnull; ไม่มีmembership/current captain/transfer factsหรือUI change. `newSelectionLinks`ในshared projectorนับสะสมตั้งแต่baseline4links; `currentBatchSelectionLinks`นับเฉพาะ60รอบนี้

**Verification:** [12เคสใหม่](../../../tests/corroborated-person-selections.test.mjs) +focused regressionรวม **186/186ผ่าน**, scoped ESLintผ่าน. ทดสอบprior61preservation,exact132partition,substitution in/out,unused bench,11holds,person/source/receipt/row/event drift,deterministic/nonmutating outputและsaved preview reproduction. Refactor shared offline projectorเล็กน้อยโดยpreview61เดิมยังreproduceตรงทุกfield. ไม่อ้างbuild/browserQCเพราะruntimeไม่เปลี่ยน

**ตอบเรื่องแหล่งข้อมูลจากภาพเจ้าของ:** ใช้หน้า [Thai League Results](https://thaileague.co.th/results/224) และ Starting List / Match Report ที่หน้านั้นเชื่อมให้จริง ตามarchive provenanceที่ตรวจไว้. ภาพที่เจ้าของส่งเป็นTero–Nakhonratchasimaวันที่10October2026 printed Match No.39; รอบ60คนนี้ใช้เอกสาร2025/26 edition208 คนละนัด/ฤดูกาล ไม่อ้างว่าเก็บหรือimportเอกสารในภาพใหม่แล้ว. Starting List statisticsเป็นค่าตามsnapshotของเอกสาร ไม่เอามารวมเป็นeventsของนัดนั้น; assistsต้องมีหลักฐานแยก ไม่อนุมานจากประตู. รอบนี้เทียบภาพกับบันทึกแหล่งเดิม ไม่ใช่live re-fetchหน้าไทยลีก

### T2 corroborated person commit — 12 October 2026

> บันทึกด้านล่างคือสถานะ ณ หลังcommit ก่อนขยายoffline mapping; ผล121linksที่ทำภายหลังอยู่หัวข้อด้านบน ไม่เปลี่ยนสิทธิ์เผยแพร่ของcommit

เจ้าของตอบ “ลุยต่อได้ครับผม” ต่อคำขออนุมัติบันทึกชุดที่ซ้อมผ่านอย่างถาวรเฉพาะvalidation. [Commit approval](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-commit-approval-20261012.json) ผูกกับv2และrehearsal receiptตรงชุด ไม่ใช้approval57คนเก่าหรือrollback-only approvalแทน; ไม่อนุมัติproduction/publication/schema/RLS/membership/selection binding/รายงานหรือUI

**บันทึกจริงและอ่านกลับผ่าน:** [Preflight](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-commit-preflight-20261012.json) เวลา03:24:35.509 Bangkokตรวจcomplete8arraysและ64protected tables พร้อมschema/RLS/ACL; baselineตรงproposalและยังabsentทั้ง310แถว. [คำสั่งที่execute](../../../validation/pipe03-edition208-corroborated-person-commit.sql) มี5guarded INSERTs, ordered table locks,short timeouts,บังคับconstraintsและexact deltaก่อนterminal `COMMIT` พร้อม `synchronous_commit=on`; ไม่มีUPDATE/DELETE/DDL/upsertหรือปิดtriggers

| รายการ | เพิ่มจริง | ยอดหลังบันทึก |
|---|---:|---:|
| Canonical people | 60 | 192 |
| Source observations | 120 | 316 |
| Official name / DOB facts | 120 | 324 |
| Source records | 5 | 42 |
| Source identity policies | 5 | 20 |
| **รวมแถวที่เพิ่ม** | **310** | — |

[In-transaction proof](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-commit-inside-20261012.json) เวลา03:25:28.295 Bangkokไม่ใช้แทนcommit successเพียงอย่างเดียว; [independent postflight](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-commit-postflight-20261012.json) เวลา **03:25:29.032 Bangkok** อ่านอีกread-only transactionและยืนยันทุกแถวผ่าน [receipt verifier](../../../scripts/commit-corroborated-people.mjs). [Receipt](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-commit-receipt-20261012.json) ยืนยัน **310committed rows / 0updates / 0deletes**, exact new row images,baseline132คนเดิมและข้อมูลเดิมครบ,64ตารางอื่น/schema/สิทธิ์ไม่เปลี่ยน. Reused3source-policy pairsไม่ถูกinsertซ้ำหรือแก้ไข

`PLY_000133–PLY_000192` มีจริงแล้ว ไม่ใช่proposed/reserved IDsอีกต่อไป. ไม่มีsource-player IDs/aliases/สมาชิกสโมสร/ทะเบียน/selection bindings/performance/audienceหรือUI publicationจากชุดนี้. Four same-DOB manual classificationsและ10missing pairs+1spelling holdยังเก็บตามหลักฐาน ไม่อ้างว่าคน192หมายถึงทะเบียนT2ครบ. Offline mappingที่ตรึงไว้ยัง61จาก132selections;60คนใหม่พร้อมสำหรับmappingขั้นถัดไป ยังไม่แก้previewเก่าหรืออ้าง121linkedแล้ว

**Verification:** focused Node **174/174ผ่าน** รวม [commit tests12เคส](../../../tests/corroborated-person-commit.test.mjs): separate approval/receipt pins,preflightหลังapprovalและfreshness,baseline/source/schema drift,partial/replay block,exact countsและsame-count mutation,independentreadback,actual receipt/SQL reproduction. Query/schema checksใช้แนวทางSupabase/Postgresและไม่เปลี่ยนauth/RLS. Scoped ESLintผ่าน;ไม่มีruntime/UIchangeจึงไม่ได้อ้างfresh build/browserQC

ByteSHA256 proposal v2 `c7b59055658f76d61624bb5ee5c8cdf4da9701c6424d1cbc0f3a1e40ca3ffcde`; SQL `02dd3ccfddcd7ad84ebc54c103b48b3f8d62a743d3df3d7d057e148c5288bb49`. Proof/receiptและSQLเก็บแยกจากรอบrollback ไม่เปลี่ยนhistorical artifactsให้เหมือนcommit. **ไม่ซ้อมหรือcommit310แถวนี้ซ้ำ:** write preparationปฏิเสธexact replay/partial; ผลไม่ชัดต้องreconcileก่อนretry และการย้อนถาวรต้องอนุมัติแยกหลังตรวจdependencies. คิวต่อคือoffline selection mappingจาก60คนที่มีจริงตาม [Roadmap](../../PROJECT_PM_ROADMAP.md)

### T2 corroborated person rehearsal — 12 October 2026

> Historical rollback-only checkpoint: การซ้อมด้านล่างจบด้วย0committed rowsจริง; การบันทึกถาวรที่อนุมัติภายหลังอยู่sectionด้านบน ไม่เปลี่ยนrehearsal receiptย้อนหลัง

เจ้าของตอบ “จะดไปครับผม” ต่อคำขอซ้อม60คน/310แถวบนvalidationและrollbackทั้งหมด. เก็บ [ขอบเขตการอนุมัติ](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-rehearsal-approval-20261012.json): ไม่รวมcommit/production/schema/สิทธิ์/membership/selection binding/report publicationหรือUI

**พบและแก้ก่อนexecute:** v1จากรอบก่อนใช้fact field `fullName` ซึ่งเป็นชื่อfieldฝั่งcore/UI แต่CHECKของDBรับ `officialName`. Unit tests147เดิมไม่ได้ตรวจcontractนี้ จึงไม่ใช่หลักฐานว่าv1นำเข้าได้. [Fresh schema observation](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-schema-observation-20261012.json) เวลา02:55:28.179 Bangkokจับได้ก่อนส่งINSERTใด ๆ; ไม่มีfailed writeหรือการแก้schemaเพื่อให้รับค่าผิด

[Revision adapter](../../../scripts/revise-corroborated-person-write.mjs) สร้าง [proposal v2](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-write-proposal-v2-20261012.json) แยกจากfrozen v1 เปลี่ยนเฉพาะ60ค่า `facts.field: fullName → officialName` โดย **ทุกrow ID/value/person decision/baselineและจำนวน310แถวเดิมคงเดิม**. เป็นtechnical correctionในงานซ้อมที่อนุมัติ ไม่อ้างว่าเจ้าของได้ตรวจgenerated v2 bytesแล้ว และไม่ถือเป็นอนุมัติcommit. ByteSHA256 v2: `c7b59055658f76d61624bb5ee5c8cdf4da9701c6424d1cbc0f3a1e40ca3ffcde`

**Schema review:** [ผลตรวจ](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-rehearsal-schema-review-20261012.json) เทียบfresh schemahashกับโครงเดิมได้ตรง:5ตารางปกติ/35columnsไม่มีdefault,sequence,identityหรือgenerated expressions/13plain btree indexes; ไม่มีrewrite rulesหรือexternal insert hooks. Triggerตรวจidentity/DOBทำSELECT/cast/exceptionเท่านั้น. ไม่ปิดtrigger ไม่เปลี่ยนRLS/ACL/roleเพื่อหลบconstraints

**ผลซ้อมจริง:** [Preflight](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-rehearsal-run-preflight-20261012.json) เวลา02:59:40.365 Bangkok → [in-transaction proof](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-rehearsal-inside-20261012.json) เวลา03:00:20.659 → `ROLLBACK` → [independent readback](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-rehearsal-postflight-20261012.json) เวลา03:00:21.357. Statement timeout10s/lock timeout3s; locksเรียงตามtarget tablesและตรวจfull baseline/schemaก่อนinsert. [SQLที่execute](../../../validation/pipe03-edition208-corroborated-person-rehearsal.sql) มี5INSERTsและterminalROLLBACK ไม่มีCOMMIT/update/delete/DDL/upsert; บังคับconstraintsทั้งหมดแล้วเทียบexact typed rowsก่อนrollback

| ตาราง | ก่อนซ้อม | ภายในtransaction | หลังrollback |
|---|---:|---:|---:|
| People | 132 | 192 | 132 |
| Observations | 196 | 316 | 196 |
| Name/DOB facts | 204 | 324 | 204 |
| Source records | 37 | 42 | 37 |
| Source policies | 15 | 20 | 15 |

[Receiptที่ตรวจซ้ำได้](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-rehearsal-receipt-20261012.json): **310tentative inserts / 0committed rows / 0updates / 0deletes**. ไม่ใช่ตรวจแค่count:person/source inventory8arraysคืนrow imagesเดิมครบ, fingerprintอีก64ตารางตรงเดิม และschema/RLS/ACLเท่ากัน. Original3source-policy pairs reuseโดยไม่แก้. SHA256 SQL `6f7fe4bd0b490d0afc09dee0ad6673b744ad9c7da073d96c9a7f0db61ed75689`; ทั้งSQL/receipt regenerateตรงไฟล์ที่เก็บ

**Verification:** focused Node **162/162ผ่าน** รวม [rehearsal tests15เคส](../../../tests/corroborated-person-rehearsal.test.mjs) สำหรับscope/freshness/contract correction, reused baseline, field enum, partial writes, protected/schema driftและactual receipt/SQL reproduction. Scoped ESLintผ่าน; ไม่มีruntime/UIchangeจึงไม่อ้างfresh browser/build QC. Supabase/Postgres skillทำให้ตรวจschemaและside effectsก่อนซ้อม พร้อมtransactionสั้นและอ่านกลับแยก; ไม่ได้ใช้เพื่อขยายสิทธิ์

**คิวถัดไป:** ซ้อมจบแล้ว รออนุมัติcommit v2เฉพาะvalidationก่อนfresh preflightและguarded commit/readbackแยก ไม่วนซ้อม310แถวเดิมโดยไม่มีdrift. Canonical peopleยัง132และhistorical DBselection bindingsยัง0;61offline mappingsเดิมคงเดิม. อีก10missing pairs+1spelling holdยังค้าง ไม่ถือว่าการซ้อมทำให้ลีกย้อนหลังพร้อมเผยแพร่

### T2 corroborated person write proposal — 12 October 2026

> Historical v1 checkpoint: schema reviewในรอบซ้อมด้านบนพบfact-field mismatchและแทนการexecuteด้วยv2 โดยไม่แก้ไฟล์v1ย้อนหลัง. ผล147testsด้านล่างเป็นoffline checksก่อนตรวจschema ไม่ใช่ผลนำเข้าผ่าน

ต่อจาก60provisional peopleโดยไม่แก้frozen pair reviewหรือproposalเดิม. อ่านvalidationที่ยืนยันชื่อproject/สถานะACTIVE_HEALTHYแล้วด้วยquery `REPEATABLE READ READ ONLY` เดิมหนึ่งครั้ง เวลา **12ตุลาคม02:46:08 Bangkok**. [Complete person/source inventory](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-write-inventory-20261012.json) มี132people/196observations/204facts/37sources/15policies/17aliases/0aliasEvidence/0sourceIdentities. ไม่อ่านauth/secretsและไม่เขียนDB; snapshotนี้ยังไม่ใช่schema/protected-table preflightก่อนซ้อม

[Concrete offline proposal](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-write-proposal-20261012.json) เสนอ **310inserts / 0updates / 0deletes**:

| รายการ | เสนอเพิ่ม | ใช้เดิมโดยไม่แก้ |
|---|---:|---:|
| Canonical people | 60 | ไม่แก้132คนเดิม |
| Source-row observations | 120 | — |
| Full-name / DOB facts | 120 | — |
| Source records | 5 | 3 |
| Source identity policies | 5 | 3 |

เสนอ `PLY_000133–PLY_000192` เท่านั้น ไม่จองID. ทุกคนมีสองobservationsระบุPDF hash/page/table/row; factsผูกกับobservationนัดต้นทาง. DOB collision4คนจาก2กลุ่มยังมีexplicit manual dispositions ไม่มีalias/เครือญาติ/ทะเบียน/สมาชิกสโมสรหรือสถิตินัดที่เดาขึ้น. `Verified`/`OfficialApproved` เป็นค่าที่เสนอหลังอนุมัติ ไม่ใช่approvalที่เกิดแล้ว; `IndependentEvidence` ในschemaหมายถึงต่างเอกสารที่ตรวจภาพจากpublisherเดียว ไม่ใช่สองproviderอิสระ

**Reuse:** original sources printed match304/305/306เทียบชื่อ/URL/category/เวลาเก็บทุกหลักทศนิยมและpolicyทั้งแถวตรงกับข้อเสนอที่บันทึกแล้ว จึงอ้างIDเดิมและไม่ใส่ซ้ำในinserts. ห้ารายการใหม่ printed match289/291/295/296/297เทียบacquisitionกับreviewed extractionและPDF bytes; ไม่เดาURLหรือเวลาเก็บ. Source ID/URL/namespaceชนหรือมีแค่sourceไม่มีpolicyจะหยุดทั้งชุด ไม่upsert

**Integrity:** [ตัวเตรียม](../../../scripts/propose-corroborated-person-write.mjs) ทำงานoffline ไม่มีSQL executor/network/credentials; มี130input pins รวมquery,review,PDFs,ข้อเสนอเก่าและscriptที่ใช้. Byte SHA-256ของproposalคือ `b76f75eebef3a71fc1a20cf5d72528cacfa2fb1af8c8805330844794ce51c370`. `--write`ใช้exclusive-createไม่เขียนทับ; `--summary`regenerateได้ตรง. Deltaตรวจfull baselineของ8arrays:ครบชุดแล้วเป็น310no-ops,มีเพียงบางแถวหรือbaselineเปลี่ยนต้องหยุด ไม่มีpartial recoveryอัตโนมัติ

**Verification:** [Testsใหม่15เคส](../../../tests/corroborated-person-write.test.mjs)ผ่าน และfocused regression132เดิมผ่าน รวม **147/147**; ตรวจfresh canonical/name/DOB/alias collisions, exact source reuseรวมmicroseconds, policy/metadata drift, stale/future/foreign inventory,missing pins,observation natural keys,replay/partial/conflictและdeterministic/nonmutating output. Scoped ESLintผ่าน0warnings. ไม่มีruntime/UIchangeจึงไม่ได้อ้างbuild/browser QCใหม่

**สถานะและขั้นต่อไป:** รอบนี้DBwrites0,publication0,canonical bindingsเพิ่ม0; canonical peopleยัง132ณsnapshot ไม่ใช่192แล้ว. เดิม61offline mappingsคงเดิม ส่วน60คนนี้ยังเป็นproposal อีก10ขาดคู่+1Patcharapol spelling hold. ขออนุมัติชุดนี้เฉพาะvalidationแล้วจึงเตรียมfresh schema/protected-table inventoryและrollback-only rehearsal; commitต้องอนุมัติแยก. ไม่ถือapproval311แถวก่อนหน้าครอบคลุม310แถวใหม่นี้ และไม่อ้างว่าครบT2/สองฤดูกาล. คิวหลักอยู่ [Roadmap](../../PROJECT_PM_ROADMAP.md)

### T2 corroborated person proposal — 12 October 2026

ต่อจากชุด59 exact second-document pairs โดยไม่แก้ acquisition/extraction/preview เดิม. รอบนี้ตรวจภาพ Starting List เดิมของ37039/37038/37037ครบ6หน้าเพิ่มเติม เทียบกับการตรวจ10หน้าของ5เอกสาร corroboration ที่เก็บไว้ และบันทึก [explicit pair review](../../../data-staging/thai-league-2/2025-26/edition-208-corroboration-person-review-20261012.json) พร้อม exact row hashes, full name/DOB/side/shirt/club/header และการจำแนก collision เฉพาะกลุ่ม

**Inventory:** อ่าน Supabase validation แบบ `REPEATABLE READ READ ONLY` สองครั้ง ครั้งแรก02:28:32 Bangkokและหลังตรวจภาพ02:32:07; arraysที่อ่านเท่ากันทั้งสองครั้ง. เก็บ [snapshot หลัง review](../../../data-staging/thai-league-2/2025-26/edition-208-corroboration-person-inventory-20261012.json) โดย reuse queryเดิมที่มีhash:132people/17aliases/196observations/0aliasEvidence/0sourceIdentities. ไม่อ่านauth/secrets ไม่แก้schema/สิทธิ์ และไม่ใช่complete write-preflightของทุกตาราง

**การจำแนกอย่างชัดแจ้ง ไม่ใช่ auto-merge:**

- YANNASIT SUKCHAROEN #45 GK และ YANNARIT SUKCHAROEN #28 DF ปรากฏเป็นคนละselectionพร้อมกันทั้ง37038และ37029 ชื่อบนเสื้อแยกและDOBเดียวกัน. เสนอเป็นสองคนแยก พร้อมเก็บcollisionไว้; Yannarit holdเดิมจึงถูกพิจารณาใหม่เฉพาะในproposalนี้ ไม่แก้historical holdหรือสร้างalias
- NATCHANON YONGSAKOOL #8 และ NATTAPON YONGSAKOOL #77 ปรากฏแยกพร้อมกันทั้ง37037และ37036 ชื่อบนเสื้อแยกและDOBเดียวกัน. เสนอเป็นสองคนแยก ไม่อนุมานความสัมพันธ์ครอบครัวหรือยืนยันว่าวันเกิดทางการไม่มีข้อผิดพลาด
- PATCHARAPOL INTANEE ยังต้องมีcanonical spelling bridgeกับคนเดิม ไม่เสนอสร้างคนซ้ำ. อีก10รายการยังไม่มีคู่ในขอบเขตเอกสารที่ตรวจ

[Offline person proposal](../../../data-staging/thai-league-2/2025-26/edition-208-corroborated-person-proposal-20261012.json) ได้ **60 provisional people / 120 observation stubs**:56ไม่มีinventory/batch hitและ4ผ่านexplicit distinct-source classification. เปรียบเทียบกับทั้ง132target selections ไม่ตรวจเฉพาะ60แล้วหลุดcollisionนอกชุด; canonical core,aliases,observationsและalias evidenceต้องไม่ชน. หากinventoryมีคนชื่อหรือDOBตรงเพิ่ม ตัวเตรียมจะheldแม้มีmanual source classificationแล้ว

**ขอบเขต:** allocated IDs0, DB writes0, canonical bindingsเพิ่ม0, ไม่สร้างmemberships/source-player IDs/aliases/performance factsหรือเปิดUI/audience. Mappingsเดิมยัง61/132; อีก71เป็น60proposals+10ขาดคู่+1spelling hold ไม่เรียกว่าเชื่อมครบ121แล้ว. Snapshotเป็นdated evidence ไม่ใช้แทนfresh preflightในอนาคต

**Verification:** `node scripts/propose-corroborated-historical-people.mjs --summary` regenerateได้ตรงไฟล์ที่เก็บ; `--write` exclusive-createไม่ทับเดิม. Focused Node regression132/132ผ่าน รวมcaseใหม่20เรื่องunique provisional people, explicit manual scope, canonical hitsที่เกิดใหม่, source position/row hash drift, reviewขาดหน้า,readonly/project/time/query checks และ JSON round-trip. Changed-file ESLintผ่าน. ไม่ใช่full-suite/build/browser QC เพราะไม่มีruntime/UI change; ขั้นต่อไปอยู่ [Roadmap](../../PROJECT_PM_ROADMAP.md)

### T2 additional starting-list corroboration — 12 October 2026

เดินหน้าคิวหลักฐานที่ขาด ไม่สร้าง/commit 57 คนเดิมซ้ำ: เปิดเว็บไซต์ทางการโดยเลือก **2025/2026 → BYD SEAL 5 LEAGUE II → Match Day 33 → All Clubs** แล้วเก็บ Starting List EN ของ provider matches **37030 / 37029 / 37028 / 37036 / 37034**. URL `/results/224` เป็นทางเข้า ไม่ใช้เป็น tournament identity; เทียบ edition 208 / ordered tournament-team IDs / club IDs / วันและ printed Match No. กับ inventory ที่เก็บไว้

- [Acquisition manifest](../../../data-staging/thai-league-2/2025-26/edition-208-corroboration-acquisition-20261012.json) เก็บ direct PDF URL ที่สังเกตจากปุ่ม print, exact bytes/SHA-256 และเวลา archive. เก็บใหม่ 5 PDFs ไม่ซ้ำ 20 รายการใน ledger เดิม; รวมแหล่งที่เก็บ 25/624 EN result document slots, อีก599ยังไม่ตรวจ. ชุดใหม่ไม่มี Match Report จึงไม่ใช่5รายงานครบคู่ และไม่ได้แก้ ledger เก่าที่ถูกตรึงไว้
- [Visual review](../../../data-staging/thai-league-2/2025-26/edition-208-corroboration-visual-review-20261012.json): เรนเดอร์ pypdfium2 scale1.8 และตรวจภาพเต็มครบ10หน้า รวม header, DOB, แถวสำรองและหน้าต่อ; ไม่ใช้ข้อความที่สกัดแทนการตรวจต้นฉบับ
- [Extraction](../../../data-staging/thai-league-2/2025-26/edition-208-corroboration-extraction-20261012.json) มี **219 selections** พร้อม page/table/row, raw name, jersey name, DOB, side และ provider club ID. ตัวอ่านปฏิเสธ checksum/context/columns/duplicate shirt/continuation ที่ไม่ตรง และไม่ดึง season statistics ในเอกสารไปทำ totals
- [Source-pair preview](../../../data-staging/thai-league-2/2025-26/edition-208-corroboration-preview-20261012.json) เทียบเฉพาะ71รายการที่ไม่อยู่ใน61 mappingsเดิม โดยใช้ literal name + DOB + club และต้องเป็นอีกนัด. ได้60คู่ตรง แต่1คือ Yannarit ที่ held เดิม จึงแยกคิวดังนี้:

| สโมสร | คู่เอกสารเพิ่ม รอ person review | ยังไม่พบคู่ตรงใน5เอกสาร | Held เดิม |
|---|---:|---:|---:|
| Kasetsart | 9 | 2 | 1 |
| Chiangmai United | 4 | 2 | 0 |
| Bangkok FC | 18 | 2 | 1 |
| Trat FC | 11 | 1 | 0 |
| Nongbua Pitchaya | 0 | 2 | 0 |
| Rasisalai United | 17 | 1 | 0 |
| **รวม** | **59** | **10** | **2** |

**ข้อจำกัดสำคัญ:** 59คู่ไม่ใช่59 canonical peopleที่อนุมัติแล้ว. ในนี้มี3รายการที่ยังต้องตรวจ DOB collision: YANNASIT SUKCHAROEN, NATCHANON YONGSAKOOL และ NATTAPON YONGSAKOOL. เอกสารบางกอกมี Yannasit #45 GK และ Yannarit #28 DF แยกคนละแถว แต่ DOBเดียวกัน; ไม่รวมและไม่ปลด Yannarit hold. Patcharapol holdคงเดิม. อีก10เป็นเพียงไม่พบในชุดนี้ ไม่ใช่ไม่มีหลักฐานทางการที่อื่น; raw prefix ที่ผิดปกติของ Nutthawatยังคงไว้ ไม่ลบแล้วเดาจับคู่

**ผลทางระบบ:** DB reads/writesรอบนี้0, allocations0, canonical bindingsเพิ่ม0; mappingsเดิม61/132และ51source eventsไม่เปลี่ยน. ไม่เปิดข้อมูลปีเก่าในUI, ไม่แก้สิทธิ์/production และไม่รับรองทะเบียนหรือassistsครบ

**ตรวจซ้ำ:** `node scripts/preview-historical-corroboration.mjs --summary`; Python `scripts/extract-historical-corroboration.py` สกัดจากbytesเดิมแบบoffline. `--write` ทั้งสองตัวสร้าง dated outputด้วยexclusive-create ไม่ทับไฟล์เดิม. Focused Node regression112/112และ Python6/6 ผ่าน รวม exact regeneration, held names, duplicate shirts, wrong club/DOB, missing continuationและreviewไม่ครบหน้า; ไม่ใช่full-suiteหรือrelease acceptance. คิวถัดไปอยู่ใน [Roadmap](../../PROJECT_PM_ROADMAP.md)

### T2 committed-person selection mapping — 11 October 2026

**เตรียม mapping แบบ offline แล้ว ไม่ใช่การบันทึกหรือเผยแพร่รายงาน.** [ตัวเตรียมชุดเชื่อม](../../../scripts/prepare-committed-person-selections.mjs) ใช้ frozen57person decisions + verified commit/readback ของ311แถว และ4match-local reviewsเดิม สร้าง [previewที่ทำซ้ำได้](../../../data-staging/thai-league-2/2025-26/edition-208-committed-person-selection-preview-20261011.json). ตรวจreceipt/hash/schema guardsเดิมและsource PDF bytesผ่านloadersเดิม ไม่ซ้อม/commitคนซ้ำ ไม่โหลดข้อมูลใหม่หรืออ้างว่าsnapshotเป็นDBสด

| แมตช์ | รายชื่อทั้งหมด | เชื่อมในpreview | ยังไม่เชื่อม | เหตุการณ์ที่ระบุตัวผู้เกี่ยวข้องครบ / ทั้งหมด |
|---|---:|---:|---:|---:|
| 37039 · Kasetsart–Chiangmai United | 45 | 27 | 18 | 10 / 19 |
| 37038 · Bangkok FC–Trat | 43 | 10 | 33 | 2 / 14 |
| 37037 · Nongbua Pitchaya–Rasisalai | 44 | 24 | 20 | 9 / 18 |
| **รวม** | **132** | **61** | **71** | **21 / 51** |

61proposed links =4retained +57จากคนที่commitแล้ว. ทุกbindingเจาะจงsourceReference/match/side/shirt/name/DOB/club/document hash/rowและcanonical IDจากcommitted observation ไม่จับคู่ชื่อคล้ายหรือยืมสโมสรปัจจุบัน. ใช้reviewSelectionEvidence/projectPostMatchเดิมแบบแยกรายงาน ไม่สร้างpipelineหรือนโยบายidentityใหม่

**ความหมายข้อมูล:** draft61selectionsมี31starters +13used substitutes +17unused substitutes จึงมีappeared=true44รายการ ไม่ใช่61appearancesหรือยอดทั้งฤดูกาล. เก็บminutes/assistsเป็นnull, reportDatabaseRevision=null และlocalProjectionRevision=1แยกกัน. เหตุการณ์ทั้ง51คงsource JSON/minuteRaw/coordinatesไว้ครบ:14goals +1own goal +7yellow +29substitutions. เปลี่ยนตัวมีactorเข้า/ออกแยกกัน; ถ้ารู้คนเดียว อีกคนคงnullและallActorsLinked=false ไม่ลบทิ้ง ไม่ถือว่าไม่มีเหตุการณ์. ไม่มีredในสามรายงานตัวอย่างนี้ ไม่สรุปว่าไม่มีredทั้งฤดูกาล

**ขอบเขตและช่องว่าง:** ทั้งสามรายงานยังBLOCKED_UNRESOLVED_SELECTION_IDENTITIES/canImport=false/canPublish=false; historicalDBbindingsไม่เพิ่ม. 71ที่ยังไม่เชื่อม=2held (Patcharapol/Yannarit) +69ยังไม่มีreviewed second pairในชุดเดิม. Person readback ณ16:02:03.962 Bangkok11ต.ค. และevent receipt ณ16:00:04.129 Bangkok10ต.ค. เป็นคนละobservations ไม่ใช่fresh/atomic preflight. ไม่สร้างmembership/alias/formation/current captain/transfer date/season totals/audience และไม่เปิดปีเก่าในUI

**QC:** [12testsใหม่](../../../tests/committed-person-selections.test.mjs) +selection/commit/rehearsal/write/batch/extraction regressionรวม **97/97ผ่าน**. ครอบคลุมexact61/71partition,4linksเดิม,committed source/observation/persondrift,changed side/DOB/club/document/event,partialactor links,unused benchไม่เป็นappearance,receiptpin,deterministic regenerationและnonmutation. ไม่รันapp build/browserเพราะruntime/UIไม่เปลี่ยน;0DB reads/writesในรอบนี้ตามขอบเขตoffline ไม่ใช้unit testsอ้างว่ารายงานครบหรือผ่านpublication

### T2 person commit — 11 October 2026

**บันทึกจริงแล้วเฉพาะ validation และตรวจอ่านกลับครบ — DEMO-2 ยัง PARTIAL.** เจ้าของตอบให้ลุยต่อหลังคำขออนุมัติบันทึก311แถวเดิม ไม่รวมproduction/publication. [Approval แยกสำหรับcommit](../../../data-staging/thai-league-2/2025-26/edition-208-person-commit-approval-20261011.json) บันทึกเวลา15:57:01 Bangkok เป็นเวลาagentจด ไม่ใช่เวลาuserส่งข้อความ; ตรึงproposal SHA256 และsuccessful rollback receipt. Frozenproposal/approvalรอบซ้อม/57source-pair decisionsเดิมไม่ถูกเขียนทับ

ยืนยันproject `project-gm-validation` / `fkfzuvuiqlvioamcnyqe` ACTIVE_HEALTHY, Postgres17.6.1.166. [Fresh preflight16:00:55.608](../../../data-staging/thai-league-2/2025-26/edition-208-person-commit-preflight-20261011.json) ใช้SELECT-only queryเดิมตรวจ8inventory tablesเต็ม +64protected fingerprints และschemaของ5targets; baselineยังตรงfrozen proposal. [Commit helper](../../../scripts/commit-historical-people.mjs) ตรวจapprovalคนละชุดและreproduceหลักฐานซ้อมก่อนสร้าง [SQLที่รันจริง](../../../validation/pipe03-edition208-person-commit.sql). ใช้guard/lock/timeout/constraints/exact typed comparisonsเดิม เพิ่มsynchronous commitและterminalCOMMITครั้งเดียว ไม่มีUPDATE/DELETE/upsert/DDLหรือการปิดRLS/trigger

| ตาราง | ก่อน | เพิ่มจริง | หลังอ่านกลับ |
|---|---:|---:|---:|
| people | 75 | 57 | 132 |
| observations | 82 | 114 | 196 |
| name/DOB facts | 90 | 114 | 204 |
| source records | 24 | 13 | 37 |
| source identity policies | 2 | 13 | 15 |
| **รวมเพิ่ม** | — | **311** | — |

Aliases17 / aliasEvidence0 / sourceIdentities0คงเดิม. [In-transaction proof16:02:03.282](../../../data-staging/thai-league-2/2025-26/edition-208-person-commit-inside-20261011.json) ตรวจconstraintsและexactdeltaผ่าน; [SELECT-only postflight16:02:03.962](../../../data-staging/thai-league-2/2025-26/edition-208-person-commit-postflight-20261011.json) เป็นอีกtransactionหลังcommit. [Verified durable receipt](../../../data-staging/thai-league-2/2025-26/edition-208-person-commit-receipt-20261011.json) ยืนยันทั้ง311row imagesตรงproposalเมื่อเทียบชนิดข้อมูล/เวลาUTC, ทุกbaseline rowคงเดิม,64protected tablesและschema/ACL/RLSคงเดิม ไม่ใช่ตรวจcountอย่างเดียว. SQL SHA256 `b42a9106e8d6d861c48b5171bece70cbc295ff0129f1f65bc7935da5c9cd30fb`

**ขอบเขตที่ได้จริง:** canonical IDs `PLY_000076–PLY_000132` มีอยู่แล้ว ไม่ใช่reservation/ข้อเสนอ. มีชื่อและDOBพร้อมdocument observationsสองชุดต่อคน; ไม่เติมnationality/height/foot/position/membership/provider player IDsที่ไม่มีหลักฐาน. 9current sourcesยังเก็บเวลาแบบday precision (midnight normalizationไม่ใช่เวลาที่ดึงจริง) และmatch29ยังมีentry-page URLโดยdirectDocumentUrlเป็นnull. สองเอกสารคือคนละนัดจากpublisherเดียว ไม่เรียกว่าindependent providers

**ยังไม่ได้ทำ:** historical event-selection bindingsยัง0;4reviewed local linksและfrozen128queueไม่เขียนทับ. ในคิวเดิม57รายการมีcanonical personแล้ว แต่ต้องเตรียมselection mappingแยก อีก2held/69pendingคงเดิม. ไม่มีmembership/performance/report/audience/runtime/publicationเพิ่ม และยังไม่เปิด2025/26ในเว็บ. ขั้นต่อไปอยู่ในRoadmap ไม่replay311rowsและไม่อ้างข้อมูลครบฤดูกาลจากsubsetนี้

**QC:** [commit tests](../../../tests/historical-person-commit.test.mjs)12/12ผ่าน รวมactualreceiptและSQLregeneration; focused regressionรวม **169/169ผ่าน**, scopedESLint0warnings. ทดสอบapproval/scopeผิด,preflightก่อนอนุมัติหรือหมดอายุ,partial/replay/conflict,ข้อมูลเดิมเปลี่ยน,same-counttampering,UTCformatและmicroseconddrift,protected/schema drift และreadbackไม่อิสระ. App build/browserQCไม่จำเป็นในชิ้นนี้เพราะไม่แก้runtime/UI; การอ่านกลับDBจริงเป็นหลักฐานแยกจากunit tests. ใช้สกิลSupabase/Postgresแยกการเตรียมจากshorttransactionและpost-commit readback ไม่เปิดauto-retryหรือauto-deleteหลังผลไม่แน่ชัด

### T2 previous-season shared-event commit — 10 October 2026

**บันทึกจริงเฉพาะหกแถวและอ่านกลับแล้ว — DEMO-2 ยัง PARTIAL.** เจ้าของตอบ “จัดไปครับผม ลุยต่อครับ” ต่อคำขออนุมัติชัดเจนให้ลงสามแมตช์กับผลการแข่งขันใน validation; [approval record](../../../data-staging/thai-league-2/2025-26/edition-208-event-commit-approval-20261010.json) บันทึกเวลา **15:52:09 Bangkok** เป็นเวลาที่ agent จด approval ไม่ใช่ timestamp ข้อความของเจ้าของ. Scope ตรึง **3 shared event identities / 3 result revisions / 0 updates / 0 deletes** พร้อม input/row-facts/rehearsal/schema hashes; ไม่ครอบคลุมผู้เล่น performances รายงาน private fixtures audience auth/schema runtime หรือ production

| Shared event ที่มีจริง | คู่ทีมและผล | Result revision |
|---|---|---|
| `EVT_PIPE03_TL208_37039` | Kasetsart 3–4 Chiangmai United | 1 / FINISHED |
| `EVT_PIPE03_TL208_37038` | Bangkok FC 1–1 Trat | 1 / FINISHED |
| `EVT_PIPE03_TL208_37037` | Nongbua Pitchaya 3–3 Rasisalai | 1 / FINISHED |

ทั้งสามอยู่ edition208 / 2025/26 วันที่25 เม.ย. 2026. Provider keys, ordered clubs, evidence/content hashes และ venue ตรง frozen crosswalk ที่ซ้อมแล้ว; `kickoff_at=null` ไม่ยืนยันเขตเวลาเอง. `published=true` ทั้ง event/revision ตาม contract เดิม **ไม่เท่ากับเปิดให้ผู้ใช้เห็น**: ไม่มี edition208 audience หรือ runtime season change. `created_at` ใช้เวลา preflight สดของรอบ commit ไม่ใช้ timestamp ของรอบซ้อม และไม่ใช่เวลาแข่ง

**หลักฐานการบันทึกครั้งเดียว**

- [Fresh preflight](../../../data-staging/thai-league-2/2025-26/edition-208-event-commit-preflight-20261010.json) **15:56:02.679 Bangkok**, read-only/repeatable-read บน `project-gm-validation` ที่ยืนยัน project ref แล้ว. ชุดสามนัดยัง absent, schema ตรง digest ที่ตรวจ และ baseline events8/revisions8, reports9/reportLinks8/privateLinks0/audiences1. ใช้ [observation SQL เดิม](../../../validation/pipe03-edition208-event-rehearsal-observation.sql) ไม่กรองทิ้ง unpublished/drafts
- [Commit adapter](../../../scripts/commit-historical-events.mjs) แยกจาก rollback-only rendererเดิม: ตรวจ exact approval/actual rehearsal receipt/input/immutable row-facts ก่อนสร้าง SQL และผูก fresh execution-plan/preflight hashes แยกจาก plan ของรอบซ้อม. คง schema/baseline/delta checks, parent-first locks, timeouts, live-clock15นาที และบังคับ constraints; เพิ่ม `synchronous_commit=on` กับ terminal `COMMIT` หนึ่งจุด. ไม่มี executor/auto-retry/UPDATE/DELETE/upsert/DDL/permission path
- รัน [SQL ชุดที่เก็บไว้](../../../validation/pipe03-edition208-event-commit.sql) **ครั้งเดียว**; [inside result](../../../data-staging/thai-league-2/2025-26/edition-208-event-commit-inside-20261010.json) **15:59:45.320 Bangkok** แสดง6inserts และ checks ผ่านก่อน COMMIT. ไม่ใช้ inside marker อย่างเดียวประกาศว่าบันทึกสำเร็จ
- [Independent postflight](../../../data-staging/thai-league-2/2025-26/edition-208-event-commit-postflight-20261010.json) **16:00:04.129 Bangkok** เป็น read-only transaction ใหม่: events **8→11** / revisions **8→11**; verifier เทียบ full after-images กับ **ทุกแถวเดิม + สาม identities + สาม revisions** ไม่ใช่เทียบ count อย่างเดียว. เก็บ actual inserted row images ใน receipt; normalize timezone โดยรักษา microseconds ไม่ปล่อยให้ค่าที่ต่างกันใน millisecond เดียวผ่าน
- [Commit receipt](../../../data-staging/thai-league-2/2025-26/edition-208-event-commit-receipt-20261010.json) สถานะ `VALIDATION_HISTORICAL_EVENTS_COMMITTED_AND_READ_BACK`: **committedRows6 / updatedRows0 / deletedRows0 / independentReadback=true**. Baselineสองตารางไม่ถูกแก้; foundation13 + protected19 =32ตารางที่ตรวจคงเดิม ไม่ใช่รับรองทุกตารางในฐาน. Reports9/reportLinks8/privateLinks0/audiences1เหมือนก่อนบันทึก ไม่มีรายงานหรือสิทธิ์ใหม่; schema/RLS/ACL ที่ตรวจไม่เปลี่ยน

**QC:** focused Node regression **146/146 ผ่าน** ในเจ็ดไฟล์: [commit testsใหม่20](../../../tests/historical-event-commit.test.mjs) + event rehearsal27/crosswalk30 + shared-event/foundation contracts69. Negative cases เป็น synthetic/offline; retained actual receipt/SQL hash/render parity ตรวจแยกจากการอ่านฐานจริง. Postflight ที่บันทึกแล้วคืน `ALREADY_PRESENT`/0 insert rows และทั้ง commit/rehearsal renderer ปฏิเสธ replay. Scoped ESLint และ docs checker ผ่าน ไม่มี full app suite/browser/PDF visual QC ใหม่ และไม่รัน app build เพราะไม่ได้แก้ runtime/UI

**ขอบเขตและคิวต่อ:** ไม่สร้าง player identities จาก132selections, ไม่เพิ่ม player performances/รายงาน/assists/season totals และไม่เปิดข้อมูลใหม่บนหน้าเว็บ. คนสี่ candidates/Patcharapol collision/127 unmatched selections ยังต้อง review ตาม [Roadmap](../../PROJECT_PM_ROADMAP.md). ห้าม replay foundation66 หรือ event6 หลัง checkpointนี้; ถ้าการบันทึกในอนาคตตอบกลับไม่ชัด ให้ตรวจ complete/absent/partial ก่อน ไม่ retry/ลบอัตโนมัติ การย้อนถาวรต้องอนุมัติแยกและตรวจ incoming dependencies ใหม่. เก็บ approval/rehearsal/crosswalk/commit evidence แยก ไม่เขียนทับประวัติ

### Muangthong/Chiangmai roster gap recheck — 7 October 2026

หลัง subagent ไม่สามารถเปิด browser ได้ main เปิด official pages ในแท็บชั่วคราวแยกจากแอป local และตรวจ UI จริงแบบอ่านอย่างเดียว ไม่โหลดผ่าน endpoint ที่เดาหรือ bypass ข้อจำกัด เลือก season ออกแล้วกลับ **2026/2027 → BYD SEAL 5 LEAGUE II 2026/27** เพื่อแก้ initial tournament selector ว่างก่อนอ่านตาราง:

| Official page | สิ่งที่พบใน Players | ข้อจำกัด / เก็บรายงานเดิม |
|---|---|---|
| [Muangthong United · club 106 / team 7145 / edition 226](https://thaileague.co.th/club-details/224?club=106&tournamentTeam=7145&tournament=226) | 30 rows, ไม่พบ #39 หรือ `KRITTAPAK SEANGSAWAT`; ไม่พบ pagination controls ใน UI ที่ตรวจ | รายงาน local 1/14/21 ยังเก็บ selection นี้ ไม่ตีความว่ารายงานผิด/นักเตะย้ายออก/ไม่มีสิทธิ์ลงทะเบียน |
| [Chiangmai United · club 127 / team 7136 / edition 226](https://thaileague.co.th/club-details/224?club=127&tournamentTeam=7136&tournament=226) | 35 rows, ไม่พบ #70 หรือ `YURI MARTINS ROQUE`; ไม่พบ pagination controls ใน UI ที่ตรวจ | รายงาน local 3 ยังเก็บ selection นี้; ไม่ใช้การไม่พบในตารางหนึ่งเป็นคำสั่งลบหรือหลักฐาน canonical identity |

นี่คือความต่างระหว่าง dated matchday observations กับ Players view ที่ตรวจสด ไม่ใช่การตรวจ PDF ต้นฉบับใหม่หรือสรุปสาเหตุจากทางการ ไม่เปลี่ยน raw snapshots/season totals/DB และไม่สร้างนักเตะใหม่ แท็บแหล่งข้อมูลชั่วคราวปิดแล้ว; ผลนี้ไม่ครอบคลุมทุกทีม/ทุกฤดูกาล

### ผลต่อแผนและสิ่งที่ยังต้องพิสูจน์

| เรื่อง | งานตรวจถัดไปก่อนรับข้อมูลครบ |
|---|---|
| Edition/stage inventory | T2 ปีก่อนปิด filtered pagination/count gate แล้วตาม follow-up 9 ต.ค.; เหลือความหมาย/lineage ของ 35804 และรายการนอก filter, เดิน editions อื่นรวม 4 T3 records / 94 FA records; สำรวจ future cup stages โดยไม่ถือว่ายังไม่ลง = ไม่มีแข่ง |
| สโมสรและทะเบียน | เทียบ announced participants กับ published IDs โดยเฉพาะสองถ้วยปัจจุบัน; หาทะเบียน/roster รวมคนไม่ลงเล่นทุกทีมทั้งสองปี มี effective dates/competition membership ไม่เอาสังกัดปัจจุบันใส่อดีต |
| Report/field availability | เปิดอย่างน้อย Starting List + Report ปีก่อนต่อรายการและ edge cases; นับ actual available/parse failed/conflict/missing โดยไม่ใช้จำนวนผลแทน PDF count |
| Goals/cards/substitutions | ยืนยัน regular goals/own goals/penalties/shoot-out, second yellow/direct red, stoppage/extra time; ไม่ทำ minutes จากการเดาเวลาเปลี่ยนตัว |
| Assists/captain/rankings | หา evidence รายคน/รายนัดหรือ season aggregate ที่ยืนยัน semantics และ coverage; ถ้าไม่พบให้บอกช่องว่างและคุยเจ้าของ ไม่เปลี่ยนเป็น 0 หรือจัดอันดับ subset เป็นทั้งลีก |
| อัปเดตหลังเกม | วัด observed-at/status/report-ready/corrected-at แยก source delay กับ processing delay; ตอนนี้ไม่มี SLA หรือหลักฐานว่าผลที่หยุด 20 ก.ย. เกิดจากความล่าช้าเท่าไร |
| ความเสถียรและการใช้ | ยังไม่พบ documented API SLA/retention/rate limits/สิทธิ์แจกจ่าย; ใช้ cache/backoff และวิธีที่อนุญาตหลังตกลงขอบเขต ไม่แก้403หรืออ้าง browser HTTP200เป็นใบอนุญาต bulk fetch |

**ข้อสรุป PM:** เส้นทางข้อมูลฟรีมีจริงทั้งสองฤดูกาล แต่ข้อมูลทั้งหมดที่เจ้าของต้องการยังไม่พร้อมจากการตรวจนี้ งานภาพเดินต่อได้; การขยายข้อมูล/รับรุ่นต้องปิดช่องว่างหรือคุยข้อจำกัดกับเจ้าของ ไม่ลด scope เอง และไม่สัญญาว่าสองฤดูกาลครบภายในเดือนนี้ก่อนพิสูจน์

หมายเหตุวิธีตรวจ: subagents เคยชนกันใน browser tab เดียวระหว่างเลือกฤดูกาล จึงแยกช่วงตรวจและยืนยัน query context ก่อนบันทึกผลสุดท้าย การเปลี่ยน selection ช่วงนั้น **ไม่ใช่หลักฐาน defect ของเว็บไซต์ทางการ** Shell/web reader บางช่องทางอ่าน provider ไม่สำเร็จแต่ browser อ่านได้ ไม่อนุมานว่าข้อมูลไม่มี

---

<details>
<summary>ประวัติการตรวจ 27 กันยายน 2026 — ตัวเลขและจุดพักเดิม ไม่ใช่สถานะ coverage ปัจจุบัน</summary>

ตรวจ 27 กันยายน 2026 · สถานะ **INITIAL DISCOVERY / PARTIAL**

ขอบเขตตรวจครั้งนี้: หน้าสาธารณะ thaileague.co.th ผ่าน browser + inventory T2 ใน repository ไม่ได้ import DB หรือเปิด scheduler ไม่ได้ตรวจครบทุกทีม/ทุกนัด

## Scope ที่ใช้ทำงาน

ใช้ 2026/2027 เป็นฤดูกาลนำร่องตามข้อมูลปัจจุบันของโปรเจกต์ ไม่ถือว่าเจ้าของอนุมัติให้ตัดประวัติย้อนหลังออกถาวร

| รายการ | หลักฐานในฤดูกาลที่เลือก | โปรแกรม/ผล | นักเตะ | รายงานรายนัด | สถานะ coverage |
|---|---|---|---|---|---|
| T1 | BYD SEALION 6 LEAGUE I 2026/27 | พบรายการจริง | ตรวจตัวอย่างบุรีรัมย์แล้ว | พบปุ่ม TH/EN Starting List และ Match Report ในผลตัวอย่าง ยังไม่เปิด PDF | sampled; ยังไม่นับครบ |
| T2 | BYD SEAL 5 LEAGUE II 2026/27 | local snapshot 306 นัด | 633 observations ของ 17 คู่แข่ง + own-club แยก | local published 35/36 completed snapshot | local pilot; ไม่ใช่ยอดสดวันนี้ |
| T3 | BYD DOLPHIN LEAGUE III 2026/27 | พบโปรแกรมและผลตัวอย่าง | ยังไม่ตรวจ roster รอบนี้ | พบปุ่มรายงาน TH/EN ตัวอย่าง ยังไม่เปิด PDF | sampled; ยังไม่นับครบทุกโซน |
| FA Cup | CHANG FA CUP 2026/27 | พบผล QUALIFICATION ROUND; Fixtures แสดง No Data Found หลังโหลด | ยังไม่ตรวจทะเบียนรายรายการ | พบปุ่มรายงาน TH/EN ตัวอย่าง | sampled; ไม่สรุปว่าไม่มีโปรแกรมทั้งฤดูกาล |
| League Cup | MUANGTHAI CUP 2026/27 | พบผล QUALIFIERS 2nd ROUND และโปรแกรมตกค้าง | ยังไม่ตรวจทะเบียนรายรายการ | พบปุ่มรายงาน TH/EN ตัวอย่าง | sampled; ยังไม่นับครบ |

เมนูยังมี PEA U-21 YOUNGSTER LEAGUE 2026/27 แต่ยังไม่รวมอัตโนมัติใน scope ฟุตบอลชายทีมชุดใหญ่ รายการถ้วยอื่นที่ไม่มีในเมนูนี้ยังต้องสำรวจ จึงไม่อ้างว่าตารางนี้เป็นบอลถ้วยไทยทั้งหมด

## Evidence และวิธีทำซ้ำ

1. เปิด [Fixtures entry](https://thaileague.co.th/fixtures/175) ถูกเปลี่ยนเป็น [Fixtures /224](https://thaileague.co.th/fixtures/224) และแสดงฤดูกาล 2026/2027
2. เปิด Tournament พบตัวเลือกทั้งห้ารายการในตารางและ U-21; เปลี่ยนตัวเลือกผ่าน UI ไม่เดา tournament IDs
3. เลือก T3 พบ Region: NORTH, NORTHEAST, EAST, CENTRAL, WEST, SOUTH; นี่คือรายการตัวเลือกที่เห็น ไม่ใช่การรับรองว่าเป็นโครงสร้างครบทุก stage ในอนาคต
4. [Results /224](https://thaileague.co.th/results/224): ต้องเลือก Tournament ซ้ำเมื่อเปลี่ยนหน้า จาก Fixtures ที่เลือกบอลถ้วยแล้วคลิก Results กลับมาเป็น T1
5. [Clubs /224](https://thaileague.co.th/clubs/224) แสดงการ์ด T1 16 ทีม; ตรวจเพียงการ์ด ไม่ใช่ roster ครบ 16 ทีม
6. [Buriram sample](https://thaileague.co.th/club-details/224?club=11&tournamentTeam=7112&tournament=224): พบตารางนักเตะหลังโหลด มีเลขเสื้อ ชื่อ ตำแหน่ง ประเทศ MP Goals Yellow Red Minutes Line Up On Bench In Out Goal Against Total Assist Clean Sheet Penalty Goal Penalty Missed Own Goal Man of the Match

ตัวอย่างรายงานที่พบปุ่ม enabled (ยังไม่รับรองเนื้อหา PDF): T1 True Bangkok–BG Pathum วันที่ 20 ก.ย.; T3 Chiangmai–Paknampho วันที่ 26 ก.ย.; FA Cup Nara–Chiangmai United วันที่ 23 ก.ย.; Muangthai Cup Nakhonsi–Nara วันที่ 13 ก.ย. 2026

## สิ่งที่มีผลโดยตรงต่อ parser

- **Async loading:** พบ No Data Found ก่อนรายการโหลดในหน้า T1 และพบรายการเก่าค้างชั่วคราวหลังเปลี่ยน Tournament ต้องตรวจ loading/filter/result context ก่อนบันทึก ห้ามยอมรับแค่ selected label
- **Context reset:** URL /224 ไม่ได้ยืนยัน tournament ที่เลือกในตัวกรองเสมอ ต้องเก็บ selected season/tournament/region/page คู่กับ raw capture
- **Upcoming 0:0:** กล่อง Fixtures ในหน้าบุรีรัมย์แสดง 0:0 สำหรับนัดอนาคต ห้าม normalize เป็นผลเสมอ; status/section ต้องกำกับ score
- **Name duplication:** accessibility text รวม image alt กับชื่อเต็ม ทำให้เห็นชื่อหน้าซ้ำ ต้องอ่าน cell text ที่ถูกต้อง ไม่ใช้ทั้ง row เป็นชื่อ
- **Nested cells:** ช่อง Red มี SFP/VC ซ้อนอยู่ ห้าม split row ด้วยช่องว่างแล้วเลื่อนคอลัมน์
- **Cup outcomes:** ผลตัวอย่างบอลถ้วยมี 1:1; ต้องตรวจ PDF/ผล shootout ก่อนสรุปผู้ชนะ ไม่เดาผู้ผ่านรอบจากสกอร์หน้าการ์ด
- **Stat semantics:** พบค่าจริงในตารางบุรีรัมย์ เช่น Minutes ไม่ได้ว่างทั้งหมด แต่ header/เลขศูนย์ไม่ยืนยันว่าแต่ละสถิติเก็บครบ ต้องเทียบรายงานก่อนใช้คำนวณหรือรับรอง coverage
- **Registrations:** Players table ไม่ได้ยืนยันทะเบียนที่มีสิทธิ์ลงรายการนั้นครบทั้งหมด และไม่ให้ merge นักเตะจากชื่อ/เบอร์โดยอัตโนมัติ

## ความครบที่ยังต้องพิสูจน์

| งาน | หลักฐานที่ต้องได้ก่อนผ่าน |
|---|---|
| Competition inventory | รายการถ้วยที่เกี่ยวข้อง + edition IDs ที่สังเกตจริง + participant/stage counts |
| Match inventory | เดิน pagination ครบ แยก upcoming/completed/เลื่อน/ยกเลิก และรายการซ้ำ |
| Report availability | จำนวน completed ที่เปิด Starting List/Report ได้จริง แยก PDF unavailable / parse failed / conflict |
| Player coverage | ตรวจทุก club/page, identity candidates, roster observation date และทะเบียนเมื่อมีหลักฐาน |
| Bio coverage | ตรวจวันเกิด/ส่วนสูง/เท้าจากหน้า detail หรือเอกสาร ไม่อนุมานจาก player table |
| Stats coverage | รายการ field ต่อรายการ/ฤดูกาล พร้อม missing semantics และความสอดคล้องกับ match facts |
| Operational permission | วิธีรับข้อมูลที่อนุญาตและข้อจำกัดความถี่ ก่อนเปิด automated fetch; public access ไม่เท่ากับ license แจกจ่าย |

## เลือกชุดทดสอบ pipeline

เริ่มจาก T2 report ที่ตรวจผ่านใน local registry เพื่อทดสอบ identity/revision/idempotency โดยไม่ต้องรอเก็บทั้งประเทศ จากนั้นเพิ่ม T1, T3, FA Cup และ Muangthai Cup อย่างละหนึ่งรายงานที่เปิดตรวจแล้ว

บอลถ้วยต้องมีเคส shootout/extra time เมื่อพบหลักฐานจริง; หากใช้ synthetic test ให้ติดป้าย test fixture ชัด และห้ามเผยแพร่เป็นข้อมูลฟุตบอลจริง

PIPE-01 ยังไม่ complete: รอบนี้ค้นพบทางเข้าข้อมูลและ failure modes; งานถัดไปคือเก็บ denominator ครบแต่ละรายการและเปิดตรวจ PDF/roster เพิ่มตามตาราง ไม่ข้ามไป bulk import

อ้างอิง local: [T2 rosters](../../TEAM_SQUAD_COVERAGE.md), [T2 reports](../../MATCH_REPORT_BATCH_COVERAGE.md), [Post-match plan](../../THAI_FOOTBALL_POST_MATCH_PLAN.md)

## Offline coverage auditor — 27 กันยายน 2026

เพิ่ม `scripts/audit-football-coverage.mjs` สำหรับนับชุดที่ application ประกาศใช้จริง ไม่เหมารวมทุก JSON ใน staging เป็น published และตรวจ SHA-256 ของ PDF ที่อ้างถึง

รันจาก repository: `node scripts/audit-football-coverage.mjs`

- ไม่มี network, database, credentials หรือ file write
- CLI ส่ง JSON และ exit code 1 เมื่อพบ integrity/review errors; ณ รอบนี้ exit 1 เป็นผลที่คาดจาก checksum เดิมที่ขาด ไม่ใช่ crash
- นับเฉพาะ `listed_result` เป็นผลแข่ง ไม่ใช้ score 0:0 ตัดสินสถานะ
- ตรวจฤดูกาล, club membership ของ roster, จำนวนแถวเทียบ pageCounts, registry drift, fixture/report ซ้ำ, score conflicts และเอกสารต้นฉบับ
- Review join ด้วยฤดูกาล/วัน/ทีมใช้เฉพาะ snapshot audit นี้ ไม่ใช่ canonical fixture ID หรือกฎจับคู่ replay/cup
- T1/T3/ถ้วยยังเป็น discovery-only; expected counts และ registered-player denominator เป็น null ไม่แสดง 0%/100% โดยไม่มีหลักฐาน

| ผลตรวจไฟล์ปัจจุบัน | จำนวน |
|---|---:|
| ทีมใน fixtures | 18 |
| โปรแกรมทั้งหมด | 306 |
| listed results | 36 |
| published reports ที่จับคู่วัน/ทีม/ผลได้ | 35 |
| สโมสรใน opponent-roster registry | 17 |
| player observations (ไม่ใช่ unique canonical players) | 633 |
| PDF references ที่ checksum ตรงกับค่าบันทึก | 67 |
| PDF references ที่ยังไม่มี checksum เดิม | 4 |

17 rosters ไม่รวม own-club Police Tero ที่ใช้ Squad เดิม ไม่ตีความว่า own-club ไม่มีข้อมูล

### Review queue ที่พบจริง

1. เมืองเลย–แพร่ 17 ก.ย. 2026 ยังไม่มี published report ที่ยอมรับได้ ตาม conflict เดิม ไม่สร้างรายละเอียดชดเชย
2. `match-29` และ `match-36` มี PDF รวม 4 ไฟล์ แต่ lineage เดิมเป็นชื่อไฟล์ ไม่มี recorded checksum ตัวตรวจรายงาน hash ปัจจุบันเพื่อช่วยตรวจได้ แต่ไม่ถือว่า hash ที่เพิ่งคำนวณพิสูจน์ความถูกต้องย้อนหลัง ห้ามเติมค่าแล้วอ้างว่าเทียบต้นฉบับผ่านโดยไม่ได้ตรวจ
3. ทุก roster เป็น observations ไม่ใช่ verified registration; canonical-player count ยังไม่ทราบ

Tests: 14 เคส auditor + readiness/mapping/report regression รวม **64 ผ่าน**. เพิ่ม CLI integration test ว่าออก JSON และ exit 1 ตาม review gaps จริง; รายงานซ้ำหรือสกอร์ผิดแม้ตรงกันทั้งสองฝั่งจะไม่นับเป็น linked coverage. การทดสอบยืนยันว่า review gaps ถูกตรวจพบ ไม่ใช่รับรองว่าข้อมูลทั้งหมดผ่าน import gate

งานที่ยังต้องทำต่อ: ตรวจยอดครบทุกหน้า T1/T3/ถ้วยและเนื้อหา PDF, ยืนยันทะเบียน/ตัวตนนักเตะ, ตรวจหลักฐาน legacy 4 ไฟล์ ก่อนนำเข้าสู่ pipeline จริง ไม่มีการเปลี่ยน UI หรือ football facts ในรอบ auditor นี้

## จุดพักตามคำขอเจ้าของ — 27 กันยายน 2026

ปิดงานย่อย offline auditor แล้ว (64 tests ผ่าน; application build ผ่านในรอบก่อนหน้า ไม่มี application code เปลี่ยนในรอบปิดงาน) และหยุดเพื่อคุยกับเจ้าของ ไม่เริ่ม import, scheduler หรือเก็บข้อมูลชุดใหม่ต่อโดยเงียบ ๆ

PIPE-01 ทั้งหมดยัง PARTIAL ไม่ใช่เสร็จทั้ง pipeline. ประเด็นที่จะคุย: ฤดูกาลนำร่อง/ย้อนหลัง, รายการบอลถ้วยเพิ่มเติม และลำดับความสำคัญระหว่างทะเบียนนักเตะกับรายละเอียดรายนัด ส่วนข้อมูล legacy ที่ขาด checksum เก็บเป็น review queue ไม่กั้นการออกแบบส่วนที่เป็นอิสระ

</details>
