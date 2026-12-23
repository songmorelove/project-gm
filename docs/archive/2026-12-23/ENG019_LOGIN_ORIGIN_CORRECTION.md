# ENG-019 login origin correction

Hosted follow-up complete: exact corrected SHA `91f37b6d18633f0d0c91a83ce1600901ac6f0184` deployed 2026-09-12. Public Origin now reaches payload validation (400); invalid/foreign origins remain 403; authenticated read-only staging smoke and cleanup PASS. See ENG019_FINAL_STAGING_ACCEPTANCE.md. Earlier redeploy-gate text below records the pre-approval phase.

## Evidence and root cause

2026-09-12: deployed candidate `34fe008e0c689ffcd07a5750d3e1bf8e73a6395b`, Render service `srv-daiiedmk1f9s738bar70`, initial deployment `dep-daiieeek1f9s738batp0`, Free Singapore. Build/start succeeded, Node 24.20.0, auto-deploy Off, health check `/login`, exact candidate checkout confirmed. HTTPS `/login` returned 200. Staging acceptance did not pass.

Credential-free POST probes with body `{}` established:

| Origin sent | Status |
|---|---|
| `https://project-gm-validation-eng019-34fe008.onrender.com` | 403 |
| `https://0.0.0.0:10000` | 400 |

The old guard compared Origin to `new URL(request.url).origin` before payload/auth validation. The 400 proves the exact internal origin passed that equality and reached payload validation. No Auth call or credential was required.

Installed Next.js 16.2.6 `next-server.js` `attachRequestMeta` constructs initURL from forwarded protocol plus configured fetchHostname/port when those are present. With `next start --hostname 0.0.0.0 --port $PORT` and Render PORT 10000, the app request origin is `https://0.0.0.0:10000`, not its public HTTPS hostname. Host does not replace the explicit bind hostname in this branch. X-Forwarded-Host is not consulted there. X-Forwarded-Proto containing `https` selects HTTPS.

Evidence qualification: the public HTTP authority/Host sent is the staging hostname. Raw Host/X-Forwarded-Host values received inside Render were not exposed by this candidate and are NOT claimed as directly captured. The exact internal URL origin is established by the equality/payload probe; forwarded-protocol behavior is supported by the installed framework source. No diagnostic endpoint, cookie/token/header dump, proxy configuration change, or hosted code instrumentation was added.

## Fix and configuration

The server-only guard uses `PROJECT_GM_PUBLIC_ORIGIN` as its sole deployed trust anchor. It does not authorize from request URL, Host, X-Forwarded-Host or X-Forwarded-Proto. Exact serialized scheme/host/port equality; no wildcard, subdomain rule, CORS allowance, path, credentials or normalization of incoming Origin. Missing/null/malformed/foreign Origin fails 403 before auth.

Staging must add this NON-SECRET variable before redeployment:

`PROJECT_GM_PUBLIC_ORIGIN=https://project-gm-validation-eng019-34fe008.onrender.com`

Validation/production requires an exact HTTPS origin. Missing/invalid server configuration returns 503 with `LOGIN_ORIGIN_NOT_CONFIGURED` and no-store, before auth; the UI displays its existing sign-in-service-unavailable message. Future production must set its own exact HTTPS origin, not reuse staging. Nothing is hardcoded into application logic.

Only NODE_ENV=development outside validation/production environments defaults to `http://localhost:3000`. Other local ports require an explicit loopback origin, e.g. `http://127.0.0.1:5173`. HTTP is forbidden for deployed validation/production. Production-mode local tests can use configured HTTPS origins with synthetic Request objects; no broad proxy-header trust is needed.

Cookie HttpOnly/Secure/SameSite=Strict, token lifetime, login provider exchange and logout behavior are unchanged. No database migration, dependency upgrade or provider mutation. Hosted ledger remains the previously verified 21; no hosted SQL was run in this correction.

## Validation

Focused tests cover all ten requested origin cases, config failures, exact staging origin plus empty payload returning400, rejection before auth calls, successful synthetic provider response establishing server cookie, no token in response JSON, logout expiry and missing bearer denial. Existing authorization/browser/parity suites remain required in the full gate. Tests use synthetic values, not real Auth credentials.

Final gate results are recorded after execution below. No new candidate push, Render environment edit or deployment is authorized in this local phase.

Final local results: Node105/105; focused origin/route3/3 (rerun after final wildcard/config safeguards); PostgreSQL11/11 including clean replay, migration discovery/LF and ENG006–019 parity; Python3/3; browser7/7 desktop/mobile; final Vinext and conventional Next.js production builds PASS; conventional TypeScript and lint PASS. Pattern scan of75 changed/document/client artifact files found zero matches. No migration changes. Logs: ignored work/eng019-origin-*.log. Full Node suite preceded the final explicit wildcard-config rejection; the focused route suite was rerun against that final source, and both final builds include it.

A real local conventional Next.js production server, with all Supabase/secret environment values stripped from the child process, additionally returned400 for the configured HTTPS origin with empty payload,403 for a foreign origin, and401 for anonymous protected /api/tactics. Spoofed forwarded headers did not change the configured-origin result. No provider Auth or data operation was required. This is local runtime evidence, not a claim that the corrected build is already deployed.

## Redeploy and rollback gate

After approval, fast-forward the pinned staging branch to the new follow-up commit (no force/rewrite), verify live SHA, add the exact public-origin variable, and manually redeploy this same Free service with auto-deploy Off. Re-run legitimate/foreign origin checks before the already-approved conditional Auth reset and reader-only smoke. No business writes or migration required.

Rollback target is previous successful Render deployment `dep-daiieeek1f9s738batp0` at `34fe008e0c689ffcd07a5750d3e1bf8e73a6395b`; this restores the known login-blocked build, NOT an accepted usable candidate. Keep or restore captured environment configuration deliberately. No database rollback. Additional cost: zero Free compute; stop rather than upgrade. No production impact.
