@echo off
title Buka Port 8000 Firewall - Si Lidya
echo Memeriksa hak Administrator...
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Membuka jendela konfirmasi izin Administrator (UAC)...
    powershell -Command "Start-Process cmd -ArgumentList '/c netsh advfirewall firewall add rule name=\"Si Lidya Backend\" dir=in action=allow protocol=TCP localport=8000 && echo. && echo Port 8000 BERHASIL DIBUKA! && timeout /t 5' -Verb RunAs"
    exit /b
)

netsh advfirewall firewall add rule name="Si Lidya Backend" dir=in action=allow protocol=TCP localport=8000
echo.
echo ==============================================
echo  Port 8000 BERHASIL DIBUKA di Firewall!
echo ==============================================
pause
