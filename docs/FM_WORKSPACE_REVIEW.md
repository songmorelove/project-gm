# FM-inspired workspace review

Local UI review · 20 September 2026

## สรุปสำหรับตรวจงาน

ปรับรอบนี้ให้หน้าทำงานอ่านต่อเนื่อง ลดกล่องที่ไม่จำเป็น และเข้าถึงงานถัดไปง่ายขึ้น โดยรักษา Squad และโครง Tactics ที่เคยให้ผ่านไว้ จุดเปลี่ยนหลักอยู่ที่ Home, Training, Scouting/Recruitment, Schedule และ Competitions

บนมือถือ Calendar ใช้รายการแมตช์รายเดือนแทนตารางที่ถูกตัด ส่วน desktop ใช้ปฏิทินและรายการ/detail ตามพื้นที่จริง การทดสอบแยกเป็น desktop 1366×768, tablet 1024×900 และ phone 390×900 พร้อมภาพหลักฐาน

ข้อจำกัดสำคัญ: การทดสอบ UI ใช้ component จริงกับ API จำลอง ไม่ใช่การยืนยันว่าระบบหลังบ้านทุกหน้าพร้อมใช้งาน Staff, Medical, Finances, Development และ Match Reports ยังเป็นโมดูลที่วางแผนไว้ และ Set Piece ยังเป็น session draft ไม่มีการอ้างว่าบันทึกถาวรได้

## Direction

User authorization: study FM24/FM26 and improve/review every existing Project GM page. Keep the approved Squad layout and the simplified coach-first Tactics workflow. This is a presentation/workflow pass, not a replacement of the locked product architecture or authorization system.

Official references reviewed:

- [FM24 quality-of-life improvements](https://www.footballmanager.com/features/fm24-quality-life-upgrades-part-one): accessibility and access to contextual information.
- [FM24 quality-of-life improvements, part two](https://www.footballmanager.com/features/fm24-quality-life-upgrades-part-two).
- [FM26 reimagined interface](https://www.footballmanager.com/fm26/features/fm26s-reimagined-user-interface): predictable navigation, information hierarchy and platform-specific presentation.

Our design interpretation: compact work surfaces, contextual navigation, direct next actions and readable tables. Do not copy FM26's tile/card system indiscriminately: the founder explicitly prefers continuous lists over separate boxes. No copied game assets, fictional ratings or automatic coaching recommendations.

## Page-by-page review

| Workspace | Change / review outcome | Important boundary |
| --- | --- | --- |
| Home | Task register: team selection, depth, training, fixtures, recruitment. Honest overview-data status. | Not a live inbox or connected dashboard. |
| Squad | Preserve approved table, sorting and all-columns control; regression test and player-profile navigation. | No fabricated statistics. |
| Player profile | Retain fact/source hierarchy; quieter section borders. Desktop/mobile review. | Recorded facts remain separate from tactical assignments. |
| Squad Planner | Preserve approved depth workflow and multi-position planning; regression test. | Local plan and factual positions are different. |
| Tactics | Preserve pitch + continuous sortable roster, nine substitute planning slots and desktop inner-table scroll. | No removed phase controls reintroduced. |
| Set Piece | Regression test XI sync, duties, undo/redo, mirror, vacancies and responsive layout. | Existing session draft; not persistent saved set-piece storage. |
| Training | Seven-day register, named weekdays, full date semantics, Today marker, This week action and contextual links. Single-column mobile agenda. | Participation is not medical status; existing write permissions unchanged. |
| Calendar | Smaller match header, stronger selected-match contrast. Mobile monthly agenda replaces horizontally clipped calendar. | Only recorded fixtures; not a complete external calendar. |
| Fixtures | Adaptive list/detail split, readable wrapped team names, visible status, inner list scroll on desktop. | Selecting a match doesn't alter canonical match facts. |
| Match Centre | Consistent work-surface padding and quieter preparation boundaries; review legacy fixture editor and navigation. | Fixture editor remains separate from simplified master selection UI. |
| Opponent Intelligence | Evidence and analysis remain separate; continuous analysis rows instead of box grid. | No inferred form, predictions or invented opponent data. |
| Competitions | Unknown standings changed from hard-coded zero to dash; explicit non-ranking club order; compact rows; Team of the Week collapsed/unavailable. | Standings backend is not implemented by this change. Existing source-backed squad metrics untouched. |
| Scouting overview | Consistent contextual tabs and continuous record list. | Coverage warning stays visible. |
| Discovery | Name/position/nationality sorting, result count, reset filters, direct Compare selected action, clear no-results state, scrollable table. | Maximum three comparison selections remains. |
| Watchlist | Continuous records, existing edit/read-only behavior retained. | Club-internal records. |
| Comparison | Side-by-side desktop, stacked mobile; route back to Discovery when empty. | Facts and scout assessments not combined into invented score. |
| Recruitment | Ten stage disclosure rows with real loaded counts; nonempty stages expand. | No transfer/signing operation implied. |
| Staff | Honest planned-module status and relevant existing workflow links. | Staff management still not implemented. |
| Medical Center | Honest status and links to Squad/participation. | No medical assessment or fake health metrics. |
| Finances | Honest status; links to contract facts and recruitment context. | No budget/payroll implementation. |
| Development Center | Honest status; profile/training links. | No youth-development metrics invented. |
| Match Reports | Honest status; fixtures and tactical preparation links. | Post-match reporting still not implemented. |
| Sign-in, not-found, error | Responsive smoke review; keep clear recovery actions and no private error details. | Authentication/access policy unchanged. |
| Shared navigation/settings | Keyboard skip link; retain responsive rail/drawer and light/dark tokens. | No new security permissions or account changes. |

## Verification

All browser checks use real components in an isolated Vite harness with mocked API responses; they do not bypass the authenticated application or write real records. Canonical display fixtures are from the repository. Synthetic workflow records in existing tests are explicitly labelled synthetic.

Commands:

```text
npx tsc --noEmit -p tsconfig.conventional.json
npx next build --webpack
node --test validation/eng010/fm-workspace-browser.test.mjs
node --test validation/eng010/eng016-browser.test.mjs
node --test validation/eng010/eng017-browser.test.mjs
node --test validation/eng010/tactics-founder-browser.test.mjs
node --test validation/eng010/planner-founder-browser.test.mjs
node --test validation/eng010/squad-founder-browser.test.mjs
```

Initial pass: typecheck/build, 16-route desktop/mobile smoke, scouting creation/edit/conflict/read-only flows, training creation/participation/operations/conflict/read-only flows passed. The expanded review suite passed 20 route states at 1366×768, 1024×900 and 390×900, plus Discovery, Comparison, Watchlist, profile, dark appearance and keyboard checks. Final regression after visual fixes is recorded below when complete.

Screenshots: `work/fm-review/{1366,1024,390}-*.png`. Screenshots intentionally live in ignored local work output. Representative filenames: `1366-home.png`, `1366-training.png`, `1366-opponents.png`, `1366-discovery.png`, `1366-competitions.png`, `390-calendar.png`, `1024-discovery-dark.png`.

Visual review found and corrected: oversized blank opponent grid rows, clipped fixture status, oversized match header, insufficient selected-calendar text contrast, and mobile calendar requiring horizontal panning. The expanded test now checks opponent empty-state height and the mobile agenda interaction as regressions.

The final build passed after the calendar/mobile change. The expanded browser suite and Tactics/Set Piece regression passed after visual fixes. An obsolete Squad test still expected the Filters/search controls previously removed at the founder's request; it was updated to test the approved no-filter UI, all-columns toggle and sorting instead. Planner and Squad harnesses also had a shared Vite cache directory; Planner now uses its own cache to avoid parallel-test contention. Their isolated rerun results follow below.

Final results:

- Expanded 20-route × 3-viewport review: PASS; 75 screenshots including subviews and dark appearance.
- Tactics / Set Piece selection, nine substitutes, sync, history and conflicts: PASS.
- Planner position-first selection, removal, profile facts and reader protection: PASS (isolated rerun).
- Approved Squad no-filter UI, sorting, responsive all-columns toggle and page overflow: PASS (updated test, isolated rerun).
- Scouting and Training workflow suites: PASS, including mocked revision conflicts and read-only checks.
- TypeScript: PASS; final Next webpack build: PASS; targeted ESLint: PASS; `git diff --check`: PASS.
- Local port 3000 was stopped at handoff checking; restarted the authorized Next development preview on loopback only. No deployment performed.

## Remaining, explicitly not claimed complete

- Authenticated live end-to-end review is separate from isolated UI verification. The last live session reported access denied; this turn's browser inventory had no open tabs. No credentials/permissions were changed.
- Planned modules remain planned. This pass makes their status and available next actions useful, not falsely operational.
- Set-piece persistence and full backend integration remain outside this UI pass.
- Match Centre retains its existing fixture-specific tactical editor; it was reviewed, not replaced with an untested persistence rewrite.
- No production deployment, push, canonical football-data mutation or source ingestion performed.
