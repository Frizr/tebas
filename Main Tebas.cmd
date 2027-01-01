@echo off
title Tebas
cd /d "%~dp0"
if not exist "node_modules\three\build\three.module.js" echo Installing game files, about a minute... && call npm install --no-audit --no-fund
node hp\server.mjs --buka
if errorlevel 1 pause
