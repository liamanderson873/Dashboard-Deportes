@echo off
rem Doble clic: descarga datos nuevos de futbol (football-data.org y Bzzoiro).
rem Gasta cuota de las API de futbol, por eso pide confirmacion. No abre la web.
setlocal
set "MODO_FUTBOL="
if not "%~1"=="" goto descarga
echo 1. Actualizar datos y entrenar modelos
echo 2. Actualizar solo datos
echo 3. Recalcular la simulacion con las predicciones guardadas
echo 4. Entrenar modelos con datos locales
echo 5. Cancelar
choice /c 12345 /m "Elige una opcion"
if errorlevel 5 exit /b 0
if errorlevel 4 (
  set "MODO_FUTBOL=-Modo Entrenar"
  goto ejecutar
)
if errorlevel 3 (
  set "MODO_FUTBOL=-Modo Simular"
  goto ejecutar
)
if errorlevel 2 set "MODO_FUTBOL=-Modo Datos"
:descarga
echo Esto descargara datos nuevos de futbol y gastara llamadas de las API
echo de football-data.org y Bzzoiro.
echo Actualizacion local. La demo se publica por separado.
choice /c SN /m "Continuar"
if errorlevel 2 (
  echo Cancelado. No se ha llamado a ninguna API.
  pause
  exit /b 0
)
:ejecutar
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp001-dashboard-deportes\scripts\marcador.ps1" -ActualizarDatos -SinNba -SinWeb %MODO_FUTBOL% %*
set "MARCADOR_EXIT=%ERRORLEVEL%"
if not "%MARCADOR_EXIT%"=="0" echo La actualizacion o la sincronizacion ha fallado. Revisa el mensaje anterior.
echo.
pause
exit /b %MARCADOR_EXIT%
