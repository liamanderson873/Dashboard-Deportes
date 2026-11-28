@echo off
rem Doble clic: descarga datos nuevos de la NBA (SportsDataverse) y reentrena sus modelos.
rem No usa claves ni gasta cuota de API, pero el entrenamiento tarda varios minutos. No abre la web.
echo Esto descargara datos nuevos de la NBA y volvera a entrenar los modelos.
echo No gasta cuota de API, pero tarda varios minutos.
echo Al terminar correctamente, tambien publicara los datos en la demo de Neon.
choice /c SN /m "Continuar"
if errorlevel 2 (
  echo Cancelado. No se ha descargado nada.
  pause
  exit /b 0
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp001-dashboard-deportes\scripts\marcador.ps1" -ActualizarDatos -SinFutbol -SinWeb %*
set "MARCADOR_EXIT=%ERRORLEVEL%"
if not "%MARCADOR_EXIT%"=="0" echo La actualizacion o la sincronizacion ha fallado. Revisa el mensaje anterior.
echo.
pause
exit /b %MARCADOR_EXIT%
