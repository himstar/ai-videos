@echo off
rem Double-click to start Reel Maker on Windows.
cd /d "%~dp0"
where python >nul 2>nul || (echo Missing Python. Run: winget install Python.Python.3.13 & pause & exit /b 1)
where node >nul 2>nul || (echo Missing Node.js. Run: winget install OpenJS.NodeJS.LTS & pause & exit /b 1)
where ffmpeg >nul 2>nul || (echo Missing ffmpeg. Run: winget install Gyan.FFmpeg & pause & exit /b 1)
if not exist .env copy .env.example .env >nul
if not exist .venv\Scripts\python.exe python -m venv .venv
.venv\Scripts\python -c "import anthropic" >nul 2>nul || .venv\Scripts\python -m pip install -q -r requirements.txt
if errorlevel 1 (echo Could not install the requirements. & pause & exit /b 1)
start "" http://127.0.0.1:8765
.venv\Scripts\python app.py
pause
