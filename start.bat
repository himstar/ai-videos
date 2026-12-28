@echo off
rem Double-click to start Reel Maker on Windows.
cd /d "%~dp0"
where python >nul 2>nul || (echo Missing Python. Run: winget install Python.Python.3.13 & pause & exit /b 1)
where node >nul 2>nul || (echo Missing Node.js. Run: winget install OpenJS.NodeJS.LTS & pause & exit /b 1)
where ffmpeg >nul 2>nul || (echo Missing ffmpeg. Run: winget install Gyan.FFmpeg & pause & exit /b 1)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=19)?0:1)"
if errorlevel 1 (echo Node.js 22.19 or newer is needed. Run: winget upgrade OpenJS.NodeJS.LTS & pause & exit /b 1)
if exist hf\node_modules\hyperframes\package.json goto renderer_ready
pushd hf
call npm ci --ignore-scripts --no-audit --no-fund
set "NPM_RESULT=%errorlevel%"
popd
if not "%NPM_RESULT%"=="0" (echo Could not install the video renderer. & pause & exit /b 1)
:renderer_ready
if not exist .env copy .env.example .env >nul
if not exist .venv\Scripts\python.exe python -m venv .venv
.venv\Scripts\python -c "import anthropic" >nul 2>nul || .venv\Scripts\python -m pip install -q -r requirements.txt
if errorlevel 1 (echo Could not install the requirements. & pause & exit /b 1)
start "" http://127.0.0.1:8765
.venv\Scripts\python app.py
pause
