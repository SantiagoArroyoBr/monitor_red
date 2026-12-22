@echo off
setlocal
cd /d "C:\Users\santi\monitor_red"

if not exist "venv\Scripts\python.exe" (
  python -m venv venv
  call "venv\Scripts\pip.exe" install fastapi uvicorn
)

start "NETWATCH_API" /min cmd /k "cd /d C:\Users\santi\monitor_red && call venv\Scripts\activate.bat && uvicorn api:app --host 127.0.0.1 --port 8000"

cd /d "C:\Users\santi\monitor_red\frontend"
if not exist "node_modules" (
  call npm install
)

start "NETWATCH_UI" /min cmd /k "cd /d C:\Users\santi\monitor_red\frontend && npm run dev -- --host 127.0.0.1 --port 5173"

timeout /t 3 /nobreak >nul
start "" "http://127.0.0.1:5173"
