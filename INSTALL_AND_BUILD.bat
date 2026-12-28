@echo off
title Build Suno Studio - XENEON EDGE
cd /d "%~dp0"
echo ============================================
echo   SUNO STUDIO - XENEON EDGE EDITION
echo ============================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found.
  echo Install Node.js LTS from https://nodejs.org/ then run this file again.
  echo.
  pause
  exit /b 1
)
echo Node version:
node --version
echo.
echo Installing app dependencies...
call npm install
if errorlevel 1 (
  echo.
  echo Dependency installation failed. Check your internet connection and try again.
  pause
  exit /b 1
)
echo.
echo Creating Windows installer...
call npm run dist
if errorlevel 1 (
  echo.
  echo Build failed. Review the error above.
  pause
  exit /b 1
)
echo.
echo SUCCESS. Your installer is in the release folder.
pause
