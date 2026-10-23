# Goal replays from highlight videos

Measured goal moves for Opposition Report › Goals 3D. Nothing is downloaded: the toolkit runs inside the YouTube
watch page and reads the frames the player shows. Results go to `data/video-reconstructions/` (kept apart from the
official data, always with the video link and times).

**Who uses it:** the AI agent driving the browser pane, not a person. Every call returns compact JSON; pictures are
drawn only on request (`GK.check`, `GK.showLines`, `GK.show`) for a spot check.

## Model (v2)

A broadcast is shot from a few fixed camera positions (this match: a main camera near halfway, a second one level
with the right-hand penalty area). Each frame is a pinhole camera at one of those positions with pan, tilt, zoom and
a small roll. The white pitch lines (and the centre circle / D arcs) are detected in the frame and the four frame
parameters are fitted to them; player feet and the ball are then projected onto the ground plane. A fit is accepted
only when its reprojection error is small **and** the projected lines really land on white pixels (`cov`); mowing
stripes and hoardings can otherwise fit a few lines with a tiny error.

## One match, first time

1. Paste `toolkit.js` into the watch page, `await GK.init()`.
2. For each camera position seen in the goals (usually 1–3): pick one clear frame of it, `await GK.lines(t)` +
   `await GK.showLines(t)`, name 4+ lines by their index (`GLr`, `L18r`, `S14r`, `S54r`, `L6r`, … — `r` = right
   goal), `await GK.seedLines(t,{i:'GLr',…})`, check the overlay with `GK.check(t)`, then `await GK.solveCam([t])`.
   `GK.cameras()` lists the positions; keep them in the match's spec files.

## Every goal

1. `GK.setCameras([...])`, then `let r = await GK.auto({from, to, step:0.4, attacks:'left'|'right',
   kits:{attack:'red', defend:'blue'}})` and keep calling `GK.auto()` while `r.done` is false (each call stays under
   the JS tool's time limit). `GK.scan({from,to,step:1})` is the coarse version to find the live sequence first.
2. `GK.report()` → per frame: grade (A < 3 px with 4+ lines, B < 4.5 px, C worse), `cov`, zoom, camera, players found.
   `GK.tracks()` → players linked across frames (`A1…` attack, `D1…` defend, `gk`), with their paths.
3. Fix what the automation got wrong: `GK.rename({A3:'A1'})` joins tracks, `GK.drop(['Y2'])` removes the referee,
   `GK.mark(t,[['ball',u,v],['A70',u,v]])` adds the ball or a player from pixel coordinates (ball detection is
   unreliable near players and nets: mark it at the pass, the shot and the goal line).
4. `GK.export()` → paste into a spec (`examples/g26.json`), then
   `node scripts/video-replay/build-goal.mjs scripts/video-replay/examples/<goal>.json`. The builder takes sides
   from the toolkit's tracks (shirt numbers from the spec), grades the goal (`confidence` high/low from the frame
   grades) and writes it into the match file. `node --test tests/goal-replays.test.mjs` checks scorer and minute
   against the official report.

## Limits (as of 24 Oct)

- Works on the live main-camera footage when the camera is on the box (zoom ≳ 1800 px): the 11′ and 26′ goals.
- Wide shots (whole half in view) and replays from other cameras are not solved automatically yet: the global search
  finds no solution with enough line coverage, and the Hough lines of a wide shot are hard to name. Those goals stay
  by-eye drafts, labelled as such in the app.
- Accuracy for accepted frames: about ±1 m in the box, ±2 m further out. A goal whose frames are mostly grade C is
  marked low confidence and the app says so.
- `toolkit-v1.js` is the previous version (manual seed + homography tracking); `examples/g11.json` was made with it.
