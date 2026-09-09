# Complete Project GM migration ledger inventory

Read-only hosted capture refreshed after approved correction: 2026-09-09; project fkfzuvuiqlvioamcnyqe. Local filenames are under supabase/migrations/. SHA256 is UTF-8 SQL; normalized comparison changes CRLF to LF and trims trailing whitespace only. All eight hosted bodies were retrieved, not inferred from names. Names only select candidates; body equality determines status. LOCAL-ONLY means absent from the ledger, not necessarily absent from the schema. Current-state baseline acceptance is separately documented in ENG014_COMPLETE_LEDGER_REPAIR_GATE.md; historical execution is not claimed.

| Local filename / purpose | Hosted version / name | Status |
|---|---|---|
| 202609030001_eng005_validation.sql | Absent / — | LOCAL-ONLY |
| 202609040001_eng006_squad_player_schema.sql | Absent / — | LOCAL-ONLY |
| 202609040002_eng006_squad_player_seed.sql | Absent / — | LOCAL-ONLY |
| 202609040003_eng006_nullable_position_compat.sql | Absent / — | LOCAL-ONLY |
| 202609040004_eng007_club_authorization.sql | Absent / — | LOCAL-ONLY |
| 202609040005_eng008_fixtures_competition_schema.sql | Absent / — | LOCAL-ONLY |
| 202609040006_eng008_fixtures_competition_seed.sql | Absent / — | LOCAL-ONLY |
| 202609050001_eng009_squad_depth.sql | 20260904191258 / eng009_squad_depth | VERSION-MISMATCH-BUT-BODY-EQUIVALENT |
| 202609050002_eng010_master_tactics.sql | 20260905141848 / eng010_master_tactics | VERSION-MISMATCH-BUT-BODY-EQUIVALENT |
| 20260906044555_eng011_fixture_plans.sql | 20260906102659 / eng011_fixture_plans | VERSION-MISMATCH-BUT-BODY-EQUIVALENT |
| 20260906184106_eng012_club_workspaces.sql | 20260907025331 / eng012_club_workspaces | VERSION-MISMATCH-BUT-BODY-EQUIVALENT |
| 20260907150519_eng013_competition_foundation.sql | 20260908140408 / eng013_competition_foundation | VERSION-MISMATCH-BUT-BODY-EQUIVALENT |
| 20260907174233_eng013_partial_verified_seed.sql | 20260908140421 / eng013_partial_verified_seed | VERSION-MISMATCH-BUT-BODY-EQUIVALENT |
| 20260908184148_eng014_player_foundation.sql | 20260909023458 / eng014_player_foundation | VERSION-MISMATCH-BUT-BODY-EQUIVALENT |
| 20260909130310_eng014_player_position_integrity_reconcile.sql | 20260909131934 / eng014_player_position_integrity_reconcile | VERSION-MISMATCH-BUT-BODY-EQUIVALENT |

## 202609030001_eng005_validation.sql

- Local raw SHA256: `043f8e7810c83d0819be68a4f0c8008ab9083b5a5e0776cbf7c96a3eb77d8122`
- Local normalized SHA256: `0659144151dd00ed021e476dfae58f77583fee80b95f461002ef27b4b6eeba17`
- Hosted stored SQL SHA256: Unavailable: no ledger row
- Hosted normalized SHA256: Unavailable
- Normalized body equivalence: UNVERIFIED; no hosted body available

## 202609040001_eng006_squad_player_schema.sql

- Local raw SHA256: `a1bd324cff775a61f48fe5ce73f0bcb85f7799518751e7735c7adbbc129abb5f`
- Local normalized SHA256: `7ecb2f1c417b92382f2a3a46d3f062dce0b7930b745e6022c64bf61fda200f29`
- Hosted stored SQL SHA256: Unavailable: no ledger row
- Hosted normalized SHA256: Unavailable
- Normalized body equivalence: UNVERIFIED; no hosted body available

## 202609040002_eng006_squad_player_seed.sql

- Local raw SHA256: `6a412905d6b63284e386338d923e59ae7426e43ababe59793b0f30fc171acec6`
- Local normalized SHA256: `426cd5d857edda3d5034b1e555b5ab83632122a2c8194c566329c2fbc32f0c4c`
- Hosted stored SQL SHA256: Unavailable: no ledger row
- Hosted normalized SHA256: Unavailable
- Normalized body equivalence: UNVERIFIED; no hosted body available

## 202609040003_eng006_nullable_position_compat.sql

- Local raw SHA256: `4542f75dc662762d2f2e0d892adf86deaaa680ac696347bdc067853a5569cbd7`
- Local normalized SHA256: `56de2b15d7eba7265e851588d4809b3fcfcdd55a47b3dcc0640e00434df1a3be`
- Hosted stored SQL SHA256: Unavailable: no ledger row
- Hosted normalized SHA256: Unavailable
- Normalized body equivalence: UNVERIFIED; no hosted body available

## 202609040004_eng007_club_authorization.sql

- Local raw SHA256: `a6ee70045a7c8f8b7afc7d1d2969906cd2ac78ba225ee16bb1985848b764ca35`
- Local normalized SHA256: `0f0921e551b1234cbbaec19775858ca844dbdabe8b41b61a270dbc072bdec1a2`
- Hosted stored SQL SHA256: Unavailable: no ledger row
- Hosted normalized SHA256: Unavailable
- Normalized body equivalence: UNVERIFIED; no hosted body available

## 202609040005_eng008_fixtures_competition_schema.sql

- Local raw SHA256: `41775b61f0e9ee7882bc159bee7ba6d9a43efe09aed06e0dbec6f22f3577c02b`
- Local normalized SHA256: `a48a50f533b2567349a63ecc9749a050590b1d685992d8d8a8fbd8bb173134e0`
- Hosted stored SQL SHA256: Unavailable: no ledger row
- Hosted normalized SHA256: Unavailable
- Normalized body equivalence: UNVERIFIED; no hosted body available

## 202609040006_eng008_fixtures_competition_seed.sql

- Local raw SHA256: `b294df6fe3cab6430a6f0232b72abc744079e90687c1d97b12d22127f986fae8`
- Local normalized SHA256: `b735bc341a94fc9b8821f131bd97e10f3a06000facfc43ba60fb325907ef97b8`
- Hosted stored SQL SHA256: Unavailable: no ledger row
- Hosted normalized SHA256: Unavailable
- Normalized body equivalence: UNVERIFIED; no hosted body available

## 202609050001_eng009_squad_depth.sql

- Local raw SHA256: `9c4dc97720fcd13db0afcb13e4fb700121597a4beb640351375273b02be4aebb`
- Local normalized SHA256: `708f34af0eb926b86c2f8857367db020125a1e948a23fcb26e9ce92d4665c038`
- Hosted stored SQL SHA256: `75fceb063edfde8db0b57f89e32a36d99951b160e11826912f944fa8ea44a92f`
- Hosted normalized SHA256: `708f34af0eb926b86c2f8857367db020125a1e948a23fcb26e9ce92d4665c038`
- Normalized body equivalence: EXACT MATCH

## 202609050002_eng010_master_tactics.sql

- Local raw SHA256: `1f0fcb9c710b39efe188ef0fbd4d2275f10cab31b17552976383f616fb539725`
- Local normalized SHA256: `adeacf3078ca25385d82c39ea5a7ba995185d6dddb34dbffefc5c6bff23803da`
- Hosted stored SQL SHA256: `195891f3c081f227c3912b59a24bc37b440c84d6be0cc1da34ee60397d3c8ea5`
- Hosted normalized SHA256: `adeacf3078ca25385d82c39ea5a7ba995185d6dddb34dbffefc5c6bff23803da`
- Normalized body equivalence: EXACT MATCH

## 20260906044555_eng011_fixture_plans.sql

- Local raw SHA256: `3ecf56d93e6594523e5b85428bde9c3f11b5164cc6fed8415dc3bbcdecc7d217`
- Local normalized SHA256: `8531593361985e461a91575394c5678cd2d6c504d851e37b1a3d87153638c7a9`
- Hosted stored SQL SHA256: `c2fbd1c87694d04220399efe64b47a309293203dd9e5fb546d4d9ef96f987eee`
- Hosted normalized SHA256: `8531593361985e461a91575394c5678cd2d6c504d851e37b1a3d87153638c7a9`
- Normalized body equivalence: EXACT MATCH

## 20260906184106_eng012_club_workspaces.sql

- Local raw SHA256: `9f8d729611fbceefa34e02edcc05c290ee8cb41e1fc48261f107d15ce5fffe11`
- Local normalized SHA256: `0c4ca037356d1d921f82015ca18617854a56079e5ff54717a6f74a8f1c1fbd52`
- Hosted stored SQL SHA256: `e8cb3cc5fe8c5c9a0ae440db8611b3ac0b1f872632048b36a47e417de09ea94c`
- Hosted normalized SHA256: `0c4ca037356d1d921f82015ca18617854a56079e5ff54717a6f74a8f1c1fbd52`
- Normalized body equivalence: EXACT MATCH

## 20260907150519_eng013_competition_foundation.sql

- Local raw SHA256: `cae81952ac9938f3bb7c7d0f6c1f0cd430cae3d49bb6738d3aefa87dd34a483b`
- Local normalized SHA256: `d54c8098c8901b10b6bd5fe216d23b8f1327541abed0edcf6436f1cab6a47ba6`
- Hosted stored SQL SHA256: `d54c8098c8901b10b6bd5fe216d23b8f1327541abed0edcf6436f1cab6a47ba6`
- Hosted normalized SHA256: `d54c8098c8901b10b6bd5fe216d23b8f1327541abed0edcf6436f1cab6a47ba6`
- Normalized body equivalence: EXACT MATCH

## 20260907174233_eng013_partial_verified_seed.sql

- Local raw SHA256: `aa2cbe9f20f6fa3834c6dddcf7bdbe0823147a7589128cef6305b777e06f4498`
- Local normalized SHA256: `7eb41678a5ce7b1df09f15034b52aa064abaa968b3b390aba250ffd669856ec8`
- Hosted stored SQL SHA256: `7eb41678a5ce7b1df09f15034b52aa064abaa968b3b390aba250ffd669856ec8`
- Hosted normalized SHA256: `7eb41678a5ce7b1df09f15034b52aa064abaa968b3b390aba250ffd669856ec8`
- Normalized body equivalence: EXACT MATCH

## 20260908184148_eng014_player_foundation.sql

- Local raw SHA256: `8267e41cfe8626bf6338c8bcfa23942765321050737106cf61685f5c8c797646`
- Local normalized SHA256: `f37430f3a589f67f57706ded0b0eaffa88e905604a0e797cfd7ab003bd38a29a`
- Hosted stored SQL SHA256: `d347617c2eb49964c0ecb2391c6b49b2b824c98bc62ffb418b3ade32147c477b`
- Hosted normalized SHA256: `f37430f3a589f67f57706ded0b0eaffa88e905604a0e797cfd7ab003bd38a29a`
- Normalized body equivalence: EXACT MATCH

## 20260909130310_eng014_player_position_integrity_reconcile.sql

- Local raw SHA256: `3f8f9ba2030c2ff9b81d3ba4faa541717b359be2259cb062d21a37970511ea22`
- Local normalized SHA256: `1b656b52985115dfbfe65b855023dae0030b280fa142bb5c44e22003e2c052f0`
- Hosted stored SQL SHA256: `3f8f9ba2030c2ff9b81d3ba4faa541717b359be2259cb062d21a37970511ea22`
- Hosted normalized SHA256: `1b656b52985115dfbfe65b855023dae0030b280fa142bb5c44e22003e2c052f0`
- Normalized body equivalence: EXACT MATCH

## Evidence and limits for missing history

- ENG005: validation table, RLS, owner policies, private bucket and four Storage policies present. Captured schema/constraints and grants in validation/migration-ledger-schema.json and migration-ledger-eng005.json. Hosted grants additionally include REFERENCES/TRIGGER/TRUNCATE for authenticated/service_role, not specified by the local file. Do not silently repair grants or claim historical execution equivalence.
- ENG006 schema: expected tables and surviving constraints captured, including nullable position_code and id primary key. Later migrations intentionally alter fields, metadata policies and views, so current structure is not an exact historical-body oracle.
- ENG006 seed: 30 Players, 30 positions (2 null codes); current full-row fingerprints match the approved baseline. This supports retained canonical results, not proof of every statement in the absent historical body.
- ENG006 compatibility: nullable position_code and id primary key match intended result. The revised base schema already has that state; current structure cannot distinguish whether the compatibility script itself ran. Historical execution remains UNVERIFIED.
- ENG007: authorization tables, RLS and policies captured; membership/assignment fingerprints unchanged. Later permission/catalogue extensions prevent asserting original whole-result equivalence from current presence alone.
- ENG008 schema/seed: tables and constraints captured; 17 Match full-row fingerprint and frozen import SHA256 equal approved baseline. ENG013 extends competition data and ENG012 changes metadata reads; these checks are not full historical execution proof.
- No unmatched hosted rows; seven local-only rows need evidence-backed baseline acceptance before marking applied. No SQL-body conflicts among the seven paired rows.

## Supporting artifacts

- validation/migration-ledger-hosted.json: complete stored SQL and provider-computed hashes.
- validation/migration-ledger-comparison.json: machine-readable inventory.
- validation/migration-ledger-canonical.json: current counts and approved fingerprints.
- validation/migration-ledger-schema.json: columns, constraints, RLS and policies; no Auth credentials.
- validation/migration-ledger-eng005.json: bucket properties, policies and grants; no object contents.
