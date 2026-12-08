# Highlight-reading helpers

The tools the highlight-reading agent used for the Nov–Dec 2026 runs (instructions: `docs/AI_HIGHLIGHT_JOB.md`).
Run them from the repository root. They only read official data and write files in `data/goal-videos/`.

| File | What it does |
|---|---|
| `todo.cjs` | Lists finished T1/T2/T3 matches whose goals are not all read, and 0-0 matches with no formation reading. |
| `brief.cjs <t> <matchId>` | Official goals (minute, side, shirt number, type), substitutions and both line-ups with Thai names. |
| `extract-captions.js` | Paste into the YouTube watch page (page JavaScript). Returns channel, date, title, length and the Thai auto-captions as `<second> <text>` pairs. "NO CAPTIONS" = run it again. |
| `write.cjs spec.json` | Writes `data/goal-videos/thaileague-<t>-<id>.json` in the house format and checks the goals add up to the official score. |
| `add-highlights.cjs list.json` | Appends the videos to `data/goal-videos/sources/highlights-<t>.json` (text edit, keeps formatting). |

Tournaments: 224 = Thai League 1, 226 = Thai League 2, 228 = Thai League 3 (2026/27).

## spec.json for write.cjs

```json
{
  "t": 224, "id": 37483, "yt": "CFBTlTUUCFs",
  "title": "ไฮไลต์ ระยอง เอฟซี พบ สุโขทัย เอฟซี | …",
  "publisher": "Thai League Official (YouTube)",
  "viewedAt": "2026-12-08T13:05+07:00",
  "goals": [
    { "min": "12", "team": "home", "scorer": 98, "assist": null, "why": "named",
      "sit": "open-play", "orig": null, "flank": null, "fin": null, "zone": null, "body": "foot",
      "clip": [36, 40, 48],
      "pat": "Chest control and volley", "patTh": "พักอกแล้วยิง",
      "how": "English sentence on how the goal came.", "howTh": "ประโยคภาษาไทย" }
  ]
}
```

- Goals in the order of the official report. `team` = the side that gets the goal.
- `assist` = shirt number of the passer, or `null` with a `why` from the list in `write.cjs` (`pen`, `save`, `own`,
  `dfk`, `opp`, `solo`, `seen`, `named`, `shot`, `unclear`, `throw`, `unsure`, `nick`, `flick`, `scramble`, `nogoal`).
- Own goal: `team` = the side that gets the goal, `side` = the side of the player who put it in, `sit` = `"own-goal"`.
- Set pieces (`corner`, `free-kick`, `throw-in`) take `orig: "set-piece"`. `penalty` for penalties.
- `clip`: seconds in the video — where the move starts, the goal, the replay (`null` if not shown).
- Unknown stays `null`. Never guess, never 0.

## list.json for add-highlights.cjs

`[[224, 37483, "CFBTlTUUCFs", "T", "5:08"], [226, 37773, "xxxxxxxxxxx", "A", "5:10"]]` — T = Thai League Official,
A = AIS PLAY.
