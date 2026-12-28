@echo off
setlocal
set "MODEL=qwen3:8b"
for %%M in (1.7b 4b 8b 14b) do if /i "%~1"=="%%M" set "MODEL=qwen3:%%M"
cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Programs\Ollama;%ProgramFiles%\nodejs;%PATH%"
node -e "process.exit(require('node:sqlite').DatabaseSync?0:1)" >nul 2>&1
if errorlevel 1 (
 winget install --id OpenJS.NodeJS.LTS -e --source winget
 if errorlevel 1 goto failed
)
set OLLAMA_NO_CLOUD=1
where ollama >nul 2>&1
if errorlevel 1 (
 winget install --id Ollama.Ollama -e --source winget
 if errorlevel 1 goto failed
)
powershell -NoProfile -Command "try {Invoke-RestMethod http://127.0.0.1:11434/api/tags -TimeoutSec 2 -ErrorAction Stop | Out-Null} catch {Start-Process ollama -ArgumentList serve -WindowStyle Hidden; Start-Sleep 5}"
ollama show %MODEL% >nul 2>&1
if errorlevel 1 ollama pull %MODEL%
ollama show %MODEL% >nul 2>&1
if errorlevel 1 goto failed
echo Ready. Select %MODEL% in Grace.
pause
exit /b 0
:failed
echo Setup incomplete. Check internet access, Windows App Installer and disk space, then retry.
pause
exit /b 1
