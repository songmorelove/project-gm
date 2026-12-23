# Data runbook — what runs, how it is checked, what to do when it fails

Written 12 Nov 2026 after a developer review asked: *"would this survive the author going on holiday?"* Everything here
is read-only towards the official source (HTTP GETs, no credentials) and writes only to this repository.

## 1. What runs by itself

| Job | When (Bangkok) | Where it is defined | What it does |
|---|---|---|---|
| **Update official data** | 23:37 and 10:07 daily (GitHub may start it hours late) | `.github/workflows/update-data.yml` | Downloads the Thai League API and match PDFs, rebuilds `data/public`, crests, clubs, coaches, transfers; runs the **publish gate** and the **data tests**; commits to the live branch `claude-workspace-20261014`. Vercel redeploys. |
| **Verify** | every push to `dev` and to the live branch | `.github/workflows/verify.yml` | Typecheck, build, every test. Fails on any failure not listed in `tests/known-failures.json`. |
| **Data freshness** | 13:23 daily | `.github/workflows/data-freshness.yml` | Fails (GitHub emails the owner) if the published data is more than 36 hours old. |
| **Read highlight videos** | Mon and Thu 19:40 | A scheduled task on the owner's Claude account (not in GitHub). Its full instructions are in `docs/AI_HIGHLIGHT_JOB.md`. | An AI agent reads the official highlight videos of newly finished T1–T3 matches on the owner's computer (scorer/minute from the official report; assist, situation, flank, pattern and clip times from the video and commentary), runs the tests, commits to `dev` and releases data-only to live. Needs the owner's computer on with the Claude desktop app open. |

Failures of the GitHub jobs are emailed by GitHub to the owner (the account that last changed the schedule).

## 2. The publish gate (`scripts/tl-sync/publish-gate.mjs`)

Runs after the data is rebuilt and before anything is committed. It compares the new `data/public` with the last commit
and **stops the run** (nothing is committed; the site keeps the previous data) when:

- a file that was published is missing or does not parse;
- the current season has no Thai League 1, 2 or 3 dataset, or a dataset disappeared (a sponsor rename of a league);
- finished matches, teams, standings rows or squads went down;
- a match has no date or team, a finished match has only one score or a score that is not a whole number;
- a match whose events (goals, cards, substitutions) were read lost them (a failed re-read replacing a good one);
- a check in a dataset's `checks` now fails that passed (or did not exist) before;
- people / coaches / transfers / clubs shrank by more than a fifth.

Checks that already failed before stay allowed and are printed as notes (today: Chiangrai TSC and one player's
appearances in 2025/26 T3; Royal Thai Army 6>5 in 2026/27 T3 — official player stats credit a goal the match report
gives to a team-mate).

Run it yourself: `node scripts/tl-sync/publish-gate.mjs` (against HEAD) or `--base <commit>`.

## 3. When the nightly run fails

1. Open the failed run in GitHub › Actions › *Update official data*. The gate prints each problem as `FAIL …`.
2. **The source changed shape** (results or teams went to zero, many matches lost events): do not force it. Compare a
   raw response in `data/thaileague/` with the previous commit, fix the reader in `scripts/tl-sync/`, try it with a
   manual run on `dev` (Actions › Update official data › Run workflow › branch `dev`), then release.
3. **A real disagreement inside the official data** (a new `check now fails` that is correct at the source): add it to
   `data/thaileague/publish-gate-allow.json` with a note saying what the source says and why it is accepted:
   ```json
   [{"file":"thaileague-228.json","check":"Player goals never exceed team goals","note":"Official player stats credit #11 at 11′ in Suphanburi–Army (match report: #10). Reported to nobody; shown as official."}]
   ```
   An entry without a note is ignored.
4. **The runner cannot reach the official API**: run `update-data.bat` on the owner's PC (same steps), then the gate
   and tests locally before pushing.

## 4. Tests

- Everything: `npm run build && node scripts/run-tests.mjs` (fails only on failures not in `tests/known-failures.json`).
- Data only (what the nightly run uses): see the *Run the data tests* step in `update-data.yml`.
- Known failures and why: `tests/known-failures.json`. When one passes again, the runner says so; remove it from the list.

## 5. Not covered yet

- Alerts reach only the owner's GitHub email. A club would want a second person or a club channel.
- The official match PDFs are kept only in the GitHub Actions cache and on the owner's PC (hashes are committed).
- Highlight readings have no measured accuracy figure; corrections are made by editing the JSON and committing.
- Permission to use the official data, crests and video captions is not settled (see `docs/archive/2026-12-23/ENG014_SOURCE_GATE_A.md`).
