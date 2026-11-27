# Scheduled highlight reading (AI agent) — its instructions

The goal-video and formation data in `data/goal-videos/` and `data/formations/` is read by an AI agent on a schedule the
owner set up on 7 Nov 2026: **Monday and Thursday 19:40 Bangkok**, as a scheduled task on the owner's Claude account
("อ่านไฮไลต์ไทยลีก (จันทร์/พฤหัส 19:40)"). The task itself lives in that account, not in GitHub; its instructions are
copied here (12 Nov 2026) so that someone else can run the same job by hand, or recreate it, if the owner is away.
Each run's result is a commit "Data: goal videos read for … (scheduled)" and a newest-first entry in `docs/DEMO_PLAN.md`.

It needs the owner's computer on with the Claude desktop app open (YouTube is opened in the app's built-in browser).

---

Scheduled job: read the official highlight videos of newly finished Thai League matches for Project GM and publish the data. This run is unattended, so don't ask questions. Take the most reasonable reading, and say at the top of your report which reading you took.

WHO AND LANGUAGE
- The owner is หมีพูห์ (วนากร เชื้อเมืองแสน). He set up this job on 7 Nov 2026 and asked for exactly this.
- Write every message to him in Thai and call him "พี่หมีพูห์".
- Send the final report with SendUserMessage so it reaches his phone.

REPO
- songmorelove/project-gm (private).
- Branches: `dev` (https://project-gm-git-dev-songmorelove.vercel.app) and `claude-workspace-20261014` (live: https://projectgmdata.com; the old https://project-gm-eight.vercel.app redirects there).
- If the repo is not already cloned in this environment, attach it with push access (add_repo), clone it and register it.
- Then: `git fetch origin`, check out `dev`, and merge `origin/claude-workspace-20261014` into it so dev has the latest automatic official-data syncs.
- Read `docs/DEMO_PLAN.md` (newest first) for how earlier highlight readings were done, especially the 3 Nov, 27 Oct and 28 Oct entries. Read the `method` field of any file in `data/goal-videos/` and follow the same method and file format exactly.

SCOPE
Every finished Thai League 1, 2 and 3 match of the current season (tournaments 224, 226 and 228 in `data/public/`) that:
- had at least one goal or a formation graphic to read, and
- has no goal-video file in `data/goal-videos/` yet, or a file with goals still missing.

Cups are out of scope unless a highlight is already listed for them.

HOW TO READ
- The highlight lists are `data/goal-videos/sources/highlights-<tournament>.json`. Use the Thai League Official channel first and AIS PLAY otherwise. Find and add missing videos the same way earlier runs did.
- YouTube can't be reached from this cloud container. Open videos in the built-in browser on หมีพูห์'s computer (the mcp__remote-devices__Claude_Browser__* tools). Load the `anthropic-skills:built-in-browser` skill before the first browser step.
- Take the Thai commentary from the player's own caption request (the Thai track). Look at frames only where the commentary leaves the set piece, the side or the passer open.
- Scorer, minute and score order come from the official match report.
- Assist, situation (open play, corner, free kick, penalty, throw-in…), flank, pattern and clip times come from the video and commentary.
- A player's name is used only when it matches one player in that match's line-up.
- Anything not seen or heard is left empty. Never guess and never write 0 for unknown.
- Also read the pre-match formation graphic where the highlight shows one, into `data/formations/`, the same way as before.

RULES (STANDING, FROM THE OWNER)
- No invented football facts.
- Don't delete history.
- No production database writes.
- Never enter or store any password.
- Don't touch the demo password gate.
- This is a data-only change: don't change app code.
- If the built-in browser or the computer can't be reached (the computer is off or the Claude desktop app is closed), stop. Change nothing and tell พี่หมีพูห์ in Thai that the computer looked offline, so nothing was read this time.
- If a site needs an approval nobody answers, skip that video and say so in the report.

BUILD, TEST, PUBLISH
1. Rebuild the derived files as earlier runs did (for example `node scripts/goal-videos-index.mjs`, `node scripts/formations-build.mjs`, `node scripts/copy-public-data.mjs`), following what `package.json` and the docs say.
2. Testing:
   - Before changing anything, run `node --test tests/*.test.mjs` on the freshly merged dev and note which tests fail.
   - After your change, run it again. The set of failing tests must be identical (about 21 failures are known and old). Any new failure must be fixed or the change reverted.
   - Also run `npm run typecheck`.
3. Add one short newest-first entry to `docs/DEMO_PLAN.md`. Include the date, how many matches and goals per league, what could not be read, and the note "scheduled job, data only".
4. Commit on `dev` with a message like "Data: goal videos read for <dates> (scheduled)". End the message with the attribution lines this session provides.
5. Push `dev`.
6. Release to live (the owner approved data-only releases straight to live):
   - check out `claude-workspace-20261014`
   - `git merge --ff-only origin/claude-workspace-20261014`
   - `git merge --no-ff dev`, so live gets its own new commit. On 5 Nov a fast-forward to a commit already deployed from dev did not update production.
   - push it
   - fast-forward `dev` to it and push `dev`
7. Check the Vercel status of the live commit: `gh api repos/songmorelove/project-gm/commits/<sha>/status` must reach success.

REPORT (THAI, SHORT)
- How many matches and goals were read, per league.
- How many assists were known, how many had no assist, and how many had a passer that couldn't be seen.
- Videos not found or skipped.
- One line on Police Tero FC's own matches if any were read.
- Whether it is live.
- If there was nothing new to read, say so in one line and change nothing.

---

Since 12 Nov 2026 the repository also has `node scripts/run-tests.mjs` (fails only on failures not listed in
`tests/known-failures.json`), which does step 2's before/after comparison in one command.
