@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================
echo   ScamSaarthi - Setup and Launcher
echo ============================================
echo.

:: 1. Ensure .env files exist
if not exist "backend\.env" (
    echo [1/5] Creating backend\.env from backend\.env.example...
    copy /Y "backend\.env.example" "backend\.env" >nul
)
if not exist "frontend\.env" (
    echo [1/5] Creating frontend\.env from frontend\.env.example...
    copy /Y "frontend\.env.example" "frontend\.env" >nul
)

:: 2. Find working Python (avoid Windows Store stub) and verify venv
set "PY_CMD="
python -c "import sys; assert sys.version_info >= (3, 10)" >nul 2>nul
if not errorlevel 1 (
    set "PY_CMD=python"
) else (
    py -3 -c "import sys; assert sys.version_info >= (3, 10)" >nul 2>nul
    if not errorlevel 1 (
        set "PY_CMD=py -3"
    )
)

if "!PY_CMD!"=="" (
    echo [ERROR] Python 3.10+ is required and was not found.
    echo Download Python from https://www.python.org/downloads/
    echo IMPORTANT: Check "Add python.exe to PATH" during installation.
    pause
    exit /b 1
)

set "REBUILD_VENV=0"
if not exist "backend\.venv\Scripts\python.exe" (
    set "REBUILD_VENV=1"
) else (
    "backend\.venv\Scripts\python.exe" -c "import sys" >nul 2>nul
    if errorlevel 1 (
        echo [2/5] Existing Python virtual environment is from another location. Rebuilding...
        rmdir /s /q "backend\.venv" 2>nul
        set "REBUILD_VENV=1"
    )
)

if "!REBUILD_VENV!"=="1" (
    echo [2/5] Creating Python virtual environment...
    !PY_CMD! -m venv "backend\.venv"
    if errorlevel 1 (
        echo [ERROR] Failed to create backend\.venv.
        pause
        exit /b 1
    )
)

:: 3. Install backend dependencies if needed
"backend\.venv\Scripts\python.exe" -c "import fastapi, uvicorn, pydantic, httpx, cv2, PIL, reportlab" >nul 2>nul
if errorlevel 1 (
    echo [3/5] Installing backend Python dependencies...
    "backend\.venv\Scripts\python.exe" -m pip install -r "backend\requirements.txt"
    if errorlevel 1 (
        echo [ERROR] Failed to install backend dependencies. Check your internet connection.
        pause
        exit /b 1
    )
) else (
    echo [3/5] Backend dependencies already installed.
)

:: 4. Check Node.js / npm
where node >nul 2>nul
if errorlevel 1 (
    if exist "C:\Program Files\nodejs\node.exe" (
        set "PATH=C:\Program Files\nodejs;%PATH%"
    )
)

where node >nul 2>nul
if errorlevel 1 (
    echo [4/5] Node.js not found. Attempting to install Node.js LTS via winget...
    where winget >nul 2>nul
    if errorlevel 1 (
        echo [ERROR] Node.js is required. Please install Node.js 20+ from https://nodejs.org/
        pause
        exit /b 1
    )
    winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
    if exist "C:\Program Files\nodejs\node.exe" (
        set "PATH=C:\Program Files\nodejs;%PATH%"
    )
    where node >nul 2>nul
    if errorlevel 1 (
        echo [INFO] Node.js was installed, or needs a fresh terminal. Please close this window and double-click start-scamsaarthi.bat again.
        pause
        exit /b 1
    )
)

if not exist "frontend\node_modules" (
    echo [4/5] Installing frontend npm dependencies...
    pushd "frontend"
    call npm install
    set "NPM_ERR=%errorlevel%"
    popd
    if not "!NPM_ERR!"=="0" (
        echo [ERROR] npm install failed. Check your internet connection.
        pause
        exit /b 1
    )
) else (
    echo [4/5] Frontend dependencies already installed.
)

:: 5. Start backend and frontend (accessible on localhost and local Wi-Fi)
echo [5/5] Starting Backend and Frontend...
start "ScamSaarthi Backend" /D "%~dp0backend" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
start "ScamSaarthi Frontend" /D "%~dp0frontend" cmd /k "npm run dev -- --host 0.0.0.0 --port 5173"

echo Waiting for servers to start...
timeout /t 4 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo ============================================
echo   ScamSaarthi is running!
echo   This PC:       http://localhost:5173
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /C:"IPv4 Address"') do (
    for /f "tokens=* delims= " %%B in ("%%A") do echo   Same Wi-Fi:    http://%%B:5173
)
echo ============================================
echo Keep the two server windows open while using the app.
pause
