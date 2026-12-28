@echo off
cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Programs\Ollama;%ProgramFiles%\nodejs;%PATH%"
set OLLAMA_NO_CLOUD=1
node -e "process.exit(require('node:sqlite').DatabaseSync?0:1)" >nul 2>&1
if errorlevel 1 call "Setup AI.cmd"
where ollama >nul 2>&1
if not errorlevel 1 powershell -NoProfile -Command "try {Invoke-RestMethod http://127.0.0.1:11434/api/tags -TimeoutSec 2 -ErrorAction Stop | Out-Null} catch {Start-Process ollama -ArgumentList serve -WindowStyle Hidden}"
where git >nul 2>&1
if errorlevel 1 for /d %%G in ("%LOCALAPPDATA%\GitHubDesktop\app-*") do if exist "%%G\resources\app\git\cmd\git.exe" set "PATH=%%G\resources\app\git\cmd;%PATH%"
echo Grace stops when the last dashboard tab closes.
if /i "%~1"=="development" (node launch.mjs development) else (node launch.mjs)
if errorlevel 1 pause
