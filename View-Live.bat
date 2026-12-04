@echo off
start "Napertskala Site Live" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0View-Live.ps1" -Log site
start "Napertskala Tunnel Live" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0View-Live.ps1" -Log tunnel