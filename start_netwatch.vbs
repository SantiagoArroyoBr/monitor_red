Set shell = CreateObject("WScript.Shell")
baseDir = "C:\Users\santi\monitor_red"
frontDir = baseDir & "\frontend"

' Backend FastAPI en segundo plano (0 = ventana oculta)
shell.Run "cmd /c cd /d """ & baseDir & """ && call venv\Scripts\activate.bat && uvicorn api:app --host 127.0.0.1 --port 8000", 0, False

' Frontend Vite en segundo plano
shell.Run "cmd /c cd /d """ & frontDir & """ && npm run dev -- --host 127.0.0.1 --port 5173", 0, False

WScript.Sleep 3000
shell.Run "http://127.0.0.1:5173", 1, False
