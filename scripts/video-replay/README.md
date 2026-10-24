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

## Every goal (v2.1 recipe)

1. `await GK.init()`, then `await GK.sheet([t0, t0+2, …])` over the clip and take one screenshot: the contact sheet
   shows where the live shot is and where the broadcast cuts to close-ups and replays (those seconds are not
   measurable; the move is interpolated across them and the summary says so).
2. Pick one live frame with both goal posts in shot, `S.attacks='left'|'right'`, then `await GK.solveCamPosts(t)`:
   camera position + pan/tilt/zoom/roll from the two posts (bases and 2.44 m tops) and every line found; wrong line
   matches are dropped. `GK.findPosts(t)` alone returns the two white uprights. One live camera per goal is normal
   (this match: (88.7, 76.5, 6.7) for the 26′ move, (58.9, 73.4, 6.0) for the 45′ one).
3. `S.AUTO={times, phase:'fit', i:0, kits:{attack:'red', defend:'blue'}, top:380, log:[]}` with the frame times of
   the live shot (0.3 s apart), then `await GK.run()` until `done` — every frame is calibrated from its neighbours
   (posts included, so the goal mouth is pinned), failed frames are walked to, players detected and linked.
   `GK.report()` must show grade A/B with 5+ lines and `cov` ≥ 0.5 on most frames; a zoom that jumps against its
   neighbours is a wrong fit — walk to it from a good neighbour.
4. `await GK.ballTrack()` joins the white-blob candidates into the smoothest path with a size prior; it finds the
   ball on open grass and loses it near players, in the air and against the net — check with `GK.check(t)` and mark
   the ball by hand at the pass, the shot and the goal line (`GK.mark`). The goal-line crossing is usually not
   detectable (ball in the net); place it from what the last live frames show and say so in the summary.
5. `GK.tracks()` → rename/merge/drop (`A2:'A70'`; drop red blobs at y < 0.5: boards and benches beyond the far
   touchline; a red blob fixed at the goal is the goal frame), `GK.redo(times)` after re-calibrating frames.
6. `GK.export()` → spec → `node scripts/video-replay/build-goal.mjs …` → `node --test tests/goal-replays.test.mjs`
   (scorer/minute against the official report, positions on the pitch; a follow-through past the byline is clamped).

## Quality gates (before anything is published)

1. **Automatic** — `gates.mjs`, run by `build-goal.mjs` and by `tests/goal-replays.test.mjs`: frames in time order and
   ending at the goal line, at most 13 players, no player faster than 9.5 m/s (plus measurement noise), ball never
   still for more than 0.6 s before the shot (`stillUntil` for a set piece), ball within 2.5 m of an attacker at the
   pass and the shot, ball under 40 m/s. A goal that fails is refused, or published with `"status":"draft"` and a
   reason (EN/TH): drafts are hidden on coach screens and listed with `?drafts=1`. One impossible measurement can be
   removed with `dropPoints` (track, time, reason) — the reason stays in the spec.
2. **Overlay on the video** (toolkit v3, to come) — the measured labels and ball drawn back onto the video frames.
3. **The app** — `node scripts/video-replay/review-grid.mjs --opponent "<club>" --goal <minute>`: every step as the
   app draws it, in one image. Look at it before publishing; numbers passing is not enough.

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
