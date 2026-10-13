@echo off
rem Starts the Project GM local dev server at http://127.0.0.1:3000
rem Close this window to stop the server.
cd /d "%~dp0"
title Project GM dev server (127.0.0.1:3000)
netstat -ano | findstr /R /C:"127.0.0.1:3000 .*LISTENING" >nul
if %errorlevel%==0 (
  echo A server is already running on 127.0.0.1:3000 - nothing to start.
  pause
  exit /b 0
)
if not exist node_modules\.bin\next.cmd (
  echo node_modules is missing. Installing dependencies with npm ci...
  call npm ci || (echo npm ci failed. & pause & exit /b 1)
)
set PROJECT_GM_PUBLIC_DEMO=1
call .\node_modules\.bin\next.cmd dev --webpack --hostname 127.0.0.1 --port 3000
pause
