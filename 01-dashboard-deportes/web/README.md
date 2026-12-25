# Marcador · web de análisis de fútbol y NBA

Aplicación Next.js que consulta PostgreSQL para explorar fútbol y NBA en español,
con estadísticas individuales, comparación visual y modelos predictivos evaluados.

Para entender cómo se conectan páginas, componentes, consultas y modelos, consulta [Marcador por dentro](../../docs/guia-explicada.md). El [índice de documentación](../../docs/README.md) reúne las guías del repositorio.

Incluye `/acerca` con el contexto del proyecto y `/api/health` para comprobar disponibilidad. Los estados de error no muestran detalles privados de conexión. **[Demo pública](https://marcador-xi.vercel.app)** en Vercel, con una copia PGlite de solo lectura. Para actualizarla, consulta [la guía de publicación](../docs/demo-sin-neon.md).

## Calidad y capturas

- `npm run lint`: ESLint.
- `npm run typecheck`: TypeScript sin emitir código.
- `npm test`: tests con Vitest.
- `npm run screenshots [url]`: regenera las capturas y los fotogramas de `../docs/img/` (por defecto contra `http://localhost:3000`). Requiere Microsoft Edge instalado y el servidor arrancado con datos. Después, `../.venv/Scripts/python ../scripts/make_demo_gif.py` (desde `web/`) construye `demo.gif`.

## Rutas

- `/`: portada en 3D con el recorrido por la temporada y los enlaces a cada competición.
- `/{liga}/{año}`, por ejemplo `/pl/2026`: clasificación. Ligas: `pd`, `sd` (Segunda División), `pl`, `sa`, `bl1`, `fl1`.
- `/{liga}/{año}/resultados/{jornada}`: resultados por jornada (sin jornada, abre la última jugada).
- `/{liga}/{año}/estadisticas`: explorador de estadísticas de jugadores y equipos, con métricas y medidas según cobertura. `/goleadores` conserva el acceso de compatibilidad a esta sección.
- `/{liga}/{año}/modelos`: laboratorio de fútbol con predicciones, simulación de liga, explicación, comparación xG e historial de pronósticos.
- `/{liga}/{año}/equipo/{id}`: ficha del equipo (datos del club, resumen, evolución de puntos por
  temporada, estadísticas por partido, plantilla de esa temporada y partidos).
- `/{liga}/{año}/comparar?a={id}&b={id}`: comparador de dos equipos y enfrentamientos directos.
- `/{liga}/{año}/jugadores`: explorador y comparación individual. El listado y el álbum se filtran por equipo, país, posición, edad y minutos. `?tab=comparar` abre el comparador, con los dos máximos goleadores de la liga si no se indica a nadie, y conserva sus filtros en la URL; `la` y `lb` indican la liga de cada jugador cuando no es la de la página.
- `/api/jugadores/{liga}/{año}`: jugadores de una liga con sus estadísticas. El comparador la pide al elegir a alguien de otra liga.
- `/{liga}/{año}/jugador/{id}`: ficha de jugador del proveedor Bzzoiro, con mapa de tiros y gráfico de pases intentados/completados y precisión. Filtros de últimos 5/10 partidos, temporada y encuentro.
- `/{liga}/{año}/partidos`: calendario, próximos encuentros primero y resultados recientes.
- `/{liga}/{año}/partido/{id}`: detalle de partido con comparación de equipos (partido completo o cada mitad), eventos, alineaciones y mapa de tiros por equipo/jugador. Acceso desde resultados, calendario y fichas de equipos.
- `/{liga}/{año}/seguimiento`: equipos y jugadores favoritos, con sus próximos encuentros.
- `/{liga}/{año}/mi-once`: campo visual 4-3-3, selección por nombre y guardado local.
- Los antiguos enlaces `/jugadores?tab=partidos|favoritos|once` redirigen a las nuevas secciones.
- Si la base de datos no responde se muestra un estado de error recuperable.

## Notas

- Los tests de base de datos usan `sports_test` (nunca la base `sports`) y se niegan a
  ejecutarse contra otra.
- Usa `127.0.0.1` y no `localhost` en `DATABASE_URL` (en Windows `localhost` puede resolver a IPv6).

## NBA

El selector Fútbol/NBA conserva dos espacios distintos. `/nba` redirige a la última temporada NBA importada. `/nba/{año}` ofrece clasificación; sus secciones son `/partidos`, `/jugadores`, `/modelos`, `/seguimiento` y `/quinteto`. Las fichas se encuentran en `/equipo/{id}`, `/jugador/{id}` y `/partido/{id}`. El año indica inicio de temporada: 2026 es 2026-27.

La web consulta las tablas `nba_*` sin llamar al proveedor ni entrenar modelos durante una petición. Si faltan datos o modelos se muestran estados vacíos explicativos. La comparación por nombre acepta teclado y sus filtros se reflejan en la URL. El estado personal NBA tiene su propia clave de navegador y admite cinco posiciones sin duplicados.

El panel de modelos publica evaluación temporal, calibración y supuestos. Las simulaciones actuales son condicionales al calendario parcial; los mapas de tiro no incluyen tracking del defensor ni reloj de posesión. Consulta la [metodología NBA](../../docs/nba/metodologia.md).

## Identidades visuales y logos

La web se abre en modo oscuro; el botón de la barra superior pasa al claro y la elección se guarda en el navegador. Fútbol combina verde profundo y superficies claras; NBA utiliza azul noche, cobre y fondos cálidos. Los tokens semánticos cambian con el deporte renderizado, sin esperar a JavaScript. Las cabeceras muestran trazados decorativos de campo o cancha y las dos paletas tienen comprobaciones de contraste.

`TeamCrest` sirve los escudos de fútbol almacenados en `public/logos/`; `NbaTeamLogo` utiliza los 30 logos NBA locales. `team-logos.json` conserva procedencia y SHA-256. Los recursos mantienen proporciones, colores y espacio reservado; un fallo de carga presenta la abreviatura. Consulta los [criterios visuales](../../docs/diseno/sistema-visual.md).

## Laboratorio NBA

El destino Simulador (`/nba/{año}/modelos`) incorpora cuadros de playoffs y NBA Cup, condiciones de resultados y un historial prospectivo. Las rutas `/api/nba/{año}/simulate` y `/api/nba/{año}/history` consultan PostgreSQL; la primera calcula escenarios acotados de 2.000 recorridos y la segunda solo lee predicciones anteriores al encuentro. No se escriben escenarios en el historial.

Las fichas muestran tendencias de cinco/diez partidos, zonas de tiro y contribuciones exactas de la regresión logística. Consulta el [contrato y los límites del laboratorio](../../docs/nba/laboratorio.md).

## Comparaciones visuales de jugadores

La pestaña Mapa de jugadores de `/nba/{año}/jugadores?tab=chart` ofrece un gráfico de puntos con dos métricas elegibles, muestra filtrable, hasta seis condiciones, selección por nombre/teclado y tabla alternativa. Sus parámetros quedan en la URL. SVG se ajusta al ancho real para conservar etiquetas legibles en móvil; no requiere nuevas dependencias. La dificultad del tiro utiliza una escala visual inversa a P(acierto), con leyenda explícita. Las tendencias conservan cero, unidades, fechas y huecos para registros desconocidos.

Los mapas de fútbol conservan las coordenadas originales y excluyen las tandas. La cobertura puede ser parcial; un mapa vacío no implica cero tiros. xG y datos ausentes se distinguen de cero. Los pases se muestran como contadores y precisión, sin trayectorias espaciales: la fuente no aporta sus coordenadas.

## Exploración visual

La navegación se adapta a escritorio y móvil, con fichas compactas y superficies claras/oscuras por función. Los gráficos ofrecen selección táctil y de teclado, enlaces a partidos y comparadores, densidad de tiros y detalle persistente. El simulador compara las probabilidades del resultado calculado con el escenario inicial en puntos porcentuales, conservando las tablas exactas. La frecuencia espacial no representa calidad ni acierto, y los datos ausentes siguen diferenciados de cero.
