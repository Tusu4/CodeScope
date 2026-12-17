@echo off
REM Starts the CodeScope backend and frontend in two windows.
REM Put this file in the CodeScope folder (next to "backend" and "frontend").
set ROOT=%~dp0
start "CodeScope backend" cmd /k "cd /d %ROOT%backend && .\venv\Scripts\uvicorn.exe app.main:app --reload"
start "CodeScope frontend" cmd /k "cd /d %ROOT%frontend && npm run dev"
echo.
echo Backend : http://127.0.0.1:8000/docs
echo Frontend: http://localhost:5173
echo Close the two new windows (or press Ctrl+C in them) to stop.
