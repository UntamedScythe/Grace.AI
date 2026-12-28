@echo off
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
ollama show qwen3:8b >nul 2>&1
if errorlevel 1 ollama pull qwen3:8b
ollama show qwen3:8b >nul 2>&1
if errorlevel 1 goto failed
echo Ready. Open Start MyAgent.cmd.
pause
exit /b 0
:failed
echo Setup incomplete. Check internet access, Windows App Installer and disk space, then retry.
pause
exit /b 1
