# Login preview recovery — 27 September 2026

The vinext production preview served HTML but its referenced /assets CSS and JavaScript returned 404. Missing hydration left the login form using HTML's default GET behavior. No authentication/RLS/database changes were needed.

Recovered the local preview using the documented Next.js development command:

```powershell
.\node_modules\.bin\next.cmd dev --webpack --hostname 127.0.0.1 --port 3000
```

Login now declares POST to /api/auth/login and disables inputs/submission until hydration. A no-JavaScript message is included. The existing JSON login handler remains unchanged; this is a fail-closed fallback, not a new no-JavaScript login flow.

Verified all nine referenced CSS/JS asset URLs return 200 with appropriate content types. Browser screenshot confirms styled login; subsequent accessibility state confirms inputs and button enabled after hydration. SSR regression test checks POST, disabled credentials/submit and noscript message. Real account authentication has not been exercised in this recovery. Do not use the broken vinext production preview command as the local launcher until its asset routing is separately resolved.

An earlier credential-bearing URL may remain in browser history. No credentials are recorded here. Navigating to a clean URL does not remove prior history; credential rotation is recommended.
