# Goal replays from highlight videos

Measured goal moves for Opposition Report › Goals 3D. Nothing is downloaded: the toolkit runs inside the YouTube
watch page and reads the frames the player shows. Results go to `data/video-reconstructions/` (kept apart from the
official data, always with the video link and times).

## Steps for one goal

1. Open the official highlight video in the browser and paste `toolkit.js` into the page. `await GK.init()`.
2. Find the goal: `await GK.show(t)` around the score change; note the live sequence (not the replay) and the
   attacked goal. `GK.side('right')` if the goal is on the right of the picture.
3. Seed one clear frame with 4–5 pitch points (corner of the box, 6-yard box, post base, D/18-yard intersections):
   `await GK.seed(t, [[[16.5,54.15],[u,v]], ...])` — pitch metres, image pixels (`GK.show(t,[x,y,w,h],20)` gives a grid).
4. `await GK.track([t2,t3,...])` to follow the camera, then `await GK.solveCamera([...4-6 frames])`
   (one camera position; rms should be < 4 px), then `await GK.extend([...other frames])`.
5. `await GK.check(t)` for each frame — the cyan pitch must sit on the white lines. Re-seed a frame that does not.
6. `await GK.detect(t)` lists kit-coloured players and their pitch positions; use it for pixel positions, then
   `await GK.mark(t, [['k14',u,v],['gk',u,v],['ball',u,v], ...])` with stable names across frames.
7. `GK.export()` → paste into a spec like `examples/g11.json`, then
   `node scripts/video-replay/build-goal.mjs scripts/video-replay/examples/<goal>.json`.
8. `node --test tests/goal-replays.test.mjs` checks scorer/minute against the official report.

Accuracy: about ±1 m in the penalty area, ±2 m further out. Players out of shot keep their last measured position.
Shirt numbers only where readable or confirmed by the official report.
