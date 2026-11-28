# Marcador Visual — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** aplicar la dirección visual aprobada a fútbol y NBA y conectar la exploración de gráficos con fichas y partidos.
**Architecture:** conservar consultas, modelos y rutas. Compartir navegación primaria y superficies visuales; componentes cliente pequeños para selección, densidad y comparación de escenarios. Sin dependencias nuevas.
**Tech Stack:** Next.js 16.4, React 19, TypeScript, Tailwind 4, SVG, Vitest/jsdom.
**Spec:** docs/historial/especificaciones/2026-11-28-marcador-visual.md

## Global Constraints
- Claro para lectura, oscuro para análisis; verde bosque fútbol, azul noche/cobre NBA.
- Conservar geometría original y cobertura real. Ningún dato ausente se convierte en cero.
- Navegación táctil y teclado, foco visible, movimiento reducido. No cambiar esquema o ingesta.
- Publicación existente a main/Vercel, autorizada en esta conversación.

## Review Focus
- 375 px y 1440 px: navegación sin tapar controles; estadísticas visibles temprano.
- Un partido sin la métrica deja hueco y no pierde su identidad en selección.
- Selección fijada en scatter no se sustituye por un hover al comparar.
- Densidad agrega solo tiros visibles válidos y explica que mide frecuencia, no acierto.
- Comparación de simulación representa resultado calculado frente a baseline, nunca condiciones pendientes.

### Task 1: shell y jerarquía común
Files: PrimaryNav.tsx (nuevo), NbaHeader.tsx, LeagueHeader.tsx, SectionNav.tsx, SiteBand.tsx, ProfileNav.tsx, globals.css.
Interface: PrimaryNav({items:{href,label,icon,active}[],label,sport}) renders existing semantic routes. Desktop sidebar, mobile compact navigation; existing aria labels/current states survive.
- [ ] Crear componente compartido, compactar cabecera/contexto y navegación de fichas; cuatro KPIs principales antes de detalles.
- [ ] Verificar enlaces mediante tests existentes y navegador con datos reales.
- [ ] Commit del shell.

### Task 2: exploración de jugadores NBA
Files: NbaTrends.tsx, NbaScatter.tsx, NbaScatterParts.tsx, NbaScatterChart.tsx, NbaProfile.tsx; VisualInteractions.test.tsx.
Interfaces: NbaTrends({lines,kind,season}) selecciona un gameId y enlaza /nba/{season}/partido/{id}; datos de TrendLine existentes. ScatterDetail añade comparar jugador mediante URL del comparador existente, y selección fijada tiene prioridad sobre hover.
- [ ] Prueba que seleccionar partido actualiza detalle y enlace, incluso tras cambiar métrica/periodo; prueba de selección fijada y filtros.
- [ ] Añadir tarjeta de selección y composición gráfico/contexto; filtros avanzados agrupados y resumen visible.
- [ ] Tests específicos y commit.

### Task 3: mapas y superficies deportivas
Files: NbaShotMap.tsx, FootballShotMap.tsx, FootballPlayerActivity.tsx, FootballMatchStats.tsx, shot-density.ts (nuevo), shot-density.test.ts.
Interface: densityBins(points:{x,y}[],size:number) returns x/y/count without changing coordinates; finite and bounds checked at call site. Frequency mode and point mode, keyboard controls and exact table remain.
- [ ] Pruebas de agregación, bordes y datos inválidos.
- [ ] Paneles oscuros acotados con tokens contrastados, densidad y leyenda; mantener filtros y detalle de tiros.
- [ ] Tests y commit.

### Task 4: comparadores, tablas y escenarios
Files: NbaLaboratory.tsx, ScenarioComparison.tsx (nuevo), NbaWorkbench.tsx, PlayerProfile.tsx, tablas existentes/CSS, VisualInteractions.test.tsx.
Interface: ScenarioComparison({rows,baseline,teams,mode,selectedTeam}) visualizes probabilities [0,1] and difference in percentage points. No new request or simulation math.
- [ ] Prueba de baseline, escenario, ceros y diferencias negativas.
- [ ] Ranking de probabilidades y contexto comparador; mantener tabla exacta y controles para quitar/restablecer resultados.
- [ ] Tests y commit.

### Task 5: verificación y publicación
- [ ] lint, typecheck, suite completa y build; móvil/desktop, links, contraste y JS errors.
- [ ] Revisor independiente del conjunto; corregir fallos importantes con prueba RED→GREEN.
- [ ] Actualizar README y doc de referencias; publicar y comprobar CI/Vercel/demo.

## Execution record
Plan y spec preparados; fuentes revisadas, diseño aprobado, Next.js docs y AGENTS leídos.

### Avance verificado
- Shell compartido y contraste de las dos superficies: navegación lateral ≥1280px y barra compacta por debajo. Cuatro métricas iniciales; contexto secundario conservado.
- Selección de partidos en tendencias: prueba falló sin selector y pasó con detalle/enlace y métrica ausente. Fútbol conecta barra de pases con filtro de partido.
- Densidad: pruebas fallaron por módulo ausente; pasó con límites inclusivos, negativos de cancha y rechazo de coordenadas inválidas.
- Comparación de escenarios: prueba falló por componente ausente; pasó con baseline, cero y diferencias negativas. No modifica cálculos ni peticiones.
- Suite inicial de 226 tests, lint y tipos correctos. Navegador real: estadísticas NBA empiezan a 346px en escritorio, frente a la cabecera/navegación dominante anterior; sin desbordamiento horizontal en 375px.
- Revisión independiente final: un fallo importante (marcadores de tiros NBA no seleccionaban detalle). Prueba de toque/teclado falló antes del arreglo; después pasa. No hay menores diferidos. Aspectos visuales y despliegue reservados por el revisor los verifica el implementador.
- Compilación inicial interrumpida por EPERM en un directorio generado de Next.js. Se retiró solo esa salida generada, verificando su ruta, y se repite build.

- Final: fixed selección de tiro NBA — `opens shot details by touching a marker and by keyboard, linking to its game` RED→GREEN; SVG ahora expone controles y mantiene selector/tabla.
- Final: fixed hidratación del scatter observada en navegador — `hydrates the server-rendered scatter without regenerating the chart` RED→GREEN; títulos SVG se renderizan como una sola cadena. También se corrigió el título del gráfico de pases y su escala se adapta al ancho disponible.
- Final: suite 228/228, lint y compilación de producción correctos. Sin cambios de datos, modelos, API, dependencias ni configuración de despliegue.

- Verificación final del build de producción en puerto temporal 3116: scatter sin errores/avisos de consola, selección con flechas/Enter y enlace al comparador; detalle táctil de tiros y enlaces a partidos; 375px sin desbordamiento horizontal. Puerto de desarrollo del usuario 3000 conservado.
- Revisor independiente: sin hallazgos menores ni decisiones pendientes; selección de tiros corregida y cubierta. Verificación de las áreas reservadas por el revisor completada por el implementador.

### Segunda iteración: datos y descubrimiento
- Ruling: ampliar la iteración aprobada al conjunto de tablas y gráficos tras la petición explícita del usuario; conservar paletas y fuentes reales. El primer cambio dejó herramientas ocultas según la sección activa.
- Goleadores, comparadores y jornadas siempre visibles mediante ToolNav; herramientas NBA accesibles desde sus fichas. Eliminar subnavegación duplicada.
- Clasificación y goleadores: búsqueda sin tildes, orden y restablecer; conservar puesto original y zonas al filtrar. Goleadores añade líderes y título explícito.
- Tablas compartidas: cabecera oscura, jerarquía numérica, filas más legibles, foco/hover y columna de jugador fija en móvil. NBA añade barras con escala por columna y orden ascendente/descendente con ausentes al final.
- Gráficos: leyenda interactiva de temporadas, al menos una serie visible; área tenue por segmento en tendencias NBA sin unir huecos.
- Pruebas RED→GREEN: accesos desde cuatro secciones, búsqueda/restablecer, posición conservada al ordenar, series de evolución, orden NBA con nulos al final y sincronización de cabecera/selector/URL. Ajustado test previo que exigía ocultar goleadores.
- Revisión independiente final: sin regresiones importantes ni menores diferidos. Suite 237/237, lint, tipos y build correctos. Pendiente: última revisión móvil del build y publicación.
