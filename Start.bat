@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Manage.ps1" Start
set "NAPERTSKALA_EXIT=%errorlevel%"
if not "%NAPERTSKALA_EXIT%"=="0" pause
exit /b %NAPERTSKALA_EXIT%
