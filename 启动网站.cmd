@echo off
cd /d "%~dp0"
node build.mjs
node local.mjs
pause
