# Marcador · fútbol, NBA y análisis deportivo

[![CI](https://github.com/liamanderson873/Dashboard-Deportes/actions/workflows/ci.yml/badge.svg)](https://github.com/liamanderson873/Dashboard-Deportes/actions/workflows/ci.yml)

**Una aplicación web para explorar equipos, jugadores y partidos de las cinco grandes ligas europeas, Segunda División española y la NBA.** Reúne estadísticas, mapas de tiros, escenas en 3D, comparadores y modelos de aprendizaje automático que simulan lo que queda de temporada.

**[Ver la demo](https://marcador-xi.vercel.app)** · [Fútbol](https://marcador-xi.vercel.app/pd/2026) · [NBA](https://marcador-xi.vercel.app/nba/2026) · [Modelos](#modelos-y-simulaciones) · [Análisis y diseño](#análisis-y-diseño-del-sistema)

**[Caso de estudio para portfolio](https://marcador-xi.vercel.app/acerca)** · [Vídeo del recorrido](01-dashboard-deportes/web/public/demo/marcador-recorrido.webm)

![Portada de Marcador: un muro de fotos de la temporada, el próximo partido y el índice del recorrido al pie](01-dashboard-deportes/docs/img/marcador-portada.webp)

Proyecto personal de **desarrollo web, ingeniería de datos y aprendizaje automático**. La temporada principal es la **2026-27**. Documentación revisada el **25 de diciembre de 2026**.

| Datos de la temporada 2026-27 | Fútbol | NBA |
|---|---|---|
| Competiciones | LaLiga, Segunda División, Premier League, Serie A, Bundesliga y Ligue 1 | Temporada regular y NBA Cup |
| Equipos | 118 | 30 |
| Partidos jugados | 953 | 452 de 1.230 |
| Tiros con posición | más de 26.000 | 79.013 |
| Jugadores con minutos | 3.536 | 504 |

Son las cifras de la copia del 25 de diciembre de 2026. La demo se actualiza a mano, así que puede ir unos días por detrás.

## Qué puedes explorar

La portada es un recorrido que avanza al bajar. Empieza en un muro de fotos y un tiro real que se puede repetir. La foto se deshace en puntos, uno por cada tiro de la temporada, y esos puntos pasan a la portería por la que entraron los goles y a la pista de la NBA. Después vienen la carrera por la liga y los enlaces a cada competición. Desde cualquier página, **Explorar** busca equipos, jugadores y apartados de todas las ligas.

### Fútbol

| Sección | Qué permite hacer |
|---|---|
| **Liga** | Ordenar y filtrar la clasificación, moverla a cualquier jornada anterior, seguir los puntos partido a partido y ver la carrera de la temporada, que se puede descargar en vídeo. |
| **Partidos** | Rellenar la quiniela y comparar tus signos con el modelo, ver todos los partidos de una jornada a la vez y entrar en uno, y consultar quién ha ganado a quién. Cada encuentro tiene alineaciones, eventos, estadísticas y tiros cuando el proveedor los ofrece. |
| **Estadísticas** | Pasar una lupa por el campo para saber cuántos tiros entran desde cada sitio, cruzar dos estadísticas, ver en qué minuto caen los goles y consultar los rankings de jugadores y equipos. |
| **Equipos** | Ver su racha, cómo juega, el rendimiento en casa y fuera, la plantilla como un vestuario y la comparación con sus temporadas anteriores. También hay un comparador de dos equipos con sus enfrentamientos directos. |
| **Jugadores** | Situar a un jugador frente a los de su posición, repetir sus tiros en 3D, encontrar jugadores parecidos en su liga o en todas, comparar a dos aunque jueguen en ligas distintas, y hojear el álbum de cromos por club, país o posición o el mapa de procedencias. |
| **Laboratorio** | Consultar los pronósticos, simular lo que queda de liga, fijar resultados en «¿Y si pasa esto?» y revisar cuánto acierta cada modelo. |
| **Mi espacio** | Guardar equipos y jugadores favoritos y montar un once por posiciones. |

| Clasificación | Lupa de tiros |
|---|---|
| ![Clasificación de LaLiga sobre el césped, con el nombre de la liga pintado en la hierba y el resumen del equipo elegido](01-dashboard-deportes/docs/img/marcador-liga.webp) | ![Lupa sobre el punto de penalti: porcentaje de tiros que entran, dónde entran en la portería y quién marca más desde ahí](01-dashboard-deportes/docs/img/marcador-lupa.webp) |
| **La jornada a la vez** | **Cuándo caen los goles** |
| ![Barça contra Real Sociedad en 3D, con sus tiros como columnas y el reloj de la jornada](01-dashboard-deportes/docs/img/marcador-jornada.webp) | ![Reloj de 90 minutos con un punto por gol y la lista de quién marca y encaja más en ese tramo](01-dashboard-deportes/docs/img/marcador-estadisticas.webp) |
| **Un jugador frente a su posición** | **Repetición de un tiro** |
| ![Estadísticas de Yassir Zabiri comparadas con las de los demás delanteros de la liga](01-dashboard-deportes/docs/img/marcador-tablero.webp) | ![Recreación en 3D de un gol con el rematador, el portero y los datos del tiro](01-dashboard-deportes/docs/img/marcador-tiro.webp) |

En las repeticiones son datos el sitio del tiro, el destino, la parte del cuerpo y el resultado. La carrera, el portero y los rivales son una recreación, y la página lo indica.

La tabla y los gráficos de un ranking usan los mismos filtros. Hay 50 métricas de jugadores y 49 de equipos organizadas por categorías. Los conteos admiten totales, por partido y, para jugadores, por 90 minutos; los porcentajes conservan denominadores ponderados. La cobertura se indica por métrica: los nulos no se convierten en cero, aunque el proveedor puede devolver ceros por defecto.

Las clasificaciones distinguen las zonas verificadas de **Champions, Europa League, Conference, descenso, ascenso directo y playoff**, según liga y temporada. Las plazas europeas son orientativas mientras dependen de copas y plazas adicionales; las bandas actuales no se trasladan automáticamente al archivo histórico.

El archivo recopilado, verificado el 4 de diciembre de 2026, contiene **288 combinaciones competición/temporada y 101.199 registros de partidos**, incluidos encuentros programados y fases adicionales. Abarca fechas desde 1965-66 según competición; Segunda, desde 2008-09. El detalle es parcial: **1.793 encuentros con actuaciones y 48.066 tiros** en esa fecha, concentrados en 2023-2026. Estas cifras describen la recopilación local; la demo incluye una copia de lectura de la temporada 2026-27. Los datos crudos no se publican como un conjunto descargable en el repositorio. [Historial y cobertura](01-dashboard-deportes/docs/football/datos-historicos.md).

### NBA

| Sección | Qué permite hacer |
|---|---|
| **Liga** | Consultar las conferencias y usar la pista: tirar desde donde quieras con el porcentaje real de la zona, ver cuántos puntos da cada una y comparar tiradores. |
| **Equipos y partidos** | Seguir la temporada partido a partido, ver el quinteto que más juega y consultar resultados, box scores y métricas avanzadas como OffRtg, DefRtg, NetRtg, pace, eFG% y TS%, según cobertura. |
| **Jugadores** | Buscar y comparar perfiles, y explorar la forma reciente con la media de temporada y el detalle de cada encuentro. |
| **Mapa de jugadores** | Cruzar dos métricas, por ejemplo puntos por partido y TS%, aplicar mínimos y condiciones y fijar un jugador para abrir su perfil. |
| **Simulador** | Simular temporada regular, NBA Cup, play-in y playoffs; fijar resultados y comparar las opciones de título de cada escenario. |
| **Tiros y Mi NBA** | Explorar aciertos y fallos con su dificultad estimada por el modelo, seguir favoritos y construir un quinteto. |

| Mapa de jugadores | Forma reciente |
|---|---|
| ![Mapa de la NBA con un punto por jugador y dos estadísticas a elegir](01-dashboard-deportes/docs/img/marcador-nba-mapa.webp) | ![Forma reciente de un jugador con barras, media y partido destacado](01-dashboard-deportes/docs/img/marcador-nba-forma.webp) |

![Simulador de la NBA con la probabilidad de título de seis equipos](01-dashboard-deportes/docs/img/marcador-nba-laboratorio.webp)

## Una interfaz con identidad deportiva

El fútbol se lee sobre césped y la NBA sobre madera y cuero. Cada liga lleva su logotipo y su color en la navegación, y la ficha de un club o de un jugador toma los colores del equipo en el fondo, los botones y los gráficos. Todas las páginas largas tienen un índice propio, «En esta página», y la web se abre en modo oscuro, con uno claro a un botón.

| Ficha de club | Plantilla |
|---|---|
| ![Ficha del Racing con una fotografía de Pablo García y los colores del club](01-dashboard-deportes/docs/img/marcador-racing.webp) | ![Plantilla del Barça como camisetas colgadas por puesto, con los datos del jugador elegido](01-dashboard-deportes/docs/img/marcador-plantilla.webp) |

En la temporada actual, las fichas de los clubes de las cinco grandes ligas permiten elegir **Esta temporada / Momento icónico**. El archivo de temporadas anteriores conserva colores y escudos y no reutiliza esta colección de fotografías. Cada imagen tiene procedencia, fecha y encuadres para escritorio y móvil. El catálogo incluye **193 fotografías para los 96 clubes de las cinco grandes ligas de la temporada 2026-27**: una actual y otra icónica por club, más una alternativa de equipo para el Racing. La cobertura, las fuentes y las excepciones de resolución nativa se detallan en [fotografía de clubes](01-dashboard-deportes/docs/fotografia-clubes.md).

Los favoritos, el once, el quinteto y la quiniela se guardan en el navegador, sin registro. Las escenas 3D y las animaciones respetan la preferencia de movimiento reducido del sistema.

### Un tiro, dos fuentes de calidad

En los mapas de fútbol de partidos y perfiles, **«Fuente de calidad del tiro»** permite elegir entre el **xG del proveedor** y la **probabilidad de gol de nuestra regresión logística**. Cambian el tamaño de los puntos, el valor de la tabla, el detalle y la repetición. Al seleccionar un tiro se pueden comparar ambos valores. Una probabilidad menor representa un tiro más difícil según las variables disponibles; no anticipa su resultado con certeza.

![Mapa de tiros de fútbol con el modelo propio seleccionado y comparación con el proveedor](01-dashboard-deportes/docs/img/marcador-futbol-xg.webp)

El xG acumulado del mapa suma las probabilidades de los tiros filtrados con dato disponible y muestra su cobertura. No sustituye al xG oficial del partido. Un tiro sin estimación propia permanece sin valor; no se rellena con el dato del proveedor. [Método, variables y límites](01-dashboard-deportes/docs/football-models.md#xg-propio-en-mapas-de-tiros).

En **Laboratorio → Comparar xG**, la evaluación empareja 8.924 tiros reservados y permite agrupar por distancia, ángulo o situación. El proveedor obtiene menor Brier en esa muestra; se publica la comparación sin asumir que su entrenamiento sea independiente. **Historial** guarda cada pronóstico antes del partido y lo evalúa cuando se importa el resultado, sin reconstruir pronósticos pasados.

La primera evaluación de esos pronósticos es del **9 de diciembre de 2026**: **55 partidos**, Brier multiclase **0,6597** frente a **0,6667** de una referencia uniforme. Es una muestra inicial pequeña. [Informe y límites de esta actualización](docs/qa/2026-12-09-pronosticos.md).

| Evaluación visual | Comparación de fuentes |
|---|---|
| ![Calibración del xG propio y evaluación reservada](01-dashboard-deportes/docs/img/marcador-evaluacion.webp) | ![Comparación emparejada de nuestro xG con el proveedor](01-dashboard-deportes/docs/img/marcador-comparacion-xg.webp) |

## Análisis y diseño del sistema

La documentación describe el dominio, las relaciones con otros sistemas y los recorridos de la aplicación. Los [diagramas PlantUML](docs/analisis/diagramas/README.md) incluyen fuentes editables `.puml` y versiones SVG que se pueden consultar directamente en GitHub.

Incluye **10 diagramas PlantUML**, **12 casos de uso detallados** y **cuatro maquetas de interfaz** con un prototipo HTML navegable. Los casos documentan actores, precondiciones, flujo principal, alternativas y criterios de aceptación; las maquetas utilizan cifras ilustrativas.

| Apartado | Qué encontrarás |
|---|---|
| [1. Modelo del dominio](docs/analisis/modelo-del-dominio.md) | Entidades, relaciones, cardinalidades y reglas de negocio de fútbol, NBA y modelos predictivos. |
| [2. Diagramas de contexto](docs/analisis/diagramas-de-contexto.md) | Actores, sistemas externos, límites de Marcador y distribución de responsabilidades. |
| [3. Casos de uso y prototipado](docs/analisis/README.md#3-casos-de-uso-y-prototipado) | Catálogo y detalle de casos de uso, flujos alternativos, criterios de aceptación y maquetas vinculadas a las pantallas. |

## Cómo funciona

![Flujo general de datos y aplicación](docs/analisis/diagramas/flujo-general.svg)

[Editar fuente PlantUML](docs/analisis/diagramas/flujo-general.puml)

1. **Python importa y valida** equipos, partidos, jugadores y tiros. Las cargas se pueden repetir sin duplicar registros; pandas transforma las tablas y SQLAlchemy gestiona la persistencia.
2. **Los modelos se entrenan fuera de la web.** Sus metadatos y predicciones se guardan en PostgreSQL. Para los tiros de fútbol, la web aplica los parámetros exportados del modelo ajustado y reproduce su cálculo de probabilidad; el navegador no entrena modelos ni necesita claves de las API deportivas.
3. **Next.js reúne la web y su lógica de servidor.** El servidor consulta PostgreSQL, monta páginas y expone las rutas que necesita el simulador; React gestiona filtros, selecciones y gráficos interactivos en el navegador.
4. **La demo se publica desde el entorno local.** Vercel recibe la web y una copia privada de la temporada en PGlite. GitHub ejecuta las pruebas y conserva el código. [Publicación y actualización](01-dashboard-deportes/docs/demo-sin-neon.md).

| Parte | Stack utilizado |
|---|---|
| Ingesta y cálculo | Python, pandas, requests, SQLAlchemy y cliente `nba_api` |
| Aprendizaje automático | scikit-learn, NumPy y joblib |
| Aplicación web | Next.js 16, React 19, TypeScript, Tailwind CSS 4 y UI SDK |
| Escenas 3D, gráficos y movimiento | three.js, Apache ECharts y Motion |
| Datos y alojamiento | PostgreSQL, Docker para desarrollo local, PGlite y Vercel |
| Calidad | pytest, Ruff, Vitest, Testing Library, ESLint, Playwright y GitHub Actions |

## Modelos y simulaciones

### Fútbol

| Objetivo | Método | Dónde se consulta |
|---|---|---|
| Goles por equipo y resultado del partido | **Regresión de Poisson**; las tasas permiten calcular probabilidades de victoria, empate y derrota. | Laboratorio → Próximos partidos. |
| Remates por equipo | **Regresión lineal regularizada Ridge**, con datos previos de los equipos. | Laboratorio → Próximos partidos. |
| Probabilidad de gol de un tiro | **Regresión logística**, elegida frente a gradient boosting por su Brier de validación. Usa distancia, ángulo, lateralidad geométrica, minuto, localía, parte del cuerpo y situación. | Mapas de tiros de partidos y jugadores → Nuestro modelo. |
| Clasificación final | **Monte Carlo**, muestreando goles a partir de las tasas Poisson para el calendario pendiente. | Laboratorio → Simulación de liga y «¿Y si pasa esto?». |

La simulación incorpora el balance real ya disputado y estima victorias, empates, derrotas, puntos y posición media al final de la temporada. En Segunda distingue **ascenso directo, puestos de playoff y descenso**; estar en puestos de playoff no equivale a ganar la eliminatoria. Si se completa un calendario mediante un partido supuesto como pendiente, la interfaz identifica el **escenario provisional**, explica el supuesto y permite ocultarlo.

#### Evaluación de fútbol

Evaluación registrada el **18 de diciembre de 2026**, conjunta para las competiciones disponibles:

| Objetivo | Prueba reservada | Modelo | Referencia constante |
|---|---|---|---|
| Goles por equipo | 2.210 partidos de 2025–26; 4.420 filas de equipo | MAE **0,917** | MAE 0,969 |
| Remates por equipo | 196 partidos; 392 filas de equipo, separación por bloques de inicio | MAE **3,968** | MAE 4,580 |
| Gol de un tiro | 8.924 tiros de 2025–26 | Brier **0,08167** · AUC **0,7684** | Brier 0,09522 |

Para goles se comparó todo el historial con las últimas diez/cinco temporadas: ganó el intervalo de diez temporadas en validación. El xG se entrenó con la muestra de 2023–24, se validó con 2024–25 y se probó con 2025–26. Remates utiliza una partición por fechas por su menor cobertura histórica. El modelo final se reajusta después de la evaluación con los datos del intervalo elegido; las métricas anteriores no son una evaluación nueva de ese reajuste.

MAE expresa el error absoluto medio en goles o remates; cuanto menor, mejor. Las limitaciones del xG incluyen una geometría aproximada a la portería más cercana y la ausencia de tracking defensivo. [Metodología de fútbol](01-dashboard-deportes/docs/football-models.md) · [Informe de evaluación](01-dashboard-deportes/docs/football/evaluacion-2026.json) · [Laboratorio público](https://marcador-xi.vercel.app/pd/2026/modelos).

### NBA

#### Probabilidad de ganar un partido

Una **regresión logística** estima la probabilidad de victoria local. Usa diferencias entre equipos en ataque, defensa y ritmo estimados, eficiencia de tiro, pérdidas, rebote ofensivo, tiros libres, forma previa y descanso, además del factor cancha y el contexto de playoffs.

Se utilizan diez temporadas completas, **2016-17 a 2025-26**, para el ajuste final de producción. La evaluación se realiza antes de ese reajuste, separando cronológicamente entrenamiento, validación y una temporada reservada de prueba. Las características de un partido solo incorporan información anterior a él.

#### Dificultad estimada de un tiro

Un **HistGradientBoostingClassifier** combina árboles pequeños para estimar la probabilidad de acierto. Utiliza posición, distancia, ángulo, periodo, segundos restantes del cuarto y valor del lanzamiento. El ajuste final utiliza **2023-24, 2024-25 y 2025-26**.

La cifra describe la dificultad estimada con esas variables, no una garantía de acierto. **No incluye distancia al defensor ni reloj de posesión**, que no están disponibles en los registros individuales utilizados.

#### Simulación Monte Carlo

El laboratorio repite la competición con resultados muestreados a partir de las probabilidades del modelo. La frecuencia con que un equipo alcanza cada fase se convierte en su probabilidad estimada. Los resultados fijados por el usuario crean escenarios condicionales; no son predicciones confirmadas.

El laboratorio también incluye una **regresión Ridge para el margen de puntos** y explicaciones de las contribuciones de la regresión logística. La NBA admite recalcular escenarios desde la interfaz. En fútbol, la simulación de la liga consulta un informe precalculado y «¿Y si pasa esto?» vuelve a simular en el navegador con los resultados que fijes. Monte Carlo es un procedimiento de simulación que utiliza los modelos, no otro modelo entrenado.

#### Evaluación de NBA

Resultados de la prueba reservada **2025-26**, contrastados con los metadatos de los modelos guardados el **28 de noviembre de 2026**:

| Objetivo | Modelo | Referencia | AUC modelo / referencia | Brier modelo / referencia |
|---|---|---|---|---|
| Ganador del partido · 1.236 ejemplos | Regresión logística | Elo | **0,736 / 0,711** | **0,207 / 0,215** |
| Acierto de tiro · 219.159 ejemplos | Gradient boosting | Regresión logística | **0,651 / 0,643** | **0,229 / 0,234** |

AUC mide discriminación, no porcentaje de aciertos; Brier evalúa el error de las probabilidades y es mejor cuanto menor sea. Estas cifras corresponden a esa evaluación y no garantizan el mismo rendimiento futuro. [Metodología](docs/nba/metodologia.md) · [Informe de evaluación](docs/nba/evaluacion-2026.json) · [Laboratorio y aproximaciones](docs/nba/laboratorio.md).

## Fuentes y cobertura

| Fuente | Datos que aporta |
|---|---|
| [football-data.org](https://www.football-data.org/) | Equipos, calendario, resultados, plantillas y goleadores. |
| [football-data.co.uk](https://www.football-data.co.uk/) | CSV de resultados y estadísticas de partido, según competición y archivo. |
| [Bzzoiro Sports Data](https://sports.bzzoiro.com/) | Jugadores, actuaciones, alineaciones, eventos y tiros, según cobertura. |
| [SportsDataverse / hoopR NBA Stats](https://github.com/sportsdataverse/hoopR-nba-stats-data) | Archivos públicos de partidos, jugadores y tiros de la NBA; atribución registrada en la ingesta. |
| Fotografías de clubes | Selección editorial con fuente y fecha por imagen; consultar el [catálogo y sus licencias](01-dashboard-deportes/docs/fotografia-clubes.md). |

Las claves y las conexiones se configuran mediante variables de entorno y permanecen fuera del repositorio. La navegación consulta la base de datos importada, sin gastar peticiones de las API deportivas. Las fotografías y recursos visuales se sirven por separado.

## Estado y límites

- **Sin directo garantizado:** la fecha de la última ingesta determina la actualidad de los datos. Cada publicación incluye los datos disponibles al generar la copia.
- **Cobertura parcial:** estadísticas, coordenadas de tiros y pases varían por proveedor y encuentro. Un contador de pases no equivale a disponer de las coordenadas de cada pase; la reconstrucción de jugadas no es vídeo real.
- **Modelos probabilísticos:** el laboratorio y la NBA Cup incluyen aproximaciones documentadas; los partidos hipotéticos no se incorporan al calendario real. El modelo de tiros no utiliza tracking defensivo.
- **Fotografías:** la selección y la disponibilidad por temporada se documentan en el catálogo. Las fuentes y licencias pertenecen a cada imagen; el crédito no implica autorización de reutilización.
- **Trabajo futuro:** ampliar la evaluación temporal, estudiar la calibración extrema y mejorar la cobertura conforme se publiquen nuevos datos.

## Código y documentación

**[Índice de documentación](docs/README.md)** · **[Marcador por dentro: explicación y mapa de archivos](docs/guia-explicada.md)**. La guía distingue aplicación web, procesamiento de datos, modelos y publicación, e indica qué archivo consultar para cada cambio.

```text
01-dashboard-deportes/
  src/sports_dashboard/       Ingesta, validación y cálculos de fútbol
    football/                 Variables, modelos, simulación y exportación de xG
    football_history.py       Importación histórica reanudable
    nba/                      Importación, características, modelos y simulación
  sql/                        Esquemas PostgreSQL
  tests/                      Pruebas Python y datos de prueba
  scripts/                    Actualización de datos y publicación de la demo
  data/                       Correspondencias entre proveedores
  docs/img/                   Capturas de la web para este README
  web/
    src/app/                  Páginas y rutas de servidor de Next.js
    src/components/           Interfaz, gráficos y controles React
      immersive/, fichas/     Simulador, lupa, quiniela, plantilla y piezas de cada ficha
      landing/, recreation/   Recorrido de la portada y repeticiones de tiros
    src/lib/                  Consultas, métricas y catálogos
    public/photos/clubs/      Fotografías seleccionadas
    public/textures/          Campo de fútbol y cancha NBA
docs/
  analisis/                   Dominio, contexto, casos de uso y prototipado
    diagramas/                PlantUML editable, SVG y script de renderizado
    prototipos/               Maquetas SVG y recorrido HTML
```

| Documento | Contenido |
|---|---|
| [Guía del proyecto](docs/guia-explicada.md) · [Web](01-dashboard-deportes/web/README.md) | Arquitectura, rutas y orientación por los archivos. |
| [Fútbol](01-dashboard-deportes/README.md) · [Datos de jugadores](docs/futbol/datos-de-jugadores.md) | Fuentes, ingesta, cálculos y cobertura. |
| [Modelos de fútbol](01-dashboard-deportes/docs/football-models.md) · [Archivo histórico](01-dashboard-deportes/docs/football/datos-historicos.md) | Poisson, Ridge, xG, simulación y cobertura por temporada. |
| [NBA](docs/nba/metodologia.md) · [Lectura de gráficos](docs/nba/lectura-de-graficos.md) | Variables, evaluación e interpretación de probabilidades. |
| [Análisis y diseño](docs/analisis/README.md) · [PlantUML](docs/analisis/diagramas/README.md) | Modelo del dominio, contexto, 12 casos de uso y prototipado. |
| [Revisión de interfaz](docs/qa/2026-12-04-modelos.md) | Revisión del 4 de diciembre: rutas y estados probados, accesibilidad automática y límites de la revisión. |
| [Diseño](docs/diseno/sistema-visual.md) · [Fotografías](01-dashboard-deportes/docs/fotografia-clubes.md) | Identidad visual, selección y procedencia de las imágenes. |
| [Despliegue](01-dashboard-deportes/docs/demo-sin-neon.md) · [CI](.github/workflows/ci.yml) | Vercel, copia privada y comprobaciones automáticas. |

GitHub Actions ejecuta lint, tipos, pruebas y compilación; las pruebas de integración utilizan una base separada. Las capturas de esta página se tomaron de la interfaz real el 25 de diciembre de 2026.
