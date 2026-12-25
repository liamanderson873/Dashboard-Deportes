# Documentación de Marcador

**Empieza por [Marcador por dentro](guia-explicada.md)**: explica las herramientas, el recorrido de los datos y qué archivo corresponde a cada cambio. Este índice reúne las dos carpetas de documentación sin cambiar las rutas del código.

## 1. Entender el proyecto

| Documento | Para qué sirve |
|---|---|
| [Presentación principal](../README.md) | Qué ofrece Marcador y acceso a la demo. |
| [Guía explicada](guia-explicada.md) | Arquitectura sencilla, mapa de archivos y recorrido de lectura. |
| [Publicación de la demo](../01-dashboard-deportes/docs/demo-sin-neon.md) | Copia de datos, publicación en Vercel y recuperación. |
| [Alternativa con Neon](despliegue-demo.md) | Despliegue anterior con una base externa. |

## 2. Fútbol y NBA

| Documento | Contenido |
|---|---|
| [Dashboard de datos](../01-dashboard-deportes/README.md) y [datos de jugadores](futbol/datos-de-jugadores.md) | Fuentes, ingesta y cobertura. |
| [Modelos de fútbol](../01-dashboard-deportes/docs/football-models.md) | Variables, entrenamiento, evaluación y xG propio. |
| [Archivo histórico](../01-dashboard-deportes/docs/football/datos-historicos.md) | Temporadas disponibles y limitaciones. |
| [Metodología NBA](nba/metodologia.md) y [laboratorio](nba/laboratorio.md) | Modelos, simulaciones y supuestos. |
| [Lectura de gráficos NBA](nba/lectura-de-graficos.md) | Interpretación de estadísticas y visualizaciones. |

## 3. Aplicación, diseño y calidad

| Documento | Contenido |
|---|---|
| [Aplicación web](../01-dashboard-deportes/web/README.md) | Rutas y notas técnicas de Next.js. |
| [Sistema visual](diseno/sistema-visual.md) | Criterios de diseño. |
| [Fotografías de clubes](../01-dashboard-deportes/docs/fotografia-clubes.md) | Fuentes, fechas, selección y resolución. |
| [Revisión de interfaz](qa/2026-12-04-modelos.md) | Comprobaciones y sus límites. |
| [Seguimiento prospectivo de fútbol](qa/2026-12-09-pronosticos.md) | Primera muestra de resultados reales y contrato de evaluación. |
| [CI](../.github/workflows/ci.yml) | Definición ejecutable de las pruebas automáticas. |

## 4. Análisis y diseño

| Documento | Contenido |
|---|---|
| [Índice de análisis](analisis/README.md) | Dominio, contexto, casos de uso y prototipos. |
| [Modelo del dominio](analisis/modelo-del-dominio.md) | Entidades y relaciones. |
| [Diagramas de contexto](analisis/diagramas-de-contexto.md) | Actores y sistemas externos. |
| [Casos de uso](analisis/casos-de-uso.md) y [prototipado](analisis/prototipado.md) | Recorridos, alternativas y maquetas. |
| [Fuentes PlantUML y SVG](analisis/diagramas/README.md) | Diagramas editables y renderizados. |

## 5. Material histórico y guía personal

`historial/` conserva planes y especificaciones antiguos. `superpowers/` contiene propuestas y planes fechados de sesiones concretas. Se conservan como contexto: una casilla antigua no demuestra el estado actual de la aplicación.

La versión HTML personal está en `personal/marcador-por-dentro.html`, excluida de GitHub. Se genera desde `docs/guia-explicada.md` mediante `docs/renderizar_guia.py` para mantener una única fuente de texto. El HTML es autónomo, funciona sin internet y permite buscar secciones.
