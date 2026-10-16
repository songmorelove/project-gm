@echo off
rem Project GM - step 2 and 3 of update-data.bat (the launcher pulls the latest code first).
rem Downloads official Thai League data (read-only) and saves it to GitHub. Log: update-log.txt
setlocal
cd /d "%~dp0..\.."
set BRANCH=claude-workspace-20261014
set LOG=%CD%\update-log.txt
title Project GM - update Thai League data
echo Sync run %DATE% %TIME% >> "%LOG%"

where git >nul 2>&1 || (echo Git not found.>>"%LOG%" & echo Git is not installed. & pause & exit /b 1)
where node >nul 2>&1 || (echo Node not found.>>"%LOG%" & echo Node.js is not installed. & pause & exit /b 1)

echo Checking project packages...
call npm install --no-audit --no-fund >>"%LOG%" 2>&1 || (echo npm install failed.>>"%LOG%" & echo Package install failed - Claude will read update-log.txt & pause & exit /b 1)

echo [2/3] Downloading official data from thaileague.co.th
echo       (first run with all competitions and two seasons: 30-60 minutes; later runs: a few minutes)
set TL_LOG=%LOG%
node scripts\tl-sync\sync.mjs || (echo Sync failed.>>"%LOG%" & echo Download failed - Claude will read update-log.txt & pause & exit /b 1)
echo       Reading line-ups and match reports...
node scripts\tl-sync\build-public.mjs || (echo Build failed.>>"%LOG%" & echo Data check failed - Claude will read update-log.txt & pause & exit /b 1)
echo       Club crests...
node scripts\tl-sync\crests.mjs >>"%LOG%" 2>&1 || (echo Crests step failed - continuing without new crests.>>"%LOG%")

echo [3/3] Saving the new data to GitHub...
git add data/thaileague data/public public/assets/clubs/tl >>"%LOG%" 2>&1
git diff --cached --quiet && (echo No data changes.>>"%LOG%") || (
  git commit -q -m "Data: official Thai League sync %DATE% %TIME%" >>"%LOG%" 2>&1
  git push github %BRANCH% >>"%LOG%" 2>&1 || (echo Push failed.>>"%LOG%" & echo Saved locally but push failed - Claude will read update-log.txt & pause & exit /b 1)
)
echo UPDATE OK>>"%LOG%"
echo.
echo Done. Data is up to date. You can close this window.
pause
