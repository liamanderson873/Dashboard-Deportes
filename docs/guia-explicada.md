# Marcador por dentro

Guía revisada el 9 de diciembre de 2026 a partir del código local. Empieza por las secciones 1 a 3; usa el resto como consulta. No necesitas memorizar los nombres de los archivos.

## Cómo presentar Marcador en una entrevista

Empieza por lo que resuelve el proyecto. Después explica cómo está construido, según el detalle que te pidan. Estos párrafos son una propuesta de presentación: adáptalos a tu forma de hablar y a lo que puedas explicar con seguridad.

### Presentación del proyecto

«Marcador es una aplicación web para analizar fútbol y NBA. Permite consultar estadísticas de equipos y jugadores, comparar su rendimiento y explorar predicciones y simulaciones.

La aplicación está construida con Next.js y React, usando TypeScript. Next.js organiza las páginas y la lógica de servidor: consulta PostgreSQL y entrega los datos a la interfaz. Node.js ejecuta esa parte del servidor, mientras que las interacciones visuales se ejecutan en el navegador.

Por separado, utilizamos Python para recopilar y preparar los datos y entrenar modelos con scikit-learn. Tenemos modelos para estimar resultados, cantidades como goles o remates y probabilidades de acierto de tiros. Después utilizamos esas probabilidades para simular competiciones.

La demo está publicada en Vercel y utiliza PostgreSQL alojado en Neon. También incluye pruebas automáticas y evaluaciones de los modelos con datos separados del entrenamiento».

### Si te preguntan qué destacarías

«Destacaría haber conectado el proceso completo: obtener datos, prepararlos, entrenar modelos, evaluar sus resultados y presentarlos en una aplicación interactiva. También aprendí que publicar código y actualizar los datos son procesos diferentes».

### Si te preguntan por el uso de IA

«He utilizado asistentes de IA para desarrollar y revisar partes del proyecto. Mi participación ha incluido definir funcionalidades, tomar decisiones y revisar los resultados. Estoy profundizando en la arquitectura y los modelos para comprender y justificar cada parte».

### Cómo practicarlo

Lee en voz alta el primer párrafo de la presentación. Después añade la arquitectura o los modelos según lo que te pregunten. Si todavía no dominas un detalle, explica lo que sabes y señala qué estás aprendiendo.

## 1. Qué es cada herramienta

**Marcador tiene dos programas principales que comparten una base de datos:** Python prepara los datos y entrena modelos; una aplicación Next.js permite consultarlos e interactuar con ellos.

| Nombre | Qué es | Para qué lo usamos |
|---|---|---|
| Python | Lenguaje de programación | Descargar, limpiar y guardar datos; entrenar modelos. |
| pandas | Biblioteca de Python para trabajar con tablas | Preparar columnas, fechas y estadísticas. No es una base de datos. |
| scikit-learn | Biblioteca de aprendizaje automático | Ajustar regresiones y árboles a ejemplos históricos. |
| PostgreSQL / SQL | Sistema de base de datos / lenguaje de consultas | Guardar datos y pedir filas o resúmenes. |
| JavaScript / TypeScript | JavaScript es un lenguaje; TypeScript añade comprobaciones de tipos | Programar tanto el servidor web como el navegador. |
| React | Biblioteca para construir interfaces con componentes | Crear piezas reutilizables: tabla, escudo, filtro, gráfico. No es un lenguaje. |
| Next.js | Framework basado en React | Organizar páginas, ejecutar código de servidor y conectarlo con la interfaz. No es solo un conector entre dos proyectos. |
| CSS / Tailwind CSS | Herramientas de estilos | Colores, fondos, distribución y adaptación a móvil. |
| Docker | Herramienta que ejecuta servicios en contenedores | Tener PostgreSQL local sin instalar su servidor directamente en Windows. |
| Git / GitHub | Control de versiones / alojamiento del repositorio | Guardar cambios del código y colaborar. |
| Vercel / Neon | Alojamiento de la aplicación / PostgreSQL en internet | Publicar Next.js y servir los datos de la demo. |

**Stack** significa el conjunto de tecnologías usadas. No es otra herramienta. Aquí hay un stack de datos (Python, pandas, scikit-learn y PostgreSQL) y otro de aplicación web (Next.js, React, TypeScript y CSS).

## 2. Cómo llega un dato a la pantalla

Un resultado nuevo no aparece por arte de magia al actualizar el navegador: primero debemos importarlo.

1. **La fuente publica datos.** football-data.org aporta información básica; los CSV de football-data.co.uk aportan histórico; Bzzoiro añade estadísticas detalladas según cobertura. NBA usa archivos públicos de SportsDataverse.
2. **Python descarga y prepara.** Convierte fechas, relaciona identificadores y trata valores ausentes. Guarda los resultados en PostgreSQL. Repetir una carga actualiza registros sin tener que duplicarlos.
3. **La actualización puede publicar en Neon.** Los actualizadores de la raíz importan y entrenan; al terminar correctamente sincronizan el deporte seleccionado con la demo, salvo que se desactive esa opción. Abrir la web no equivale a actualizar sus datos.
4. **Next.js consulta PostgreSQL desde el servidor.** La página obtiene los datos y se los pasa a componentes de React. Las claves de los proveedores no se envían al navegador.
5. **React presenta los datos y responde a acciones.** Ordenar una tabla puede hacerse con datos ya cargados. Otras acciones, como recalcular un escenario NBA, piden un resultado al servidor.

```text
FUENTES → Python → PostgreSQL local → sincronización → PostgreSQL en Neon
                         ↓                                  ↓
                 Next.js en local                   Next.js en Vercel
                         ↓                                  ↓
                    Tu navegador                      Visitantes
```

La web no consulta las API deportivas para cada visita. Sí puede solicitar recursos visuales y llamar a sus propias rutas de servidor. Así el tráfico de visitantes no consume una petición deportiva por cada pantalla.

## 3. Mapa de carpetas

Las rutas de esta guía parten de la raíz: `C:/Users/flany/OneDrive/Desktop/Portfolio-Practicas`.

```text
Portfolio-Practicas/
  README.md                         Presentación pública
  iniciar-marcador.cmd               Arranque local; no importa datos nuevos
  actualizar-futbol.cmd              Actualiza fútbol, modelos y demo
  actualizar-nba.cmd                 Actualiza NBA, modelos y demo
  actualizar-resultados.cmd          Actualiza marcadores sin reentrenar modelos
  01-dashboard-deportes/             Aplicación y procesamiento de datos
    src/sports_dashboard/            Código Python
      football/                     Modelos y simulación de fútbol
      nba/                          Ingesta, modelos y simulación NBA
    sql/                            Estructura de tablas PostgreSQL
    scripts/                        Arranque y sincronización
    tests/                          Pruebas Python
    data/                           Correspondencias y datos generados
    docs/                           Detalle técnico, fotos y capturas
    web/                            Aplicación Next.js
      src/app/                      Páginas, rutas del servidor y estilos
      src/components/               Interfaz y gráficos React
      src/lib/                      Consultas, cálculos, tipos y catálogos
      public/                       Fotos, logos, texturas y vídeo
      scripts/                      Capturas y comprobaciones de interfaz
  docs/                             Explicaciones, análisis y evaluaciones
  personal/                         Guías personales; fuera de GitHub
  .github/workflows/                 Comprobaciones automáticas
```

**Las dos carpetas docs tienen propósitos distintos.** `docs/` explica el sistema completo. `01-dashboard-deportes/docs/` conserva documentación próxima al módulo de datos y recursos del dashboard. El [índice de documentación](README.md) enlaza ambas desde un solo lugar.

`.venv`, `node_modules`, `.next`, las cachés y `data/external/` contienen dependencias o resultados generados. No son el punto de partida para entender el código. Los datos de PostgreSQL viven en la base de datos, no dentro de `src/`.

## 4. Next.js: dónde están el front y el back

**El frontend y parte del backend están en la misma aplicación Next.js.** Python cubre otro trabajo de backend: importar datos y entrenar fuera de las peticiones de los visitantes.

En las tablas de archivos, las rutas son relativas a la carpeta indicada en el título. Cada nombre de archivo identifica una pieza concreta del proyecto.

### Dentro de 01-dashboard-deportes/web/

| Parte | Archivo o carpeta | Qué hace |
|---|---|---|
| Página de servidor | `src/app/` | Una `page.tsx` obtiene datos antes de presentar la vista. |
| Acceso a PostgreSQL | `src/lib/db.ts` y `src/lib/queries/` | `getSql()` reutiliza conexiones; las consultas obtienen filas. |
| Interfaz React | `src/components/` | Tabla de clasificación, mapa de tiros y filtros. |
| Ruta que devuelve datos | `src/app/api/` | Atiende acciones del navegador y puede responder JSON. |
| Estilos generales | `src/app/globals.css` | Fondos deportivos, colores y reglas compartidas. |

`.ts` contiene TypeScript. `.tsx` permite además JSX, la sintaxis con la que describimos elementos de la interfaz. La extensión no decide si es front o back: importa dónde se usa el código y si el componente está marcado con `"use client"`.

### Un recorrido real: abrir el laboratorio de fútbol

1. Entras en `/pd/2026/modelos`: `pd` significa LaLiga y `2026` indica 2026–27.
2. Next.js ejecuta `src/app/[competition]/[season]/modelos/page.tsx`. Los corchetes son huecos que se rellenan con la URL.
3. Esa página llama a `getSql()` y a funciones de `src/lib/queries/football-models.ts` para leer el informe y el historial de predicciones.
4. Pasa los datos a `src/components/FootballModels.tsx`, que organiza las pestañas. Sus componentes muestran las cifras y permiten interactuar.
5. Cambiar una pestaña no reentrena el modelo: presenta otra parte del informe que ya existe.

No hace falta una ruta `/api` para cada lectura: una página de servidor puede consultar PostgreSQL directamente. Una ruta API resulta útil cuando una acción del navegador necesita pedir un cálculo o nuevos datos al servidor.

### Un ejemplo que acabamos de construir: fecha y estado de los pronósticos

En la cabecera del laboratorio aparece «Datos y seguimiento de predicciones». Este es el recorrido real de esa mejora:

1. **Los datos se preparan aparte.** `actualizar-resultados.cmd` pide a Python que importe calendarios y marcadores de las seis ligas y los sincronice con Neon. Mantiene los modelos y los pronósticos anteriores. No importa nuevas estadísticas detalladas de jugadores ni tiros.
2. **La consulta cuenta lo que hay.** `getFootballForecastStatus`, en `src/lib/queries/football-models.ts` dentro de web, lee la última consulta de calendario y clasifica las primeras predicciones prepartido: con resultado evaluable, con fecha futura, en espera de resultado o excluidas por cambios que impiden compararlas con seguridad.
3. **La página pide esos datos.** `src/app/[competition]/[season]/modelos/page.tsx` ejecuta esa función en el servidor. Node.js ejecuta la aplicación Next.js; la biblioteca `postgres` comunica nuestro código con PostgreSQL.
4. **El componente los presenta.** La página entrega los datos a `src/components/FootballDataStatus.tsx`. Este componente React describe los textos y contadores; no descarga datos ni entrena modelos.
5. **Tú recibes la página.** Al abrir o recargar el laboratorio ves la información calculada. El historial permite filtrar los encuentros y calcular métricas sobre los resultados importados. Una hora de inicio ya pasada no demuestra por sí sola que un partido haya terminado.

La fecha del calendario se muestra por separado de la del detalle de partidos y de la fecha del informe del modelo. Así sabemos qué se ha actualizado realmente. El informe del 9 de diciembre registra una primera muestra de 55 partidos evaluables; es evidencia fechada, no un contador permanentemente actual.

### Nombres especiales de Next.js

| Archivo | Función |
|---|---|
| `page.tsx` | Define una página accesible mediante una URL. |
| `layout.tsx` | Define estructura compartida entre páginas. |
| `loading.tsx` | Muestra una espera mientras carga una sección. |
| `error.tsx` y `not-found.tsx` | Presentan un error recuperable o una página no encontrada. |
| `route.ts` | Atiende peticiones del servidor; puede devolver JSON. |

## 5. Qué archivo mirar para cambiar la interfaz

Todas las rutas de esta sección parten de `01-dashboard-deportes/web/`.

### Navegación, fondos y fotos

| Quiero cambiar… | Archivos |
|---|---|
| La estructura de una URL | `src/app/` |
| Menú principal, secciones y explorador | `src/components/PrimaryNav.tsx`, `src/components/ExploreNav.tsx`, `src/lib/sections.ts` |
| Migas de pan y navegación del perfil | `src/components/PageTrail.tsx`, `src/components/ProfileNav.tsx` |
| Fondos y colores generales | `src/app/globals.css`, `src/components/SportScene.tsx` |
| Colores y fotografías de clubes | `src/lib/club-colors.ts`, `src/lib/club-colors-data.ts`, `src/lib/club-photos.ts`, `src/lib/club-photos-additional.ts`, `src/components/ClubHero.tsx` |

Las fotos están en `public/photos/clubs/`; logos y texturas, en `public/logos/` y `public/textures/`. No basta con copiar una foto: el catálogo también debe indicar fuente, fecha y encuadre. La colección actual e icónica no se presenta como fotografía actual de las temporadas antiguas.

### Estadísticas y gráficos de fútbol

| Quiero cambiar… | Archivos |
|---|---|
| Clasificación, forma y puntos | `src/components/StandingsTable.tsx`, `src/lib/queries/standings.ts` |
| Puestos europeos, ascenso, playoff o descenso | `src/lib/football-zones.ts`, `src/components/FootballZonesLegend.tsx` |
| Métricas, totales, por partido y por 90 minutos | `src/lib/statistics.ts`, `src/lib/queries/statistics.ts`, `src/components/StatisticsExplorer.tsx` |
| Estadísticas del partido o actividad del jugador | `src/components/FootballMatchStats.tsx`, `src/components/FootballPlayerActivity.tsx`, `src/lib/queries/players.ts` |
| Mapa de tiros y selector de xG | `src/components/FootballShotMap.tsx`, `src/lib/football-xg.ts` |

`src/components/FootballPitch.tsx` dibuja el campo y `src/components/ShotReplay.tsx` presenta la reconstrucción. Las coordenadas de tiros no significan que dispongamos de coordenadas de todos los pases. La repetición visualiza eventos; no es vídeo real.

**Cómo leer las medidas:** si un jugador acumula 12 remates en 6 partidos y 360 minutos, tiene 12 en total, 2 por partido y 3 por cada 90 minutos. El cálculo depende de que tengamos minutos y actuaciones suficientes; las cifras deben acompañarse de su cobertura. Un porcentaje, como precisión de pase, no se interpreta igual que un recuento.

### NBA, modelos y espacio personal

| Quiero cambiar… | Archivos |
|---|---|
| Explorador, perfiles y comparación NBA | `src/components/NbaPlayers.tsx`, `src/components/NbaProfile.tsx`, `src/components/NbaScatter.tsx` |
| Mapa de tiros NBA | `src/components/NbaShotMap.tsx` |
| Laboratorios y simulaciones visibles | `src/components/FootballModels.tsx`, `src/components/FootballProjectionTable.tsx`, `src/components/NbaModels.tsx`, `src/components/NbaLaboratory.tsx` |
| Calibración, comparación xG e historial | `src/components/EvaluationChart.tsx`, `src/components/FootballEvidence.tsx`, `src/components/FootballForecastHistory.tsx`, `src/lib/model-evidence.ts` |
| Favoritos, once y quinteto | `src/lib/personal-state.ts`, `src/lib/nba-personal.ts`, `src/components/PersonalPage.tsx`, `src/components/PlayerWorkbench.tsx` |

Favoritos y alineaciones se guardan en el navegador. No son una cuenta sincronizada entre dispositivos.

## 6. Python y las tablas: dónde se preparan los datos

Las rutas de esta tabla parten de `01-dashboard-deportes/`.

| Responsabilidad | Archivos |
|---|---|
| Configuración, cliente y carga básica de fútbol | `src/sports_dashboard/config.py`, `src/sports_dashboard/client.py`, `src/sports_dashboard/transform.py`, `src/sports_dashboard/ingest.py` |
| CSV de estadísticas y detalle Bzzoiro | `src/sports_dashboard/stats_import.py`, `src/sports_dashboard/bsd.py` |
| Archivo de temporadas de fútbol, incluida Segunda | `src/sports_dashboard/football_history.py` |
| Archivos públicos e importación NBA | `src/sports_dashboard/nba/source.py`, `src/sports_dashboard/nba/ingest.py` |
| Estructura de tablas | `sql/schema.sql`, `sql/nba.sql`, `sql/football_models.sql`, `sql/football_predictions.sql` |

PostgreSQL guarda tablas relacionadas por identificadores. Hay tablas básicas de fútbol, tablas de detalle con prefijo `bsd_`, tablas NBA con prefijo `nba_` e informes de modelos. Los proveedores pueden usar distintos identificadores para un mismo club: las correspondencias permiten unir sus datos.

**No confundir:** `football_history.py` importa temporadas antiguas; `football/history.py` registra predicciones emitidas antes del inicio. Uno es archivo de datos y el otro es historial de pronósticos.

**Sin dato no significa cero.** Si un proveedor no aporta una estadística, no debemos inventar que el jugador tuvo cero. La cobertura puede cambiar entre ligas, temporadas, partidos y métricas.

## 7. Los modelos: qué hace cada uno y dónde está

**Entrenar** es aprender parámetros con ejemplos anteriores. **Predecir** es usar esos parámetros con un caso concreto. **Simular** es generar muchas posibles competiciones usando probabilidades. Son procesos distintos.

`features.py` prepara las **variables de entrada**: por ejemplo, rendimiento previo del equipo o distancia del tiro. `models.py` define cómo se ajustan y evalúan modelos. `train.py` coordina el proceso. Un `.joblib` guarda el objeto ajustado; un informe JSON contiene datos estructurados que la aplicación puede leer. Tener el informe no equivale a volver a entrenar.

### Fútbol: dentro de src/sports_dashboard/football/

| Objetivo | Método y ejemplo sencillo | Archivos |
|---|---|---|
| Goles por equipo | Poisson estima una tasa de goles; con dos tasas se calculan probabilidades de victoria, empate y derrota. Una tasa de 1,6 no dice que el marcador sea exactamente 1,6. | `features.py`, `models.py`, `train.py` |
| Remates por equipo | Ridge combina estadísticas previas para estimar una cantidad. Es una regresión lineal regularizada. | `features.py`, `models.py` |
| Gol de un tiro | Regresión logística transforma sus variables en una probabilidad de 0 a 1. Se compara con boosting durante la evaluación. | `features.py`, `models.py`, `export_shots.py` |
| Clasificación final | Monte Carlo repite el calendario pendiente con goles muestreados; resume puntos, balance y posiciones posibles. | `simulation.py`, `provisional.py` |
| Evaluación y seguimiento | Compara con referencias y registra predicciones antes del inicio para evaluarlas cuando haya resultados. | `evidence.py`, `refresh_evidence.py`, `history.py` |

El entrenamiento se coordina en `01-dashboard-deportes/src/sports_dashboard/football/train.py`. Sus resultados locales se guardan por defecto en `01-dashboard-deportes/data/external/football-models/`: `.joblib` con modelos ajustados y JSON con informes. Publicar guarda informes en PostgreSQL para la web.

Para los mapas, `export_shots.py` exporta parámetros a `01-dashboard-deportes/web/src/lib/football-xg-model.json`. `football-xg.ts` reproduce el cálculo del modelo ya ajustado. **Aquí sí se calcula una probabilidad en la aplicación, pero no se entrena al visitar el mapa.** El JSON exportado se publica con el código: actualizar Neon por sí solo no despliega ese archivo.

### NBA: dentro de src/sports_dashboard/nba/

| Objetivo | Método y ejemplo sencillo | Archivos |
|---|---|---|
| Ganador de un partido | Regresión logística combina diferencias previas entre equipos, descanso y contexto para producir una probabilidad. | `features.py`, `models.py`, `train.py` |
| Dificultad del tiro | Gradient boosting combina árboles; los siguientes corrigen errores del conjunto anterior. No hay un árbol exclusivo para cada variable. | `shots.py`, `train.py` |
| Margen de puntos y análisis | Ridge estima la diferencia de puntos; el laboratorio publica análisis y escenarios. | `lab.py` |
| Temporada, playoffs y NBA Cup | La simulación cuenta cuántas veces se alcanza cada resultado bajo sus supuestos. | `simulation.py` |

El entrenamiento NBA se coordina en `01-dashboard-deportes/src/sports_dashboard/nba/train.py`; los archivos locales se guardan en `01-dashboard-deportes/data/external/nba/`.

La simulación interactiva web usa `01-dashboard-deportes/web/src/lib/nba-simulator.ts`, atendida por `01-dashboard-deportes/web/src/app/api/nba/[season]/simulate/route.ts`. Python y la web tienen implementaciones de simulación para contextos distintos; no son dos entrenamientos al pulsar un botón. La simulación de fútbol consulta un informe precalculado.

Los árboles pueden utilizar las mismas variables en distintas divisiones. Cada árbol aporta una corrección al resultado conjunto; no debe interpretarse como una regla humana perfecta.

## 8. Cómo sabemos si los modelos funcionan

Una probabilidad no demuestra calidad por sí sola. Hay que medir con ejemplos que no se usaron para ajustar y comparar con una referencia sencilla.

1. **Entrenamiento:** ajusta parámetros con los datos anteriores.
2. **Validación:** permite escoger configuraciones o modelos.
3. **Prueba reservada:** mide el modelo elegido con datos separados. Las estadísticas de un encuentro solo pueden usar información anterior a él.
4. **Reajuste final:** puede usar más datos para producción. La evaluación reservada no se convierte en una evaluación nueva de este reajuste.
5. **Seguimiento prospectivo:** guarda una predicción antes del inicio y espera al resultado real importado. No reconstruye un pronóstico antiguo fingiendo que se emitió entonces.

| Indicador | Cómo leerlo |
|---|---|
| MAE | Error absoluto medio en goles, remates o puntos. Más bajo es mejor. |
| Brier | Error de las probabilidades. Más bajo es mejor. La versión multiclase de resultados de fútbol no se compara directamente con la binaria de tiros. |
| AUC | Capacidad para ordenar casos positivos por encima de negativos. No es porcentaje de aciertos ni indica por sí sola buena calibración. |
| Calibración | Entre muchos tiros estimados cerca del 20 %, ¿aproximadamente uno de cada cinco termina en gol? |
| Tamaño de muestra | Cuántos ejemplos respaldan una cifra. Con pocos casos hay más incertidumbre. |

**Laboratorio → Comparar xG** compara ambas fuentes para los mismos tiros reservados, agrupables por distancia, ángulo y situación. Una diferencia entre fuentes no demuestra cuál acertó mejor: hace falta contrastarlas con el resultado. Tampoco conocemos todos los detalles del entrenamiento del proveedor.

**Laboratorio → Historial** reúne emisiones previas al inicio y las contrasta con resultados disponibles. La lectura está en `01-dashboard-deportes/web/src/lib/queries/football-models.ts`. Si falta resultado importado, no significa que el modelo haya fallado ni que haya acertado.

Las cifras concretas están en los informes fechados: [evaluación de fútbol](../01-dashboard-deportes/docs/football/evaluacion-2026.json), [evidencia de fútbol](../01-dashboard-deportes/docs/football/evidencia-2026.json) y [evaluación NBA](nba/evaluacion-2026.json). Son resultados de esas evaluaciones, no métricas en directo.

## 9. Dónde ver todo en la web

El año de la ruta indica el inicio de temporada. Los identificadores deben corresponder a datos importados; no son nombres de jugadores o partidos.

| Pantalla | Ruta o patrón | Contenido |
|---|---|---|
| Clasificación | `/pd/2026`, `/sd/2026` | LaLiga o Segunda; balance, forma y zonas. |
| Estadísticas | `/pd/2026/estadisticas` | Clasificaciones por métrica, búsqueda y medidas según cobertura. |
| Jugadores y equipos | `/pd/2026/jugadores`, `/pd/2026/jugador/{id}`, `/pd/2026/equipo/{id}` | Exploración, perfiles y estadísticas disponibles. |
| Calendario y partido | `/pd/2026/partidos`, `/pd/2026/partido/{id}` | Encuentros, eventos, alineaciones y tiros cuando existen. |
| Laboratorio fútbol | `/pd/2026/modelos` | Próximos partidos, simulación, explicación, comparación xG e historial. |
| NBA | `/nba/2026`, `/nba/2026/jugadores`, `/nba/2026/modelos` | Clasificación, explorador, comparaciones y laboratorio. |
| Espacio personal | `/pd/2026/seguimiento`, `/pd/2026/mi-once`, `/nba/2026/quinteto` | Favoritos y alineaciones. |
| Presentación | `/acerca` | Caso de estudio, arquitectura, resultados y vídeo. |

Las ligas de fútbol se definen en `01-dashboard-deportes/web/src/lib/competitions.ts`: `pd`, `sd`, `pl`, `sa`, `bl1` y `fl1`. Disponer de una temporada histórica no garantiza estadísticas detalladas ni un informe predictivo para esa temporada.

## 10. Qué cambia en local y qué cambia en internet

**Hay dos vías distintas: publicar código y publicar datos.** La actualización de la demo depende de cuál hayas cambiado.

| Acción | Qué cambia | Qué no implica |
|---|---|---|
| Guardar un componente con el servidor de desarrollo abierto | La vista local puede refrescarse. | No publica en Vercel. |
| Subir código a la rama conectada de GitHub | Activa el despliegue configurado de Vercel. | No descarga resultados deportivos nuevos. |
| Ejecutar `iniciar-marcador.cmd` | Arranca el entorno local. | No importa automáticamente datos nuevos. |
| Completar un actualizador de fútbol o NBA | Importa, entrena y sincroniza los datos seleccionados con Neon, salvo opción de omitir sincronización. | No sube a GitHub los archivos de código generados o modificados. |
| Actualizar una foto o el modelo xG exportado | Cambia un recurso que se publica con el código. | No basta con sincronizar tablas. |

`01-dashboard-deportes/scripts/marcador.ps1` coordina el proceso local. `01-dashboard-deportes/scripts/sync_demo.py` copia tablas permitidas y conserva el historial sin sobrescribir emisiones previas. `demo_database.py` está relacionado con preparar la copia de demo; no debe confundirse con el sincronizador habitual.

**Vercel aloja frontend y lógica de servidor de Next.js. Neon aloja PostgreSQL.** Neon no sustituye al código backend. Python importa y entrena fuera de las visitas; Vercel ejecuta consultas y rutas de la aplicación. La demo no se actualiza continuamente por el simple hecho de estar publicada.

Las conexiones y claves se configuran mediante variables de entorno. `.env.example` describe la configuración sin contener claves reales. `.env` y `.env.local` son privados; no hay que copiar sus valores a esta guía ni a GitHub.

## 11. Pruebas, documentación actual y planes antiguos

| Necesidad | Dónde mirar |
|---|---|
| Pruebas de datos y modelos Python | `01-dashboard-deportes/tests/` |
| Pruebas de componentes y cálculos web | `.test.ts` y `.test.tsx` dentro de `01-dashboard-deportes/web/src/` |
| Qué comprueba GitHub en cada cambio | `.github/workflows/ci.yml` |
| Revisiones de interfaz y sus límites | `docs/qa/` |
| Propuestas de otras sesiones | `docs/historial/` y documentos fechados de `docs/superpowers/` |

GitHub Actions ejecuta Ruff y pytest para Python; ESLint, TypeScript, Vitest y compilación para la web. Las pruebas de integración usan `sports_test`, separada de los datos normales. Que las pruebas pasen no demuestra que jamás pueda ocurrir otro fallo.

Los planes antiguos cuentan qué se propuso en una fecha. **No son una lista fiable de pendientes actuales.** Para conocer el comportamiento actual, mira el código y sus pruebas; para entenderlo, esta guía y la documentación temática. El [índice](README.md) distingue esos destinos.

## 12. Por dónde empezar a leer y cómo explicarlo

Sigue un recorrido completo y pequeño. Los tres primeros archivos son relativos a `01-dashboard-deportes/web/`.

1. Abre `src/app/[competition]/[season]/modelos/page.tsx`. Localiza qué datos pide y a qué componente se los entrega.
2. Sigue a `src/lib/queries/football-models.ts`. Reconoce la consulta que lee el informe; no hace falta entender todo SQL en la primera lectura.
3. Abre `src/components/FootballModels.tsx`. Busca cómo divide la pantalla en pestañas y pasa los datos a otras piezas.
4. Abre `01-dashboard-deportes/src/sports_dashboard/football/train.py`. Es otro proceso: prepara el informe que más tarde leerá esa página.
5. Vuelve al laboratorio visible y relaciona una cifra con su componente, su consulta y su informe. Ese recorrido conecta interfaz, servidor, base de datos y entrenamiento.

**Una explicación breve:** «Marcador es una aplicación de análisis de fútbol y NBA. Python recopila datos y entrena modelos; PostgreSQL guarda los datos y los informes. Next.js utiliza React para la interfaz y código de servidor para consultar la base y calcular escenarios. La demo se aloja en Vercel y usa PostgreSQL en Neon. Publicamos evaluaciones separadas del entrenamiento y un historial de predicciones previas a los partidos».

Para preparar la presentación, consulta [el caso de estudio para CV](presentacion-marcador.md). Para profundizar en una parte, vuelve al [índice de documentación](README.md).
