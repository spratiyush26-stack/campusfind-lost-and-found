@echo off
title CampusTrace - College Lost & Found Portal
cd /d "%~dp0"
echo Starting CampusTrace on http://localhost:3000/
start "" http://localhost:3000/
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-server.ps1" -Port 3000
pause
