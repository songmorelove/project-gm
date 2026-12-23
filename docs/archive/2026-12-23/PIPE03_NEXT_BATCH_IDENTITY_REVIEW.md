# PIPE-03 — คิวตรวจนักเตะ 4 นัดถัดไป

> อัปเดตถัดจากคิวด้านล่าง: [Four-match rehearsal checkpoint](PIPE03_NEXT4_REHEARSAL_CHECKPOINT.md) ตรวจ DOB และ canonical crosswalk แล้ว ได้ 70 reviewed selections / 37 existing players สำหรับ rollback rehearsal เท่านั้น อีก 106 selections ยังไม่อนุมัติ identity. ตาราง candidate ด้านล่างเป็นหลักฐานขั้นก่อนหน้า ไม่ใช่สถานะล่าสุดหรือจำนวนคนที่จะสร้างใหม่

30 กันยายน 2026 · Local evidence review · ยังไม่ใช่การอนุมัติ identity/import

ตรวจ 4 รายงาน รวม 176 รายการตัวจริง/สำรอง เทียบข้อมูลอ้างอิงเดิม 75 รายการ
115 กลุ่มชื่อ+สโมสรเป็นกลุ่ม observation เท่านั้น ไม่ใช่จำนวนคนที่ยืนยันแล้ว ไม่มี canonical binding ใหม่

Reference inventory fingerprint: `3e6a2b812a78aa3288218025c2aabae3b03093a0ee670d1b249e36ef07503b25`

ข้อมูลอ้างอิงมาจาก ENG006 snapshot ที่ตรวจ checksum และ committed match-35 bridge ไม่ใช่การอ่านฐานสดในรอบนี้
ตรวจ PDF Starting List และ Match Report ทั้ง 8 ไฟล์กับ lineage hash ก่อนสร้างคิวนี้ ชื่อตรงไม่ใช่หลักฐานว่าเป็นคนเดียวกัน; ไม่ใช้ fuzzy matching หรือสร้าง ID จากเบอร์เสื้อ

| รายงาน | รายการ | ตัวจริง | ชื่อ+สโมสรตรง 1 candidate | ไม่พบชื่อที่ตรง |
|---|---:|---:|---:|---:|
| 6 | 44 | 22 | 13 | 31 |
| 10 | 46 | 22 | 36 | 10 |
| 20 | 42 | 22 | 13 | 29 |
| 29 | 44 | 22 | 12 | 32 |

Candidate = คิวตรวจหลักฐานเพิ่ม ไม่ใช่ identity ที่อนุมัติ ส่วน “ยังไม่พบ” ไม่ได้แปลว่าเป็นนักเตะใหม่ในฐานแน่นอน อาจสะกดต่างหรือใช้คนละภาษา

ขั้นถัดไป: เทียบหลักฐานรายบุคคล/วันเกิด/สังกัดที่มีจริง, ยืนยัน provider team → canonical club, แล้วจึงเสนอ exact delta ไม่มีการคำนวณนาที แอสซิสต์ หรือเรตติ้งเพิ่ม

ดูเลขแมตช์จาก API และ gate ที่ยังเหลือใน [Provider event evidence](../../PIPE03_NEXT_PROVIDER_EVENTS.md)

## คิวรายคน

### รายงาน 6: Police Tero FC — MUANG LOEI UNITED

Report JSON fingerprint: `d108bf396dae638d18c010e73bdad2dfc733d4c12a0854c2d55633b2cb092098`

| ฝั่ง | เบอร์ | ชื่อตามรายงาน | ตัวจริง | Candidate ที่ต้องตรวจ | เบอร์ตรงอ้างอิง |
|---|---:|---|---|---|---|
| home | 3 | JEFERSON DE SOUSA FERREIRA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 6 | SATTAWAS LEELA | ใช่ | PLY_000017 | ตรง |
| home | 7 | VALDOMIRO SOARES EGGRES | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 9 | PEDRO HENRIQUE CORTES OLIVEIRA GOIS | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 11 | KEI SANO | ใช่ | PLY_000024 | ไม่ทราบ |
| home | 13 | HEMMARAS PHUMMARIN | ใช่ | PLY_000015 | ไม่ทราบ |
| home | 17 | THANAKORN SINGKHOKKRUAD | ใช่ | PLY_000010 | ไม่ทราบ |
| home | 18 | ANIPONG KIJKAM | ใช่ | PLY_000001 | ตรง |
| home | 19 | SIRAWAT KAEWMANEEWAN | ใช่ | PLY_000025 | ไม่ตรง |
| home | 21 | EAKAPHAT JAENOODUANG | ใช่ | PLY_000012 | ไม่ทราบ |
| home | 23 | THANACHAI NATHANAKOOL | ใช่ | PLY_000004 | ไม่ทราบ |
| home | 2 | SPHON NOIWONG | สำรอง | PLY_000011 | ไม่ตรง |
| home | 4 | THANAKON SATHANPHONG | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 5 | KITPHOM BUNSAN | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 8 | THEERAPAT KAEWPHUNG | สำรอง | PLY_000018 | ไม่ทราบ |
| home | 14 | THANAKRIT TONDEE | สำรอง | PLY_000030 | ไม่ตรง |
| home | 16 | Nakarin Woochueku | สำรอง | PLY_000019 | ไม่ทราบ |
| home | 20 | KEMACHART SUKTO | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 22 | DATCHRIT CHOTICHUTIPISAL | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 24 | PATCHARAPOL INTANEE | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 30 | ISSAMA-AIN YAPRAJAN | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 66 | JIRATTIKARN VAPILAI | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 99 | SURIYA MAHASARN | สำรอง | PLY_000003 | ตรง |
| away | 7 | SEUNGWON LEE | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 8 | NOPPHON PHONKAM | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 9 | TARA NDAO | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 17 | JANSADA KANHA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 23 | APHIWAT CHAENBAN | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 27 | YANNARIT SUKCHAROEN | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 28 | RUAN SANTOS QUADROS DE ALMEIDA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 35 | PIROT EAMMAK | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 41 | THIAGO DUCHATSCH MOREIRA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 47 | ANUCHA KAEOKANHA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 88 | WORRARIT MUNGKHUN | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 4 | WORAWUT NAMVECH | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 10 | TANA CHANABUT | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 11 | TEERAPONG MALAI | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 18 | ANUWAT PHIKULSRI | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 22 | WINITON DUANGCHAI | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 24 | Rachata Chanlao | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 26 | NARATIP YOUGPROMMA | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 45 | APHIRAK SUANKAN | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 80 | JAKKAPHAT PHUTTHONGSRI | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 97 | PUNTAKID POMBUPPA | สำรอง | ยังไม่พบชื่อที่ตรง | — |

### รายงาน 10: PATTAYA UNITED — Police Tero FC

Report JSON fingerprint: `19b67bc2843ad4afe67250f7d435fd4e7341080845e98f226a1ec9beedf331f2`

| ฝั่ง | เบอร์ | ชื่อตามรายงาน | ตัวจริง | Candidate ที่ต้องตรวจ | เบอร์ตรงอ้างอิง |
|---|---:|---|---|---|---|
| home | 1 | VARUTH WONGSOMSAK | ใช่ | PLY_000039 | ตรง |
| home | 4 | PHARANYU UPALA | ใช่ | PLY_000047 | ตรง |
| home | 5 | EVSON PATRICIO VASCONCELOS DO NASCIMENTO | ใช่ | PLY_000031 | ตรง |
| home | 8 | THANAPONG BOONTAB | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 10 | MERITAN SHABANI | ใช่ | PLY_000032 | ตรง |
| home | 15 | NOPPANON KOTCHPALAYUK | ใช่ | PLY_000043 | ตรง |
| home | 23 | SOMKID CHAMNARNSILP | ใช่ | PLY_000044 | ตรง |
| home | 39 | SUPRAVEE MIPRATHANG | ใช่ | PLY_000046 | ตรง |
| home | 70 | TIAGO OLIVEIRA DE SOUZA | ใช่ | PLY_000033 | ตรง |
| home | 77 | ANDRE LUIS LEITE | ใช่ | PLY_000034 | ตรง |
| home | 95 | APHIWAT HANCHAI | ใช่ | PLY_000057 | ตรง |
| home | 6 | YOTSAKORN NATTHASIT | สำรอง | PLY_000040 | ตรง |
| home | 7 | KARN JORATES | สำรอง | PLY_000041 | ตรง |
| home | 11 | RATTAPONG PROMLA | สำรอง | PLY_000042 | ตรง |
| home | 17 | GORAWIT WONGKRAI | สำรอง | PLY_000049 | ตรง |
| home | 19 | THITIKIT SAMERJAI | สำรอง | PLY_000050 | ตรง |
| home | 20 | JIRAPONG PUNGVIRAVONG | สำรอง | PLY_000051 | ตรง |
| home | 22 | THAMMAYUT RAKBUN | สำรอง | PLY_000052 | ตรง |
| home | 24 | JONAH NATAN DUCHOWNY | สำรอง | PLY_000053 | ตรง |
| home | 27 | NAVAPAN THIANCHAI | สำรอง | PLY_000054 | ตรง |
| home | 34 | NARONGRIT BOONSUK | สำรอง | PLY_000045 | ตรง |
| home | 36 | TANED BENYAPAD | สำรอง | PLY_000055 | ตรง |
| home | 89 | CHANOTHAI KONGMENG | สำรอง | PLY_000056 | ตรง |
| away | 3 | JEFERSON DE SOUSA FERREIRA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 6 | SATTAWAS LEELA | ใช่ | PLY_000017 | ตรง |
| away | 7 | VALDOMIRO SOARES EGGRES | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 8 | THEERAPAT KAEWPHUNG | ใช่ | PLY_000018 | ไม่ทราบ |
| away | 11 | KEI SANO | ใช่ | PLY_000024 | ไม่ทราบ |
| away | 13 | HEMMARAS PHUMMARIN | ใช่ | PLY_000015 | ไม่ทราบ |
| away | 17 | THANAKORN SINGKHOKKRUAD | ใช่ | PLY_000010 | ไม่ทราบ |
| away | 18 | ANIPONG KIJKAM | ใช่ | PLY_000001 | ตรง |
| away | 19 | SIRAWAT KAEWMANEEWAN | ใช่ | PLY_000025 | ไม่ตรง |
| away | 21 | EAKAPHAT JAENOODUANG | ใช่ | PLY_000012 | ไม่ทราบ |
| away | 23 | THANACHAI NATHANAKOOL | ใช่ | PLY_000004 | ไม่ทราบ |
| away | 2 | SPHON NOIWONG | สำรอง | PLY_000011 | ไม่ตรง |
| away | 4 | THANAKON SATHANPHONG | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 5 | KITPHOM BUNSAN | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 10 | SIAM YAPP | สำรอง | PLY_000023 | ไม่ทราบ |
| away | 16 | Nakarin Woochueku | สำรอง | PLY_000019 | ไม่ทราบ |
| away | 20 | KEMACHART SUKTO | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 22 | DATCHRIT CHOTICHUTIPISAL | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 24 | PATCHARAPOL INTANEE | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 30 | ISSAMA-AIN YAPRAJAN | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 47 | APIDET JANNGAM | สำรอง | PLY_000022 | ไม่ทราบ |
| away | 66 | JIRATTIKARN VAPILAI | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 99 | SURIYA MAHASARN | สำรอง | PLY_000003 | ตรง |

### รายงาน 20: Police Tero FC — SONGKHLA FC

Report JSON fingerprint: `673957a9813b1f9855f2217c8ab55a1d32565366224b14b257f0c2ecbda20801`

| ฝั่ง | เบอร์ | ชื่อตามรายงาน | ตัวจริง | Candidate ที่ต้องตรวจ | เบอร์ตรงอ้างอิง |
|---|---:|---|---|---|---|
| home | 3 | JEFERSON DE SOUSA FERREIRA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 6 | SATTAWAS LEELA | ใช่ | PLY_000017 | ตรง |
| home | 7 | VALDOMIRO SOARES EGGRES | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 13 | HEMMARAS PHUMMARIN | ใช่ | PLY_000015 | ไม่ทราบ |
| home | 17 | THANAKORN SINGKHOKKRUAD | ใช่ | PLY_000010 | ไม่ทราบ |
| home | 18 | ANIPONG KIJKAM | ใช่ | PLY_000001 | ตรง |
| home | 19 | SIRAWAT KAEWMANEEWAN | ใช่ | PLY_000025 | ไม่ตรง |
| home | 21 | EAKAPHAT JAENOODUANG | ใช่ | PLY_000012 | ไม่ทราบ |
| home | 23 | THANACHAI NATHANAKOOL | ใช่ | PLY_000004 | ไม่ทราบ |
| home | 47 | APIDET JANNGAM | ใช่ | PLY_000022 | ไม่ทราบ |
| home | 66 | JIRATTIKARN VAPILAI | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 2 | SPHON NOIWONG | สำรอง | PLY_000011 | ไม่ตรง |
| home | 4 | THANAKON SATHANPHONG | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 5 | KITPHOM BUNSAN | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 14 | THANAKRIT TONDEE | สำรอง | PLY_000030 | ไม่ตรง |
| home | 16 | Nakarin Woochueku | สำรอง | PLY_000019 | ไม่ทราบ |
| home | 20 | KEMACHART SUKTO | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 22 | DATCHRIT CHOTICHUTIPISAL | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 24 | PATCHARAPOL INTANEE | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 25 | KRITTIN KONTRONG | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 27 | APICHON KRAIYAWONG | สำรอง | PLY_000014 | ตรง |
| home | 30 | ISSAMA-AIN YAPRAJAN | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 99 | SURIYA MAHASARN | สำรอง | PLY_000003 | ตรง |
| away | 1 | JIRUNPONG THAMMASIHA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 6 | NOBPARUT RAKSACHUM | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 9 | AMARILDO DE ANDRADE PEDRO JUNIOR | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 11 | THIAGO RODRIGUES DA SILVA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 18 | TACHANON NAKARAWONG | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 27 | ALEX FLAVIO SANTOS LUZ | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 30 | THEPPITAK PHOLJUANG | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 31 | SAMPAN KESI | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 39 | WARADORN UN ART | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 69 | RITTIPORN WHANCHUEN | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 91 | PHONGSAKON TRISAT | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 4 | SITTHICHAI CHIMRUEANG | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 5 | ABDULHAFIS NIBU | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 7 | STEEVEN JEEL LANGIL | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 10 | SARAWUT THONGKOT | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 19 | BASREE SANRON | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 24 | NIRAS BU-NGA | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 50 | JEDTARIN BUNCHOD | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 73 | Lennard Chantawat Wurster | สำรอง | ยังไม่พบชื่อที่ตรง | — |

### รายงาน 29: Khon Kaen United — Police Tero FC

Report JSON fingerprint: `441c75cda93a3d55b7cfdf6822535cfbc169bcef277926761d41ef7d3c27096b`

| ฝั่ง | เบอร์ | ชื่อตามรายงาน | ตัวจริง | Candidate ที่ต้องตรวจ | เบอร์ตรงอ้างอิง |
|---|---:|---|---|---|---|
| home | 5 | WASUSIWAKIT PHOSRIRIT | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 10 | ROSALVO CANDIDO ROSA JUNIOR | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 14 | KITTICHAI YAIDEE | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 19 | DAEHEE KWON | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 21 | PONGSAPARK TANGSAP | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 22 | JIRADET TAICHANKONG | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 26 | FLORIAN LAURENT MYCKAEL COSYN | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 36 | THANACHAI NOORACH | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 54 | PHALITCHOK CHITSOMPONG | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 70 | ALLAN NORBERT JEAN-CLAUDE CARNEVA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 99 | JETSADA BATCHARI | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| home | 2 | JAKKRAPONG SANMAHUNG | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 4 | RONNAYOD MINGMITWAN | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 7 | Veeraphong Aon-pean | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 11 | WATTHANA THONGKHAM | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 16 | PHANUPHON YATKRATHOK | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 17 | WEERAWAT JIRAPUKSIRI | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 24 | KITTIPAT INTHAWONG | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 27 | ONGSA SINGTHONG | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 55 | CHAINARONG BOONKERD | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 77 | JAKREE PANKAM | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 91 | SETTAWUT WONGSAI | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| home | 92 | CHITSANUPHONG CHOTI | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 3 | JEFERSON DE SOUSA FERREIRA | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 6 | SATTAWAS LEELA | ใช่ | PLY_000017 | ตรง |
| away | 7 | VALDOMIRO SOARES EGGRES | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 9 | PEDRO HENRIQUE CORTES OLIVEIRA GOIS | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 13 | HEMMARAS PHUMMARIN | ใช่ | PLY_000015 | ไม่ทราบ |
| away | 17 | THANAKORN SINGKHOKKRUAD | ใช่ | PLY_000010 | ไม่ทราบ |
| away | 18 | ANIPONG KIJKAM | ใช่ | PLY_000001 | ตรง |
| away | 19 | SIRAWAT KAEWMANEEWAN | ใช่ | PLY_000025 | ไม่ตรง |
| away | 21 | EAKAPHAT JAENOODUANG | ใช่ | PLY_000012 | ไม่ทราบ |
| away | 23 | THANACHAI NATHANAKOOL | ใช่ | PLY_000004 | ไม่ทราบ |
| away | 66 | JIRATTIKARN VAPILAI | ใช่ | ยังไม่พบชื่อที่ตรง | — |
| away | 2 | SPHON NOIWONG | สำรอง | PLY_000011 | ไม่ตรง |
| away | 4 | THANAKON SATHANPHONG | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 5 | KITPHOM BUNSAN | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 11 | KEI SANO | สำรอง | PLY_000024 | ไม่ทราบ |
| away | 16 | Nakarin Woochueku | สำรอง | PLY_000019 | ไม่ทราบ |
| away | 30 | ISSAMA-AIN YAPRAJAN | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 47 | APIDET JANNGAM | สำรอง | PLY_000022 | ไม่ทราบ |
| away | 70 | WONGSAKORN SAENRUECHA | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 77 | PAVARIT BOONMALERT | สำรอง | ยังไม่พบชื่อที่ตรง | — |
| away | 99 | SURIYA MAHASARN | สำรอง | PLY_000003 | ตรง |

## ตรวจซ้ำ

`node scripts/preview-next-batch-identities.mjs --summary`

`node --test tests/next-batch-identity-review.test.mjs tests/next-event-evidence.test.mjs`
