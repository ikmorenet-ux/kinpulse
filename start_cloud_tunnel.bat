@echo off
cd /d "%~dp0"
title KinPulse - Cloud Tunnel Launcher
set ELECTRON_RUN_AS_NODE=1

echo ====================================================
echo   Starting KinPulse Cloud Tunnel
echo ====================================================

:: Start local server in background
start "" "C:\Users\USER\AppData\Local\Programs\antigravity\Antigravity.exe" server.js
ping 127.0.0.1 -n 2 >nul

:: Start Cloudflare tunnel
echo Starting Cloudflare Tunnel...
cloudflared.exe tunnel --url http://127.0.0.1:3456
pause
