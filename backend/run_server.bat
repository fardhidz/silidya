@echo off
title Si Lidya Backend Server
echo ==============================================
echo     Menjalankan Backend Si Lidya (FastAPI)
echo ==============================================
echo.
cd /d %~dp0
call .\.venv\Scripts\activate.bat
echo Server akan aktif pada:
echo   - Local : http://127.0.0.1:8000
echo   - HP / LAN: http://192.168.0.189:8000
echo.
echo Tekan CTRL+C untuk menghentikan server.
echo ==============================================
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
pause
