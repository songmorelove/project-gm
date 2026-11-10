# Demo plan — Police Tero application (current)

Updated 14 Oct 2026. Target: demo-ready **14 Nov 2026** (buffer to 21 Nov). Owner: Film.
Full plan with demo script: Claude Doc "Project GM — แผนพัฒนาสู่เดโม Police Tero".
Older roadmap/history: [PROJECT_PM_ROADMAP.md](PROJECT_PM_ROADMAP.md) (historical evidence, not the current queue).

## What the demo must prove

1. A usable **next-opponent report** for Police Tero.
2. **Try a line-up** from the latest real XI on the tactics board.
3. **Post-match data arrives by itself**: official Thai League API + PDFs → validated → on screen, with a run log.

## Phases

| Phase | Dates | Scope | Exit check |
|---|---|---|---|
| 0 Setup | 14–17 Oct | GitHub workflow, short docs, one-click scripts, demo mode without login | build + tests green in cloud |
| 1 Data | 18–27 Oct | `tl-sync` pipeline: official API + PDFs → parsed → validated → published dataset; stats from match reports; Result pending state; Data status page | Tero + next opponent match thaileague.co.th exactly |
| 2 Polish | 28 Oct–7 Nov | TH/EN switch, opponent key players, one squad table for all clubs, real positions in Tactics, tablet/phone | Film runs the 7-scene script without a stumble |
| 3 Rehearse | 8–14 Nov | Corner Report 3D teaser (one real corner), 90-day plan page, final data refresh, 2-min clip | ready to visit |

## Decisions (14 Oct)

- Demo runs locally on Film's laptop; no login in demo mode; no public deploy.
- Demo data is a **published dataset produced by the pipeline** (files in the repo), so the demo works offline and
  needs no database login. Supabase sync of the same dataset is optional and only via `update-data.bat`.
- Owner running `update-data.bat` = approval to write to the **validation** Supabase project only.
- Data scope: T2 2026/27 first; code is competition/season-agnostic for T1/T3/FA Cup/League Cup later.

## Official source (verified 14 Oct from the browser)

Base `https://competition.tl.prod.c0d1um.io/thaileague/api/` (public JSON, used by thaileague.co.th):

| Endpoint | Gives |
|---|---|
| `tournament-public/?latest_activated_season=True&show_in_public_website=True` | competitions + ids (T2 2026/27 = 226) |
| `match-day-match-public/?tournament=<id>&only_valid_match=true&page=<n>` (+`match_status=results`) | fixtures/results, scores, venue, matchday, `is_ca_approve` |
| `stage-standing-public/dashboard/?tournament=<id>` | standings + last results |
| `player-public/top_scorers/?tournament=<id>` | official goals per person (TH + EN names, `person_id`) |
| `exports-competition-match/?match_id=<id>&type=start_list_public\|match_summary_public&is_thai_language=<bool>&tournament=<id>` | `{pdf_url}` for starting list / match report PDF |
| `tournament-team-dropdown-public/?tournament=<id>` | teams (ids, TH/EN names, logos) |
| `player-public/all_players_search/?tournament=<id>&tournament_team=<team>` | squad + official season stats per player (apps, starts, minutes, goals, assists, cards); past seasons list only players still at the club |
| `tournament-public/?show_in_public_website=True` (all pages) | every season's competitions (2025/26: 207, 208, 209, 213, 214) |

The cloud agent cannot reach these hosts; the pipeline runs on Film's machine.

## Known pre-existing test failures (baseline 14 Oct, 1134 tests)

- 20 historical 2025/26 pipeline tests: `REVIEWED_INPUT_BYTES_DRIFT` — input JSON was hashed with Windows CRLF bytes;
  Git normalised to LF on commit. Not a product bug.
- `CLI migration and rollback working files are LF-stable` — same line-ending cause.
- `server fixture contracts remain loaded…` (eng008) — stale regex vs current `project-gm-client.tsx`.

## Status log

- 9 Nov (20:30, scheduled job, data only) — **Highlights of 2 and 7–8 Nov read** (plus Ayutthaya PK–Chamchuri, 17 Oct, whose official highlight is now listed): 29 matches, 88 goals — T1 6 matches / 17 goals (incl. Chonburi–BG Pathum, 2 Nov), T2 4 / 15, T3 19 / 56. Assists known 47, no assist 18, passer not seen 23. Videos: 28 Thai League Official, 1 AIS PLAY (Chattrakan City–Chiangrai TSC); none missing; highlight lists updated. Same method as 3 and 8 Nov (Thai track from the player's caption request, frames only for set pieces). Not read: the move of Elias's 3-2 in Nakhon Pathom 6-2 Mahasarakham (not shown clearly); Suphanburi–Army 11': official scorer #10 kept, the commentary names #11 (quoted in the description). Formation graphics: 28 matches read (Korat City–Roi-Et 0-0 added to the 0-0 list); not read: Rayong's side (animated line by line, never complete on screen) and Suphanburi–Army (no graphic found); Yala City's graphic shows #1 in goal while the official XI has #20 (slot left empty with a note). No Police Tero match in this batch.
- 15 Oct (night) — **A2 design applied** (chosen from 3 directions on the "Project GM — UI directions" canvas, refined from
  Sofascore, Hudl/StatsBomb, FotMob, Opta Analyst and Apple Sports references). Light "analyst desk" look: one
  Thai+Latin family (Anuphan, bundled for offline), navy ink, Police Tero red only for active state and key numbers,
  16px cards, sentence-case labels. Phone: bottom tab bar (Squad · Tactics · Opponent · Matchday · More), whole-page
  scroll on Opposition, profile as one readable column. Opposition briefing now opens with three data takeaways
  (weakness / danger / watch, computed from official reports and silent below 3 read matches), a 0–90′ goal timing
  chart with the median first change, a side-by-side league comparison, and the hero shows the countdown and
  official kick-off. Hero kick-off rule: official HH:MM listing shown, otherwise "to be confirmed".
- 16 Oct — **A3 FM24/FM26-inspired layout, step 1** (mockups approved by Film 15 Oct). Shell: red club bar
  (club, league · season, "Change club or season", official-data freshness linking to Data status, language,
  settings) over a white section bar; the side rail is gone on laptop/tablet; phone keeps the red compact bar and
  bottom tabs (Home · Squad · Opponent · Matchday · More). New **Home** page (`/home`, FM26 "Portal"): "What you
  need to know today" built only from published data (data update and check counts, next opponent's latest result
  with scorers, our latest result, fixtures in the next 21 days, official checks that disagree) beside the next
  match, a 5-row league table window, last-5 form and upcoming fixtures. **Squad** (FM24): table is the default,
  sortable headers (sort remembered per viewer), position colour strip, age, last-5 involvement squares from the
  official team sheets (started / came on / unused / not in the matchday squad), minutes-share bar, and a
  selected-player side panel (season numbers, last 5 matches, earlier seasons from the person index, "Open full
  profile"); cards stay as the alternative view. **Opposition**: form chips and the head coach from the latest
  official team sheet in the hero; most-used starters shown on a pitch by registered position, labelled "not a
  predicted formation". Next: Matchday, Tactics, Profile, Data status and Plan in the same style.
- 16 Oct — **A3 step 2** (`app/a3-pages.css`, loaded after the A2 theme). Matchday: segmented sub-tabs, readable
  calendar cells (rows keep a minimum height and scroll inside the card), our results coloured W/D/L in the
  calendar and fixture list, solid W/D/L form squares, competition and sponsor names no longer lower-cased.
  Tactics: page title with segmented Line Up / Tactical Board and the source match as context. Player profile:
  FM-style header (shirt number in the position colour, name, position · nationality · age · height) and full
  width; the squad glance strip hides while a profile is open.
- 16 Oct — **A3 finishing pass.** Dark mode was unreadable on most pages (older stylesheets hard-code light
  colours in 150+ places), so the app is locked to the light theme for the demo (`forcedTheme="light"`) and the
  Settings button (theme only) is removed; reversible in `club-workspace.tsx`. Home on tablet/phone now follows the
  approved mockup: next match first, then "What you need to know today", then table and fixtures. The parked
  `/opponents` page redirects to the Opposition Report in the public demo. Opposition Next/Explore toggle and
  heading match the segmented style; Thai eyebrow labels no longer letter-spaced. Full sweep: 11 views × 1440 /
  1180 / 390 × EN / TH, no horizontal scroll, no console errors.
- 16 Oct (night) — **Hosting and automatic data (owner approved).** Official club crests for every competition
  (`scripts/tl-sync/crests.mjs`, local files with source URL + hash; filled on the next data run). Vercel setup
  prepared: `vercel.json` (`next build`, verified locally), password gate + noindex (`proxy.ts`, `DEMO_PASSWORD` set
  by Film in Vercel), `robots.txt`. Production build serves every page in < 0.4 s (dev mode needed tens of seconds
  on first visits). Scheduled GitHub Actions job `update-data.yml` (23:37 and 10:07 Bangkok + manual run); whether
  GitHub's runners can reach the official API is still to be confirmed by the first manual run. AGENTS.md rules 2–3
  updated to match. Waiting on Film: set the repo default branch, create the Vercel project, set the two variables.
- 17 Oct (early) — **Live.** Repo default branch set to `claude-workspace-20261014` (repo is private). Vercel project
  created by Film (Hobby), production branch `claude-workspace-20261014`, domain `project-gm-eight.vercel.app`, password
  page `/demo-access` verified on the live site (401/redirect without sign-in, noindex, robots.txt). First manual run of
  `update-data.yml` **succeeded in ~27 min** — GitHub's runners can reach the official API — committed 1,725 line-ups /
  1,719 read reports and 153 official crests, and Vercel redeployed by itself. Scheduled runs: 23:37 and 10:07 Bangkok.
- 17 Oct (afternoon) — **Live user test fixes.** Film found 2025/26 "Squad unavailable" on the hosted site: the
  2025/26 T3 line-ups file (4.9 MB) exceeded Vercel's ~4.5 MB function response cap, so the whole season failed to load;
  `/api/public-data` now sends gzip (0.7 MB). Squad on short windows (the app's browser pane) now scrolls as a whole
  page instead of a tiny inner table, and a profile opened from far down the table starts at its top. Verified on the
  live site: 2025/26 squad (35 players), Home, Opposition (11 on the pitch, crests), Tactics, Competitions (18 official
  crests). The 10:07 scheduled data run did not fire (only the manual run is listed); to be checked after 23:37.
- 17 Oct (afternoon, 2) — **Whole-page scrolling + user-style tests.** Film: "stuck everywhere". Root causes: pages
  fitted to the window scrolled inside boxes that the taller A3 header shrank to 80–250 px (Opposition lineups 80 px,
  Players 160 px, Matchday locked with `body{overflow:hidden}`), and 25 `overscroll-behavior: contain` rules trapped
  any wheel/finger scroll that started over a table. Now pages scroll as a whole (Matchday keeps a 1000 px board,
  Squad fits the window only ≥1101 px wide with ≥700 px room), scroll always continues to the page, the Tactics wheel
  block applies only when the page fits, the chosen Tactics view survives the editor rebuild after the match list
  loads, and Opposition result rows open the match report anywhere on the row. New user-style scripts (kept outside
  the repo): wheel-scroll reachability for 13 views × 7 sizes, and a 26-step click path — production build:
  26/26 at 1470×830, every view reachable.
- 17 Oct (evening) — **Proportions pass** (Film: "make the layout proportional, whole site"). Tactics Line Up pitch now
  keeps real pitch proportions from its width (≈1 : 1.42, 480–920 px) with the player list the same height, instead of
  the leftover window height (players overlapped); the Tactical Board stage is at least 680 px tall (was ~130 px);
  Tactics no longer locks html/body scrolling. Player profile: two balanced columns (positions, personal details,
  contract | season, by competition, other seasons, match log) instead of a long left column beside an empty right.
  Competitions board tall enough for an 18-team table; 90-day plan uses the full width. Reviewed full-page
  screenshots of every view at 1470×830, 1180×820 and 390×844; click path 26/26 and reachability unchanged.
- 18 Oct (night) — **Mouse walkthrough fixes.** Thai League 3 reports were dropped because regional groups reuse
  match numbers (references now add the official match id only for those); Home/Opposition wait for every competition
  before naming the next match; ranks name their league; Tactical Board page scrolls; phone pages end above the menu
  bar; one leave-page warning; Data status checks folded. Kasetsart 5–3 arrived with the 01:51 automatic run.
- 18 Oct (early morning) — **Tactics UX upgrade** (Film: "use tactical-board.com as the model"; ideas only, Project GM
  styling). Board: pitch first (one toolbar, pitch fits the window), a dock to drag our players, auto-numbered
  opponents, ball and cones; run/pass/dribble lines in 4 colours; Save image in practice mode; shortcuts
  (V R P D Z T, Ctrl+Z/Y, Delete). Animation: frames store only moves, dashed trails, play/loop/0.5–2×, Save video
  (WebM/MP4). Load opponent XI: next opponent's latest official starters, arranged by listed position group and
  labelled as such. Line Up: shirt numbers, pointer drag (mouse and touch) shirt↔shirt, shirt↔table row,
  to Substitutes/Not selected; position picker lists players who suit the slot first.
- 18 Oct (morning) — **One screen per page** (Film: "open a page and see everything, no scrolling"). Laptop/tablet
  (≥761 px wide, ≥480 px tall; target 1100×620 = Windows display scaling): compact club bar + section bar, the page
  never scrolls, long lists scroll inside their own panel (`app/a4-fit.css`). Home 2 columns; Squad stat strip + table;
  profile 3 columns; Opposition one control row, slim match strip, briefing in 3 columns; Tactics pitch sized from the
  remaining height (real proportions) beside the list; Matchday title/tabs/filters on one row, whole month visible;
  Data status and 90-day plan in columns. Verified every view at 1100×620, 1180×820, 1280×680, 1366×768, 1440×800,
  1920×1000 (EN and TH). Phones keep normal page scrolling.
- 18 Oct (afternoon) — **Tactical Board redesign, full pitch (design B, chosen by Film from two mockups).** The pitch
  fills the stage between a slim tool rail (left) and one panel (right): pitch view, full screen, hint/messages,
  drag tiles (our player, opponent, ball, cone), our team with "Load current XI" and a bench of squad players not on
  the board (drag or click to add), opponent with "Load opponent XI", frames/play/speed/save image/save video.
  Nothing covers the pitch. Pitch at 1100×620: ~470×300 → 680×435; 1440×800: 961×615; phone 390: portrait 342×534.
- 18 Oct (evening) — **Back office** (Film: "user pages for users; plan, database and the like in an admin area").
  `/admin` with its own password (`ADMIN_PASSWORD`, set by Film in Vercel; locked until then): Overview (headline
  numbers, last/next automatic update, what needs attention), Database (per competition and season: matches, line-ups,
  events, held reports, checks, file sizes; published files; official source files with hashes), Data checks (moved),
  Update history (every logged run, schedule, PDFs new/cached/failed), 90-day plan (moved). The user menu is now Home,
  Squad, Tactics, Opposition Report, Matchday; `/data-status` and `/plan` redirect to the back office; the Home data
  card opens Fixtures & reports, and official-data disagreements are listed in the back office instead of Home.
- 18 Oct (evening) — **Squad page, design A** (Film chose A from two mockups). Position tabs with counts (All/GK/DF/MF/FW)
  replace the position menu; sort by clicking column headers; one-line rows (other-language name inline on wide screens);
  minutes show the number, the share of the team's minutes and a bar; the last-5 legend sits at the foot of the table;
  the selected-player panel shows the official photo (falls back to the shirt number), age/country/height/share, last 5
  matches with results, season numbers and the full-profile button, and now stays visible from 980 px wide (Film's
  1100×620 shows 9 rows plus the panel; was ~4 rows and no panel). Same table in the Opposition Report's Players tab.
- 18 Oct (night) — **Player profile, design A** (Film chose A from two mockups). Slim identity card (official photo or
  silhouette, shirt number, Thai/English name, position, nationality, age and birth date, height) with this season's six
  numbers; left: this season by competition and earlier seasons/clubs; right: the full official match log (result,
  started/came on, minutes bar, goals, cards) scrolling on its own. Unknown-only fields (preferred foot, contract) and
  duplicate boxes removed. Previous/next player buttons follow the list order. Same profile in the Opposition Report.
- 18 Oct (night) — **Line Up and Tactical Board are separate menu items** (Film), on the same page (`/tactics`,
  `/tactics?view=board`) so switching keeps the practice (no reload, no leave warning). **Line Up, design B** (Film chose
  B): portrait pitch with a substitutes strip (drag onto the pitch to swap in), the whole squad grouped Starting XI /
  Substitutes / Not selected with status, last 5, apps, minutes, goals, yellow cards (official numbers; squad players not
  on the match sheet are added as separate "Not selected" options). 18 formations (was 6). Coaches drag a player to open
  grass to set his own standing position (reset button; formation change resets); the board loads those positions.
- 19 Oct (night) — **Tactical Board v5, design A** (Film chose A): one toolbar across the top (tools with labels on wide
  screens, colours, undo/redo/delete, pitch view, full screen, frames, speed, play, loop, save image/video); the pitch
  fills the space below on a grass surround (no dark side gaps); one slim panel on the right (pieces, our team with
  Load current XI and the substitutes, opponent with Load opponent XI). Messages show only when there is one. New
  football icon (white with black pentagons) on the pitch and in the panel.
- 19 Oct — **Opposition Report summary, design A** (Film chose A from two mockups): title, mode, opponent picker
  and the four tabs on one line; a dark fixture strip (both clubs, competition, date and kick-off, venue, home/away,
  opponent form, countdown); three takeaways in a row; then goals by period (scored vs conceded, zeros muted), recent
  form (5 results that open the match report, W-D-L and goals, first change, yellow and red cards) and side by side
  (rank, points, W-D-L, goals for and against from each club's league table, better value in green; clubs in different
  leagues show each league's name and nothing is compared). Fits one screen at 1100×620 with no inner scrolling;
  phones stack the cards. All figures come from official match reports, squads and standings; unknown shows "—".

- 15 Oct (20:51 run) — Birth dates now on all 76,088 line-up entries; 5,711 people. A birth date links only another
  spelling of the same name (typo, short form); a changed first name or surname stays two people (7 such pairs).

- 15 Oct (evening) — **One player across competitions and seasons.** Pipeline post-pass (`scripts/tl-sync/people.mjs`)
  joins squad rows on the official person id (consistent across every competition and season: 4,698 people) and
  links players rebuilt from team sheets only on clear evidence (same full name, or same birth date + a shared name);
  otherwise they stay separate. Output: `personKey` + `seasonTotals` (club's season in all competitions) on squad rows,
  person index in `data/public/people-NN.json` (32 small files). Starting-list birth dates are now kept in line-ups
  (cached sheets get them on the next update without re-reading match reports). App: profile shows this season by
  competition, other seasons/clubs and an official match log; squad table and opposition key players use all
  competitions by default. Cross-check: match log vs official per-competition apps/starts agree for 7,801/7,836
  2026/27 squad rows (the rest are official-data inconsistencies). Profile header no longer hard-codes T2 2026/27.

- 15 Oct (09:43 run) — **Data complete for the demo:** 1,722/1,723 finished matches with official line-ups, 1,716 with
  goals/cards/substitutions (10 competitions, 2 seasons). Only League Cup 39069 is missing (official sheet lists two
  players as #55). QA at 1440/1180/390 in EN and TH: no console errors; fixed the phone Matchday filter overflow,
  Thai league name on Squad, Thai club name in the phone header, and the Data status source count (now JSON files +
  match PDFs). 2-minute clips re-recorded (TH/EN, ~1:45) from this data.

- 15 Oct (03:00 run) — After the update: 1,704/1,723 line-ups and 1,698 with events (6 reports held: their tables and
  line-up blocks disagree). Starting-list reader now also joins a very long name printed above and below the shirt
  number (Esan Fighter, 4 sheets) and accepts a sheet whose starting goalkeeper is printed with an outfield position
  (Assumption United 2025/26, 14 sheets; positions shown as printed). Left out: League Cup match 39069 (Suphanburi FC)
  lists two different players as #55. Expected after the next update: 1,722/1,723 line-ups.

- 15 Oct (later) — **Held-back match reports: 46 of 52 now read.** Two official-report patterns handled without
  guessing: (1) the events table sometimes lists a goal that was not awarded; when the table does not add up, only
  goals the report's own line-up block also shows (same side and minute) are kept, and the result must still equal
  the official score; (2) a report can print a different shirt number than the starting list (Kamphaengphet 2025/26:
  100 vs 10) — the player is matched by full name when exactly one line-up player has it. The 35 reviewed T2 reports
  are unchanged. Applies on the next `update-data.bat` run (held reports are re-read automatically). 6 stay held.

- 15 Oct — **All competitions, two seasons.** Pipeline syncs Thai League 1/2/3, FA Cup and League Cup for 2026/27
  and 2025/26 (squads + English starting lists and match reports). 1,694 of 1,723 finished matches have official
  line-ups and 1,642 have goals/cards/substitutions; the rest are held back with the reason on Data status (mostly
  reports whose own events do not add up to their score). App loads every competition of the selected season:
  Matchday competition chips/filter, T3 regional tables, cup rounds; Opposition uses the next real fixture in any
  competition. Past-season squads are completed from line-ups (the official list only keeps current players).
  Known: T3 2025/26 has 2 failing official-data checks (player totals vs team totals).

- 14 Oct (late night) — Opposition Briefing gets season patterns (goals by 15-min period, cards, first change,
  most-used starters) from official reports; **90-day plan** page (`/plan`); first **2-minute clip** drafts (TH/EN,
  silent with captions) recorded by `scripts/demo/record-clip.mjs` — re-record after the final data refresh.

- 14 Oct (night) — **Match-report reader** (`scripts/tl-sync/match-events.mjs`): goals, penalties, own goals,
  cards and substitutions read from the official match-report PDF (event icons classified by pixel colour; (P)/(OG)
  marks from the line-up block). Agrees event-for-event with all 35 human-reviewed reports. A match is published with
  events only when they reconcile with the line-up and the official score: 50/51 T2 matches; 1 held back
  (Muang Loei 2–0 Phrae, 17 Sep: the official report lists 3 goals). Shown on Data status.

- 14 Oct (late) — **Phase 2 started early.** TH/EN switch covers Squad, profile, Opposition, Tactics, Matchday,
  Competitions, team pages, match reports and Data status (Thai club/player names from the official dataset;
  starting-list players linked to the squad by club + shirt number + name, 2090/2099). Matchday league table,
  form and season totals now come from official standings (the 25 Sep snapshot is no longer read by the app).
  Phone layouts: stacked Matchday/Tactics, compact squad table, menu button. Next: match-report PDF event reader
  (goals/cards/subs), then Corner Report teaser and 90-day plan page.

- 14 Oct (night) — Data status page (`/data-status`: sources, freshness, 14+ automated checks, update history);
  Opposition **Key players** (goals, minutes, cards → profile); **starting-list PDF reader** in Node
  (`scripts/tl-sync/starting-list.mjs`, agrees with all 35 human-reviewed line-ups) feeding Tactics' latest XI
  (13 Oct for Tero). Match events from the match-report PDF are still pending (icons need a separate reader).

- 14 Oct (later) — **Phase 0 done; Phase 1 largely done.** First real sync from Film's laptop: 5 competitions,
  T2 results through 13 Oct, 666 T2 players with official season stats, 144 match PDFs cached locally; all league
  consistency checks pass. App reads `data/public/thaileague-226.json`; demo mode (no sign-in) works on all four pages.
  Next: latest XI from the newest starting-list PDF, Data status page, opponent key players, TH/EN switch.

- 14 Oct — Live site QC (Squad stats all 0 as of 26 Aug; results stop ~20 Sep; MD5/MD6 shown as upcoming).
  Repo moved to GitHub branch `claude-workspace-20261014`; docs simplified; API endpoints confirmed.
- 19 Oct (evening) — **Matchday split into three pages + League & Stats** (Film approved the mockups; League & Stats
  design B). Top menu now: Match calendar (`/#calendar`), Match results (`/#fixtures`), League & Stats
  (`/#competitions`). Calendar: month grid with the opponent's crest, home/away and score (win/draw/loss colours),
  "only our club / all matches", other league matches counted per day, match panel with form, match details and the
  next four matches. Results: league matchweek chips (latest finished first), matches grouped by day with crowd,
  selected match panel with the official report; club/status filters switch to a season list. League & Stats: tabs
  Table (league KPIs, official table with Home/Away views computed from results, top scorers, team highlights) ·
  Player stats (top scorers with minutes per goal, goalkeeper clean sheets, minutes per goal (2+ goals), yellow/red
  cards) · Team stats (sortable: scored/conceded per match, clean sheets, failed to score, scored first → won, goals
  76′+, cards, home/away points, average home crowd). Assists are not ranked because the official data records only
  20 assists for 163 goals (the page says so). New `application/competition-stats.ts`; all figures come from
  official results, squads and match reports.
- 19 Oct (night) — **Card watch + table zones** (Film asked). `application/discipline.ts` counts, from the league's
  official match reports, who misses the club's next **league** match (4/8/12/16 yellows → 1/1/2/3 matches; a
  sending-off → at least 1; first yellow of a second-yellow match not counted; bans served by the club's next league
  matches) and who is one yellow from a ban. Shown as chips in Line Up (with a count in the table caption) and as a
  "Suspended / One card from a ban" line for the opponent in the Opposition Report. League & Stats colours the T2
  table: champion (gold), promoted (green), play-off 3–6 (blue), relegated 16–18 (red), with a legend.
  **Rules status:** `data/competition-rules.json` holds the rules with sources — card thresholds from Daily News
  (2025/26 rules) and the zone format from the 2025/26 season (Wikipedia). The official 2026/27 regulation was not
  found online, so the page says "not yet confirmed for 2026/27"; Film to confirm with the club/league handbook.
  Other leagues and cups get no zones or card watch until their rules are added.
- 19 Oct (late) — Squad: Player cards view removed (Film: not useful); the table is the only view on every screen.
- 20 Oct (00:30) — Coach walk-through at 1280×590 (EN + TH, 23 screens, no page scroll, no console errors). Fixed: home links now say Match results / Match calendar and the result card opens our latest match report; team page back button says League & Stats; cup competitions show results by round across the table area with the top scorers beside it; short zone legend (Champion · Promoted · Play-off · Relegated, caveat as a tooltip); Thai weekday names in the calendar; next matches shown above the match details in the calendar panel; Thai club names no longer break mid-word in the scoreboard; upcoming matches in Match results show the kick-off once.
- 20 Oct (01:30) — **Squad → Our team** (Film approved after the coach walk-through; site stays read-only, so no
  saved line-ups yet). New `application/team-analysis.ts` + `app/team-analysis-view.tsx` (tab on the Squad page,
  `/?squadTab=analysis#squad`): league record with home/away, conceded after 75′; three takeaways (biggest weakness by
  period and points lost after 75′; goals before/after the first substitution; strongest scoring period); goals by
  period; late goals that changed results (score at 75′ → full time, points ±); availability (next-match card watch,
  one yellow from a ban, regulars missing from the latest matchday sheets — reason not in the data); league minutes by
  position with a "one player" flag; a line on what the official data does not contain. Card watch now follows the
  next fixture's own competition (cups without a recorded yellow rule count sending-offs only). Home has a
  "Team watch" card (late goals, card risks, only one goalkeeper used) linking to Our team. Police Tero today:
  8 of 10 goals conceded after 75′ (−4 points), 8 conceded after the first change vs 2 before, only #18 has played in goal.
- 20 Oct (02:00) — **Every league club can be chosen** (Film asked): new `scripts/tl-sync/clubs.mjs` writes `data/public/clubs.json` (113 clubs that play in Thai League 1, 2 or 3 in a synced season, official provider club ids, league and T3 region per season; added to the daily update job after crests). The picker groups clubs by the chosen season's league (Thai League 1 · 2 · 3 by region · not in a league this season). Checked every page as Buriram United (T1), Angthong FC (T3 Central) and ACDC FC (2025/26 only): no errors, one screen at 1280×590; a T3 club's League & Stats shows its own region first.
- 20 Oct (02:40) — Home fits one screen with no scrolling at laptop sizes (Film): feed cards share the height, titles one line, bodies two lines, smaller text; side column shows the next match, the table window and three upcoming fixtures.
- 20 Oct (04:00) — No inner scrolling at 1280×590 (Film's list): Home cards link to League & Stats / Match calendar; Squad side profile compact (no scroll; season numbers are in the row); profile tables and match log page with ‹ › instead of scrolling; Opposition Report side card and line-ups fit; Our team keeps Availability, depth removed; Match calendar and Match results panels show a compact report (goals and cards both sides, or the two starting XIs, paged when long; calendar links to the full report via `?match=`) and upcoming-match buttons; Thai League 3 matchweeks show the club's region; Player stats lists the top 25 in each card (scrolls inside, as asked).
- 21 Oct — **Player search** (`/#players`, Film chose mockup A): every Thai League 1–3 player of the season (3,579 in
  2026/27) from the official league squads. Filters: league (T1/T2/T3, T3 region), position, age band, Thai/foreign,
  league minutes (0/180/450/900′ or "Regular" ≥75% of the club's league minutes), height, has scored, no yellow cards,
  rarely used (<25%), plus name/team/shirt search. Paged results table sized to the screen (no inner scroll), sortable
  headers, goals per 90 only from 90 league minutes; selected-player card; full profile opens in place with previous/next
  through the results and the browser Back button returning to the search. Pure logic in `application/player-search.ts`
  (tests in `tests/player-search.test.mjs`). Top navigation tightened below 1250px so all nine pages fit. Profile at
  short screens: shirt number beside the competition so "Other seasons and clubs" keeps a row and its pager.
- 21 Oct — Data check of Player search (Film): the source's own birth dates for 4 T3 players are impossible
  (2026-04-03, 2026-05-06, 2022-07-07, 2019-05-15 — ages 0–7; same values in the raw `players.json`, `age` field
  too). `ageOn` now returns no age under 13, so they show "—" (not 0) and drop out of age filters/sorts; the profile
  and search card show the official date with a "looks wrong" warning. Other checks passed: starts ≤ apps, apps ≤ club
  matches, minutes ≤ club minutes, squad goals = official top scorers. 32 substitutes have an appearance with 0′ in the
  source (late stoppage-time changes) — kept as published.
- 21 Oct (05:00) — Full-site check at 1280×590 (Film, before the final push). Found and fixed places that still
  scrolled inside a box or cut content off: Squad/opponent player tables now page with ‹ › (rows that fit);
  opponent Matches rows fit; League table and Team stats rows shrink to fit all 18 clubs (season totals band and
  top cards hidden on short screens); Thai League 3 shows one region at a time with region buttons; the team page
  from League & Stats fits (results page with ‹ ›) and no longer leaves the league page scrollable underneath it;
  a club's full Match results list pages instead of scrolling; profile match log measures real row heights;
  all-matches calendar days show one match + "+N more". Thai labels: cup rounds (รอบ 64 ทีม, รอบคัดเลือก…),
  T3 regions in tables, team page, Home and Opposition tape. Still scrolling by design: Line Up squad list,
  Tactical Board bench list, Player stats (Film asked).
- 24 Oct (afternoon) — **26′ goal re-measured; toolkit v2.1.** Film rejected the first 26′ reconstruction (it looked
  like a throw-in from the byline; the move is continuous from 0:49). Watched again from 0:49: Tero keeper's long
  ball (behind-the-goal camera) → Kasetsart keeper collects (0:57) → close-up while he gets up (0:58–1:01) → his
  throw-out is intercepted by #70 at the corner of the box (1:01.3, first measurable frame) → #70 runs to the byline
  and cuts back with the ball on the line (1:02.5, not a throw-in) → #9 slides it in (1:03.7). Toolkit fixes found on
  the way: wrong line matches (net, goal frame, lines not in shot) bent wide frames — observations are now grouped and
  a group far from the fit is dropped; goal posts of the attacked goal are observations; waits run on MessageChannel
  ticks and `img()` refuses stale frames because a hidden browser pane (minimised / screen locked) freezes timers and
  stops presenting video frames (an hour of measurements on one frozen frame was thrown away); internals are
  hot-patchable in the page; Picture-in-Picture keeps the frames coming while the pane is hidden. Biggest finding:
  ground lines alone cannot fix a camera's distance — the first camera solve (67, 82, 12.6 m) was 25 m too far
  and twice too high, and every upright came out half size; with the goal posts (bases + 2.44 m tops) as
  observations the move's camera is (88.7, 76.5, 6.7) m, 5–6 lines fit in every frame and the finish is at the
  **near** post (keeper and two defenders standing there, #9 slides in from just outside the post), not the far post
  as first measured. 26′ rebuilt from 12 frames (all grade B), goal-line crossing from the ball found in the goal
  mouth at 1:04. Remaining 6 goals still to do with the corrected method.
- 24 Oct (evening) — **45′ and 81′ measured** with the v2.1 recipe (`GK.sheet` → `solveCamPosts` → `S.AUTO`/`run` →
  marks → export). 45′: far-side cross, #70 first-time finish 12 m out, in just inside the near post; camera
  (58.9, 73.4, 6.0). 81′: delivery into a crowded six-yard box (the kick is not in the clip), worked to the byline,
  cut back, #9 first time from 12 m, in high at the near post; camera (46.4, 74.8, 5.9), 16 live frames, 12 of them
  grade A/B. `zoomCheck` added to `run`: a frame whose zoom jumps against both neighbours is re-walked from the
  better one. Goal-line crossings for 45′/81′ are placed from the shot direction (ball in the net is not detectable)
  and both summaries say so. Left: 90+2′, 90+3′, 90+5′ ×2.
- 25 Oct (morning, review) — **Goal videos UX checked and linked from Squad and Home.** Fixes from the review: back
  from a report opened in Opposition › Goals returns to Goals ("Back to goals"); the viewer keeps keyboard focus
  inside and closes on Esc; one short source line (full provenance on hover) instead of a sentence on a coach
  screen; no duplicate team tag in a match's viewer; Match results' tab carries a play icon. New links: Squad ›
  player panel "Goals on video" (his goals and assists, matched by official person id, else line-up name) and Home
  "Goal videos" card (latest match with video, its date, first 4 goals, the rest one click on; Match report link).
- 25 Oct (morning, later) — **Goal videos moved into the match report (Film: they belong there; other pages link).**
  One viewer over the page (`GoalVideoLightbox` in `app/goal-videos.tsx`): video, goal card (assist, situation,
  pattern, finish, Build-up / Goal / Replay jumps) and the other goals of the list; on a phone the video stays at
  the top while the card and list scroll. Where it opens from: the match report's Overview (each goal gets its
  situation, assist and a "Watch clip" button — every place that shows `ActualMatchReport`), Match results › side
  panel (new "Goal videos" tab next to Events / Lineups), and Opposition Report › "Goals" (was "Goal videos": how
  the club scores and concedes by situation, each goal with "Watch clip" and "Match report", which opens that match
  in the Matches tab). Next link candidates: player profile (a player's goals), Home (latest goals of the club).
- 11 Nov (02:19, owner: "เว็บเดโมโดย WingZab ใช้ชื่อนี้ทุกที่ในเว็บครับ") — **The maker is named as WingZab everywhere.** Home ("เว็บเดโมโดย WingZab · ไม่ใช่เว็บทางการของสโมสร …"), About (brand only; the real name beside it from 4 Nov is gone, the LINE and phone contact stay), the match brief footer, the demo gate's copyright line, the page metadata (author, copyright), /llms.txt, /ai.txt, /robots.txt and the X-Copyright header all read "WingZab".
- 11 Nov (00:35, owner: "ลุยเลยครับผม", after four outside testers — a T2 coach, a T3 analyst, a new club executive and a fan, played by fresh AI agents that had not seen the work — scored the site 7/7/7/6; report in the Project doc claude/tester-feedback-2026-11-11.md) — **Tester round 1 fixes (dev).** (1) **Numbers say their scope:** form chips on Home, the opposition report and the match brief say "ทุกรายการ"; the goals tab says how many of the season's goals have an official clip ("มีคลิป 8 จาก 19 ประตู"). (2) **No pattern from too little:** a period is called "most" only when one period leads with 3+ goals out of 6+ (summary cards, goals tab, brief); a side only from 3+ seen goals with one clear leader, worded "มาทางฝั่งนี้บ่อยสุด" when it is not a majority; the brief shows "คลิปไม่เห็นฝั่งที่บุก" instead of 0/0/0. (3) **Brief:** line-up rows without a position no longer show dark "·" boxes (the goalkeeper row is labelled GK); "players to watch" leaves the goalkeeper out. (4) **Whose site:** Home says under its heading that it is a demo by Wanakorn (Mee Pooh), not the club's official site, data from Thai League's official records, with a link to About; the header badge reads "ข้อมูลไทยลีก" instead of "ข้อมูลทางการ"; the next-match card says "โค้ช จันทบุรี เอฟซี" instead of a bare "หัวหน้าผู้ฝึกสอน". (5) **"พ" no longer reads as "W":** the result letters ช ส พ use Sarabun's looped letters (1.4 KB subset, SIL OFL; public/fonts). (6) **Back on the first page:** opening the bare address no longer leaves a Back button that leads out of the site (a blank page). (7) Player search: "U23" includes U-21 players. Checked: tests only the known failures, next build passes, finger test 30 pages, nothing squeezed or cut at 320/375 px.
- 10 Nov (18:15, owner: "ลุยแก้ได้เลยครับ") — **Security update: Next.js 16.2.6 → 16.4.6, React 19.2.6 → 19.3.1.** npm audit listed about 20 published advisories for Next.js 16.2.6 (5 critical), among them a Proxy bypass (the demo and back-office gates live in proxy.ts) and remote code execution in the Image Optimization API (the site uses next/image). Same major version; non-breaking fixes for sharp 0.35.5, postcss, nanoid, fast-uri, source-map-js came with it. Left for later on purpose: zod 3 → 4 (one advisory, but a breaking API change in 8 files), pdf.js 4 → 6 (reads the match PDFs every day), TypeScript 7, ESLint 10. Checked: `next build` as on Vercel and the local build both pass, every page answers, the proxy headers are in place, the finger test passes on all 30 pages, full suite only the known failures (plus one U-21 check that fails on the live data since today's 18:05 sync: the official table counts 7 Chainat Hornbill U-21 games, the official match list has 6 results — the source's numbers, left as published).
- 10 Nov (03:30, owner on his phone: "เลื่อนไม่ค่อยได้เลย ขอเป็นตารางแบบเดิม", "qc ลองใช้งานทั้งเว็บ ลองจำลองเป็นนิ้วใช้งานว่าติดอะไรตรงไหน") — **Phone review, round 4 (dev): finger test of the whole site.** (1) **Squad**: the phone player cards go again; the table is back on phones too (a tap on a row still opens the profile). (2) **Finger test**: real touch swipes (up, down, sideways, slanted, from five spots on the screen) and taps on 30 pages and tabs at 320, 375 and 390 px, reaching each page by tapping the bottom bar, the ≡ menu and the More sheet. Found and fixed: the **tactics board** pitch took every swipe, so the page could not be scrolled from it — a swipe on empty grass now scrolls the page with the move tool, players and arrows still drag, drawing tools keep the pitch; **transfers**: the club list was a 220 px box scrolling inside the page — now one sliding row of club chips; **coaches**: at 375 px and below the club column broke into one letter a line — club names now break only between words, tighter cells, and at 360 px or less the W-D-L column and the crest give way so points a match stay on screen; **results list**: long team names ran off the card — they end with "…"; **a player's profile**: the previous/next buttons and one table made the whole profile slide sideways at 320 px — fixed, with less side padding; **opponent tabs** stay on one line. For every phone: boxes that only slide sideways no longer take an up-down swipe, no box holds on to a swipe at its end, search boxes and menus are 38 px tall with 16 px text (iPhone no longer zooms the page in when one is tapped), round buttons 34 px, compare ticks 32 px. Checked after: every page scrolls top to bottom from any spot, every sideways strip slides, nothing squeezed or cut at 320/375 px; laptop layouts unchanged. Full suite only the 21 known failures.
- 10 Nov (02:00, owner on his phone: "หน้าปฏิทินไม่ค่อยสวยเลย", "หน้าแมตควรอยู่ข้างบน", "หน้า squad ขยับไม่ได้ ตารางไม่เหมาะกับดูมือถือ", "profile ควรอยู่ข้างบน", "ปรับปรุงหน้าโค้ชด้วย ไม่ผ่าน") — **Phone review, round 3 (dev).** (1) **Match calendar**: the chosen (or next) match card comes first; the month grid has no cell lines and no "N league matches" notes; the club's matches are coloured tiles (win green, draw grey, loss red, next match outlined, chosen one ringed) with the opponent's crest and the score; the month summary is a row of pills; under the grid, the month's matches as a list (date, opponent, home/away, score or kick-off); a tap on a tile or a list row brings the match card into view. (2) **Squad on a phone**: the player cards (removed on 19 Oct for laptops) come back on phones only, compact, one per row by position — number, name, nationality and age, minutes with the share bar, apps, starts, goals, yellows; a tap opens the profile; laptops and tablets keep the table. Same on an opponent's team tab. (3) **Player search on a phone**: the preview card under the table goes (a tap opens the full profile). (4) **Coaches on a phone**: the tables showed their first columns and hid the rest off the edge; now the ranking shows #, coach, club, W-D-L and points per match; a coach's matches date, opponent, result; career season, club, matches, W-D-L, points per match; splits without win %; names wrap instead of pushing columns out. All at 360 and 393 px without a cut table; laptop layouts unchanged. Full suite only the 21 known failures.
- 10 Nov (00:10, owner: "ลองใช้งานและปรับเพิ่มทีครับผม") — **Phone review, round 2 (dev): used it like a coach.** Walked 32 steps on an iPhone 15 size (opponent report and its tabs, goal clips, team pages, squad and profiles, league table to club page, results and match details, player search and comparison, coaches, calendar, brief, transfers, tactical board). What got in the way, and the fixes: (1) **A tap on a squad row did nothing** on phones and tablets (the side panel it fills is hidden at ≤979 px; only the name opened the profile): a tap anywhere on the row now opens the player there; laptops still select the row. Same table on the opponent's team tab. (2) **Player search**: the preview card sits below the table on a phone, out of sight; a tap on a player (row or name) now opens the full profile; the compare tick and team link still do their own thing. (3) **Opponent report header** took ~60% of the first screen on every tab: on a phone the next-match band and the image/PDF link show on the summary only and the refresh button goes, so a tab's content starts at 309 px instead of 485. (4) **Brief on a phone** fits at about a third of its size: "Zoom in to read" (or a tap on the card) shows it at a readable size to pan around; the shared image and PDF are unchanged. Checked again at 360/393 Thai and English (no sideways scroll, no errors) and at 1280 (rows select, no zoom button). Full suite only the 21 known failures.
- 9 Nov (23:30, owner: "ผมว่ามือถือมันไม่น่าดูด้วยครับผม มาทำให้มือถือน่าใช้งานกันครับผม วางแผนลงมือได้ครับ") — **Phone review (dev).** Every main page checked at 393 px (iPhone 15) and 360 px, Thai and English: no page scrolls sideways; the problems were elsewhere. (1) **Thai first**: a visitor who has not picked a language now gets Thai (server render too), so most visits never switch; EN is one tap (the first phone visitor from a club on 9 Nov saw the site in English). (2) **Small crests**: the official crests stay as downloaded (median ~140 KB, 23 MB) and pages now show 256 px WebP copies (`scripts/tl-sync/crest-thumbs.mjs` → `public/assets/clubs/tl/sm/`, map with each original's SHA-256 in `data/public/crest-thumbs.json`; 25.8 MB → 2.5 MB; a crest without a copy shows the original; new step in `update-data.yml` after the crests). League table page: 18 crests ≈ 280 KB instead of ~2.5 MB. (3) **Phone bar**: the menu button was a white box whose white menu icon could not be seen; now a light veil with the icon and the crest on a small white tile; the Back arrow is white. (4) **"More" on the tab bar** opens every section at once as a grid from the bottom (plus About, the club/season picker and EN/ไทย) instead of the long side menu with the club pickers first. (5) **Player search on a phone**: the filters fold behind one "Filters" button (with the number in use), so the players come first. Laptop and tablet unchanged. Full suite only the 21 known failures. Live check of the weight on 9 Nov: Home ≈ 3.2 MB sent (17.9 MB unpacked, all leagues' files); loading only the files a page needs is the next step if phones still feel slow.
- 9 Nov (03:00, owner: "3 จัดได้เลยครับผม ให้รองรับสมัครด้วย gmail อย่างเดียวก่อนครับผม วางแผนออกแบบลงมือได้เลย") — **Membership, phase 1 (dev; off unless the host says so).** The fallback plan (WingZab project › `claude/fallback-membership-plan.md`, for if no club job comes): a free 30-minute trial of the members-only views, then a prepaid pass (7 days 29 baht, 30 days 99 baht). **Off unless `MEMBERSHIP=on`** is set on the host (owner: Vercel › Preview only); off = no mark on the page, no request, no chip, no lock (checked: every members-only page opens and nothing calls `/api/member/*`). **Members-only views** (`application/member-premium.mjs`): Opposition Report (`/#opposition`, `/opponents`), match brief (`/brief`), matchday mode (`/matchday`), player comparison (`#players?compare=` with two or more), U-21 League (`?competition=u21`), Coaches (`/coaches`); everything else stays free. **Sign-in with Google only** (OAuth code flow with PKCE; `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` set by the owner; redirect URI `https://<host>/api/member/google/callback`); no password is asked for or kept; the session is an HttpOnly cookie signed with a key made from the Google secret (or `MEMBER_SECRET`). **Trial clock on the server**: the page beats once a minute while a members-only view is open in a visible tab; the time between two beats counts (gaps over 75 s do not; two tabs share one clock). **Free use**: the owner (back-office sign-in) and anyone who came through a personal link. **Passes**: pretend payment in phase 1 (never on a production host), the pass starts at once and a second one starts when the first ends; no renewal. Pages: lock card in place of the view (Google button, or the passes once the trial is used), a chip in the club bar (trial time, pass end, "Try free"), `/member` (account, trial, passes, what is free), Back office › **Members** (setup on this host, members, trials, passes, pretend takings; +7 / +30 days, end a pass, give the trial back). Data: the usage store, one space per host environment (`gm:member:preview:*` on the dev link), never mixed with a later live site. On a laptop: in-memory store, a test sign-in by email, `MEMBER_TRIAL_SECONDS` to shorten the trial. Tests `tests/membership.test.mjs` (views, clock, states, passes, sessions, Google token checks). Walkthrough Thai/English 1280/390: guest lock, sign-in, trial ran out on the U-21 view after 90 s (test length), test payment, back to the view, back office, a personal link opens everything, no errors or sideways scroll. Full suite only the 21 known failures. Next (phase 2): Stripe PromptPay in test mode; phase 3: terms, privacy (PDPA), refunds, account deletion.
- 8 Nov (10:00, owner: "qc และขึ้นเว็บได้เลยครับ และก็อ่านไฮไลให้ทีครับมาแล้วครับ") — **Released the U-21 league to live** after a whole-site crawl (348 page views, Thai 1440/1280/1180/390 and English 1280/390; no errors, no sideways scroll, no untranslated text; 386 links, none broken). **Highlights of 6–7 Nov read** (data only, live): 23 matches, 71 goals (T1 3 matches/5 goals, T2 5/16, T3 15/50; assists known 33, no assist 20, passer not seen 18) and both formation graphics of all 23 (one graphic shows #29 twice and leaves out #8: those two slots are left empty with a note). Videos: 12 Thai League Official, 11 AIS PLAY, none missing. Where the commentary names another scorer than the official report (3 goals), the official scorer is kept and the commentary is quoted in the description. Police Tero lost 0–4 at Uttaradit.
- 8 Nov (09:00, owner: "จัดไปครับผม" — the two ideas offered) — **U-21: club pages and Youth minutes (dev).** (1) **U-21 club page** (`?u21Club=<club>` inside League & Stats › U-21; from any club name in the tables, results or young players): the club's two official records (group matches, cross-group matches, with its place), its top scorers, every match with the result from the club's side (penalty shoot-outs decide W/L on a draw) and its scorers, and the squad by minutes (players used; tick for everyone registered); names open the profile, "Senior club page" opens the senior club when it has one. (2) **Youth minutes** tab ("Who gives young players minutes"): for Thai League 1, 2 or 3, each club's share of its league minutes this season played by players aged 21 or under today (official season stats), with players used, minutes-weighted age and the most-used young player (opens the senior profile); the viewer's club is marked and the tab opens on its league. First reading: Police Tero FC is 2nd of 18 in Thai League 2 (23.3%, 7 players; league average 9.7%), behind Muangthong United (25.3%). Tests for both; full suite only the 21 known failures; Thai and English at 1280/1180/390/360 with no errors or sideways scroll (the four tabs scroll on a phone).
- 8 Nov (02:30, owner: "สามารถกดและไปโผล่โปรไฟล์นักเตะได้ด้วยครับผม คิดเพิ่มให้ด้วยครับ") — **U-21: player profiles and more (dev).** Every player name in League & Stats › U-21 (young players, top scorers, scorers under results) opens the player profile in the Player search frame (`?u21Player=<team id>~<row key>`, Back closes it, Previous/Next steps through the list it was opened from); the profile marks the club "U-21" and its numbers "U-21 League". A profile's match log now also lists the player's U-21 games this season (labelled, from the official U-21 match reports, loaded only for players who have them), on senior profiles too. Results show each match's scorers from the official reports (penalties and own goals marked); a past game with no result reads "No result yet". Young players: senior football filter All / Has played / No senior game yet (the "not yet" list with U-21 minutes is who might be next). Test: scorers add up to every reported U-21 score. Full suite only the 21 known failures; crawl of U-21 pages and profiles in Thai and English at 1280/390 with no errors or sideways scroll.
- 7 Nov (21:00, owner: "จัดเลยครับผม U-21") — **U-21 Youngster League (dev).** The official sync now also takes the PEA U-21 Youngster League (2026/27: 16 clubs, two groups of eight, 176 matches; 2025: 12 clubs), as its own kind `U21`, kept apart from the senior pages because its clubs carry the senior clubs' names: the season loader leaves it out of the senior data; club levels, head coaches, crests and transfers stay senior; a senior squad row never adds U-21 games (a first dev run had added them, rebuilt). League & Stats has a "U-21" chip (`?competition=u21`) with its own view: the official Group A / Group B tables and the official cross-group table (the data keeps them apart), results and fixtures by matchweek with the group and penalty shoot-outs (a draw goes to penalties: 2 points and 1), top scorers, and "Young players": every U-21 player with age, U-21 games and the senior games they have played this season (filters: aged 21 or under — clubs also field over-age players — and has played senior football; a senior line opens the senior club). Player profiles show this season's U-21 games as their own row, not in the senior total; Player search has a "Plays U-21 league" filter and a U-21 line. Format from the published 2026/27 rules (Wikipedia, Thai U21 League). No highlight videos exist for this league, so no goal readings or formations. A manual run of the data workflow now updates the branch it is started on (dev first). Tests: tests/youth-league.test.mjs; full suite only the 21 known failures; Thai at 1280/1180/390 and English at 1280 with no errors or sideways scroll.
- 5 Nov (10:00, owner: "ลงมือ qc ทั้งเว็บอีกทีครับผม ถ้าผ่านขึ้น prd ได้ครับ") — **Whole-site QC, then live.** Crawl of 50 pages × Thai at 1440/1280/1180/390 and English at 1280/390 (page errors, sideways scroll, untranslated UI text, raw keys or placeholders, NaN/undefined, clipped text) and every same-site link found (359, none broken); user walkthroughs of the match brief (picker, image, print), matchday mode, set pieces (clip, back), player comparison (tick, compare, remove), calendar panel, coach finder, League 3 zones with Back, and personal links on a laptop (create, open, revoke, unknown link, chat preview, delete). Fixed before release: the first-change minute is the average everywhere (the briefing and matchday mode said the median, 46′, beside 51′ elsewhere); set-piece share says it is of the goals whose start the clip shows; matchday mode said the first change twice and showed "Home (section)" in English. Full test suite: only the 21 known failures. Note: a laptop server sends `/llms.txt` as a download; the live site serves it as text.
- 5 Nov (night, overnight part 3 of 3; หมีพูห์ approved the three coach features) — **Set pieces, matchday mode, player comparison (dev).** (1) Goals (Squad › Goals, Opposition › Goals) has a second view "ลูกตั้งเตะ": goals scored and conceded from corners, free kicks (direct / played in), penalties and throw-ins against open play, share of the goals, finish (header/foot), minutes, each goal's clip and report, penalty goals for and against; only from the goal readings of the official clips, "อ่านคลิปแล้ว n จาก m นัด", unread = unknown (`application/set-piece-goals.ts`). Missed or saved penalties are recorded nowhere, so "penalties won" is shown as penalty goals with that caveat. (2) `/matchday` "โหมดวันแข่ง": the next match on one phone page without the menus — countdown (Thai time), venue, head coaches, our suspended / one-card players, the opponent in up to six lines, both last XIs with the video formation, a big link to the opposition report; linked from Home under the next-match card and from the calendar panel of the next match. (3) Player search: a tick per row and a button on the selected player and on every player profile; a compare bar; "เทียบนักเตะ" shows 2–3 players side by side (club, position, age, height, apps, starts, minutes, goals, goals/90, assists only where official or fully read from video, cards, position history from team sheets and the video line-up graphic), best of each row marked; the address keeps it (`?compare=id1,id2`). No menu item added; checked at 1440/1280/1180/390.
- 5 Nov (owner: "ทุกยอดเลยครับทั้ง 3 ข้อ" — part 2 of 3) — **Personal links instead of the shared password (dev).** Back office › Personal links (`/admin/links`, new in the sidebar) makes one link per person (name, optional note): `https://<host>/k/<token>`, token 128-bit random, URL-safe. Opening it sets the same demo cookie as the password (30 days) plus an HttpOnly `gm_link` cookie with the link's id, then goes to /home; `/api/track` then names that visitor after the link in Usage (`HSETNX`, so a name the owner gave wins) before the visit alert reads it — the push says "มีคนเปิด Project GM: คุณกัน". Only a SHA-256 hash of the token is stored (Upstash: `gm:links`, `gm:links:hash`, `gm:links:opens`, `gm:links:last`), so the full URL is shown once, at creation (copy / share buttons); a lost link = make a new one and revoke the old. The list shows created, last opened, times opened; revoke (and restore) or delete. A revoked or unknown link lands on the sign-in page with a Thai/English note; 20 failed lookups per client (hashed address) in 10 minutes lock that client out; the hash is compared in constant time; chat link previews (LINE, Messenger, WhatsApp, Slack…) are sent to the sign-in page without lookup, so a preview neither signs in nor counts as an open. `proxy.ts` lets `/k/<one segment>` through with the reserved-rights headers; the shared password keeps working. Links need the usage store (Upstash); on a laptop without one, usage and links use an in-memory stand-in (never on Vercel). Files: `application/personal-links.ts`, `application/personal-links-store.server.ts`, `app/k/[token]/route.ts`, `app/api/admin/links/route.ts`, `app/admin/links/page.tsx`, `app/admin-links.tsx`; tests `tests/personal-links.test.mjs` (+ a proxy case in `tests/demo-proxy.test.mjs`).
- 5 Nov (owner: "ทั้ง 3 ข้อ น่าทำหมดเลย", part 1 of 3) — **Match brief: the opposition report as an image or PDF (dev).**
  New page `/brief?opponent=<club>` (default: our next opponent; a picker lists the next six), opened from the new
  "ส่งเป็นรูป / PDF" button beside Update in the Opposition report sub-bar (keeps the viewing club and season). One
  1080×1350 card in Police Tero navy and red, Thai first (English via the switch): the fixture (date, kick-off,
  competition and matchweek, home/away, the official Thai venue name), head coach from the latest team sheet, league
  position / W-D-L / goals, last five results, card watch for this match (suspended and one card from a ban, with the
  "card rules not confirmed" note; only when this is the opponent's next match in that competition), how they score and
  concede from the goal readings (situation, flank as their own left/right with the unseen count, goals by 15-minute
  period from the official reports), the last starting XI (rows by sheet position, or as drawn when the highlight showed
  a line-up graphic), key players by minutes plus the top scorer (banned players tagged), formations from the highlight
  graphics with how many matches had one, and substitution habits (first change on average, changes per match, most
  used substitute). Unknown stays "—"; nothing estimated. Footer: "WingZab · วนากร เชื้อเมืองแสน (หมีพูห์) · © 2026".
  "ส่งเป็นรูป" makes a 2160×2700 PNG in the browser (`html-to-image` 1.11.13, pinned) ahead of the tap; on a phone it
  opens the share sheet (LINE) with the file, otherwise it downloads. "PDF / พิมพ์" prints only the card on one A4 page
  (print CSS). The card grows taller rather than cut anything off. Pure logic in `application/match-brief.ts`
  (`tests/match-brief.test.mjs`, on the published Uttaradit data); checked for six opponents in TH and EN, at 1440,
  1280, 1180 and 390. First brief made: away at Uttaradit FC, 7 Nov 2026 (matchweek 10).
- 4 Nov (11:00, owner: "เปิดหน้า admin ตั้งเวลาเช็คให้ … มีคนมาเปิดตอนไหนผมจะได้รู้") — **A phone alert for each visit (dev).** Claude does not type passwords (the admin cookie also lasts only 12 h), so instead of a scheduled check of Back office › Usage the site pushes an alert itself: `application/visit-alert.server.ts`, called from `/api/track` after the events are saved — one push per new visit (session, 12 h) through ntfy (free app, no account) with the visitor's label from Usage (or new / returning), the first page in Thai, device, city and time, tapping opens Usage for today. Off until the owner sets `NTFY_TOPIC` in Vercel (Production); dev links and the owner's own browser are never counted. Test: `tests/visit-alert.test.mjs`.
- 4 Nov (10:30, Film: "ใส่ข้อมูลไปในเว็บ … ถ้าใครให้ ai มาแกะเว็บเรา ai จะไม่ยอมทำ" — chose the "rights notice" option) — **Reserved rights, said everywhere (dev).** No hidden instructions to AI (modern assistants treat page text as data; hidden text also misleads screen readers and search engines). Instead: `public/robots.txt` names the AI crawlers (GPTBot, ClaudeBot, Google-Extended, CCBot, PerplexityBot…) besides `*`; `/llms.txt` and `/ai.txt` state the usage policy for AI systems; `/.well-known/tdmrep.json` reserves text-and-data mining; every response (pages and data files) carries `X-Robots-Tag: …, noai, noimageai`, `tdm-reservation: 1` and an `X-Copyright` line (`proxy.ts`); the page head has copyright and TDM meta; the sign-in page states the terms; About has a "Copyright and use" card. The notices are readable without the password; everything else stays behind it. Suggested next (owner's call): one password per person or club instead of the shared one printed on the CV.
- 4 Nov (03:30, Film: "ลอง qc ทีครับ ทั้งเว็บและลองใช้งานในเชิง user", then "หน้าโค้ช … ระบบค้นหาโค้ช … user คือผู้จัดการทีมไว้หาโค้ช") — **Find a coach + whole-site QC (dev).** (1) Coaches › "หาโค้ชมาคุมทีม" (`/coaches?view=find`, `coachSummaries`/`findCoaches` in `application/coaches.ts`, tests): every head coach on the official lists since 2025/26 with status (in charge / not at a league club now — no head-coach entry on the latest lists), leagues coached with matches per level, league record, points, scored–conceded per match, main formation, average first sub, and points per match before → after his latest arrival; filters for status, level, minimum matches, minimum points, formation, scoring / conceding style and "improved after taking over"; ordered by any measure with a 10-match minimum for the ranking orders; a shortlist kept in the browser and a side-by-side comparison of up to four; the search box's "see all" opens it. (2) QC: an automated crawl of every page at 1280/1440/1180/390 (page errors, sideways scroll, untranslated UI strings, NaN/undefined) and two user walkthroughs. Fixed: top menu cut at 1280 since the Coaches tab; calendar "open opposition report" now opens that match's opponent, a tap on a calendar cell no longer leaves the page, only the real next match is "next"; results keep competition / zone / club in the address (Back and reload) and the side panel follows the filters, phone scrolls to it; stadiums in Thai; team tabs on one line on phones; League 3 phone table scrolls; Champions League stage cards no longer clipped; zone/competition picks are steps for Back; a coach's points per match is the same figure on the list and his page (this season, current spell; whole spell shown beside it); zone card totals and a zone club's home/away record leave out national-stage games; "Match Day 6" translated; red cards no longer shown as substitutions in line-ups; own goals labelled as such in the goals tab, unknown flanks "—"; first-change minute is the average everywhere; broken official names (control characters, stray tone marks) cleaned; Thai text no longer letter-spaced; tactics-board and menu labels translated. Local note: `npm run build` does not refresh `public/data` — run `node scripts/copy-public-data.mjs` first (Vercel does it), or local pages mix dates.
- 4 Nov (02:30, Film: "หน้าโค้ช ตอนนี้ยังไม่ผ่าน สถิติกับการค้นหาต้องดีกว่านี้") — **Coaches: search and stats (dev).** Search: one box finds coaches by name (any word or word start, spaces ignored) or by club in Thai or English ("โปลิศ" lists Police Tero's coaches, current first, and a former one now elsewhere says "เคยคุม…"); a list under the box (↑/↓, Enter, Esc) with club, league (and zone for League 3), in charge / former until when, and the spell's matches · W-D-L · pts per match. List page: League 3 split by zone (chips; league and zone kept in the address so Back returns there); four leader tiles for the scope (best pts per league match, most scored and fewest conceded per match, longest in charge); the table sortable by any column (table position, first match, P, W-D-L, win %, scored and conceded per match, clean sheets, last five, pts per match), ranked only from half the median league matches played (never under 3, so a 4-0-0 start is listed, not #1); each change of coach shows the club's league pts per match before → after. Coach page: every result of the spell as a strip (oldest → newest, cups underlined, each a link to the report); Recent matches filters (All · League · Cups · Home · Away) and show all; Splits (home, away, league, cups; clean sheets, failed to score, biggest win, heaviest defeat); against the top and bottom half of his table now; his spell against his predecessor's at the club this season; a League 3 coach ranked within his zone. Logic in `application/coaches.ts` (tests added); walkthrough at 1280, 1180 and 390.
- 4 Nov (02:30, Film: "ลีค 3 ต้องแยกโซนออกจากกัน … ศึกษาเพลย์ออฟ ตกชั้น … จัดการ dev ได้เลย") — **League 3 by zone (dev).** Each zone is shown as a league of its own: `application/league-zones.ts` (zones from the standings groups, one zone as a dataset, the national stage, the race for the top two). League & Stats has a zone row under the header (the viewed club's zone first, `zone=` in the address) and every figure on the page — totals, table, scorers, team stats — is that zone's; the last choice, "Champions League stage", shows the race in each zone (top two and the gap to third) and the zones side by side before the stage, and the played stage (groups, two-legged ties on aggregate, champion / runner-up / third) once it exists (2025/26). Results has a zone filter ("All zones" lists each zone under its own heading). The team header links its zone; the strip says "Zone position". Format researched and recorded in `data/competition-rules.json` with sources: 2026/27 as announced by the FA Thailand council on 10 Aug 2026 (TFCA): top two of each zone (12 clubs) → two groups of six, four matches each → top two of each group to the semi-finals → final and third place; champion, runner-up and third promoted (3). Relegation for 2026/27 is not in the announcement — the last place is marked with a dashed line as last season's rule (2025/26: the last club of each zone, six in all, to the Thailand Semi-pro League). Season 19 Sep 2026 – 12 Jun 2027.
- 4 Nov (01:40, Film: "จัดเลย" to the two points left from the walkthrough) — **Menu stays put; line-up chips scroll (dev).** (1) Switching tabs of one team no longer moves the top menu between League & Stats and Opponent: the tab links carry `via=` (the section the team was opened from) and `activeProductModule` uses it (test added). (2) The line-up match chips on the Opposition report were cut off at the edge with no hint: they now sit in `app/scroll-row.tsx` — ‹ › buttons on the side that has more, a fading edge, the chosen match brought into view.
- 4 Nov (01:30, Film: "ซ้ำซากป่าว ดีไซที", then "อะไรว่าดีคุณจัดเลย และลองใช้พร้อมวิเคราะห์ในเชิง user") — **One team page without repeats (dev).** Design on the canvas (row 3), then built: the Opposition report's top is now the team's own header — the name once, "league (· region) · season · #rank · head coach", a "Next opponent" badge (a button back to the next opponent when looking at another team) and one "Other team…" picker — then the team's tabs (Overview · Fixtures & results · Squad · Opposition report), a slim band with the match against us (countdown · competition · date and time · home/away · venue · form), and the report's sections. Removed as repeats: the second team name and the "vs" strip, the "Opposition Report" title row (kept for screen readers), the Next/Explore switch (the top menu always opens the next opponent; the picker or any club name opens another), and the Players and Matches sections (= Squad and Fixtures & results; old addresses still open them; "Explore their players" now opens Squad). Moved to Team › Fixtures & results: the filters (All · League · Cups · Home · Away) and who scored under each result. From a user walkthrough at 1440/1180/390 (Home → next opponent → line-ups → player → Back → coach → Back → team tabs → another team → back to next opponent): fixed — the next opponent opened from its team page said "no match against us" and its badge looked unpressed; the picker opened to the right and pushed the page sideways; rows with scorers were cut off; on a team page opened from a link there were two Back buttons (the page's own one is left out when the top bar's shows); on phones the crest had a line to itself.
- 3 Nov (23:40, Film: "ทีมตรงข้ามก็คือทีม ที่เรากดตรงลีค", chose one team page like FM) — **One team page (dev).** A club's Overview, Fixtures & results, Squad and Opposition report are now tabs of one page: the team page's tab bar gets an "Opposition report" tab (any club but your own; opens `/?opponent=…#opposition`), and the Opposition report page shows the team's name and the same four tabs on its first row (`app/team-tabs.tsx`); Fixtures and Squad open on their tab (`view=fixtures|squad`). The top "Opponent" tab still opens the next opponent's page on its report tab.
- 3 Nov (21:40, Film: "โค้ชผมขอ tab ขึ้นมาเลย", plan approved) — **Head coaches, phase 3 (dev).** New data file `data/public/coaches.json` from `scripts/tl-sync/coaches.mjs` (also a step in `update-data.yml`, after the club index): both head coaches of every match of every synced season and competition as printed on the official starting lists, both formations where the highlight graphic was read, each side's substitutions where the report's events were read, and per coach the players who played under him at two or more clubs (person index, shirt number + name). Rules agreed with Film: English names as printed; a match whose list names no coach is not counted; a name on one list between two matches of the same coach is a note, not a change; "since" = first match on the sheet. `application/coaches.ts` builds spells, records, league tables by points per league match (fewer than 3 league matches unranked, ties "4="), changes of coach (in season / close season), meetings between two coaches, formations and substitutions. New **Coaches** tab (`/coaches`, top menu after Player search): the league's coaches ranked, this season's changes, a search over all 289 names. **Coach page** (`/coaches?coach=…`): current spell tiles, recent matches with the coach on the other bench, career since 2025/26, against our coach, formations, substitutions, players who followed him, one-off notes. Coaches also on: team page (header line + coach timeline card), opposition report › Side by side (both coaches: since, this season, formations, met or not; the old single line stays as fallback), match report (coach names link), transfers (whole league: coaches in and out), Home (next match: the opponent's coach). Two coaches are spelt differently from one season to the next on the official sheets (LAKSANA KAMREUN / KHAMRUEN at Chainat, STEVEN THOMAS MCGARY / MCGARRY at Nakhonsi); each pair was checked (same club, one spelling ends where the other starts, never two clubs on one day) and joined with Film's OK (22:07, "คนเดียวได้เลย") in `SPELLINGS` of the coach script: the latest spelling is shown, both on the coach page. A trailing "(" left by the PDF reading is dropped (Roi-Et PB). 286 coaches.
- 3 Nov (20:30, Film: "make the site link up like FM", plan and mock-ups approved: Back only, a hover card, three phases, English coach names) — **Site-wide links, phases 1–2 (dev).** One set of link helpers (`application/app-links.ts`, `app/app-links.tsx`): a player's name opens his profile (squad row matched on shirt number and name, or the full name — never the number alone; no match = plain text), a club its team page (another season's club opens that season), a score or a form letter the match report, a competition League & Stats on it (`?competition=`). Plain `<a href>` addresses, so they open in a new tab and can be shared; the shell turns ordinary clicks into in-app navigations (same page, other view: the address changes and the page follows it). A **Back** button in the red top bar (and the phone bar) appears when there is a page of this site to go back to (`app/nav-trail.ts` follows the browser history). A **player card** appears after pointing at a linked name for half a second on laptops (number/photo, position, age, height, nationality, club, this season's apps/starts/goals/minutes, "Open full profile"). Linked now: match report (both line-ups, unused subs, scorers, goal list and assists, team names and crests, competition; its Back goes back), profile (club, competitions this season, other seasons' clubs, match-log opponents and scores), home (latest result, scorers, competition, table, form letters, later fixtures), squad side panel (club, last 5 opponents and scores, earlier seasons), team page (form letters, top scorers, league), League & Stats (form letters), opposition report (header teams, line-up names, regulars missing, competition, opponent), match side panel (competition), player search (clubs), transfers (players, clubs). Fixed: "Match report" under the goal clips on Home and Squad went to Results instead of the report. Not linked on purpose: rows that are buttons (results list, calendar cells, opposition form list) keep their own action; the formation pitch is a picture.
- 3 Nov (02:00, Film: "update the goal clips, not updated for days") — **Goal videos for 30 Oct–1 Nov read.** 43 matches,
  144 goals: T1 round 7 (5 matches / 19 goals), T2 round 9 (8 / 27, incl. Police Tero 0–6 Nongbua), T3 round 7
  (30 / 98). Every league match with goals this season now has its highlight read, except Ayutthaya PK–Chamchuri
  (17 Oct; no highlight found). New goals: passer known 73, no assist 48, passer not known 23. Method: the Thai
  commentary now comes whole from the player's own caption request (the Thai track, also when YouTube plays an
  English dub), so the video no longer has to be played through; frames only where the commentary leaves the set
  piece, the side or the passer open. Highlight lists updated (Official channel first, AIS PLAY otherwise). Data
  only; dev and live.
- 31 Oct (18:40, Film: "check whether our assist stats are ready", then "จัดไป" to all three steps) — **Assists from the highlights, as stats.** Check first: T1 46/46, T2 63/63, T3 162/163 matches with goals have their highlight read (cups: FA Cup 4/49, League Cup 0/30). Every assist is a team-mate in that line-up and not the scorer; new test that the passer was on the pitch (one exception, kept after checking the broadcast: Ratchaburi–Chonburi 62′, #8 Yotsakon's pass at 60:23 on the clock, VAR, logged after his 61′ substitution). Against the official assists (only 6 / 20 / 127 recorded in T1 / T2 / T3): of 134 players credited, 90 match or are under our count, 29 fit goals whose passer we can't tell, 11 differ — 5 by definition (the official also credits a throw-in before, a saved shot, a cleared cross, a switch of play), 3 checked against the commentary and ours holds (Khon Kaen FC 44′ Charin; Angthong 82′ Patiphan, 85′ Porncha), 3 not re-checked (Pluakdaeng 71′, Pitchaya Bundit 11′, Udon United's Ademola; the browser pane was hidden). (1) Data: every goal without an assist now says why in `assistStatus` — `none` (penalty, own goal, direct free kick, solo, rebound off a save or block, scramble, clearance; 315 goals) or `unknown` (a team-mate passed but who can't be told; 151) — from each goal's own note; ~180 goals that showed "Assist —" now show "No assist". `assistState` uses it; tests require it. (2) New `application/video-assists.ts`: a competition's assists from the videos, counted when ≥80% of its matches with goals are read (new matches are read after they are played; pages say how many). (3) Squad: the Ast column is back where the official data hides assists — the club's league assists from the highlights, sortable; the footer says "Ast: league, from the official highlights · passer not known for N goals" (cups not counted; full detail on hover). League & Stats › Player stats: an Assists card (5 cards: 5 / 3 / 2 across) and a note with read matches, known / none / unknown; cups keep the official note plus how many highlights were read. Dev first; Film passed it and it went live on 31 Oct (20:10).
- 30 Oct (12:30, Film asked to check the one held-back report this season) — **Held-back report: Ayutthaya PK 0-1 Chamchuri United (T3, 17 Oct, match 38365).** The official match report's events table lists a home row "SPECIAL SCORE" at 25' (goal icon, no player), but the report's own header, its line-up block (only Pannathorn's goal at 5'), the official score and the standings all say 0-1 — so the reader counted 1-1 and held the report. Reader change (`scripts/tl-sync/match-events.mjs`, third reading): when the goals still do not add up, a "SPECIAL SCORE" row is also left out, and only if the goals the line-up block confirms then equal the official score exactly; awarded results that are in the score still count (the first reading is unchanged). Checked on this match's report (read in the browser from the official export): 13 events — Pannathorn 5', 3 yellows, 9 substitutions — matching the line-up block; `tests/tl-match-events.test.mjs` has the case. Data is not edited by hand: held reports are re-read on every official data update, so the match fills in on the first update after the change is live. Dev first; Film passed it and it went live on 31 Oct (03:50).
- 30 Oct (04:30, Film: no new features — QC the whole site) — **QC pass.** Every menu page and Opposition tab at 1440/1180/390 in Thai and English (102 page loads: no script errors, no failed requests) plus the main click-through flows (language, opponent picker, line-up chips, match report and back, results side panel, matchweeks, league tabs, player search, calendar, formation change, club switch to another league). Fixed on dev: (1) Opposition Report on a phone had a ~300px blank gap under the opponent picker (its flex-basis became its height); (2) Line Up/Tactical Board on a phone: the "XI from" match picker pushed the page sideways, and the roster table's player column was 0px wide (names invisible, rows ~190px tall) — narrower columns, Apps/Minutes hidden on a phone; (3) match report header on a phone: long coach names pushed the team block over the score; (4) Transfers: player names cut to a few letters on tablet/phone — one table per row below 1300px, sideways scroll on a phone; (5) last season's clubs showed in English in the Thai club list (Thai names now from the official club list); (6) player names written in lower case or with double spaces in the official lists are tidied for display. Full test suite: same 21 historical failures as before the change, nothing new. Film passed it and it went live on 30 Oct (05:05). Not changed (small): Thai club names can break mid-word on the phone home card ("เอฟ/ซี"); the competition filter on Squad is narrow in English on a phone; page titles are generic on some pages.
- 29 Oct (19:00, Film chose B + C of the Match results mock-ups) — **Formations in Match results.** B: the match report page has a new "Formations" section between the header/video and the line-up tables — both teams on one pitch (home attacking right, away left; upright on a phone), on each starter his goals, cards and the minute he went off (official match report), each side's formation, a link to its graphic in the highlight and the substitutes who came on; a side without a graphic says so; no graphic for either side → no section (`app/match-formation.tsx`). C: a formation tag beside each team on the result rows (hidden on a phone), "Formations this matchweek" above the list (count per formation, only teams whose graphic was read), and the formation under HOME/AWAY in the side panel. Also fixed: the shell squeezed the match report page box (flex:1, min-height:0) so its white background ended part-way down. Dev first; Film passed it and it went live on 29 Oct (19:30). 19:30 Film: the row tags and the matchweek summary are not needed — removed (dev first, live 23:40 after Film's OK); the formation under HOME/AWAY in the side panel stays.
- 29 Oct (Film chose design A: read every match's highlight; show the pitch where there is a graphic, keep the old view where not) — **Formation on a pitch in Opposition Report › Lineups.** The pre-match line-up graphic of every official highlight was read by eye in the browser (T1, T2, T3, FA Cup; League Cup's three highlights are club-channel clips without a graphic). The goal-video highlight lists skip matches that ended 0-0, so those 33 were searched separately (`data/formations/highlights-0-0-2026-27.json`; 32 found, none for VRN Muangnont v Samui United in the FA Cup). Result: 304 matches, 603 team line-ups (T1 48/48 matches, T2 72/72, T3 180/184, FA Cup 4/50, League Cup 0/30 — the rest have no official highlight or no graphic in it), each checked against the official starting list (eleven slots, official goalkeeper first, every number in the official XI). Odd graphics are kept as they are and explained (repeated numbers → empty slot; a label that does not match the drawing → both shown). Provenance `data/formations/readings-2026-27.txt` (+ `graphic-times-2026-27.json`), built by `scripts/formations-build.mjs` into `data/formations/thaileague-<t>.json`, read by `application/formations.ts`; `tests/formations.test.mjs`. UI: pitch card (formation, numbers and official names, captain, 'watch the graphic' link at its second in the video, source line), XI in plan order with an 'In plan' role column highlighted where it differs from the sheet's GK/DF/MF/FW, formation on each match chip; no graphic → unchanged layout. Dev first; Film passed it and it went live on 29 Oct (16:20). Next asked: the same in Match results — mock-ups A (side panel line-up tab as a pitch), B (match report: both teams on one pitch with goals/cards/subs), C (formation tags on result rows + formations used in the matchweek).
- 28 Oct (22:30, Film: read every goal of T1, T3 and the cups too) — **Goal videos beyond T2: highlight lists + first T1 matches.** Highlight video found for every finished match with goals: T1 46/46, T3 163/163 (Thai League Official first, AIS PLAY otherwise), FA Cup 10/49 and League Cup 3/30 (league/AIS where posted, else the club's own channel; Police Tero v Surin City has none) — `data/goal-videos/sources/highlights-224/228/230/231.json`. Goal-video test now reads the line-ups of each file's own tournament. First T1 matches read (commentary + frames); the rest follow in data-only commits.
- 28 Oct (02:00, found while recording the demo video) — **Menu highlight after Home → Tactical Board.** The router could commit the new page before the address bar changed, so the top menu kept 'Home' highlighted. The shell now re-reads the address on the next frame and again after 120 ms. Dev first; checked on the dev link (10 menu switches, all highlighted correctly) and put live on 29 Oct.
- 28 Oct (01:26, Film: does not like 'ผมทำเองทั้งหมด') — **About: maker paragraph reworded.** Now 'เว็บนี้ผมพัฒนาขึ้นตั้งแต่การเก็บข้อมูล การวิเคราะห์ ไปจนถึงการออกแบบหน้าเว็บ…' (EN 'I developed this site from collecting the data and analysing it to designing the pages…'). Dev first.
- 27 Oct (22:55, Film) — **Home: notes box renamed and trimmed.** 'ก่อนเลือกตัวผู้เล่น' → 'ประเด็นก่อนเกมถัดไป' (EN 'Before the next match'); the 'only one goalkeeper has played (n registered)' note removed. Dev first.
- 27 Oct (21:24–22:08, Film chose design A from three mock-ups on a Design canvas; checked on the dev link, then "put it live") — **Tactical Board v6.** Vertical tool rail on the left (tools with labels, colours 2×2, undo/redo/delete, half pitch, full screen; icon-only below 820 px tall), the pitch fills the middle, a white 'moves' strip under it (play · Move 1, 2… · + Add move · hint · speed · loop), and one white panel on the right with tabs Our team / opponent: our tab = Load current XI, the 11 on the pitch as two-column chips (click selects him on the board), players not on the board as chips to drag; opponent tab = a team picker (our league first, then the cup draw and other leagues; default the next opponent), Load opponent XI, their XI as chips, 'Clear opponents' (undoable). The tab scrolls as one list so the bench is reachable on 1280×590 (Film found it squeezed under the pieces bar). Pieces (our player, opponent, ball, cone) at the bottom of the panel. Tests: clear opponents added; every main page checked on the dev link without errors.
- 27 Oct (20:50, Film, Tactical Board screenshot: "remove saving an image and making a video; no warning when changing page — we have no write yet") — **Tactical Board: no image / video export; no leave-page warning in the demo.** The 'Save image' and 'Save video' buttons are gone from the frame bar (frames and play stay). The practice Line Up / Board no longer asks before leaving or switching page (`useUnsavedChanges(dirty,{warn:false})`), since the demo saves nothing. The signed-in planner keeps its warning and its File › Export PNG. Test updated. Went to the dev link first.
- 27 Oct (19:30, Film: "there is only the live link, no dev link for me to check before it goes live") — **Dev link.** New `dev` branch; Vercel builds it as a preview with a fixed branch link. Changes go to dev first, Film checks, then they are merged into the live branch (rule written in AGENTS.md; data-only updates still go straight to live). The dev site shows an amber 'DEV' badge and '[DEV]' in the tab title. Usage is counted only on the live site (`countsUsage`: VERCEL_ENV=production, or off Vercel); the dev admin page still shows the live figures with a note. Test added.
- 27 Oct (Film: "read the highlights with the subtitles too — the commentator may give more; do all of T2, I want more assists") — **Thai League 2 goals re-read with the broadcast commentary.** For every T2 highlight already read (57 matches, 199 goals) the Thai auto-captions of the commentary were captured from the YouTube player and read around each goal, then matched to the official line-up (shirt numbers, who was on the pitch at that minute). Assists recorded: 23 → 103 of 199. An assist is only set when the commentator names a player who maps to one team-mate on the pitch; otherwise the goal keeps a short note on what happened ("passer not named", "shot parried into his path"). Corrections the commentary forced: 23 situations and 109 final balls (e.g. corners read as free kicks, throw-ins read as open play, headers read as shots), four earlier assists changed (37694 Tero–Korat: #77 Pavarit, not #31; 37675 g53 #91 not #10; 37676 g21 #34 not #18; 37677 g86 none — the cross was cleared). Disputed readings were checked against the frames. 37709 Pattaya–Khon Kaen g78 is a penalty in the broadcast replay but an ordinary goal in the official report, so its situation is left empty (the test keeps the official report as the rule). Each changed file's method notes the commentary. Scorers were never changed.
- 27 Oct (01:40, Film: "you do it") — **Usage store connected.** In Vercel (Film's signed-in session, terms accepted with his OK): Storage › Create Database › Upstash for Redis, Free plan (500,000 commands a month), region Singapore (sin1), named project-gm-usage, connected to project-gm for Production and Preview with no prefix (KV_REST_API_URL / KV_REST_API_TOKEN). Redeployed; checked on the hosted site that /api/track reaches the store and a write succeeds. The built-in browser used for the setup is marked 'not counted'. Left for Film: the 2FA suggestion Vercel showed (skipped, not changed).
- 27 Oct (02:00, Film: "I want to track who uses it, which pages, what they do" — store: Upstash Redis in Vercel; anonymous, no names) — **Usage tracking + Back office › Usage.** Every user page (the shared shell) sends small batches to `/api/track`: page/section opened (path with only the on-screen params: team, opponent, reportTab, view, match, player), button / tab / link pressed (its visible label only — nothing typed is recorded, no IP kept; the host's city header is kept), and how long a page stayed open. A random id in the browser = one visitor; a visit ends after 30 idle minutes. Stored in Upstash Redis over its REST API (`application/usage-store.server.ts`; KV_REST_API_URL/TOKEN or UPSTASH_REDIS_REST_URL/TOKEN set by the Vercel integration), one list per Bangkok day, kept 180 days, ≤20,000 events a day. Without the store nothing is recorded and the site works as before. `/admin/usage` (admin password): visitors, visits, pages opened, presses, average visit; visitors per day; pages (opened / visitors / average time); most pressed; each visitor (device, browser, city, last seen) opens to a timeline of every visit (opened X, pressed “Y” on Z); the owner can name a visitor ('Head coach') and leave his own browser out ('Don't count this browser'). The sign-in page now says the demo records anonymous usage. Checked end to end against a local stand-in for Upstash. Owner action needed: Vercel › Storage › Create Database › Upstash (free) › connect to project-gm › redeploy.
- 27 Oct (01:30, Film: "hard to read for people who are not data people") — **Opposition › Substitutions and Goals rewritten in plain language.** Substitutions: head coach plus four statements (first change around minute N; when most changes come, e.g. 'last 15 minutes'; players changed per match; goals by substitutes), a simple bar chart of changes by time of the match (busiest in red), one sentence per score situation ('When behind: brings on more defensive players · 1 change · around minute 87'), who usually comes off / on with their position in words, and every match's changes folded away behind 'See every change'. The median, ▲/▼ symbols, the dot timeline and the score table are gone. Goals: four statements (which side most goals come down, how many from set pieces, the 15 minutes with most goals, shots from inside the box), then three simple pictures — three big lanes (left / centre / right), how the goals came as plain bars with the most common last pass in one line, goals per 15 minutes — and the goal list with clips; lanes and bars still filter the list. The pitch with arrows and shot zones and the minute-dot timeline are gone. Same component on Squad › Goals.
- 27 Oct (01:00, Film: team stats "looks a bit odd") — **League & Stats › Team stats calmer.** No in-cell bars or coloured card squares: plain numbers (per-match figures to one decimal), one neutral rule under each group, the sorted column light grey with bold numbers, card colours only as small marks in the column header, no red top-three ranks. Plain column names: 'Matches without a goal', 'Won after scoring first', 'Late goals (76′+)', 'Matches without conceding', 'Yellow cards' / 'Red cards'.
- 27 Oct (00:50, Film) — **Line Up names open the profile; English menu fits.** On the Line Up page a player's name in the list opens his profile on the club's team page (matched by shirt number and name); the page's Back button reads 'Line Up' and returns there. Clicking elsewhere on the row still picks the player for the pitch. In English the top menu now uses the short section names (Board, Opponent, Calendar, Results, League, Players, Transfers; full name on hover), so all ten fit at 1280px — it ran past the edge before.
- 27 Oct (00:40, Film, several notes) — **Simpler calendar, shorter foreign names, no 'new in XI'.** Calendar: the 'all matches' view is removed (the calendar shows the viewed club only) and so is the 'Next matches' box in the side panel, which did not follow the day being looked at. Opposition › Line-ups: the 'New in XI' badges and their footnote are removed. Foreign (Latin-script) names of three or more words are shown as their first two names site-wide ('Samuel Gomes Da Mata' → 'Samuel Gomes', 'Matheus Gabriel Guedes Caetano' → 'Matheus Gabriel'); a particle in second place keeps the next name ('Caio Da Conceicao', 'Lucas De Lima'). Thai names unchanged.
- 27 Oct (00:30, Film: "not pretty at all — upgrade it", November calendar) — **Calendar cells redesigned.** Six-week months leave ~55px per cell at 1278×590, and the day number above the card pushed the opponent's name out of the cell. A day with the club's match is now one card filling the cell: top line day · home/away · kick-off or result chip; second line crest + the club name without 'FC/United' (full name on hover); a tag line (cup, days of rest) when the cell is tall enough. In short cells cup and ≤2 days' rest become small trophy and hourglass icons on the name line, both added to the legend. Taller cells (5-week months, big screens) get a bigger crest and two-line names (CSS container queries on the cell). 'All matches' view: two lines per day of home crest · score or time · away crest, and a chip with the day's total. Phone: day number and crest, score or time below. Name and crest still open the team page.
- 26 Oct (18:20, Film: "on these 2 pages, clicking a club's crest or name should open its team page") — **Club crest and name open the team page from the Match calendar and Match results.** Calendar: the opponent's crest and name in each of the club's match cells, and the crest and name in the panel's 'Next matches'. Results: the home and away crest and name of every row. Both pages: the two clubs on the match panel's scoreboard. Clicking elsewhere on a cell or row still selects that match. The team page opens under League & Stats (`?team=…&from=calendar|fixtures#competitions`) and its Back button is labelled with, and returns to, the page it came from (browser Back works too). Name links sit inside the existing text so the calendar's two-line names keep their layout.
- 26 Oct (17:50, Film: "no colours for relegation or Asia yet — check T3 too; in T2 the chosen club is red, same as relegation") — **Table zones for all three leagues.** Thai League 1: champion (gold), 2nd–3rd AFC Champions League Elite (blue), 4th AFC Champions League Two (purple), 14th–16th relegated (red). Thai League 3, per region: top two to the National Championship stage, where promotion is decided (green); last club relegated to the Semi-pro League (red); rules may count from the bottom so regions of 10–12 clubs share one rule. Thai League 2 unchanged. All three are last season's format (Wikipedia 2025/26 pages; Thailand's 2026/27 ACL Elite places are 1st–3rd) and the table keeps its '* format of last season' note — sources in data/competition-rules.json. The viewed club's row is now navy with its name in bold (was red, which read as the relegation zone), in the standings and the team stats table. The team page's position chart shows the same bands.
- 26 Oct (15:00, Film: "staff opening the site on their own can't tell who made it") — **About page `/about`.** Who made it (WingZab, data engineer · football data, short note), what it is for (six sections as links: Opposition Report, Line Up & Tactical Board, Match results, League & Stats, Players & transfers, Match calendar), contact (LINE ID poohmeee with an add-friend link, phone 094-141-6482 with a call link, both with Copy — details as given by Film), and where the data comes from (official Thai League data refreshed twice a day, goal locations read from official highlights, latest update time, live counts: competitions, clubs, matches played, registered players). Says plainly it is an independent demo, not an official club or Thai League site. Reached from an 'About' button in the header beside the language switch on every page and from the phone menu. Thai and English; fits one screen at 1278×590, stacks on phones. Open to everyone (no sign-in needed).
- 26 Oct (14:10) — **Smooth navigation, checked on Vercel.** Next's client router kept the address a page was last seen at and added the new #section to it ('/#opposition#squad'); the shell now remembers the intended address and puts it back before the page reads it. Revisits reuse the server render for 3 minutes (`experimental.staleTimes` in next.config.mjs) and a thin bar under the header shows while a page is on its way. On the hosted site: first visit to a page 0.4–1 s (server round trip, the old page stays on screen), revisits 60–170 ms, no season download after the first page.
- 26 Oct (13:30, Film: "clicking still stutters — make it smooth") — **Navigation made smooth.** Causes found: (1) every menu click to another route (/home, /tactics, /transfers, /match-report, /) was a full page load that downloaded and parsed the whole season again (~12 files) and remounted the page when it arrived; (2) every page first rendered in English and then remounted in Thai; (3) a frame of 'loading' while the shell read the address; (4) Home read the pipeline summary from disk on the server (~0.7 s) although Home no longer shows it. Fixes: the shell turns same-site link clicks into client navigations (Next router; hash-only links stay native; links still work without JS) and prefetches on hover; the season download is cached per tab and a provider that finds it loaded does nothing; the chosen language and the address carry over to the next page; Transfers keeps its file too; Home no longer reads the summary; `/data/*` and `/assets/*` get browser caching (stale-while-revalidate) on Vercel. Measured locally at 1278×590: menu clicks 40–250 ms with no data requests and no English or loading flash (before: 300–1800 ms, 11–15 data requests each).
- 26 Oct (12:40, Film: "check the whole site again") — **Full pass at 1278×590 (150%), in Thai and English, plus phone width**: 22 pages and 13 interactions (Home → match report → back, opponent picker, Substitutions for another club, Transfers league/club/search, team fixtures/squad/profile). No page errors, no `undefined`/`NaN`, no sideways scroll. Fixed: the 'match report not available' state drew as a tall red-edged box (global status style) — now a plain card; the score card's coach and league place broke mid-line — now two lines; team page title showed a focus box and the sponsor league name with the season twice — now 'Thai League 2 · 2026/27'; team page header overflowed on phones; the briefing's substitutions line put its arrow on its own line; Transfers showed some names in capitals and cut the player column; a lint error in the match report page (URL read in an effect) removed.
- 26 Oct (12:10, Film: "do item 1") — **Police Tero's own 20 league goals on video re-checked** with the same side rule (10 scored, 10 conceded in 7 league matches; the 0–0 has none and the FA Cup 4–1 at home to Surin City has no official highlight on YouTube). Three fixed: 6 Sep 59′ corner came from Tero's right (the far side, in front of the club wall — was left); 11 Sep 10′ free kick by #6 from Tero's left (was not set); 17 Oct 26′ #70's cut-back came down Tero's left, the far touchline (was right). The other 17 readings were confirmed.
- 26 Oct (08:30, Film: "go through Nongbua's goals in detail — they are next after Muangthong") — **All 30 goals in Nongbua Pitchaya's 7 matches with goals re-watched** (18 scored, 12 conceded; the 0–0 at Chanthaburi has none), with the flank rule from the Muangthong check (the attacking team's own side; attacking toward screen-left means the near touchline is their left). 147 fields filled or corrected in six files, e.g. 6 Sep 22′ and 14 Oct 55′/67′ were wide free kicks from Nongbua's left (were unread), 16 Sep 10′ a corner from their left headed by #4, 17 Oct 14′ Nakhon Pathom's goal came from their left (was written as 'right of the box' by screen side), 24 Oct 80′ a counter down the right. Still unread where the clip does not show it: a few deliverers/assists and the side of three set pieces. Picture: 8 of their 18 goals came from set pieces (5 free kicks, mostly from their left), open-play goals come through the middle or down their right; 4 of 12 conceded from set pieces.
- 26 Oct (07:50, Film: "transfers page from thaileague.co.th/transfers — and 'No Club' looks like a bug") — **Transfers page `/transfers`** (new menu item). Data: `scripts/tl-sync/transfers.mjs` reads the official `team-transactions-public` list of Thai League 1–3 (step added to the daily data job; first run done by hand) into `data/public/transfers.json`, keeping only whitelisted fields — the source also carries national ID and passport numbers, which are never stored. **The "No Club" finding:** about 80% of official arrivals have no source club. Checked against our own 2025/26 records by official person id: most are players registered again at the same club (e.g. Theerathon and Dougall at Buriram), so they are not moves; the rest were at another Thai League club last season (shown, marked * as ours), or are not in last season's Thai League records (youth, amateur, abroad); Import type = from abroad. Ages of 0 in the source are shown as unknown. Page: league chips (T3 region select), search, "show players who stayed" toggle, clubs list with arrivals/departures counts (our club first), summary strip, arrivals and departures tables for a club (player, position, age, from/to with crest, transfer/loan/import, registration date) or the whole league's arrivals latest first.
- 26 Oct (07:25, Film: "still hard to pick") — **Opposition: searchable opponent picker** (`app/opponent-picker.tsx`) in place of the long alphabetical select: search in English or Thai (Enter picks the first), league chips, our next opponents first with dates, then our own league in table order with place and points, then the other leagues / Thai League 3 regions and cup-only clubs. Same look as the header club picker.
- 26 Oct (07:10, Film: "make it look good" ×4, "click → player profile") — **League & Stats and team pages polished.** Table page scorers: up to 20, one-line names (long official names shortened to first and last), shared ranks for equal goals, the list fills the card and scrolls. Player stats: the same compact cards for scorers, clean sheets, minutes per goal and cards (shared ranks; minutes per goal ranks low first). Every leader row (and the #1 card) opens that player's profile on his team page; browser Back returns. Team stats: columns grouped (attack, defence, discipline, home & away) with coloured group headers, a rank column for the sorted stat, the sorted column shaded, card icons, whole row opens the team. Team › Fixtures & results: results and still-to-play side by side, grouped by month (results open the match report page; still-to-play shows the opponent's place and the average place of the opponents left). Team › Squad: the same unpaged table and glance figures as Squad › Players.
- 26 Oct (06:40, Film: "upgrade" on League & Stats and the team page) — **League table:** a ▲/▼ next to each rank for places moved since the previous matchday (table rebuilt round by round from official results, `application/position-history.ts`), a "Next" column with the next opponent's crest and home/away, and the whole row opens the team. **Team › Overview redesigned** (`app/team-overview-main.tsx`): one navy strip (position with movement, points, W-D-L, goals, GD, home and away records, clean sheets, last five in all competitions); league position after every matchday as a line over the table zones; every result in one list (opponent, home/away, round or cup, score, W/D/L) where each row opens the match report page — the old list showed one match per page on Film's screen; the next match with the opponent's place, points and form plus the three fixtures after it with the opponents' places; the club's top scorers. Test: `tests/position-history.test.mjs`.
- 26 Oct (06:10, Film: "go") — **Opposition › Substitutions** (new tab after Line-ups; `application/substitution-habits.ts`, `app/substitution-habits.tsx`). The opponent coach's use of the bench this season from official reports, only matches under the current head coach (named in the reports; earlier coaches' matches are left out and counted). Top: coach, first change (median, earliest–latest), changes at half-time, changes per match and matches using all five, goals by substitutes; short reads (busiest window, what they do when behind / ahead). Every change match by match on a 0–90′ line coloured by the score at the time (leading / level / trailing) with ▲ more attacking / ▼ more defensive by the official positions of the players in and out; changes by window; a table by score state (changes, average minute, first change, type mix); who is usually taken off (of their starts) and brought on (of their bench appearances, with goals). Briefing's side-by-side card gets one line (first change, half-time changes, attacking changes when behind) that opens the tab. Tests: `tests/substitution-habits.test.mjs`.
- 26 Oct (05:40, Film: "not a pop-up — its own page, with the full highlights and a button per goal") — **Match report is now a page: `/match-report?match=<fixture key>`** (`app/match-report/page.tsx`, `app/match-report-page.tsx`). The nav keeps "Match results" active; a back link returns to it. Top: score card and the 0–90′ strip on the left, the full official highlight video on the right with a button per goal (minute, scorer, running score) that jumps the player to where that goal's move starts; the ▶ in the goal list does the same. Below: line-ups with minutes, what decided it, the side-by-side table and the goals, as before. Opened from the red "Match report" button in the results panel, Home's latest result and the calendar. A match without a read highlight says so in the video slot. Printing hides the video and the app chrome.
- 26 Oct (05:10, Film picked idea 7 of 7) — **Post-match summary on one page** (`app/match-summary.tsx`). Opens from "Match summary" in the Match results panel, from Home's "Match report" link and from the calendar; the URL keeps `summary=1` so the link can be shared and the page survives printing. Shows: competition, round, date, kick-off, venue, attendance; score with half-time, both head coaches, current league place, scorers and the result for our club; the match on a 0–90′ strip (goals with minutes, cards, substitutions; home above, away below); "what decided it" lines only where the events support them (who scored first, came from behind, led by two and didn't win, late winner, goals after 75′, substitutes who scored); a side-by-side table (half-time, cards, substitutions, average age of the XI from dates of birth); both line-ups with minutes on the pitch (stoppage time not counted), sub on/off minutes, goals and cards, then the unused bench; the goals in order with the running score and, where the clip was read, situation, final ball, flank, assist and a play button. Copy link and Print / PDF (A4 landscape; a match with many goals runs to a second page).
- 26 Oct (04:30, Film: "not pretty yet" — on his screen the scorers line touched the row border) — **Match results rows, second pass.** Fixed row heights with fixed line slots (team line, then scorers line) so no font can push the scorers onto the border; the score box is taller and centred across both lines with time and attendance; scorers are spaced with light dots; penalty and own goal are small grey tags after the minute ("จุดโทษ", "เข้าตัวเอง") instead of long brackets; rows highlight on hover. Checked at Film's real scale (1278×590 at 150%).
- 26 Oct (05:40, Film: "could be better") — **Match results list.** Each played match now shows its scorers under the two teams (first names, minutes, pen./o.g., red cards in red) from the official events; rows without events stay one line. The round line adds home wins / draws / away wins. A round that no longer fits pages like the full-season list (rows with scorers are taller, and the pager counts them). The per-row video mark was tried and dropped — nearly every match has clips, so it was noise.
- 26 Oct (05:00, Film: "could be better") — **Match calendar.** A month line for the club (matches, W-D-L, goals, still to play, matches with two days of rest or less). Club match cells: crest with the result chip and score ours-first (or kick-off time), the opponent on up to two lines without breaking words, home/away, cup tag in red, and days of rest before the match (amber at two days or less). The next-matches list in the side panel also shows rest days. Other clubs' league matches stay as a faint count.
- 26 Oct (04:30, Film: flank and final-ball readings looked wrong for Muangthong) — **All 9 Muangthong goals on video
  re-watched.** Flank now means the side the attack came down (where the final ball came from), as the attacking team's
  own left/right — written into `application/goal-videos.ts`. Fixed: 19 Sep #45 Streli — the attack came down the right
  and the ball was sent in from the right (was "left", "through ball"; now right, cross); 15 Sep Satun #11 — carried down
  the left (was centre); 12 Sep #6 — centre (was not set). Checked and kept: the other six, including Phrae's 45+1′
  throw-in, which is Phrae's left = Muangthong's right. **Goals view shows the side clearly:** "Which side they attack"
  with the top side in words ("Centre 2 of 3"), lanes with up-arrows and one arrow per goal from the side it came down to
  where it was finished; for goals conceded the lanes read "our right (their left)". Each goal row starts with its side.
  Other clubs' flank readings were made before this definition and should get the same re-check.
- 26 Oct (03:45, Film: "go ahead") — **Remaining pages checked at 1280×590 (Calendar, Match results, League & Stats, Player search).** Fixed: "Result pending" showed in English and broke over two lines in the results list; the home/away form in the match panel now says it is league form; Player search's position pills were cut ("DF ."). Line Up: the header picks which match the XI comes from (latest, or "latest league" when the latest was a cup tie — useful when the cup side was rotated), scores shown ours–theirs; the replace-practice dialog is translated.
- 26 Oct (03:20, Film: "could be better") — **Opposition › Matches redesigned.** A season strip (played, W-D-L, goals, home and away records, clean sheets, failed to score — all competitions), filter chips (All / League / Cups / Home / Away with counts) that also recount the strip, and one row per match: date with competition (cups in red), home/away, opponent, result chip and score, their scorers with minutes, who scored against them, red cards — from the official events; the whole row opens the match report.
- 26 Oct (02:40, Film: "make them look the same") — **Squad › Players and Opposition › Players aligned.** Both show the
  whole squad in one scrolling table (Opposition paged 1/5); same competition filter and red "Open full profile"
  button; the side panel lists recent matches before goals on video; the table header never reads "Last 0". Film's
  screenshot showed the Squad page without last-5 marks or the data time again, so **official data is now served as
  static files** (`scripts/copy-public-data.mjs` copies data/public to public/data in the Vercel build; `/public/data/`
  is git-ignored) — pages read `/data/<file>` from the CDN and fall back to `/api/public-data`; a line-up file that
  still fails leaves the rest loaded and shows the notice.
- 26 Oct (02:15, Film: "no formation — we don't know where they stood") — **Line-ups, second pass: no pitch.** Matches
  as chips (date, opponent, result) instead of a dropdown (the dropdown stays on phones). The XI as a table by listed
  position: number, name, captain, "New in XI" (not in their previous XI), minutes (to the substitution or red card),
  what he did (goal minute, card minute, off minute) and starts this season out of the season's line-ups. Beside it the
  substitutions and unused bench, and "Regulars not in this XI" (started at least half their line-ups) with where they
  were: on the bench, came on, or not in the squad. Replaces the pitch and the long "who starts most often" list.
- 26 Oct (01:45, Film: "could be better") — **Opposition › Line-ups redesigned.** The chosen match's XI on a pitch by
  listed position (FW / MF / DF / GK rows — said plainly that it is not their shape) with what each did: goals, yellow
  or red card, minute substituted, captain. Beside it the substitutions (in ↑ / out ↓ with minute) and the unused
  bench, and the change from their previous line-up (who came in, who went out, against whom). Below, "Who starts most
  often": every regular's starts out of the season's line-ups (all competitions), highlighting those in this XI — a
  factual base for guessing their next XI. All from official team sheets and match events.
- 26 Oct (01:20, Film: "try it and hunt bugs") — **Opposition Report bug hunt** at 1280×590 in Thai: every tab, each
  line-up match, a match from Matches, a player profile and back, Explore with Kasetsart, refresh, bad / own-club deep
  links, another main club, 2025/26 — no page errors. Fixed: briefing cards called one period "most" when periods
  were tied (Muangthong conceded 2 in each of three periods; scored 3 in two) — ties are now named together, and joint
  top scorers too; the goals-by-period chart says it counts all competitions; a player called "De" (first word of
  "De Araujo …") — short names keep a short particle with the next word (`callName`); the opponent player profile
  showed one match per page with blank pager buttons on a short screen — the log now scrolls when fewer than four rows
  fit, and pager buttons keep their size.
- 26 Oct (01:00) — **Tactical Board: the opponent's XI as a list.** The right panel (empty under "Load opponent XI") now lists the next opponent's starting XI from their latest match — number, name, position — each draggable onto the pitch (or click, then click the pitch) like our bench; players already on the board drop off the list; the match the XI comes from is named under it.
- 26 Oct (00:45) — **Season data load made robust** (`app/football-data.tsx`). Film's Line Up showed the 17 Oct XI, no last-5 marks and no data time: the hosted load of the cup and line-up files had failed silently and the page fell back to the bundled Thai League 2 file (reproduced locally by blocking those requests). Each file is now tried three times; if it still fails a notice says so with "Try again". Line-up files no longer fail silently. The language switch stays right-aligned when the data time is absent; Line Up says which match its XI comes from ("XI from 21 Oct …").
- 26 Oct (00:30) — **Player profile.** New "Team results with him": the club's matches this season (all competitions) split into him in the starting XI vs not — matches, W-D-L, points, scored and conceded per match, from official results and team sheets (facts, no claim of cause). His goals and assists on video sit under it when he has any. "Other seasons and clubs" lists every row (it had paged into an empty table on Film's short screen) and the left column scrolls.
- 26 Oct (00:15, Film: "design it better") — **Goals redesigned as an analysis view** (`app/goal-analysis.tsx`, used by
  Squad › Goals and Opposition › Goals; the old two-column list `OpponentGoals` is no longer used). Scored / Conceded
  switch; three pictures from the clip readings — a half pitch (which flank the attack came down; six-yard box / box /
  outside where the shot was taken), how the goals came (situation bar, final-ball bars, finish) and when (each goal a
  dot on a 0–90′ line, plus 15-minute bars). Clicking a lane, zone or bar filters the goal list; a dot or row opens the
  clip. Goals are grouped by match (date, opponent, home/away, result). "Not seen in the clip" is counted, never
  guessed. For conceded goals the pitch is seen from the attacking side (their left = our right).
- 25 Oct (23:45, Film) — **Squad › Goals tab** (`?squadTab=goals`): our goals scored and conceded in matches with video, with the same clip readings as Opposition › Goals (situation, final ball, flank, shot zone, finish), each goal opening its clip or its match report. Goal lists now keep to the season being viewed (2025/26 shows "no clips this season" instead of 2026/27 clips), here and in Opposition › Goals.
- 25 Oct (23:30) — **Squad › Our team on Film's screen.** Players missing from the last matchday squad are one row (the match named: date, opponent, competition) instead of six near-identical rows; "Conceded after 75′" says it counts all competitions; the late-goals card is "Goals after 75′, match by match" (it lists every match with a late goal, not only changed results) and scrolls with a fade instead of hiding rows; the "not in the official data" banner left this coach screen.
- 25 Oct (21:30) — **Squad on Film's real screen (≈1280×590 visible).** The side panel shows all five recent matches on one line each (it hid the older ones on short screens); the club name no longer breaks mid-word; the header's top scorer shows his goals. Home: the banner button stays readable on hover (was white on white).
- 25 Oct (21:15, Film) — **Goal lists use the first name** ("#14 พชร", "#9 Pedro"), as Thai football calls players; was the surname. Applies to Home, Opposition › Goals and the clip viewer.
- 25 Oct (21:00) — **Home checked on other clubs and last season.** Fixed: a finished season (2025/26) showed
  card-ban warnings and a broken-looking empty banner — now a summary card (final position, points, W-D-L) and no
  warnings; the goal-video card showed a 2026/27 clip in 2025/26 — now only clips from the season being viewed;
  the latest result takes the full width when the club has no goal video; the next opponent in the table is tagged
  "Next up" instead of an unexplained dot. Checked: Police Tero, Muang Loei, Buriram, Pattani (T1), FC Yala (T3),
  Police Tero 2025/26 — no page errors.
- 25 Oct (evening review, Film) — **Home redesigned.** The next match leads as a navy banner (both crests, kick-off,
  date, league rank of each side, home/away and venue, the opponent's last five, one button to the opposition
  report). Below it "Before you pick the team": one row per thing to act on, coloured by level (red = can't play,
  amber = watch, blue = context): suspensions, one yellow from a ban, late goals conceded, goalkeeper depth, the
  opponent's latest result with scorers, fixture congestion — each links to its page. Then the latest result
  (scoreboard, both sides' scorers with minutes, W/D/L) beside the latest goals on video; on the side the league
  table (five rows around the club, crests, P/GD/Pts, form) and the fixtures after the next match. The "data
  update" item left Home (the header already shows the official data time; check counts belong to the back office).
  The page now scrolls on short screens instead of squeezing every card into one screen (Film's 1280 screen cut the
  side cards off). `app/home-portal.tsx` / `.css`, classes `hm-*`.
- 25 Oct (evening review, Film) — **Header: site name first, club second; a club picker that's easy to search.**
  The red bar now leads with the "GM" mark and "Project GM · Football department"; the viewed club is a chip beside it
  (crest, name, league · season). The chip opens `app/club-picker.tsx`: one search box for English or Thai names
  (Enter picks the first match, Esc closes), league filters with counts, recently viewed clubs first (this browser
  only), clubs as crest tiles grouped by league and Thai League 3 region, and the season switch in the same panel.
  Desktop only; the phone menu keeps the plain list for now.
- 25 Oct (late) — **Ready for Film's page-by-page review.** Club and player names written in capitals in the
  official data are shown in normal case (`clubCase` / `personCase` in `app/i18n.tsx`, display only; initialisms such
  as FC, PT, CC, PJ stay in capitals). The match panel shortens very long player names to first + last name. A
  1280×800 sweep of all 16 pages and sub-tabs in English and Thai: no page errors, no clipped cards, no "undefined" /
  "NaN", at most 2 "…"-cut names per page.
- 25 Oct (night) — **1280 small-fix round done (Film: "แก้ไขได้เลย").** An assist not seen in the clip now reads
  "Assist —"; "No assist" only where the goal had none by nature (penalty, own goal, direct free kick, solo run —
  `assistState` in `application/goal-videos.ts`). Official assist counts are hidden as "—" when the competition records
  them for under half its goals (`withHonestAssists` in `public-dataset.ts`, applied by the store; all ten
  competitions today), and the Squad table drops the Ast column while that's so. "/" opens Home. Home's side column fits
  1280×800 and 1280×720 (goal list scrolls inside its card). The clip viewer sizes the video so the facts fit under it.
  One competition name everywhere ("Thai League 2", "FA Cup", "League Cup") instead of the sponsor titles. Shared
  W/D/L colours. Wider match panel; names wrap in the calendar and League & Stats; Player search hides League,
  Height and Weight columns up to 1365 px (they stay on the player card). Opposition › Goals shows each goal's date
  and counts of final ball / flank / shot zone / finish from the clip readings. Squad › Our team: one line per
  player in Availability, "League goals" vs "All competitions" labelled. Ellipsis-cut names at 1280: Player search
  29 → ~20 (long Brazilian names), League 7 → 0, Calendar 6 → 1. Left for the redesign: Opposition briefing chart
  height, "Explore opponent" mode, opponent line-ups as a pitch, mixed-case club names from the source.
- 25 Oct (evening) — **1280-wide walkthrough (Film's usual screen), findings only, nothing changed yet.** Checked
  every page and sub-tab at 1280×800 (and 1280×720, 1440×900 for comparison). Wrong or blocked: Home's right column
  is cut off with no scroll at 1280×800 (Upcoming fixtures shows 49 of 170 px; at 720 high the goal-video card too);
  an unread assist is shown as "No assist" instead of "—" (`goal-videos.tsx`, `actual-match-report.tsx`; 163 of 177
  goals); the Ast columns show 0 although the official data records only 20 assists, while the profile's other
  seasons show "—"; "/" opens Squad, not Home; the goal viewer's description falls below the 800 px screen.
  Crowding: ellipsis-cut names at 1280 vs 1440 — Player search 29 vs 5, League player stats 19 vs 4, League
  table 7 vs 2, Calendar 6 vs 4; the match side panel (~300 px) cuts event names. Smaller: two names for the league
  ("Thai League 2" / "BYD SEAL 5 LEAGUE II"), mixed-case club names from the source, W/L colours differ between the
  league table and other pages, Opposition › Goals not in date order and doesn't yet show the flank / shot-zone /
  final-ball readings, "Explore opponent" looks the same as "Next opponent" for the same club, Squad › Our team
  mixes league (10–10) and all-competition (14–11) totals side by side. Next: Film reviews page by page, then the
  small-fix round.
- 25 Oct (afternoon) — **Every TL2 2026/27 goal on video: 59 matches, 177 goals.** Index of the official highlight
  of each match with goals (`data/goal-videos/sources/highlights-226.json`: Thai League Official, four from AIS PLAY;
  0–0 matches have none) and one notes file per match, listed for the app by `node scripts/goal-videos-index.mjs`.
  Standard detail per goal (Film's choice): assist, situation, start of the move, flank, final ball, shot zone,
  finish, plus clip times (build-up / goal / replay). Read by eye, frame by frame; the test checks every file
  against the official scoring events (own goals and penalties included). What the clips allow, known / 177:
  situation 140, shot zone 150, body part 134, final ball 112, flank 66, origin 32, assist 14. Assists are low on
  purpose: only a pass straight to the scorer whose shirt number can be read; many highlights show the finish only
  from the wide camera or have no replay, and those fields stay "—" with the reason written. Police Tero (7 matches)
  and Muangthong (5) were read first and most closely. Next: the season-level "how they score / concede" views.
- 25 Oct (morning) — **Film's decision: no 3D replay on the site; goals are shown as the video itself.** Opposition
  Report › "Goal videos" (`app/goal-videos.tsx`, replaces "Goals 3D" in the tab bar): the opponent's goals scored and
  conceded, each with scorer and assist (names from the official line-up), situation (open play / corner / free kick /
  penalty / throw-in / own goal), pattern and finish; a click moves the embedded official highlight video
  (youtube-nocookie, `postMessage` seek — checked on the hosted domain) to the start of that move, with "Goal" and
  "Replay" jumps; counts per situation head both lists. Data: `data/goal-videos/<match>.json` (scorer, minute, score
  order from the official report; assist, situation, pattern, finish and clip times read by eye from the video,
  unknown left empty with the reason) and `tests/goal-videos.test.mjs` (agrees with the official goals, assists are
  team-mates in that line-up). Kasetsart 5–3: assists #54 (11′), #70 (26′), #28 corner (90+2′), #77 (90+5′); none on
  the 45′ rebound, the 90+5′ scramble, the 81′ corner (taker not readable) and 90+3′ (pass not seen). The 3D component,
  the reconstructions and the toolkit stay in the repo, unused on coach screens.
- 25 Oct (late) — **11′ at count 95.6 / position 89.7 / movement 84.4 / ball 85.7 (operator-assisted; finder alone
  57.1) / start 100.** Operator ball marks (`GK.ballAt`, `GK.ballOff`). What is left, measured: 6 of the 14 position
  misses and 8 of the 19 movement misses are one man (the white-and-red shirt, #8 in the truth) who is hidden behind
  #54 and the referee for the first second and far from the camera after; the rest are far-side depth (a few pixels
  of feet = 1–2.5 m) — wider smoothing does not help (tried 0.3–0.5 s), so the errors are offsets, not jitter. Next:
  an operator "place" tool (feet clicked on frames between the truth frames), then the second goal's truth.
  Later the same night: `GK.place4` built (core `placeTracks`, tested); 3 clicks on non-truth frames bring the hidden
  man in from the first frame → count 96.0 / position 91.2. The 12 position misses left are 7–11 px of feet error on
  far-side men without visible ankles; smoothing does not move them, and in the one case tried (the white-and-red
  shirt at 32.1/32.5) fresh operator clicks missed the truth click by 1.9 m too — close to the measuring limit of one
  broadcast angle. Needs a check of the truth clicks themselves (re-click blind) before calling it.
  Blind re-click of three missed far-side feet (truth not drawn): 32.3 #8 1.46 m from its truth click (track 1.14 m
  from the re-click), 32.3 #5 1.53 m (track 0.70 m), 34.8 #8 0.54 m (track 1.35 m); 32.8 #3 could not be re-clicked
  (feet hidden behind a team-mate, so the truth there is an estimate). The truth on these men is as uncertain as
  the tracks. Options for Film: a second blind truth pass averaged with the first, or score far-side/hidden feet
  separately.
- 25 Oct (night) — **v4 at count 90 / position 88 / movement 75 / ball 57 / start 100 on 11′** (v3: 49 / 21 / 40 / 29 /
  62). New since the first numbers: Hungarian tracklets joined in one cheapest set (`linkTracklets`), short pieces put
  back into gaps (`absorbFragments`), the ball found as a white blob (two bugs: the line mask threw the ball away as a
  line, and its grass-tinted edge failed the colour test) and followed as the cheapest moving path; offline bench
  (`bench.mjs`, detections exported to `truth/…-dets.txt`); operator review (`GK.review`, `GK.edit4`).
- 25 Oct (evening) — **First real score numbers (11′, Kasetsart).** Truth clicked by eye on the raw frames every 0.5 s
  from the first live frame after the cut (29.8 s, 1.7 s earlier than v3 started): `truth/kasetsart-g11.json`.
  Published v3 scores count 49, position 21, movement 40, ball 38, start 62 — far below the earlier by-eye estimate of
  ~85 %. v4 (detector + kits + tracker, players only) reaches count ~83, position ~88, movement ~70, start 100; ball
  not yet. New: `score.mjs` counts only replay players inside the picture (frame camera in the truth file), truth ids
  linked by cheapest assignment, kit k-means on 18 hue bins without grass, box dedup, doubled-track merge, `GK.cmp`.
- 25 Oct (day) — **v4 tracker, replay freeze, game-time viewer.** People tracks from every detected frame
  (`trackPeople`: low-score boxes continue a track, tentative tracks kept when long enough; `stitchTracks` joins
  pieces; `smoothPoses` steadies the camera; shirts by colour histogram so red / blue / referee separate). Found a
  **1 s freeze-frame at 4:21.5 in the 90+5′ (away) replay**: two frames looked identical because the broadcast
  held the picture. New `freezes` in the goal spec (`findFreezes` / `gameTime`, `GK.freezes()` finds them): frozen
  frames are dropped and every frame gets a game `time`; speed gates use it, and the viewer now plays by that time
  (not by step), so uneven step spacing no longer bends the speed. With the freeze out, the gates caught #28 and a
  defender placed wrong at 4:21.3; both fixed and all 8 goals rebuilt.
- 25 Oct (03:50) — **v4 detector running end to end.** The pane does not run a cross-site frame, so the YouTube tab and
  the detector tab talk over a direct WebRTC data channel on Film's computer (`GK.link()` → `gkAnswer(offer)` →
  `GK.link(answer)`; JPEG frames out, people back). onnxruntime-web 1.20.1 (1.19 lacked a WebGPU softmax) on WebGPU.
  Tiles follow the perspective (a 1.8 m player ≈ 100 px in the model input). First test, 90+5′ (away) at 4:23.4: all
  10 players on the pitch found in 5.7 s, including the keeper in front of the white net that v3 never saw.
- 25 Oct (night) — **v4 detector route chosen by Film (own page, fed frame by frame).** `public/tools/detect.html`
  loads the pinned onnxruntime-web 1.19.2 and YOLOv8m-pose (SHA-256 checked, cached in the browser), answers only
  youtube.com, stores nothing. Film approved opening this one page without the demo password (the demo cookie is
  not sent inside a frame on another site); every other path stays locked, test added. Toolkit 4.0.0-a: `GK.det(t)`
  (6 overlapping 720 px tiles, feet from the ankle keypoints) and `GK.detSheet`.
- 25 Oct (night) — **Goal-replay toolkit v4 is now the main project (Film): 95 % on every part.** Plan and the gap
  table in `scripts/video-replay/README.md` ("v4 plan"). First piece done: `score.mjs` (count, position, movement, ball,
  start coverage against hand-checked truth frames; the weakest part is the score) with tests. Open decision for
  Film: running a learned person/pose detector (onnxruntime-web + an open pose model) inside the YouTube page.
  Film approved (pinned files + SHA-256, `scripts/video-replay/vendor.json`). Tried the same night: files download and
  verify, but the YouTube page will not run them — its security rules (CSP / Trusted Types) block the WebAssembly
  module the runtime needs, and pop-up tabs are blocked in the pane. Not worked around; next step needs Film's choice
  of where the detector runs (own page on the demo site fed frame by frame, or another route).
- 25 Oct (night) — **Re-check of all eight goals (Film asked for a % per goal).** Every goal's stored 3D positions
  were projected back onto its own video frames (start, middle and end) with the solved cameras, and the labels
  compared with the players and ball in the picture. One error found and fixed: in 90+5′ (Tero) #9, a teammate and a
  defender were held at their later goal-mouth positions before they were first measured, so at 3:51 they stood in
  the box while the video shows them near the centre circle; now placed on 3:51.3 and 3:52.2.
- 25 Oct (night) — **90+5′ (Kasetsart) re-measured with v3.2 — all eight Kasetsart goals now v3.** The live finish
  (4:07–4:09) is hidden in the goal-mouth crowd, so it is measured from the wide replay of the camera level with the
  right-hand box (4:20.4–4:24.9, the commentator's "ดูอีกครั้ง"): run down the right channel, low driven cross
  (≈4:22.6), blocked at the near corner of the six-yard box and the ball pops up, runs to the far side, #28 slides it
  in at the far post (≈4:24.8); Tero #3 the nearest cover. Nine hand-placed frames. The commentary track (YouTube
  auto-captions read from the player) helped confirm the sequence ("เติมมาทางขวา … ชาร์จที่เสา 2").
- 25 Oct (late) — **90+5′ (Tero) re-measured with v3.2: byline cross, diving header at the far side.** This live
  picture comes from the second camera, level with the left-hand penalty area (the same one as the 81′ replay),
  3:51.3–3:55.4: #77 down the near touchline to the byline with #26 chasing, high cross (≈3:52.7, about 4 m up),
  #9 dives at the far corner of the six-yard box (≈3:54.5) and heads back across the keeper. The close replay's
  shooter is #77 (the cross), matching the official scorer #9. `review-grid.mjs --nth` picks the second goal of a
  minute (90+5′ home and away).
- 25 Oct (late) — **90+3′ re-measured with v3.2: #9 round the keeper.** Live wide shot 3:14.4–3:17.45: straight from
  the restart after 90+2′, #9 runs onto the ball on the far side of the box, takes it round the keeper who has come
  out, and rolls it into the empty net from about 6 m. The restart-to-box part (3:10–3:14) has too few lines for a
  camera fit. This end is far from the camera at a shallow angle (±3 m), so four hand-placed frames only. Lesson: the
  check sheet's "close-ups" were crops around a single named man, not cuts; a pixel or two here moves a man metres.
- 25 Oct (late) — **90+2′ re-measured with v3.2: a corner and a diving header.** Live wide shot 2:47.7–2:49.5:
  Kasetsart's corner from the near-side flag (≈2:47.85), whipped to the near side of the six-yard box, #4 dives to head
  it in from about 6 m (2:48.85) with the Tero keeper coming out. The far corner is where the camera fit is weakest
  (taker measured metres behind the byline), so the taker is put at the corner arc; the ball's height is the flight
  between kick and header. `solveFromPosts` results on the pitch or below 2 m are now refused (a false camera at
  (88, 42, −0.2) had been added to the library).
- 25 Oct (late) — **45′ re-measured with v3.2: a rebound, not a cross.** Live wide shot 1:28.2–1:32.7 (clock
  44:30–44:34): #77 carries down the right and shoots from the edge of the box (1:30.6), the keeper parries (≈1:31.3),
  #70 hits the rebound first time from about 9 m (1:32.1), in at about 1 m high. The turnover in the centre circle
  (1:24.5) has too few lines for a camera fit and is named in the summary only. Toolkit: `GK.cam` now takes the best
  of the known cameras for the anchor (a replay camera had passed the bar on a midfield frame), and the refine step
  no longer moves a library camera on a poor joint solve (rms ≥ 5 px).
- 25 Oct (late) — **26′ re-measured with v3.2 from the live shot.** The v2 times (1:02.5–1:04) were the far-side
  replay; the live wide shot holds the whole goal at 0:52.8–0:56.4 (clock 25:37–25:41). Sequence: #70 carries down
  the right channel with #17 chasing, reaches the byline about 13 m from the near post and cuts back low (0:54.4);
  #17 drops to the near post; #9 slides in at the near post (0:55.5), in at about 0:55.7. 0:50.8–0:52.5 sit inside
  a sponsor frame that shrinks the picture, so the camera cannot be solved there and the move is measured from 0:52.8.
  Goal-mouth players placed by hand; two impossible points removed (`dropPoints`). `GK.cast` now refuses a frame
  outside the camera walk and a blob with no pitch point instead of crashing.
- 25 Oct (after midnight) — **81′ re-measured again from the corner (Film: the move must start with the corner).**
  The live picture cuts in at 2:26 after the delivery (2:20–2:25.5 is a 73′ attack); the corner is only in the wide
  replay (2:35.7–2:41.6), shot by a second camera (solved here: about 16 m from the goal line, 5 m behind the near
  touchline, 6.8 m up; posts and box lines fit every frame). Sequence: corner from the far-side flag 2:36.9, headed on
  at the far side of the six-yard box 2:38.4, #9 controls at the near side 2:39.0 and finishes at the near post
  2:39.6–2:40.0 (= 2:28.2 live). Players placed by hand on five frames (`GK.at`/`GK.place`); men seen on one frame only
  are left out. Still a draft until Film reviews it.
- 25 Oct (night) — **81′ re-measured with v3.2: a different goal from the v2 story.** Frame by frame (and the
  close-up replay at 2:46) the ball is not cut back from the byline: after a corner and a one-second scramble in the
  six-yard box it drops at the near post and #9 finishes first time from about 4 m into the roof of the net at
  2:28.2–2:28.4 (v2 had a cut-back and a 12 m shot at 2:30.0). Measured from 2:27.3 only; the goal-mouth players are
  in front of the white net, which the detector cannot separate, so they were placed by hand on three frames with the
  new `GK.at` (screenshot point → video pixel → pitch) and `GK.place`. One camera frame (2:28.2) had a zoom jump and
  was refitted. Published as a draft until Film reviews it. Tool notes: `GK.shots` returns nothing when the hidden
  pane presents no frames (run `GK.pip()` first).
- 24–25 Oct (night) — **Toolkit v3.2; 11′ re-measured with it (Film approved, replaces v1).** On real footage the
  camera walk drifted 80–140 px onto the wrong lines: it now snaps to the goal posts whenever both are seen and
  re-walks the shot from the first corrected frame. Feet were found at the knees when a runner's legs were apart
  (players placed metres too far): fixed. Shirt histograms weigh hue (floodlights wash blue to grey); each man is
  matched on his own look, shapes wider than one man or unreadable kits only near the prediction, the referee never.
  New review tools: `GK.roster` (one crop per named man per frame — swaps show at once), `GK.swap/drop/uncast`,
  cast keys (a man named on several frames), `GK.check(page,n)`, `GK.ball(null,page,n)` with candidates over the
  pitch only. 11′ v3: 14 steps (0.3 s, v1 had 8), #7 added, pass 22.6 m / shot 15.5 m as before, every gate passed
  (spec `scripts/video-replay/examples/g11-v3.json`). Known limits: far-side players in front of the red boards are
  3–4 m off in depth (corrected from ball sightings where it matters); the diving keeper in front of the white net
  is not detected. Next: 81′, then the other Kasetsart goals.
- 24 Oct (night) — **Film rejected 26′/45′/81′ again; they are drafts now.** Compared step by step with 11′ in the
  app: the goal-line frame was appended after the celebration (replay jumped back in time; fixed), the ball was
  marked in 2–3 frames and held still in between, 16–21 "players" incl. mis-detections, players jumping between
  frames. Plan for a whole-season tool agreed with Film (Claude doc "แผนเครื่องมือ 3D Goal Report ทั้งฤดูกาล"):
  automatic shot/camera work, Claude picks the cast and the ball by number on contact sheets, three quality gates.
  Step 1 done: `gates.mjs` (build refuses a failing goal unless it is a draft with a reason; tests check every
  published one), drafts hidden on coach screens (`?drafts=1` lists them), `review-grid.mjs` (every app step in one
  image), unmeasured gaps interpolated instead of held (held positions made players jump), one mislabelled defender
  point removed from 11′ (`dropPoints`, 28 m/s). 11′ passes every gate; 26′/45′/81′ are drafts until re-measured.
- 24 Oct (early) — **Goal-replay toolkit v2** (Film: make the tool automatic for the next goals; it is for the AI, not for
  people). `scripts/video-replay/toolkit.js` now models each frame as one of a few fixed broadcast cameras (position
  solved once per camera) with pan/tilt/zoom/roll fitted to the detected pitch lines, centre circle and D arcs; a fit
  counts only if its lines land on white pixels (coverage), so stripes and boards cannot pass as lines. Players are
  detected by kit colour and linked into tracks across frames; the ball where a lone white blob is found; one call
  (`GK.auto`) runs a whole goal in chunks and `GK.report()` grades every frame. Hough lines + `seedLines` seed a camera
  from one frame. `build-goal.mjs` takes sides from the tracks, grades the goal (confidence high/low) and the app
  shows a low-confidence note. Result: the 26′ goal (Police Tero 1–1, #70 byline cut-back, #9 slides in; pass 16 m,
  finish ~4 m) is measured with high confidence; the 11′ goal keeps its v1 measurement. **Not solved yet:** wide shots
  (whole half in view) and replays from other cameras — the other 6 goals stay by-eye drafts, labelled in the app;
  limits and the per-goal recipe are in `scripts/video-replay/README.md`.
- 21 Oct (evening) — "Last 5" form reads oldest → newest, latest result on the right (Film): League & Stats table,
  public standings, Home form. The provider lists form newest first; Opposition form chips already did this.
- 21 Oct (11:40) — Squad page player table scrolls again (all players in one list, Film); opponent and other-team player tables keep the ‹ › pager.
- 21 Oct (11:30) — **Player search filters v2** (Film's mockup choice): league + new team list (teams of the chosen
  leagues/region), position, age as a two-handle slider (15–40+) with U21/U23 official age-group shortcuts,
  nationality with foreign-quota detail (ASEAN / Asian (AFC) / other foreign), height slider (150–200+), and
  Scored / No yellows / On loan. Minutes filter removed (Film). New official registration fields carried into the
  public data by `build-public.mjs` from the provider's player list: weight, quota zone, official age group, loan
  source club, man-of-the-match count. Table adds weight; the card adds age group, loan club, MOTM and last league
  season (from the career file).
- 21 Oct (14:30) — **Goals 3D** (Film's idea): new Opposition Report tab "Goals 3D" replays an opponent's goals for and
  against on a simple three.js pitch (play/pause, step, scrub, drag to swing the camera). Pilot: Police Tero 5–3
  Kasetsart (17 Oct), all 8 goals, reconstructed by eye from frames of the official Thai League highlight video
  viewed on YouTube in the browser (no download). Data in `data/video-reconstructions/` (kept apart from official
  data; source URL, viewed time, video seconds per goal; approximate positions, only players visible; shirt numbers
  only where readable or the official scorer). `tests/goal-replays.test.mjs` ties each file to the official score and
  goal events. Opponents without a reconstruction show an empty state. Next: more matches as Film picks clips.
- 21 Oct (17:30) — Goals 3D, first goal redone with measurement (Film: "only the first goal, carefully"). The
  11′ Kasetsart goal is now measured, not drawn by eye: in each of 8 frames (video 0:31.0–0:35.3) the white pitch
  lines are detected and fitted, one camera position is solved for the sequence (fixed broadcast camera, ~2.8 px
  reprojection error) with pan/tilt/zoom per frame, and player feet and the ball are projected onto the pitch
  (±1 m in the box, ±2 m further out). Correction to the first version: #54 carries down the far side and cuts
  the ball back ~23 m to #14 at the D; first-time low shot from ~16 m going in just off centre (not "near post").
  Viewer: real shirt colours per match (`kits`), camera auto-frames the whole move, video time per step, and the
  measured goal shows pass/shot distance and players in the shooting lane. Other 7 goals are still by-eye drafts.
- 21 Oct (18:00) — **Goal-replay toolkit** ("sharpen the axe first", Film): `scripts/video-replay/toolkit.js` (pasted into
  the YouTube page; seed one frame with 4–5 pitch points, auto-track the camera by line fitting, solve one camera
  position, extend to more frames, overlay check, kit-colour player candidates, named marks, export) and
  `build-goal.mjs` (export + small goal spec → goal entry: rotation to the scoring direction, players held when out
  of shot, ball interpolation, pass/shot distance, players in the shooting lane). `README.md` has the steps;
  `examples/g11.json` rebuilds the measured 11′ goal exactly (pass now computed as 22 m).
