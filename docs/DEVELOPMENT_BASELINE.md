# Project GM — Development Baseline

> Historical ENG-001 baseline, not the full current runtime. Read [the documentation index](README.md) first. The current `package.json` uses `node scripts/build-local.mjs` for `npm run build`, including Windows support. Statements below about no auth/database credentials describe the recovered baseline only, not the current authenticated application. Do not copy secrets into documentation.

This document reproduces the approved Sites production version 14 engineering baseline. It does not provision infrastructure or deploy the application.

## Baseline identity

- Production source commit: `f1af0a1df9b1a3311e9a565d88c8e5d1420a65ca`
- ENG-001 baseline commit: `3433bc5217cd162d7a38937a4d18a11351c4e812`
- Immutable baseline tag: `baseline-sites-v14-eng-001`
- Package manager: npm with the committed `package-lock.json`
- Required Node.js version: `>=22.13.0`
- CI Node.js version: `22.13.0`

## Primary supported environment

Linux is the primary development and CI environment for the recovered Sites project. The repository scripts require Bash, `flock`, `curl`, `sha256sum`, and GNU `timeout`.

```bash
npm run install:ci
npm run dev
```

The development server prints its local URL, normally `http://localhost:5173`.

Validation commands:

```bash
npm run build
npm run lint
node --test tests/*.test.mjs
```

`npm test` is also valid, but it performs the production build again before running the same Node tests.

## Native Windows baseline

Native Windows is supported with direct executable equivalents because the existing npm wrappers use Bash and GNU utilities. The following commands were validated in PowerShell without changing application source:

```powershell
npm ci
$env:WRANGLER_LOG_PATH = ".wrangler/wrangler.log"
.\node_modules\.bin\vite.cmd
```

In a second PowerShell session, run:

```powershell
.\node_modules\.bin\vinext.cmd build
.\node_modules\.bin\eslint.cmd . --ignore-pattern dist --ignore-pattern .next
node --test tests\rendered-html.test.mjs tests\ui-components.test.mjs
```

The recovered application was validated on Windows with Node.js `v24.20.0` and npm `11.19.0`, which satisfy the declared minimum. CI intentionally uses the minimum supported Node version.

## macOS status

macOS has not been validated. The application toolchain is expected to work, but the repository install/build wrappers are not portable to a stock macOS environment because they require Linux/GNU commands. Use a Linux container or run the underlying npm/Vinext/Vite commands directly until macOS is explicitly verified.

## Environment requirements

- No application environment variables are required for the approved baseline.
- No database, authentication, object-storage, or external-data credentials are required.
- `.openai/hosting.json` contains the existing Sites project identifier and declares `d1: null` and `r2: null`; do not edit it for local development.
- Wrangler and Miniflare write disposable state under ignored project directories.
- Keep secrets in ignored `.env*` files only if a future approved ticket introduces them. Do not commit secret values.

## CI behavior

`.github/workflows/ci.yml` runs on pushes to `main` and pull requests. It checks out the repository, uses Node.js `22.13.0`, installs the locked dependencies, builds the production artifact, lints the repository, and runs the existing automated tests. It has read-only repository permissions and contains no deployment, database, credential, or external-mutation step.

## Clone verification

After cloning a future durable remote, verify provenance before development:

```bash
git log --oneline --decorate -5
git show-ref --tags baseline-sites-v14-eng-001
git status --short --branch
```

The tag must resolve to the ENG-001 baseline commit, and the production source commit must remain its parent in the preserved history.
