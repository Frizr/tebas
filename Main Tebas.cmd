@echo off
title Tebas
cd /d "%~dp0"
node hp\server.mjs --buka
if errorlevel 1 pause
