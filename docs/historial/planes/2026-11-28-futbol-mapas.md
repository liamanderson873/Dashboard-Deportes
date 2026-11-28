# Análisis visual de fútbol — Implementation Plan

> Ejecutar con executing-plans, con una revisión independiente al finalizar.

**Goal:** abrir el análisis de partidos y explorar tiros y pases individuales con datos importados.
**Architecture:** funciones puras validan JSONB existente; consulta por jugador, competición y temporada; componentes reutilizables de gráficos y filtros nativos. Sin nuevas API ni migraciones.
**Tech Stack:** Next.js, React, TypeScript, PostgreSQL, SVG, Vitest.
**Spec:** alcance aprobado: comparativa de equipos, mapa de tiros por jugador y gráficos de volumen/precisión de pases. Sin trayectorias de pases no disponibles.

## Global Constraints
Datos ausentes se muestran como desconocidos, no como cero. Coordenadas originales; excluir tandas, identificar autogoles. Temporadas y proveedores aislados. No exponer credenciales. Navegación accesible por teclado y móvil.

## Review Focus
Validación de coordenadas, filtro de partidos sin tiros, precisión ponderada y cobertura; consulta limitada al jugador y temporada. Conservar alineaciones, incidencias y navegación existente.

## Tasks
1. Normalización y pruebas de tiros, pases y estadísticas. Verificar casos nulos, ceros y geometría inválida.
2. Consulta de actividad individual y pruebas de aislamiento en base de prueba.
3. Mapa reutilizable, comparativa por tiempos y gráfico de pases; filtros de últimos 5/10/todos y partido. Tabla accesible con cifras exactas.
4. Integrar fichas y enlaces desde equipos; documentar funcionalidad.
5. Ejecutar lint, tipos, tests, build; comprobar navegador. Revisión independiente, corregir fallos relevantes, publicar y verificar despliegue.

## Execution record
- Normalización: pruebas iniciales fallaron por módulo ausente; implementación validada con 4 casos, nulos, ceros, geometría y autogoles.
- Consulta: prueba real en sports_test confirma aislamiento de jugador, competición, temporada, futuro y estado; conserva encuentros sin tiros y JSON inválido no rompe lectura.
- Interfaz: mapa compartido, comparativa por mitades, gráfica con eje numérico y precisión ponderada; enlaces desde equipos y navegación interna.
- Revisión independiente final: un hallazgo importante (resultado del tiro persistente al cambiar contexto). Corregido con filtro efectivo y prueba de rerender que falló antes de la corrección y pasó después. Suite completa 219/219.
- Aspectos reservados por el revisor, comprobados por el implementador: consulta PostgreSQL real de prueba; compilación de producción; vista real con datos locales de 2026-27, escritorio y móvil 375 px, sin desbordamiento horizontal en la ficha; filtros y tablas visibles. Sin mejoras menores diferidas.
- No se modificó el esquema ni se añadieron solicitudes al proveedor, dependencias o servicios de pago. La demo conserva sus datos importados y su actualización es independiente del despliegue de código.
