@echo off
title Napertskala Cloudflare Tunnel
cd /d "%~dp0."
echo Folder: %CD%
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Manage.ps1" TunnelWorker
echo Process stopped.
