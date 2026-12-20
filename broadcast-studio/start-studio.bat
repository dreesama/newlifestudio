@echo off
title New Life Broadcast Studio (Server)
cd /d "%~dp0"
echo ============================================================
echo   NEW LIFE BROADCAST STUDIO — STARTING PRODUCTION SERVER
echo ============================================================
if not exist "dist\index.html" (
  echo Building frontend and backend first...
  call npm.cmd run build
)
node dist-server\server\index.js
pause
