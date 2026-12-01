@echo off
set "CI=true"
set "WRANGLER_SEND_METRICS=false"
title Napertskala Website
cd /d "%~dp0"
echo Folder: %CD%
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Manage.ps1" SiteWorker
echo Process stopped.
