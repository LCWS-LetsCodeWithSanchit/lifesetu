@echo off
title LifeSetu Emergency Grid Server
echo ========================================================
echo   LIFESETU - Hyperlocal Emergency Response Grid
echo   Team LifeLine - 13th Protocol AI Hackathon 2026
echo ========================================================
echo.
echo [1/2] Starting LifeSetu Backend API Server on Port 8000...
cd /d "%~dp0backend"
start http://127.0.0.1:8000/
echo [2/2] Launching LifeSetu in your browser...
echo.
echo Server is running live at http://127.0.0.1:8000/
echo Press Ctrl+C in this window to stop the server.
echo ========================================================
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
pause
