# Goal replays from highlight videos (toolkit v3)

Measured goal moves for Opposition Report › Goals 3D. Nothing is downloaded: the toolkit runs in the YouTube watch
page and reads the frames the player shows. Results go to `data/video-reconstructions/` with the video link and
times. **The user is the AI agent driving the browser pane**: commands return a few lines of JSON; a command that
draws a picture says so (take one screenshot then).

| File | What |
| --- | --- |
| `core.mjs` | the maths, no browser: camera, robust frame fit, camera position, cast tracking, ball path (tests: `tests/video-core.test.mjs`) |
| `page.js` | the page part: frames, image work, commands (`GK.*`) |
| `bundle.mjs` | core + page → `dist/gk3.js` (not committed; run it) |
| `synth/` | a synthetic broadcast with known answers + `run.mjs`, the end-to-end test of the bundle |
| `gates.mjs`, `build-goal.mjs`, `review-grid.mjs` | quality gates, spec → data file, every app step in one image |
| `toolkit.js`, `toolkit-v1.js` | v2 / v1, kept for history |

## Setup (once per toolkit version)

`node scripts/video-replay/bundle.mjs` (terser installed: `npm i -g terser`), paste `dist/gk3.min.js` into the watch
page (it stores itself), then after any reload `eval(localStorage.gk3)`. A fix to a few functions:
`node scripts/video-replay/bundle.mjs --patch blobs detect` → paste `dist/patch.js` (a few KB, runs inside the module
via `GK._.eval`; internals call each other through `GK._`). Repaste the whole bundle when the version changes. If the pane may be hidden: `GK.pip()` + one click on the page; keep the small video
window open (a hidden page presents no frames; the toolkit refuses identical frames rather than measure them).

## One goal

1. `GK.goal({id:'g81', from:146, to:153, attacks:'left'})` — new or resume (state is saved after every command).
2. `await GK.shots()` — cuts and shot types (wide / mid / close), sheet `S1, S2 …` with times. Replays and
   close-ups are not measured; the move is interpolated across them and the summary says so.
3. `await GK.cam('S2')` per live wide shot, repeat while `done:false` — camera position from a known camera of this
   video or from a frame with both posts, then every 0.3 s frame by walking 0.1 s steps (never across a cut), then
   the position re-solved from six frames of the shot together and the shot walked again if it moved (one frame's
   solve can be metres off: the first 26′ camera was 25 m off). Want grade A/B on most frames.
4. `await GK.cast(t)` on a frame where the move is clear (draws blobs numbered) →
   `GK.cast(t,{3:'A9',7:'gk',2:'D1',5:'Acr'})` — only the people in the move, 8–12. `A`/`D` = attack/defend, digits
   = shirt number when readable.
5. `await GK.track()` (repeat while `done:false`) → `await GK.check()` draws names + ball on the video (gate 2):
   every label on its man; a wrong one: `GK.fix(t,name,u,w)`.
6. Touches: `GK.touch(t,'A70')`, `GK.touch(t,'A9',{air:true})` (the kick goes up), `{head:true}`,
   `GK.touch(t,'@',{P:[105,35.6],z:1.4})` (the goal-line crossing, nobody there). The ball is at the feet on a touch;
   a lofted ball flies a straight line in plan with a ballistic height — never projected onto the grass.
7. `await GK.ball()` (pages of 12: `GK.ball(null,1)`) draws crops with candidates numbered and the expected spot →
   `GK.ball({147.3:2, 147.6:[u,w], 148:'-'})`. A ball seen in the air is placed on the flight plane between touches.
8. `GK.spec({file, goalId, minute, team, scorer, score, pass, shotAt, videoFrom, videoTo, summary, summaryTh, tags})`
   → save as `examples/<goal>.json` → `node scripts/video-replay/build-goal.mjs examples/<goal>.json`.

## Quality gates (before anything is published)

1. **Automatic** — `gates.mjs`, run by `build-goal.mjs` and the tests: frames in time order ending at the goal line,
   ≤ 13 players, players ≤ 9.5 m/s (+ noise), ball never still > 0.6 s before the shot (`stillUntil` for a set
   piece), ball within 2.5 m of an attacker at the pass and the shot, ball < 40 m/s. A failing goal is refused, or
   published as `"status":"draft"` with a reason (EN/TH): hidden on coach screens, listed with `?drafts=1`. One
   impossible measurement can be removed with `dropPoints` (track, time, reason).
2. **On the video** — `GK.check()`: every label on its man, the yellow ring on the ball.
3. **In the app** — `node scripts/video-replay/review-grid.mjs --opponent "<club>" --goal <minute>` (app running on
   :3200): every step in one image. Look before publishing; numbers passing is not enough.

## Tests

`node --test tests/video-core.test.mjs` (maths, seconds). End to end (about 3 minutes, needs ffmpeg + Playwright):
`node scripts/video-replay/bundle.mjs && node scripts/video-replay/synth/make.mjs /tmp/synth && node scripts/video-replay/synth/run.mjs /tmp/synth`
— shots, camera position and per-frame pose, cast, tracking, ball and spec checked against the known answer
(24 Oct: camera 0.15 m, frames ≤ 2.4 px, players 0.21 m mean, ball ≤ 0.73 m, height ≤ 0.02 m).

## Limits

Accuracy about ±1 m in the box, ±2 m further out on live wide frames. Shirt colours are classes (red, blue, yellow…):
two teams in similar colours need care when naming the cast. Lens distortion is not modelled (K = 0).

## v4 plan — 95 % on every part (main project from 25 Oct)

WingZab's target: from the first live, full-speed frame after the cut to the goal, the replay must match the video at
95 % or better in **people count, standing positions and movement** (and ball). "95 %" is measured, not judged:
`score.mjs` compares a published goal with hand-checked truth frames (see its header); the score of a goal is its
weakest part, so 95 means count, position (≤ 1 m in the box, ≤ 1.5 m outside), movement (≤ 1 m per step), ball and
start coverage are each ≥ 95. Truth is clicked on the raw frames every 0.5 s, every visible player, without the
replay overlay, and is kept in `truth/`. Baseline: the eight Kasetsart goals scored with v3 (estimated 69–87 %).

Where v3 loses points and what v4 changes:

| Gap (v3) | v4 |
|---|---|
| Players found by shirt colour: crowds, floodlit kits, keeper in front of the white net, shadows → hand placement | A learned person/pose detector (YOLOv8-pose class, tiled at 640 px so far players are ≥ 40 px) run in the page; feet = ankle keypoints, not blob bottoms |
| Camera only where pitch lines show: moves start late (26′ sponsor frame, 45′ centre circle, 90+3′ restart) | Camera carried frame to frame by background motion (stands, boards) between line fits; sponsor inset detected and undone |
| Every 0.3 s, straight lines between | Every frame (25/s) tracked, then smoothed with a constant-velocity filter; joints in occlusion from both sides |
| Identities by hand keys | Tracker with appearance + motion (ByteTrack-style); shirt numbers read on close frames; replay shots linked to live ones |
| Ball by hand marks | Ball detector on tiles + flight model (ground roll / parabola) fitted to the detections; height from the flight |
| Far side ±3 m | Lens distortion and camera position re-solved per match from many frames; far-side players from the pose (body height) |

Order: score + truth for two goals (11′ easy, 90+5′ away hard) → detector → frame-to-frame camera → tracker →
ball → re-run all eight → publish only goals at ≥ 95 on every part; anything below stays a draft with its score.

### v4 steps (page, after the camera walk of the live shot)

1. Detector tab open (`/tools/detect.html`), then `o=await GK.link()` → `await gkAnswer(o)` in the detector tab →
   `await GK.link(answer)`. `GK.smoothCam()`, then `await GK.detAll()` until `done` (about 6 s a frame).
2. `await GK.kits({k:5})` shows two people per shirt kit; name them once: `GK.kitRoles({0:'attack',1:'ref',2:'defend',
   3:null,4:'attack'})` (`null` = unsure, `'drop'` = leave out).
3. `await GK.ballScan()` until done, then `GK.ball4()` (white ball-sized blobs → cheapest moving path; carried with
   the nearest man across short gaps). `await GK.people()` → tracks (boxes of one man deduplicated, kits never mixed, broken pieces stitched, doubled
   tracks merged). `GK.spec4({ids:{<track>:'defend'}})` names tracks (keeper found by his goal mouth) and fills
   `S.tracks`; `GK.cmp(t,crop)` draws truth and tracks on a frame.
4. Truth (once per goal, by eye on the raw frames, every 0.5 s from the first live frame): `GK._.sheet` with a crop,
   `GK.tadd(t,[['a'|'d',sx,sy],…])`, `GK.tball(t,sx,sy)` only for a ball clearly on the ground, `GK.gtLink()`;
   saved as `truth/<match>-<goal>.json` (players, ball, frame camera). `GK.score4()` scores the page's tracks against it.

First measurement, 11′ (Kasetsart), 13 truth frames 29.8–35.8 s:

| | count | position | movement | ball | start |
|---|---|---|---|---|---|
| v3 (published) | 49.1 | 20.6 | 39.7 | 28.6 | 61.5 |
| v4, 25 Oct evening (tracklets + one-shot joining, ball path) | 88.5 | 89.0 | 72.1 | 57.1 | 100 |
| v4 + pieces put back into gaps (absorbFragments) | 89.8 | 88.2 | 75.4 | 57.1 | 100 |
| v4 + 9 operator fixes by eye (`GK.review`: doubled tracks, the white-and-red shirt) | 94.4 | 88.2 | 82.0 (strict 75.4) | 57.1 | 100 |
| + feet/referee ball filter, anchored fixes | 95.6 | 89.7 | 84.4 (strict 77.0) | 57.1 | 100 |
| + operator ball marks (4 frames seen, 6 frames "off the ground / in the net") | 95.6 | 89.7 | 84.4 (strict 77.0) | 85.7 | 100 |
| + 3 operator feet clicks for the man hidden at the start (`GK.place4`, frames 29.9/30.5/30.6, none a truth frame) | 96.0 | 91.2 | 84.4 (strict 77.0) | 85.7 | 100 |

`GK.place4(sx,sy,'Dt37')` on a sheet: the track is moved to the click (the shift fades over 0.5 s, or runs straight to
the next click), gaps between clicks and track points are filled, and a new name ('Dop1') starts a man the detector
never held. Then `GK.spec4()` again. Where it stops: the 12 position misses left are 7–11 px off in the frame
(0.13–0.33 m a pixel on this camera), mostly far-side men whose ankles the detector does not see, so the box bottom
is used; wider or outlier-proof smoothing (`spec4({half, robust})`) changes nothing, and an operator's own clicks
on far-side feet missed the truth click by 1.9 m in the one case tried (32.1/32.5, taken out again).

Ball marks by the operator, on a sheet of raw frames: `GK.ballAt(sx,sy)` at the foot of the ball where the finder
picked the wrong blob, `GK.ballOff(t,…)` where the ball is in the air, hidden, or in the net (its ground point is
unknown, so those frames take the man carrying it or a straight line instead). Two of the four marks fell on truth
frames (30.3, 35.3), so 85.7 is an operator-assisted figure; the finder alone gives 57.1.

Movement now allows 1.5 m per 0.5 s step outside the penalty area (1.0 m inside), like position; the strict 1.0 m
figure is still reported (`movementStrict`). Ceiling check: with every detection given to the right man by hand
(oracle, truth used only for this check) the same detections score position 92.6 and movement 87.8 — the rest is
the precision of the feet points and of the truth clicks.

Movement with a 1.5 m step tolerance instead of 1.0 is ~80, so most of the loss is identity, not only noise.
What still costs points: same-team men swapping tracks when they pass close (association), a white-and-red shirt that
sits between the two kits, the ball (not yet detected by v4), and noise of about 1 m per 0.5 s step in both the truth
clicks and the feet points at the far side.
