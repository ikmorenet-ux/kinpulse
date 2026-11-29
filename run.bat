@echo off
cd /d "%~dp0"
title KinPulse - Sibling Birthday Radar
set ELECTRON_RUN_AS_NODE=1

echo ====================================================
echo   Starting KinPulse: Sibling Birthday Radar
echo   Opening: http://localhost:3456
echo ====================================================

start "" "C:\Users\USER\AppData\Local\Programs\antigravity\Antigravity.exe" server.js
ping 127.0.0.1 -n 2 >nul
start "" "http://localhost:3456"

echo KinPulse is actively running in your browser!
echo To stop the server, close this window or press Ctrl+C.
