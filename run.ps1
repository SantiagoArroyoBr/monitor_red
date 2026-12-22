$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Test-Path "venv\Scripts\python.exe")) {
    python -m venv venv
    .\venv\Scripts\pip.exe install fastapi uvicorn
}

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot'; .\venv\Scripts\uvicorn.exe api:app --reload --host 127.0.0.1 --port 8000"

Set-Location "$PSScriptRoot\frontend"
if (-not (Test-Path "node_modules")) {
    npm install
}
npm run dev
