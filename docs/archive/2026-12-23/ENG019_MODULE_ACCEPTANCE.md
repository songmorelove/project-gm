# ENG-019 module acceptance matrix

Current hosted update (2026-09-12): read-only desktop/mobile staging acceptance PASS on application `91f37b6d18633f0d0c91a83ce1600901ac6f0184`. The exact current module matrix is in ENG019_FINAL_STAGING_ACCEPTANCE.md. The matrix below preserves local test provenance; its earlier hosted NOT TESTED status is superseded for the scoped smoke, not for production, write flows or personal Founder acceptance.

Local synthetic regression is not hosted Founder acceptance. Desktop/mobile columns below describe the earlier local automated harness; see ENG019_LOCAL_RESULTS.md for that phase. Real Auth, HTTPS cookie and deployed deep-link results now appear in the final staging record.

| Module / entry | Authorization and integration | Desktop/mobile evidence | Empty/error behavior and limitation |
|---|---|---|---|
| Entry / login | /login → Auth → HttpOnly cookie → server membership | ENG019 login fixture; real Auth pending | Safe rejected-login feedback, cleared password, bounded wait; no refresh workflow |
| Squad | /#squad; active Club + Season | ENG010/012 and Node canonical parity | Authorized empty workspace truthful; denied identity fails closed |
| Player Profile | Squad player interaction | ENG010/016; 30-player contract | Invalid hash does not invent a player; public fact versus analysis separation |
| Squad Depth | Squad depth surface | ENG010/012 plus ENG009 contracts | Factual unranked state; no subjective seed; existing order semantics retained |
| Master Tactics | /tactics and existing navigation | ENG010; ENG011 PostgreSQL | Blank state, draft retention, fixed geometry; no animation/drawing expansion |
| Fixtures | /#fixtures → /matches/:id | ENG011/015 | 17 canonical Matches; no fabricated results |
| Calendar | /#calendar → Match Centre / Training | ENG011/017 | Existing context/events only; no invented schedule |
| Competitions | /#competitions | ENG010/012 and parity | Truthful pre-season/coverage state; unresolved identity explicit |
| Match Centre | /matches/MCH_ENG008_001 | ENG011/015/017 | Invalid/unauthorized Match denied; fixture-specific domain |
| Fixture Plan | Match Centre plan editor | ENG011 UI/SQL | Independent source snapshot, XI/bench, atomic save, stale rejection |
| Opponent Intelligence | Match Centre → opponent workspace | ENG015 | Analyzing-club ownership; report/knowledge independent; evidence not fake fact |
| Scouting / Comparison | /scouting; Player Profile links | ENG016 | Partial/Unknown assessments, bounded comparison, no fake overall score |
| Recruitment | Scouting pipeline | ENG016 | Internal case/stage history; no transaction execution |
| Training | /training; Calendar/Match links | ENG017 | Sessions/blocks/participation scoped; no medical diagnosis |
| Football Operations | Training operations surface | ENG017 | Internal events and approved references only |
| Club Switcher | Workspace shell | ENG012 | Revalidated preference, tampering/old-tab tests; synthetic second club local only |
| Data Health | Operator ingestion CLI | ENG018 Node/SQL/Python | System-only, no Founder UI and no automatic external ingestion |

Cross-cutting: labeled login controls, wrapping shortcuts, keyboard-native controls and tested mobile widths are covered locally. This is not a WCAG certification, exhaustive screen-reader audit or production accessibility sign-off. Generic error/not-found surfaces avoid raw stack/provider messages. Existing deliberate denied-access text remains rather than inventing data.

## Founder acceptance record
Scoped hosted engineering acceptance is PASS as recorded in ENG019_FINAL_STAGING_ACCEPTANCE.md. Personal Founder playtesting, production acceptance and new write scenarios are not claimed. No local fixture success is relabeled as hosted success.
