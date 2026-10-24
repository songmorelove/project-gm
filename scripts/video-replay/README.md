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
