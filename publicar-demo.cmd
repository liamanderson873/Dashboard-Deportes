@echo off
setlocal
cd /d "%~dp001-dashboard-deportes"
echo Publicar la temporada 2026 de futbol y NBA en Vercel desde PostgreSQL local.
echo Incluye la web local y los datos deportivos. No descarga datos ni utiliza Neon.
choice /c SN /m "Publicar en marcador-xi.vercel.app"
if errorlevel 2 exit /b 0
set "PYTHONUTF8=1"
.venv\Scripts\python.exe scripts\publish_snapshot.py
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" echo Revisa el error anterior. No des por publicada la nueva version.
if "%RESULT%"=="0" echo Publicado en https://marcador-xi.vercel.app
pause
exit /b %RESULT%
