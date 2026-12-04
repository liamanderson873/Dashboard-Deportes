# Football projections and palettes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Mostrar balance y posición proyectados con identidades visuales aprobadas por sección.

**Architecture:** Ampliar la simulación Poisson existente y sus informes derivados; consumir campos opcionales validados en React. Aplicar tokens CSS por marcador de ruta, con prioridad para las superficies de lectura y clubes.

**Tech Stack:** Python/NumPy/PostgreSQL, Next.js/React/TypeScript, CSS, pytest/Vitest.

**Spec:** ../specs/2026-12-04-football-projections-palettes.md

## Global Constraints
- Índigo en Laboratorio, azul petróleo en Estadísticas, césped actual en Clasificación.
- Balance final = jugado + pendiente; nulos no son cero.
- No entrenar modelos nuevos ni modificar NBA para añadir estos resultados.

## Review Focus
- Informes antiguos sin medias: conservar probabilidades, mostrar ausencia en proyección.
- Balance inicial no nulo: no perder victorias anteriores.
- Partidos completos: suma de victorias y derrotas, empates dobles y puntos coherentes.
- Cambio de ruta: estilos de club/NBA no heredan la paleta equivocada.
- Móvil: tabla desplazable con cabeceras, foco y cifras legibles.

## Task 1 — Simulación y actualización
- [x] Ampliar football/simulation.py y construcción del balance en train.py.
- [x] Añadir pruebas de invariantes y refrescar informes locales sin nuevo entrenamiento.

## Task 2 — Tabla y compatibilidad
- [x] Ampliar football-models.ts, extraer FootballProjectionTable.tsx e integrar selector de vista en FootballModels.tsx.
- [x] Probar orden, validación de campos y lecturas antiguas.

## Task 3 — Paletas
- [x] Añadir marcador de sección en LeagueHeader.tsx y tokens en globals.css; preservar ámbito de clubes/NBA.
- [x] Verificar colores/contraste, escritorio, móvil y navegación entre secciones.

## Task 4 — Entrega
- [x] Pruebas pertinentes, lint, tipos/build y revisión de navegador.
- [x] Abrir versión local final y documentar resultados.


## Resultado y decisiones

- 385 pruebas web y 174 Python correctas; lint, tipos/build y pruebas de contraste correctas. Ajuste posterior de texto al usuario comprobado con 21 pruebas del módulo.
- Browser QA real: fondos/sidebar azul petróleo e índigo, restauración del verde y temas de club/NBA al navegar, sin errores de ejecución. Tabla con 22/20/18 equipos, balance y posición reales. En móvil la tabla de 740px se desplaza dentro de un contenedor de316px y la página conserva390px.
- Ruling: el loader CSS de esta instalación no exporta las clases de módulos CSS; usar FootballProjectionTable.css con nombres aislados. Comprobado en producción.
- Ruling: no publicar una proyección final de LaLiga con dos equipos que solo tienen37partidos válidos. El proveedor conserva un Rayo–Athletic cancelado sin sustituto; se muestra la causa. Las otras cinco ligas tienen34/38/42partidos por equipo y las previsiones de partidos permanecen disponibles.
- Los informes locales se recalcularon con tasas existentes. No hubo otro entrenamiento, llamadas a API, modificaciones NBA ni publicación en GitHub/Neon.
