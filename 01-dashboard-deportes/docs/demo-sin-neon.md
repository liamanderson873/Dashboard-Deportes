# Publicación de Marcador sin Neon

La demo sirve la temporada 2026–27 desde una copia privada de lectura en Vercel. El histórico completo sigue en PostgreSQL local. Los dos deportes conservan sus propias fechas de actualización.

1. Con Docker en marcha, ejecuta el actualizador local del deporte elegido. Si solo necesitas marcadores, usa `actualizar-resultados.cmd`. Revisa los avisos antes de publicar.
2. En la raíz del proyecto, abre `publicar-demo.cmd`. Confirma la publicación de la web local y los datos de ambos deportes. Requiere la cuenta de Vercel vinculada a Marcador, el entorno Python y las dependencias de la web.
3. Comprueba [la demo](https://marcador-xi.vercel.app) y [su estado](https://marcador-xi.vercel.app/api/health).

El exportador lee las tablas deportivas de `scripts/sync_demo.py` en una única transacción de lectura. Conserva los catálogos comunes y filtra la temporada. `web/scripts/pack-demo.mjs` crea una base PGlite comprimida fuera de `public`. No subas `web/demo-data` a GitHub.

La ficha de equipo compara la temporada con las dos anteriores. Ese resumen de puntos sale de los CSV descargados con `node scripts/pack-history.mjs`, desde `web`, y se guarda en `demo-data/season-history.json`, que tampoco va a Git. Si falta, la gráfica muestra solo la temporada actual.

El publicador prepara una carpeta temporal con la web, la vinculación a Vercel y la copia. Despliega con `MARCADOR_SNAPSHOT=1` sin asignar el dominio, comprueba el estado, LaLiga y la NBA, y solo después promociona la versión. Los errores previos a la promoción dejan la versión anterior en servicio. Al terminar abre las siete páginas principales (`open_main_pages`), para que la CDN ya las tenga guardadas cuando entre alguien. Si una no abre, lo escribe en pantalla y la publicación sigue siendo válida.

Cada instancia carga la copia al recibir la primera consulta. Reutiliza consultas durante cinco minutos con un máximo de 256 entradas y un presupuesto aproximado de 16 MiB de resultados serializados. Una versión nueva empieza con su propia caché. Los arranques en frío, la transferencia web y la ejecución siguen consumiendo recursos de Vercel.

## Consumo en el plan gratuito

- La CDN de Vercel guarda durante una hora cada página que alguien ha abierto, y después la renueva sin hacer esperar a la visita (`demoCache` en `web/next.config.ts`). Al publicar se empieza de cero. La salud, el buscador y el simulador de la NBA no se guardan.
- Los enlaces usan `web/src/components/Link.tsx`, que pide la página siguiente cuando el puntero llega al enlace. `next/link` la pedía por cada enlace visible.
- `copy_photo`, en `scripts/publish_snapshot.py`, sube las fotos de clubes con 2.560 píxeles como máximo. Las originales no cambian.

## Actualizaciones independientes

- `actualizar-futbol.cmd` permite importar y entrenar, importar solo datos, repetir la simulación con las tasas guardadas o entrenar con los datos locales. Si solo importas, el modelo conserva la fecha de su informe anterior. Recalcular la simulación exige pronósticos para el calendario restante.
- `actualizar-resultados.cmd` solo refresca resultados y calendario de las seis ligas.
- `actualizar-nba.cmd` comprueba las siete fuentes. Si sus huellas coinciden y ya existen los cuatro informes se evita la reimportación y el entrenamiento. Para forzar un nuevo ajuste usa `actualizar-nba.cmd -Modo Entrenar`. Las descargas de la temporada en curso se reutilizan 24 horas. Las temporadas anteriores se conservan tras verificar su integridad. El modelo de partidos usa diez temporadas y el de tiros tres.
- En la web, **Explorar → Estado de los datos** muestra la cobertura y las fechas por competición.

## Publicación y recuperación

La configuración de `web/vercel.json` desactiva los despliegues automáticos por Git. En producción, el build exige la copia privada y el modo de lectura. El script valida las seis competiciones, los modelos y las predicciones de tiro NBA antes de empaquetar. También comprueba la página de estado antes de promocionar el despliegue. GitHub conserva el código y ejecuta la integración continua.

Si falla la publicación, conserva la versión activa y revisa el paso que falló. Para regenerar la copia sin publicar, ejecuta `.venv\Scripts\python.exe scripts\export_demo.py` desde `01-dashboard-deportes`. Un servidor ya iniciado debe reiniciarse para cargar la nueva copia.

La opción `-PublicarNeon` solo sincroniza una base externa. Cambiar el origen de producción requeriría modificar deliberadamente la protección del build.
