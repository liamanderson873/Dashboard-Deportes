# Football expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ampliar fútbol con estadísticas normalizadas, Segunda División, historial gratuito y modelos evaluados.

**Architecture:** Mantener PostgreSQL/Next y pipeline Python. Separar adquisición reanudable, adaptación a las tablas web y modelos con resultados verificables.

**Tech Stack:** Python, SQLAlchemy, pandas, scikit-learn, PostgreSQL, Next.js 16, React, TypeScript, Vitest/pytest.

**Spec:** ../specs/2026-12-04-football-history-statistics-models.md

## Global Constraints

- Fuentes gratuitas y licencia compatible; respetar límites.
- Las fotografías de temporada corresponden exclusivamente a la actual.
- No confundir nulos con cero, ni mezclar identidades de proveedores.
- Ningún cambio en entrenamiento NBA ni datos crudos BSD en GitHub.

## Review Focus

- Banquillo sin minutos: no aumentar denominadores.
- Porcentajes: no dividir por partidos ni minutos.
- Playoffs: no contaminar tabla regular.
- Datos históricos: no asignar plantillas o fotos actuales.
- Modelos: excluir variables posteriores al momento de predicción.

## Task 1 — Estadísticas

- [x] Ampliar player-analytics.ts/statistics.ts/queries/statistics.ts y componentes con métricas reales y modos correctos.
- [x] Probar cobertura por métrica, porcentajes ponderados, minutos cero y datos ausentes.

## Task 2 — Historial

- [x] Ampliar bsd.py y crear football_history.py con descubrimiento, fases, presupuesto, reanudación y manifiesto.
- [x] Probar identificación/mapeo y ausencia de plantilla actual en temporada antigua.
- [x] Ejecutar listados de todas las temporadas; detalles dentro de presupuesto y cobertura documentada.

## Task 3 — Segunda y navegación histórica

- [x] Añadir SD en competitions.ts, etiquetas, colores y rutas; ampliar rango de temporadas histórico.
- [x] Filtrar fases en clasificación y componentes relacionados; mantener fotos actuales solo en su temporada.
- [x] Probar navegación/tabla de SD e historial en navegador.

## Task 4 — Modelos

- [x] Crear football/features.py, models.py, train.py y simulation.py con artefactos y reporte local.
- [x] Probar validación temporal, exclusión de variables filtradas, simulación y métricas frente a referencias.
- [x] Entrenar con datos BSD disponibles, registrar limitaciones y mostrar resultados honestos.

## Task 5 — Integración

- [x] Ejecutar pruebas pertinentes de Python y web, lint, tipos y build.
- [x] Revisar páginas actuales/históricas, Segunda, estadísticas y resultados de modelos.
- [x] Documentar lo completado y cualquier límite de cuota o cobertura pendiente.


## Resultado verificado

- 288 combinaciones competición/temporada y 101.199 registros de partidos; 99.420 terminados de fase regular. Detalle parcial: 1.793 encuentros y 48.066 tiros.
- 50 métricas individuales y 49 de equipo; porcentajes ponderados y denominadores por métrica.
- Seis informes locales de modelos publicados en PostgreSQL; xG reservado por temporadas 2023/2024/2025. Goles selecciona últimas diez temporadas sobre validación. Remates sigue siendo prototipo temporal por bloques, porque su cobertura histórica es menor.
- 166 pruebas Python, 379 web, lint, Ruff, tipos y build correctos. Navegador: Segunda22equipos19temporadas, archivo2008/1969, jugadores, fotos actuales/archivo, laboratorio y NBA; sin errores de ejecución ni desbordamiento en móvil.
- Sincronización Neon verificada con --dry-run: 15 tablas/57.258 filas, rollback; ninguna publicación permanente. No commit/push en esta ampliación.
- Ruling: no ofrecer fotos actuales en archivo; no recopilar automáticamente todos los detalles en una ejecución. Los listados son completos respecto a temporadas anunciadas; el detalle se amplía con lotes reanudables y límites gratuitos.
