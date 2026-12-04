# Modelo del dominio

[Índice de análisis](README.md) · [Contexto](diagramas-de-contexto.md) · [Casos de uso](casos-de-uso.md)

Este modelo conceptual explica **qué información maneja Marcador y cómo se relaciona**. Las clases no equivalen necesariamente a tablas: la clasificación se calcula, los informes agrupan resultados en JSON y los favoritos viven en el navegador.

## Competición y actividad deportiva

![Dominio: competición y actividad deportiva](diagramas/dominio-deportivo.svg)

[Editar fuente PlantUML](diagramas/dominio-deportivo.puml)

Un jugador puede pertenecer a distintos equipos a lo largo del tiempo. La plantilla de una temporada y una actuación en un partido son conceptos diferentes: los registros históricos no se reconstruyen copiando la plantilla actual. Un tiro puede tener coordenadas sin que su autor esté identificado o enlazado a un perfil.

La relación de edición a plantilla representa la pertenencia que el proveedor permite reconstruir. No implica que haya fechas completas de contratos o traspasos. En NBA, la tabla de jugadores de temporada mantiene un equipo de referencia y las actuaciones conservan el equipo de cada partido.

## Estadísticas, predicciones y simulación

![Dominio: estadísticas, predicciones y simulación](diagramas/dominio-analitico.svg)

[Editar fuente PlantUML](diagramas/dominio-analitico.puml)

`EstimacionTiro` permite expresar que un mismo tiro tiene un valor del proveedor y otro del modelo propio, o que falta alguno de ellos. El valor observado «gol/fallo» pertenece al tiro, no a la predicción. Las simulaciones consumen predicciones y supuestos; no son otro modelo aprendido ni modifican el resultado real de un encuentro.

`ResultadoSimulacion` es un concepto común: los campos disponibles dependen del deporte y de la competición. El balance V–E–D corresponde a fútbol; la NBA no tiene empates. La clasificación media y las probabilidades de avanzar rondas tampoco son el mismo dato.

## Espacio personal

![Dominio: espacio personal](diagramas/dominio-personal.svg)

[Editar fuente PlantUML](diagramas/dominio-personal.puml)

El perfil local **no es una cuenta**. Fútbol y NBA usan espacios de almacenamiento separados: once de fútbol con once plazas y quinteto NBA con cinco. La cardinalidad `5..11` resume las dos variantes, no permite alineaciones de seis a diez plazas. No hay sincronización entre dispositivos.

## Reglas del dominio

| ID | Regla | Aplicación |
|---|---|---|
| RD-01 | Toda consulta se interpreta dentro de un deporte, competición y temporada. | Evita mezclar reglas, métricas e identificadores. |
| RD-02 | Un partido enfrenta a dos equipos con roles local/visitante; su estado determina si hay resultado utilizable. | Un partido pendiente no cuenta como derrota o empate real. |
| RD-03 | La fase regular se distingue de playoff y otras fases. | Los resultados de playoff no entran en la clasificación regular. |
| RD-04 | Ausencia de dato y cero son diferentes. | Se indica cobertura; los ceros por defecto del proveedor requieren cautela. |
| RD-05 | El modo de agregación usa el denominador apropiado. | Por partido; por 90 minutos en jugadores de fútbol; porcentajes con sus intentos disponibles. |
| RD-06 | Los identificadores de distintos proveedores no son intercambiables. | Se conserva su correspondencia explícita. |
| RD-07 | Las predicciones propias se identifican y no sustituyen al resultado observado. | El mapa distingue xG proveedor de probabilidad del modelo. |
| RD-08 | Una simulación provisional debe mostrar el supuesto que completa el calendario. | Un partido cancelado supuesto como pendiente no recibe una fecha confirmada inventada. |
| RD-09 | Las zonas de clasificación dependen de la liga y temporada verificadas. | Descenso, Europa, ascenso directo y playoff no se extrapolan a archivos desconocidos. |
| RD-10 | Una alineación personal no repite jugador y respeta las posiciones de cada plaza. | Las asignaciones incompatibles se rechazan. |
| RD-11 | Una fotografía tiene una fecha propia, independiente de los datos. | La colección actual no se aplica automáticamente a temporadas históricas. |

## Correspondencia con la implementación

| Concepto | Fuente real |
|---|---|
| Equipos, partidos, plantillas y actuaciones de fútbol | [schema.sql](../../01-dashboard-deportes/sql/schema.sql): tablas generales y espacio `bsd_*`. `Edicion` se expresa mediante competición/temporada y `bsd_seasons`, según la fuente. |
| Tiros de fútbol | `bsd_matches.stats.shotmap`, normalizado por [football-events.ts](../../01-dashboard-deportes/web/src/lib/football-events.ts). No hay una tabla independiente por tiro de fútbol. |
| Datos de NBA | [nba.sql](../../01-dashboard-deportes/sql/nba.sql): `nba_teams`, `nba_games`, `nba_players`, actuaciones, agregados y `nba_shots`. |
| Rankings y denominadores | [statistics.ts](../../01-dashboard-deportes/web/src/lib/statistics.ts). Los resultados se calculan para la selección; no se persiste un ranking por filtro. |
| Informes de modelos | `football_model_reports` y `nba_models`; [documentación de fútbol](../../01-dashboard-deportes/docs/football-models.md) y [NBA](../nba/metodologia.md). |
| Favoritos y alineaciones | [personal-state.ts](../../01-dashboard-deportes/web/src/lib/personal-state.ts) y [nba-personal.ts](../../01-dashboard-deportes/web/src/lib/nba-personal.ts). |

Los diagramas no declaran claves foráneas que el SQL no tenga. Las relaciones conceptuales se resuelven mediante consultas y validaciones cuando el almacenamiento no las impone directamente.
