@echo off
setlocal
cd /d "%~dp0app"
set "PATH=%LOCALAPPDATA%\Programs\Ollama;%ProgramFiles%\nodejs;%PATH%"
node -e "process.exit(require('node:sqlite').DatabaseSync?0:1)" >nul 2>&1
if errorlevel 1 (
 echo Run Install Grace.cmd first.
 pause
 exit /b 1
)
echo Grace Finance - optional local downloads
echo Pick a Qwen3 model. See About Grace for your PC recommendation.
echo [1] 1.7B light   [2] 4B compact   [3] 8B balanced   [4] 14B larger
echo [5] Skip AI setup
echo Choosing 1-4 installs Ollama if missing and downloads the selected model.
choice /c 12345 /n /m "Choose 1-5: "
if errorlevel 5 goto voice
if errorlevel 4 (call "Setup AI.cmd" 14b) else if errorlevel 3 (call "Setup AI.cmd" 8b) else if errorlevel 2 (call "Setup AI.cmd" 4b) else (call "Setup AI.cmd" 1.7b)
:voice
choice /c YN /m "Download optional local English speech packages and models (over 500 MB)"
if errorlevel 2 goto done
node setup-voice.mjs
if errorlevel 1 echo Voice setup failed. Check your connection and run Configure Grace again.
:done
echo Open Grace and select your installed model in About Grace.
pause
