# Goal replays from highlight videos

Measured goal moves for Opposition Report › Goals 3D. Nothing is downloaded: the toolkit runs inside the YouTube
watch page and reads the frames the player shows. Results go to `data/video-reconstructions/` (kept apart from the
official data, always with the video link and times).

**Who uses it:** the AI agent driving the browser pane, not a person. Every call returns compact JSON; pictures are
drawn only on request (`GK.check`, `GK.showLines`, `GK.show`) for a spot check.

## Model (v2)

A broadcast is shot from a few fixed camera positions (this match: one camera for the whole 26′ move, solved as
C ≈ (88.7, 76.5, 6.7) m — a low platform 8 m behind the near touchline, level with the edge of the penalty area).
**Ground lines alone cannot fix the camera's distance**: a far camera with a long lens and a near one with a short
lens draw the same lines (the first solve put this camera 25 m further away and twice as high, and every
vertical — posts, players — came out half size). The goal posts settle it: their bases pin the goal line and their
tops (2.44 m) pin the scale, so `mergeCams` always includes them and a camera is only trusted once a frame with
both posts in shot has been solved. Each frame is a pinhole camera at one of
those positions with pan, tilt, zoom and a small roll. The white pitch lines, the centre circle / D arcs and the
goal posts of the attacked goal are detected in the frame and the four frame parameters are fitted to them; player
feet and the ball are then projected onto the ground plane. A fit is accepted only when its reprojection error is
small **and** the projected lines really land on white pixels (`cov`); mowing stripes and hoardings can otherwise
fit a few lines with a tiny error. A line matched to the wrong white edge (net, goal frame, a line that is not in
shot) is dropped when it sits far from the fit while the other lines agree (`fitQ`, `mergeCams`).

## One match, first time

1. Paste `toolkit.js` into the watch page, `await GK.init()`.
2. For each camera position seen in the goals (usually 1–3): pick one clear frame of it, `await GK.lines(t)` +
   `await GK.showLines(t)`, name 4+ lines by their index (`GLr`, `L18r`, `S14r`, `S54r`, `L6r`, … — `r` = right
   goal), `await GK.seedLines(t,{i:'GLr',…})`, check the overlay with `GK.check(t)`, then `await GK.solveCam([t])`.
   `GK.cameras()` lists the positions; keep them in the match's spec files.
3. Once a few frames of the same camera are solved, `await GK.mergeCams(times, C0, true)` re-solves one position
   jointly with every frame's pan/tilt/zoom/roll (`apply=true` rewrites them). Include frames that show both goal
   posts (see Model): without them the distance is a guess.

## Every goal

1. `GK.setCameras([...])`, then `let r = await GK.run({from, to, step:0.3, attacks:'left'|'right',
   kits:{attack:'red', defend:'blue'}})` and keep calling `GK.run()` while `r.done` is false (each call stays under
   the JS tool's time limit). Phases: every frame gets its own fit (global search with roll, attacked-goal check) →
   frames that failed are reached by walking in 0.1 s steps from the nearest good frame → players and ball per
   frame → tracks. `GK.scan({from,to,step:1})` is the coarse version to find the live sequence first (highlights
   cut between cameras: a close-up or a behind-the-goal shot calibrates as `lost`).
2. `GK.report()` → per frame: grade (A < 3 px with 4+ lines, B < 4.5 px, C worse), `cov`, zoom, camera, players found.
   `GK.tracks()` → players linked across frames (`A1…` attack, `D1…` defend, `gk`), with their paths.
3. Fix what the automation got wrong: `GK.rename({A3:'A1'})` joins tracks, `GK.drop(['Y2'])` removes the referee,
   `GK.mark(t,[['ball',u,v],['A70',u,v]])` adds the ball or a player from pixel coordinates (ball detection is
   unreliable near players and nets: mark it at the pass, the shot and the goal line). After re-calibrating a few
   frames, `GK.redo(times)` detects them again and hands the detections to the existing tracks (names and marks
   survive).
4. `GK.export()` → paste into a spec (`examples/g26.json`), then
   `node scripts/video-replay/build-goal.mjs scripts/video-replay/examples/<goal>.json`. The builder takes sides
   from the toolkit's tracks (shirt numbers from the spec), grades the goal (`confidence` high/low from the frame
   grades) and writes it into the match file. `node --test tests/goal-replays.test.mjs` checks scorer and minute
   against the official report.

## Working in the page

- Internals live on `GK._` and call each other through it, so one function can be replaced in the page while
  developing (`GK._.fitQ = async function(...){...}` with `const {S,samples,lm,dist}=GK._`) instead of pasting the
  whole file again. Paste the whole file once per page load; `Object.assign(GK.S, saved)` restores a saved state.
- Waits use `MessageChannel` ticks, not timers: timers are throttled to one wake-up a minute once the page is hidden.
- **Frames stop when the page is hidden** (pane minimised, screen locked): the video seeks but never presents a new
  picture, and `img()` throws as soon as two different times return the same frame rather than measuring one frame
  under every time stamp. Picture-in-Picture keeps the frames coming: arm a one-time click handler that calls
  `video.requestPictureInPicture()` (it needs a user gesture) and click the page once with the browser tool; the small
  PiP window must then stay open. Overlays (`GK.check`) are only visible in screenshots while the pane is shown.
- YouTube resumes playback by itself when the page becomes visible again; every seek pauses first and checks where it
  landed, and waits until two grabs 80 ms apart agree (the decoder shows an intermediate frame first).
- One JS call must return within 45 s; `run`/`auto`/`scan` stop themselves after ~25 s and continue on the next call.
- `GK.setK(k)` / `mergeCams(..., {solveK:true})` fit one lens-distortion constant per match (pixel radius grows by
  k·(r/1000)²). Left at 0 for this match: the wide frames' misfits were wrong line matches, not distortion.

## Limits (as of 24 Oct)

- Works on the live main-camera footage; wide shots are solved as well once the wrong line matches are dropped,
  but frames in the middle of a fast pan still grade C (motion blur, rolling shutter).
- Replays from other cameras (behind the goal, close-ups) are not measurable: those seconds stay `lost` and the
  move is interpolated across them, which the goal's summary says.
- Accuracy for accepted frames: about ±1 m in the box, ±2 m further out. A goal whose frames are mostly grade C is
  marked low confidence and the app says so.
- `toolkit-v1.js` is the previous version (manual seed + homography tracking); `examples/g11.json` was made with it.
