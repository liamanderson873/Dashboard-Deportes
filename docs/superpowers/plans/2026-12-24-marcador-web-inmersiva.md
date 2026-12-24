# Marcador web inmersiva: plan

**Goal:** llevar la maqueta 5 a la web real sin quitar funciones.

**Architecture:** lógica pura en `src/lib` con tests, consultas en `src/lib/queries`, dos rutas binarias de tiros y componentes de cliente en `src/components/immersive`. La portada vive en `src/components/landing` y es lo único que carga Three.

**Tech Stack:** Next.js 16.4, React 19.3, TypeScript, Tailwind 4, three, motion, echarts, vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-24-marcador-web-inmersiva-design.md`

## Global Constraints

- Leer la guía de `node_modules/next/dist/docs/` antes de usar una API de Next.
- Datos reales siempre; sin datos, se omite la pieza o se explica.
- `prefers-reduced-motion`, 390 px sin desborde, objetivos de 44 px.
- No tocar `web/demo-data` ni publicar nada. Commit solo si se pide.

## Review Focus

- Temporada antigua sin informe ni tiros: la página se ve entera y sin huecos.
- Liga de 18 o 22 equipos: tabla, simulación y mapa de calor con ese tamaño.
- Partido del informe que ya se jugó: no se cuenta dos veces.
- `localStorage` bloqueado o corrupto: la quiniela funciona en memoria.
- Navegador sin WebGL: la portada se lee entera con la foto del estadio.

## Tareas

Estado: hechas la 1, la 2 y la 4. De la 3 está `shot-cloud.ts` con sus tests; faltan las tres rutas. Ninguna página usa todavía esta lógica.

- [x] **1. Lógica de temporada.** `src/lib/season-table.ts`: `tableAfter(teams, results, k, winPoints)`, `pointsSeries(teams, results, winPoints)`. Tests: orden por puntos, diferencia y goles; victoria a 2 puntos; `k` mayor que lo jugado.
- [x] **2. Simulador.** `src/lib/season-simulator.ts`: `createSimulator({teams, fixtures, seed, fixed}) → {runs, positions, step(n)}`. Tests: misma semilla igual resultado; cada fila y columna suma `runs`; un resultado fijado se cumple; 18 equipos; sin partidos pendientes el orden es el actual.
- [x] **3. Tiros.** `src/lib/shot-cloud.ts`: `encodeCloud`/`decodeCloud`. Rutas `/api/shots/football/[season]`, `/api/shots/nba/[season]` y `/api/shots/football/[season]/player/[id]`. Tests: ida y vuelta, coordenadas nulas, temporada no válida 404.
- [x] **4. Quiniela.** `src/lib/forecast-picks.ts`: `parsePicks`, `setPick`, `modelPick`, `verdict`. Tests: dato corrupto, límite, empate de probabilidades.
- [x] **5. Perfil.** radar en `PlayerPlots.tsx` con `percentile` de `src/lib/player-analytics.ts`: percentiles por 90 minutos frente a jugadores de campo. Tests: empates, dato ausente distinto de cero.
- [x] **6. Consultas.** `src/lib/queries/immersive.ts`: resultados de temporada, repeticiones, pronósticos, portada. Tests con la base de pruebas.
- [x] **7. Base visual.** `immersive.css`, cabecera con foto y cifra, modo noche sin destello, barrido, entradas en Explorar.
- [x] **8. Portada.** Escena 3D y tramos.
- [x] **9. Liga, Partidos, Estadísticas.**
- [x] **10. Jugadores, Laboratorio, NBA, Mi espacio.**
- [x] **11. Comprobación.** vitest con base de pruebas, lint, tipos, build, recorrido con Playwright a 1440, 390 y movimiento reducido, axe, fluidez, revisión del cambio.
