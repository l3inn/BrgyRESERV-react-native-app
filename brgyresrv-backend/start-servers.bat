@echo off
echo Starting BrgyRESRV Backend Servers...
echo.

echo Starting Main API Server on port 3003...
start "Main API Server" cmd /k "node server.js"

timeout /t 3 /nobreak > nul

echo Starting Mobile API Server on port 3004...
start "Mobile API Server" cmd /k "node mobile-api.js"

echo.
echo Both servers are starting up...
echo Main API: http://localhost:3003
echo Mobile API: http://localhost:3004
echo.
echo Press any key to exit...
pause > nul
