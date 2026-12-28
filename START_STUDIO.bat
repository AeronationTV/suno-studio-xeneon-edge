@echo off
setlocal
title Suno Studio - XENEON EDGE
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js LTS is required. Install it from https://nodejs.org/
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Repair your Node.js installation.
  pause
  exit /b 1
)
if exist "node_modules\electron\dist\electron.exe" if exist "node_modules\electron\path.txt" goto launch
echo Installing or repairing the Electron runtime...
if exist "node_modules\electron" rmdir /s /q "node_modules\electron"
set "ELECTRON_SKIP_BINARY_DOWNLOAD="
set "force_no_cache=true"
call npm install --ignore-scripts=false --foreground-scripts --no-audit --no-fund
if errorlevel 1 goto repairfailed
if not exist "node_modules\electron\dist\electron.exe" goto repairfailed
if not exist "node_modules\electron\path.txt" goto repairfailed
:launch
call npm start
if errorlevel 1 pause
exit /b
:repairfailed
echo.
echo Electron setup is incomplete. Check the npm error above. Internet access to npm and GitHub releases is required.
pause
exit /b 1
