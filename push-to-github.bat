@echo off
rem v2: Saves all current Project GM work to a NEW GitHub branch so Claude can work on it.
rem Writes everything it does to push-log.txt so Claude can read the result.
rem Never deletes or resets your files. .env files and tmp/ are never included.
setlocal
cd /d "%~dp0"
set BRANCH=claude-workspace-20261014
set LOG=%~dp0push-log.txt
title Push Project GM to GitHub (%BRANCH%)
echo Push run %DATE% %TIME% > "%LOG%"

where git >nul 2>&1 || (echo Git not found on PATH.>>"%LOG%" & echo Git is not installed. & pause & exit /b 1)

for /f %%b in ('git rev-parse --abbrev-ref HEAD') do set CURRENT=%%b
echo Current branch: %CURRENT%>>"%LOG%"
if /I not "%CURRENT%"=="%BRANCH%" (
  git switch -c %BRANCH% >>"%LOG%" 2>&1 || (echo Could not create branch.>>"%LOG%" & echo Failed - see push-log.txt & pause & exit /b 1)
)

echo Staging files, please wait...
git add -A -- . ":(exclude)tmp" ":(exclude)*.log" ":(exclude).openai" >>"%LOG%" 2>&1
echo Staged file count:>>"%LOG%"
git diff --cached --name-only | find /c /v "" >>"%LOG%"

echo Checking for secrets...
git diff --cached --name-only | findstr /I /R "\.env$ \.env\. /\.env" > "%TEMP%\gm-env-hits.txt"
git grep --cached -l -I -E "eyJhbGciOi[A-Za-z0-9_-]{30,}|sb_secret_[A-Za-z0-9]{10,}|postgres(ql)?://[^:[:space:]]+:[^@$[:space:]][^@[:space:]]*@|-----BEGIN [A-Z ]*PRIVATE KEY" > "%TEMP%\gm-secret-hits.txt" 2>nul
set STOP=0
for %%A in ("%TEMP%\gm-env-hits.txt") do if %%~zA GTR 0 set STOP=1
for %%A in ("%TEMP%\gm-secret-hits.txt") do if %%~zA GTR 0 set STOP=1
if "%STOP%"=="1" (
  echo SECRET-CHECK STOP. Env-like file names:>>"%LOG%"
  type "%TEMP%\gm-env-hits.txt">>"%LOG%"
  echo Files with key-like text:>>"%LOG%"
  type "%TEMP%\gm-secret-hits.txt">>"%LOG%"
  git reset -q
  echo Stopped by the safety check. Nothing was committed. Claude will read push-log.txt.
  pause & exit /b 1
)

git diff --cached --quiet && (echo Nothing new to commit.>>"%LOG%") || (
  git commit -q -m "Snapshot of local work for Claude handoff (14 Oct 2026)" >>"%LOG%" 2>&1 || (echo Commit failed.>>"%LOG%" & echo Commit failed - Claude will read push-log.txt & pause & exit /b 1)
  echo Committed.>>"%LOG%"
)

echo Pushing to GitHub...
git push -u github %BRANCH% >>"%LOG%" 2>&1 || (echo Push failed.>>"%LOG%" & echo Push failed - Claude will read push-log.txt & pause & exit /b 1)
echo PUSH OK>>"%LOG%"
echo Done. You can close this window.
pause
