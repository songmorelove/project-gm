# Highlight reading (AI agent) — instructions

The goal-video and formation data in `data/goal-videos/` and `data/formations/` is read by an AI agent from the
official highlight videos on YouTube. The owner set it up on 7 Nov 2026 as a scheduled job, **Monday and Thursday 19:40
Bangkok**. Until 9 Dec 2026 it ran as a scheduled task on the owner's earlier Claude account ("อ่านไฮไลต์ไทยลีก
(จันทร์/พฤหัส 19:40)"). On 8 Dec he planned to move it to OpenBot; on 9 Dec he moved his work to a new Claude account
instead, and the job now runs as a scheduled task there (same name and times). The task on the earlier account must be
switched off: two jobs would read the same matches twice. The job is written here so any agent can run it.

Each run's result is one data-only commit "Data: goal videos read for … (scheduled)" and a newest-first entry in
`docs/DEMO_PLAN.md`. Helpers: [`scripts/highlight-reading/`](../scripts/highlight-reading/README.md).

---

Scheduled job: read the official highlight videos of newly finished Thai League matches for Project GM and publish
the data to the live site. The run is unattended, so don't ask questions. Take the most reasonable reading, and say at
the top of your report which reading you took.

WHO AND LANGUAGE
- The owner signs as **WingZab**. Never write anyone's real name in messages, commits or docs.
- Write every message to him in Thai and call him "พี่หมีพูห์". Send the final report where it reaches his phone.

REPO AND BRANCHES
- songmorelove/project-gm (private).
- `claude-workspace-20261014` is LIVE: https://projectgmdata.com
- `dev` is the test link: https://project-gm-git-dev-songmorelove.vercel.app. Dev often holds site changes the owner
  has NOT approved yet. They must never reach live through this job.
- Work from live, not from dev:
  - `git fetch origin`
  - `git checkout -B goal-videos-run origin/claude-workspace-20261014`
- Read `docs/DEMO_PLAN.md` for how earlier readings were done (search "scheduled job, data only") and the `method`
  field of recent files in `data/goal-videos/`. Follow the same method and file format exactly.

SCOPE
- `node scripts/highlight-reading/todo.cjs` lists what is left: every finished Thai League 1, 2 and 3 match of the
  current season (tournaments 224, 226 and 228 in `data/public/`) whose goals are not all read, and 0-0 matches with no
  formation reading.
- Cups are out of scope unless a highlight is already listed for them.

HOW TO READ
- Find the videos on https://www.youtube.com/@ThaiLeagueOfficial/videos first (scroll, then list the watch links with
  page JavaScript). If a match is missing there, search YouTube for "ไฮไลต์ <home> <away>" and take the AIS PLAY
  video ("[ไฮไลต์] …"). Thai team names are `homeTh` / `awayTh` in `data/public/thaileague-<t>.json`.
- YouTube must be opened in a real browser on the owner's computer (a cloud container can't reach it).
- Captions: run `scripts/highlight-reading/extract-captions.js` in the watch page. It mutes and plays the video,
  waits out a pre-roll ad (clicking Skip), switches on the Thai auto-captions and returns them with their seconds.
  AIS PLAY videos often open with an ad: the captions taken before it ends belong to the ad.
- Official goals and both line-ups: `node scripts/highlight-reading/brief.cjs <t> <matchId>`.
- Write each match with `node scripts/highlight-reading/write.cjs spec.json` (spec format in the README). The method
  text it writes says the reading is from the commentary only; if you also check frames, say so honestly instead.
- `viewedAt` is the real time you viewed the video (`TZ=Asia/Bangkok date` right after), never a future or made-up time.
- Scorer, minute and score order come from the official match report. Own goals carry situation "own-goal" (a test
  enforces this).
- Assist, situation (open play, corner, free kick, penalty, throw-in…), flank, pattern and clip times come from the video
  and commentary.
- A player's name is used only when it matches one player in that match's line-up.
- Anything not seen or heard is left empty. Never guess and never write 0 for unknown.
- Then list the new videos with `node scripts/highlight-reading/add-highlights.cjs list.json`.
- Also read the pre-match formation graphic where the highlight shows one, into `data/formations/`, the same way as
  before (`readings-2026-27.txt`, then `node scripts/formations-build.mjs`).

RULES (STANDING, FROM THE OWNER)
- No invented football facts. Don't delete history. No production database writes.
- Never enter or store any password. Don't touch the demo password gate.
- This is a data-only change: don't change app code.
- NEVER merge `dev` into `claude-workspace-20261014`, and never push anything from dev to live. Only this run's data goes live.
- If the browser or the computer can't be reached, stop. Change nothing and tell พี่หมีพูห์ in Thai that the
  computer looked offline, so nothing was read this time.
- If a site needs an approval nobody answers, skip that video and say so in the report.

BUILD, TEST, PUBLISH
1. Rebuild the derived files: `node scripts/goal-videos-index.mjs`, `node scripts/formations-build.mjs`,
   `node scripts/copy-public-data.mjs`. `public/data/` and `public/assets/crest-pack.json` are build output and are
   not committed.
2. Tests: `node scripts/run-tests.mjs` (fails only on failures not listed in `tests/known-failures.json`), or run
   `node --test tests/*.test.mjs` before and after and compare: the set of failing files must be identical. Also
   `npm run typecheck`.
3. Add one short entry to the Status log of `docs/DEMO_PLAN.md` like the recent ones: date, matches and goals per
   league, what could not be read, and the note "scheduled job, data only".
4. `git status --short` and the staged diff may touch ONLY `data/goal-videos/`, `data/formations/`,
   `application/goal-video-files.ts` (the generated index) and `docs/DEMO_PLAN.md`. Put anything else back.
5. Commit on `goal-videos-run`: "Data: goal videos read for <dates> (scheduled)".
6. Publish to live (the owner approved data-only releases straight to live):
   - `git fetch origin`; if `origin/claude-workspace-20261014` moved during the run (automatic syncs), rebase onto it,
     rebuild and rerun the tests.
   - `git push origin goal-videos-run:claude-workspace-20261014` (a plain fast-forward; never force).
7. Bring the same data to dev without touching dev's own work:
   - `git checkout -B dev origin/dev`
   - `git merge --no-ff origin/claude-workspace-20261014 -m "Merge live data into dev (scheduled goal videos)"`
   - If only `docs/DEMO_PLAN.md` conflicts, keep both sides' entries (dev's first, then this run's). If anything else
     conflicts, `git merge --abort`, leave dev as it was, and say so in the report.
   - Push `dev`.
8. Vercel status of the live commit: `gh api repos/songmorelove/project-gm/commits/<sha>/status --jq .state` must reach success.

REPORT (THAI, SHORT)
- How many matches and goals were read, per league.
- How many assists were known, how many had no assist, and how many had a passer that couldn't be seen.
- Videos not found or skipped.
- One line on Police Tero FC's own matches if any were read.
- Whether it is live on projectgmdata.com, and whether dev got the same data.
- If there was nothing new to read, say so in one line and change nothing.
