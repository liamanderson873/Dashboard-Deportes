@echo off
rem Actualiza calendario y resultados de futbol en local.
rem Conserva los modelos entrenados, sus informes y los pronosticos originales.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp001-dashboard-deportes\scripts\marcador.ps1" -SoloResultados -SinWeb %*
set "MARCADOR_EXIT=%ERRORLEVEL%"
if not "%MARCADOR_EXIT%"=="0" echo La actualizacion o la sincronizacion ha fallado. Revisa el mensaje anterior.
echo.
pause
exit /b %MARCADOR_EXIT%
