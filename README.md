# Marcador · fútbol, NBA y análisis deportivo

[![CI](https://github.com/liamanderson873/Dashboard-Deportes/actions/workflows/ci.yml/badge.svg)](https://github.com/liamanderson873/Dashboard-Deportes/actions/workflows/ci.yml)

**Una aplicación web para explorar equipos, jugadores y partidos de las cinco grandes ligas europeas, Segunda División española y la NBA.** Combina estadísticas reales, gráficos interactivos y modelos de aprendizaje automático para estudiar resultados y probabilidades.

**[Ver la demo](https://marcador-xi.vercel.app)** · [Fútbol](https://marcador-xi.vercel.app/pd/2026) · [NBA](https://marcador-xi.vercel.app/nba/2026) · [Arquitectura](#cómo-funciona) · [Modelos](#modelos-de-la-nba)

![Clasificación de LaLiga: césped, navegación lateral y filas con identidad de club](01-dashboard-deportes/docs/img/marcador-liga.png)

## Qué puedes explorar

### Fútbol

LaLiga, Segunda División, Premier League, Serie A, Bundesliga y Ligue 1. La temporada principal es **2026-27**; las páginas permiten cambiar a las temporadas históricas que están cargadas.

| Herramienta | Qué permite hacer |
|---|---|
| **Liga y equipos** | Buscar y ordenar la clasificación, ver la forma reciente, entrar en un club y comparar dos equipos con sus enfrentamientos directos. |
| **Centro de partidos** | Encontrar próximos encuentros, recorrer jornadas y abrir el análisis con alineaciones, eventos, estadísticas y tiros cuando el proveedor los ofrece. |
| **Estadísticas** | Explorar rankings de jugadores y equipos: goles, asistencias, tarjetas, xG y otras métricas; filtrar por equipo, posición, minutos y nombre; comparar totales, cifras por 90 minutos o por partido. |
| **Jugadores** | Consultar perfiles, percentiles, jugadores similares, evolución, mapas de tiros y pases intentados/completados por encuentro. Comparar dos jugadores y filtrar últimos 5/10 partidos o toda la temporada. |
| **Laboratorio de fútbol** | Consultar previsiones de goles y remates, xG experimental y simulaciones de la fase regular; clasificación proyectada con balance final V–E–D, puntos y posición media, además de probabilidades por objetivo. |
| **Mi espacio** | Seguir equipos y jugadores favoritos y construir un once con búsqueda por nombre y posiciones. |

La tabla, el podio y el gráfico de un ranking usan los mismos filtros. Hay 50 métricas de jugadores y 49 de equipos organizadas por categorías. Los conteos admiten totales, por partido y, para jugadores, por 90 minutos; los porcentajes conservan denominadores ponderados. La cobertura se indica por métrica: los nulos no se convierten en cero, aunque el proveedor puede devolver ceros por defecto.

El archivo gratuito contiene **288 combinaciones competición/temporada y 101.199 registros de partidos**. Incluye fechas desde 1965–66 según competición; Segunda, desde 2008–09. El detalle es parcial: **1.793 encuentros con actuaciones y 48.066 tiros**, concentrados en 2023–2026. Consultar [historial y cobertura](01-dashboard-deportes/docs/football/datos-historicos.md) y [modelos de fútbol](01-dashboard-deportes/docs/football-models.md).

| Identidad de club y fotografía | Rankings y gráficos |
|---|---|
| ![Ficha del Racing con fotografía de Pablo García y colores del club](01-dashboard-deportes/docs/img/marcador-racing.png) | ![Centro de estadísticas de fútbol con filtros y líderes](01-dashboard-deportes/docs/img/marcador-estadisticas.png) |

### NBA

| Herramienta | Qué permite hacer |
|---|---|
| **Equipos y partidos** | Consultar conferencias, resultados, calendario, box scores y métricas avanzadas como OffRtg, DefRtg, NetRtg, pace, eFG% y TS%, según cobertura. |
| **Perfiles y comparador** | Buscar jugadores, comparar sus estadísticas y explorar su forma reciente con barras o líneas, media de temporada y selección de un encuentro. La vista de temporada completa utiliza líneas para mantener legibles todos los partidos. |
| **Mapa de jugadores** | Cruzar dos métricas —por ejemplo, puntos por partido y TS%—, aplicar mínimos y condiciones, identificar cada equipo por color y fijar un jugador para consultar su perfil. |
| **Laboratorio** | Simular temporada regular, NBA Cup, play-in y playoffs; estimar opciones de entrar en playoffs, avanzar rondas y ganar el título; fijar resultados y comparar escenarios. |
| **Tiros y Mi NBA** | Explorar aciertos y fallos con su dificultad estimada por el modelo, seguir favoritos y construir un quinteto. |

| Comparativa de jugadores | Forma reciente |
|---|---|
| ![Mapa NBA con jugadores como puntos y estadísticas seleccionables](01-dashboard-deportes/docs/img/marcador-nba-mapa.png) | ![Forma reciente NBA con barras, media y partido destacado](01-dashboard-deportes/docs/img/marcador-nba-forma.png) |

![Laboratorio NBA con probabilidades y simulación de playoffs](01-dashboard-deportes/docs/img/marcador-nba-laboratorio.png)

## Una interfaz con identidad deportiva

El fútbol utiliza césped estilizado, líneas de campo y una barra lateral verde bosque. La clasificación conserva sus filas inclinadas, escudos, franjas de club y puntos destacados. Estadísticas usa azul petróleo y Laboratorio índigo, con superficies claras para leer tablas y gráficos; la clasificación conserva el césped verde. La NBA tiene su propia atmósfera de parquet y colores de franquicia.

En la temporada actual, las fichas de fútbol permiten elegir **Esta temporada / Momento icónico**. El archivo de temporadas anteriores conserva colores y escudos y no reutiliza esta colección de fotografías. Cada imagen tiene procedencia, fecha y encuadres para escritorio y móvil. La temporada de la fotografía se comprueba por separado de la temporada de los datos: una imagen histórica no se presenta como actual. El catálogo incluye **193 fotografías para los 96 clubes de las cinco grandes ligas de la temporada 2026-27**: una actual y otra icónica por club, más una alternativa de equipo para el Racing. La cobertura, las fuentes y las excepciones de resolución nativa se detallan en [fotografía de clubes](01-dashboard-deportes/docs/fotografia-clubes.md).

Los gráficos permiten seleccionar encuentros, activar series, consultar cifras y abrir tablas de valores. El botón **Explorar** reúne herramientas por liga y temporada; los perfiles incluyen migas de pan, accesos al equipo y enlaces a vistas relacionadas. Los favoritos, el once y el quinteto se guardan en el navegador, sin registro.

## Análisis y diseño del sistema

La documentación describe el dominio, las relaciones con otros sistemas y los recorridos de la aplicación. Los [diagramas PlantUML](docs/analisis/diagramas/README.md) incluyen fuentes editables `.puml` y versiones SVG que se pueden consultar directamente en GitHub.

| Apartado | Qué encontrarás |
|---|---|
| [1. Modelo del dominio](docs/analisis/modelo-del-dominio.md) | Entidades, relaciones, cardinalidades y reglas de negocio de fútbol, NBA y modelos predictivos. |
| [2. Diagramas de contexto](docs/analisis/diagramas-de-contexto.md) | Actores, sistemas externos, límites de Marcador y distribución de responsabilidades. |
| [3. Casos de uso y prototipado](docs/analisis/README.md#3-casos-de-uso-y-prototipado) | Catálogo y detalle de casos de uso, flujos alternativos, criterios de aceptación y maquetas vinculadas a las pantallas. |

## Cómo funciona

![Flujo general de datos y aplicación](docs/analisis/diagramas/flujo-general.svg)

[Editar fuente PlantUML](docs/analisis/diagramas/flujo-general.puml)

1. **Python importa y valida** equipos, partidos, jugadores y tiros. Las cargas se pueden repetir sin duplicar registros; pandas transforma las tablas y SQLAlchemy gestiona la persistencia.
2. **Los modelos se entrenan fuera de la web.** Sus metadatos y predicciones se guardan en PostgreSQL. El navegador no entrena modelos ni necesita claves de las API deportivas.
3. **Next.js reúne la web y su lógica de servidor.** El servidor consulta PostgreSQL, monta páginas y expone las rutas que necesita el simulador; React gestiona filtros, selecciones y gráficos interactivos en el navegador.
4. **GitHub y Vercel publican el código.** Subir a la rama conectada activa un despliegue. Los datos se actualizan por otra vía: los actualizadores locales pueden sincronizar la ingesta validada con Neon. Un cambio de código no importa estadísticas nuevas por sí solo.

| Parte | Stack utilizado |
|---|---|
| Ingesta y cálculo | Python, pandas, requests, SQLAlchemy y cliente `nba_api` |
| Aprendizaje automático | scikit-learn, NumPy y joblib |
| Aplicación web | Next.js 16, React 19, TypeScript, Tailwind CSS 4 y UI SDK |
| Datos y alojamiento | PostgreSQL, Docker para desarrollo local, Neon y Vercel |
| Calidad | pytest, Ruff, Vitest, Testing Library, ESLint, Playwright y GitHub Actions |

## Modelos de la NBA

### Probabilidad de ganar un partido

Una **regresión logística** estima la probabilidad de victoria local. Usa diferencias entre equipos en ataque, defensa y ritmo estimados, eficiencia de tiro, pérdidas, rebote ofensivo, tiros libres, forma previa y descanso, además del factor cancha y el contexto de playoffs.

Se utilizan diez temporadas completas, **2016-17 a 2025-26**, para el ajuste final de producción. La evaluación se realiza antes de ese reajuste, separando cronológicamente entrenamiento, validación y una temporada reservada de prueba. Las características de un partido solo incorporan información anterior a él.

### Dificultad estimada de un tiro

Un **HistGradientBoostingClassifier** combina árboles pequeños para estimar la probabilidad de acierto. Utiliza posición, distancia, ángulo, periodo, segundos restantes del cuarto y valor del lanzamiento. El ajuste final utiliza **2023-24, 2024-25 y 2025-26**.

La cifra describe la dificultad estimada con esas variables, no una garantía de acierto. **No incluye distancia al defensor ni reloj de posesión**, que no están disponibles en los registros individuales utilizados.

### Simulación Monte Carlo

El laboratorio repite la competición con resultados muestreados a partir de las probabilidades del modelo. La frecuencia con que un equipo alcanza cada fase se convierte en su probabilidad estimada. Los resultados fijados por el usuario crean escenarios condicionales; no son predicciones confirmadas.

### Evaluación registrada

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

- **Sin directo garantizado:** la fecha de la última ingesta determina la actualidad de los datos. El código publicado y la sincronización de Neon son procesos distintos.
- **Cobertura parcial:** estadísticas, coordenadas de tiros y pases varían por proveedor y encuentro. Un contador de pases no equivale a disponer de las coordenadas de cada pase; la reconstrucción de jugadas no es vídeo real.
- **Modelos probabilísticos:** el laboratorio y la NBA Cup incluyen aproximaciones documentadas; los partidos hipotéticos no se incorporan al calendario real. El modelo de tiros no utiliza tracking defensivo.
- **Fotografías:** la selección y la disponibilidad por temporada se documentan en el catálogo. Las fuentes y licencias pertenecen a cada imagen; el crédito no implica autorización de reutilización.
- **Trabajo futuro:** ampliar la evaluación temporal, estudiar la calibración extrema y mejorar la cobertura conforme se publiquen nuevos datos.

## Código y documentación

```text
01-dashboard-deportes/
  src/sports_dashboard/       Ingesta, validación y cálculos de fútbol
    nba/                      Importación, características, modelos y simulación
  sql/                        Esquemas PostgreSQL
  tests/                      Pruebas Python y datos de prueba
  scripts/                    Actualización y sincronización de la demo
  data/                       Correspondencias entre proveedores
  docs/img/                   Capturas de la web para este README
  web/
    src/app/                  Páginas y rutas de servidor de Next.js
    src/components/           Interfaz, gráficos y controles React
    src/lib/                  Consultas, métricas y catálogos
    public/photos/clubs/      Fotografías seleccionadas
    public/textures/          Campo de fútbol y cancha NBA
```

| Documento | Contenido |
|---|---|
| [Guía del proyecto](docs/guia-explicada.md) · [Web](01-dashboard-deportes/web/README.md) | Arquitectura, rutas y orientación por los archivos. |
| [Fútbol](01-dashboard-deportes/README.md) · [Datos de jugadores](docs/futbol/datos-de-jugadores.md) | Fuentes, ingesta, cálculos y cobertura. |
| [NBA](docs/nba/metodologia.md) · [Lectura de gráficos](docs/nba/lectura-de-graficos.md) | Variables, evaluación e interpretación de probabilidades. |
| [Diseño](docs/diseno/sistema-visual.md) · [Fotografías](01-dashboard-deportes/docs/fotografia-clubes.md) | Identidad visual, selección y procedencia de las imágenes. |
| [Despliegue](docs/despliegue-demo.md) · [CI](.github/workflows/ci.yml) | Vercel, Neon y comprobaciones automáticas. |

GitHub Actions ejecuta lint, tipos, pruebas y compilación; las pruebas de integración utilizan una base separada. Las capturas de esta página corresponden a la interfaz real, no a las maquetas de diseño.
