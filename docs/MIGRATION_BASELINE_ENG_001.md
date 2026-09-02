# Project GM — ENG-001 Migration Baseline

## Approved production baseline

- ChatGPT Sites production version: **14**
- Production source commit: `f1af0a1df9b1a3311e9a565d88c8e5d1420a65ca`
- Production URL: https://project-gm-police-tero.meepoohwanakorn.chatgpt.site
- Deployment archive hash: `sha256:0f0aed642add4c885df2efaf704a6fbc27dcf2954926195c488d1520c48c0551`
- Deployment archive size: 2,723,840 bytes
- Deployment archive file count: 30
- Migration date: 2 September 2026

## Source recovery

The original editable repository was cloned from the Sites-managed source repository using a short-lived repository credential. The credential was not persisted. The recovered `main` branch resolved exactly to the production v14 source commit above, so no reconstruction from minified production assets was performed.

The recovered repository contained its original Git history, application source, local assets, package manifest, lockfile, build configuration, tests, Sites configuration, and supporting scripts.

## Baseline policy

The production source commit is the immutable code provenance for approved Sites v14. The ENG-001 baseline commit adds documentation and repository rules only; it must not intentionally change product behavior or production.

Production version 14 was not modified, replaced, saved as a new Sites version, or redeployed during ENG-001.

## Local reproduction

- Node.js requirement: `>=22.13.0`
- Locked package manager input: `package-lock.json`
- Dependency installation: `npm ci`
- Windows-equivalent build: `node_modules/.bin/vinext.cmd build`
- Automated tests: `node --test tests/rendered-html.test.mjs tests/ui-components.test.mjs`

The repository-provided `npm run build` and `npm test` wrappers invoke Bash and GNU utilities and therefore are not directly portable to native Windows. The equivalent Vinext build and Node test commands complete successfully without source changes.

