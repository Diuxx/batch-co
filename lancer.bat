@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Installe Node.js 22 ou plus recent.
 pause
 exit /b 1
)
node serve.js --open
pause
