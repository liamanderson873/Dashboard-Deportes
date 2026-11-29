# Statistics and Entity Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Centro de estadísticas completo de fútbol con navegación de entidades coherente.
**Architecture:** Funciones puras de ranking y cobertura, consulta de estadísticas de equipo BSD y página dinámica. Un explorador cliente comparte la muestra entre tabla, líderes y gráfico; URL como estado navegable. Enlaces de entidades explícitos, sin equiparar IDs de fuentes distintas.
**Tech Stack:** Next.js 16, React 19, TypeScript, PostgreSQL, Vitest, CSS existente; sin dependencias nuevas.
**Spec:** docs/superpowers/specs/2026-11-29-statistics-navigation-design.md

## Global Constraints
- Datos importados, sin directo ni nuevas API; fuentes y xG separados.
- Ausentes no son cero. Empates comparten puesto y transferidos se calculan por equipo seleccionado.
- Cinco accesos principales en móvil; conservar rutas históricas y funcionalidad.
- Ejecutar suites DB secuencialmente sobre sports_test. Publicación GitHub/Vercel ya autorizada.

## Review Focus
- Orden ascendente conserva ausentes fuera del ranking; ceros válidos y empates no desaparecen.
- Equipo seleccionado usa sus actuaciones y minutos cubiertos, no los del otro equipo.
- xG estimado/proveedor y porcentajes no se agregan de forma incorrecta.
- Atrás/adelante restaura filtros y retorno desde ficha rechaza URLs externas.
- Mismo nombre con distintos IDs de proveedor nunca conduce a otro jugador.

### Task 1: ranking y agregación
Files: web/src/lib/statistics.ts, statistics.test.ts; web/src/lib/queries/statistics.ts, statistics.test.ts.
Interfaces: StatisticsState, RankingRow, TeamObservation; playerRanking(data,state), teamRanking(standings,teams,observations,state), parseStatistics(URLSearchParams), statisticsQuery(state), safeStatisticsReturn(path,base). Query getTeamObservations(sql,competition,season) returns TeamObservation[].
- [ ] Pruebas RED de empate, cero/nulo, traspaso y 180 minutos cubiertos; precisión ponderada, medias, origen xG y no finalizados/futuros.
- [ ] Implementar funciones puras sobre aggregatePlayers y teamStat. Resultados de liga reutilizan StandingRow.
- [ ] Consultas solo partidos finalizados pasados y schema opcional. Probar con sports_test.
- [ ] Tests específicos GREEN y commit.

### Task 2: explorador y rutas
Files: StatisticsExplorer.tsx, StatisticsResults.tsx, StatisticsExplorer.test.tsx; app/[competition]/[season]/estadisticas/page.tsx; goleadores/page.tsx; ScorersTable.tsx.
Consumes interfaces Task 1. Explorer({data,standings,observations,base,initial,contextLinks}) uses native controls, top 10 chart/table/leaders same RankingRow[].
- [ ] RED: cambiar métrica/filtros actualiza gráfico y tabla, nulos explicados; historial restaura filtros; enlaces de vuelta seguros.
- [ ] Categorías y selector de métrica con disponibilidad, modos, filtros, reset, carga de 50 filas y estados vacíos. URL pushState en acciones y popstate; enlaces de liga/temporada mantienen selección con filtros de equipo reiniciados entre ligas.
- [ ] Página con consultas paralelas read-only. /goleadores redirige al ranking nuevo; bloque fuente histórica sin ordenar asistencias y con Buscar ficha.
- [ ] Tests GREEN y commit.

### Task 3: arquitectura de navegación
Files: sections.ts, navigation.ts, es.ts, NavIcon.tsx, SectionNav.tsx, ToolNav.tsx, ProfileNav.tsx; StatisticsReturn.tsx; tests existentes y nuevos.
- [ ] RED de cinco destinos, Estadísticas persistente y enlaces a Seguimiento/Mi once dentro de Mi espacio.
- [ ] Añadir SectionId estadisticas, menú Liga/Partidos/Estadísticas/Jugadores/Mi espacio. Mantener URLs personales. Destino contextual en explorador y perfiles; conservar clasificación/calendario/jornadas sin duplicación.
- [ ] Enlaces de retorno de rankings solo a la misma liga/temporada, con query restaurada.
- [ ] Tests GREEN y commit.

### Task 4: enlaces de entidades
Files: PlayerProfile.tsx, PlayerWorkbench.tsx, LineupPitch.tsx, FootballShotMap.tsx, FootballPlayerActivity.tsx, partidos/[matchId]/page.tsx; NbaPersonal.tsx, NbaPlayers.tsx, NbaScatterParts.tsx, NbaShotMap.tsx y página NBA de partido según auditoría.
- [ ] Auditar nombres contra ID de origen y separar selección de gráfico/alineación del enlace Ver ficha.
- [ ] RED de casos representativos en comparador, alineaciones y detalles de tiro; nada de enlaces inferidos por nombre.
- [ ] Arreglar nombres sin enlace con ID conocido. Fuente histórica usa búsqueda explícita cuando no existe mapa verificado.
- [ ] GREEN, lint, tipos y commit.

### Task 5: verificación y publicación
- [ ] Revisión fresca de la rama por un revisor; corregir importantes con RED→GREEN, ledger de rulings.
- [ ] Suite completa, build, móvil 375px/escritorio, enlaces, historial y errores de consola.
- [ ] README y docs, commit/push HEAD:main, CI y Vercel; smoke público.

## Execution ledger
Pre-flight: Task 1 exports RankingRow/StatisticsState consumed by Task 2; URLs produced by Task 2 validated by Task 3. No conflicting contracts. Task 4 preserves selection actions and adds separate links.
Ruling: ejecución inline y publicación siguen autorizadas por el usuario; no abrir otra aprobación del plan tras «adelante».


### Ledger de implementación
- Task 1 complete: core y consulta 8490f4b. RED→GREEN de empates, ausencia/cero, traspasos, minutos cubiertos, porcentajes ponderados, xG por origen y filtro temporal/competición de consulta.
- Task 2 complete: explorador, gráfico, líderes, tabla y ruta; consulta histórica sin ordenar asistencias. RED→GREEN de coherencia de muestra, popstate, retorno y sincronización de enlaces de liga. Ruling: suscripción explícita a cambios de URL porque el hook de navegación conservaba el snapshot anterior con pushState en el navegador probado.
- Task 3 complete: cinco destinos y Mi espacio con ambas herramientas. Enlaces contextuales conservan métrica/vista y reinician equipo entre contextos para evitar IDs de otra liga.
- Task 4 complete: comparadores, alineaciones (selección separada de enlace), líderes scatter, tiros y plantilla histórica. Las entidades de fuente legacy ofrecen Buscar ficha y nunca adivinan un ID BSD.
- Revisión independiente: un importante, faltaba retorno del ranking en fichas de equipo. RED→GREEN en cabecera compartida usada por equipos/jugadores. Sin menores diferidos. Implementador corrigió también selector xG solo estimado y guardó enlace de equipo únicamente si existe clasificación de esa temporada para evitar un perfil sin partidos.
- Verificación final: 251/251 pruebas, lint, tipos y build correctos. Producción local en 3117 sin errores de consola; historial restaura Asistencias; contexto de liga conserva filtros; ranking de xG de equipos → perfil → retorno filtrado; 375px sin desbordamiento, tarjetas y foco legibles. Un EPERM en salida antigua de Next.js se resolvió retirando únicamente ese directorio generado tras verificar su ruta. Pendiente: publicación/CI/Vercel. Sin cambios de DB, ingesta, modelos, dependencias ni credenciales.
