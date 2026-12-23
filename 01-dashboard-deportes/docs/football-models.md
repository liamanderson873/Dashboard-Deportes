# Modelos de fútbol: contrato y límites

## Objetivo

Experimentos reproducibles para estimar goles y remates de equipos, dificultad de tiros y posiciones finales de liga. Son resultados estadísticos para explorar fútbol, no garantías. No sustituyen los modelos NBA ni reutilizan sus conjuntos de entrenamiento.

## Datos y variables

Se utiliza exclusivamente `bsd_matches`, con licencia BSD para desarrollo y evaluación de modelos. El importador CSV `match_stats` no entra en estos entrenamientos. El código no solicita datos al proveedor durante el entrenamiento o al abrir una página.

Los modelos de goles y remates usan localía, medias de los diez últimos partidos anteriores del equipo y su rival, y descanso limitado a treinta días. El modelo de goles excluye las medias de remates para no confundir la antigüedad de las temporadas con la ausencia de esa estadística. Los resultados de encuentros simultáneos se incorporan después de generar todas las variables de ese bloque de inicio. Se exigen tres partidos previos de cada equipo para las muestras de entrenamiento.

El modelo de tiro utiliza distancia y ángulo aproximados, lateralidad de la posición, minuto, localía, parte del cuerpo y situación. **No utiliza** xG del proveedor, xG a puerta, resultado del tiro, coordenadas finales en portería, ubicación de bloqueo o información del defensor. Excluye autogoles y tandas de penaltis.

La geometría usa un campo supuesto de 105×68 metros y la portería más cercana. La dirección de ataque no está confirmada: un tiro desde campo propio podría representarse incorrectamente. Es una limitación explícita de este prototipo, no una normalización verificada del proveedor.

## Entrenamiento y evaluación

- Remates: regresión lineal regularizada Ridge, frente a media de entrenamiento y forma reciente.
- Goles: regresión Poisson regularizada; MAE/RMSE y probabilidades de victoria, empate y derrota mediante distribución Poisson independiente. Se evalúan log loss, Brier multiclase y fiabilidad por intervalos; no se aplica calibrador posterior.
- Tiros: regresión logística y gradient boosting de histogramas. Se elige el menor Brier **en validación**, y después se evalúan ambos sobre el test reservado. Se comparan con una probabilidad constante aprendida del entrenamiento. Se publican Brier, log loss, AUC y fiabilidad por intervalos.
- Cuando existen al menos tres temporadas anteriores a la actual con datos, las dos últimas se reservan para validación y test. Si no existen, el prototipo divide los bloques de inicio por orden temporal 70/15/15. Ningún tiro de un mismo partido ni fila de equipo de un mismo encuentro cruza particiones. La opción de historial permite limitar a temporadas recientes; descargar todo no obliga a entrenar con todo.
- Tras congelar las métricas, el modelo de producción se reajusta con todos los registros disponibles del intervalo seleccionado, incluida la temporada actual. Las métricas se refieren al modelo evaluado, no a una nueva prueba del reajuste. Las métricas son conjuntas para las competiciones disponibles: no deben presentarse como una evaluación independiente de cada liga o equipo.

## Simulación

El módulo genera goles Poisson para cada encuentro restante y acumula puntos, goles y el balance V–E–D en cada repetición. El balance final parte de las victorias, empates y derrotas realmente disputadas; se valida que los puntos iniciales coincidan con `3 × victorias + empates`. La posición media es la media de puestos entre simulaciones, mientras que el orden de la tabla proyectada se obtiene de los puntos esperados. Los decimales reflejan medias, no fracciones de un partido real. Los informes antiguos que no incluyen el balance inicial conservan las probabilidades y la posición media, pero no reciben victorias o derrotas inventadas. Mantiene fijas las tasas previstas; no anticipa futuras alineaciones, lesiones ni cambios de forma.

Los desempates aproximados usan puntos, diferencia y goles a favor. No implementan enfrentamientos directos ni sanciones; un empate restante se resuelve aleatoriamente con semilla fija. Para Segunda se publican probabilidades de ascenso directo, puestos 3–6 y descenso; **no** probabilidades de ganar el playoff o de ascender desde él. La simulación se retiene si hay encuentros pasados sin resolver en el calendario importado, para no omitirlos silenciosamente.

## Publicación y reproducibilidad

`sports_dashboard.football.train` guarda los artefactos locales en `data/external/football-models/`, una ruta excluida de Git. Los modelos serializados son locales: no cargar artefactos `joblib` descargados de terceros. Los informes incluyen fecha, versiones, hashes de código y datos, muestras y fronteras temporales.

La opción `--resimulate` vuelve a calcular únicamente la simulación con las tasas de goles ya guardadas y el balance real disponible. Conserva la fecha del entrenamiento, las métricas, las predicciones y los archivos de pesos; registra `simulation.simulated_at` por separado. Si falta una tasa para un partido pendiente, cambia su identidad o hay encuentros pasados sin resolver, retiene la nueva simulación. Para las seis ligas actuales también se comprueba que cada equipo tenga un partido en casa y otro fuera contra cada rival: una cancelación sin sustituto no se presenta como un calendario final completo. El motivo se publica en `simulation_unavailable_reason`. No llama a proveedores ni vuelve a entrenar.

La publicación opcional escribe únicamente informes y predicciones derivados en `football_model_reports(comp, season, report, updated_at)`. La interfaz consume ese JSON y no ejecuta entrenamientos. Los datos crudos de BSD no se redistribuyen en GitHub.

Fuentes: [licencia BSD](https://sports.bzzoiro.com/docs/api-license/), [campos y cobertura BSD](https://sports.bzzoiro.com/docs/football/events/).


## Evaluación ejecutada el 18 de diciembre de 2026

Los valores completos y las fechas de separación se guardan en [evaluacion-2026.json](football/evaluacion-2026.json). Son resultados conjuntos, no una evaluación independiente de cada club o liga.

| Modelo | Prueba reservada | Modelo | Referencia constante |
| --- | --- | --- | --- |
| Goles Poisson | 2.210 partidos de 2025–26, dos filas por partido | MAE 0,917 goles por equipo | MAE 0,969 |
| Remates Ridge | 196 partidos posteriores al entrenamiento, con cobertura parcial | MAE 3,968 remates por equipo | MAE 4,580 |
| xG, logística elegida en validación | 8.924 tiros de 2025–26 | Brier 0,08167; AUC 0,7684 | Brier 0,09522 |

Para goles, la comparación de todo el historial frente a las últimas diez/cinco temporadas seleccionó diez temporadas mediante el MAE de validación. Para xG se entrenó con la muestra de 2023–24 y se validó con 2024–25; el test fue 2025–26. Remates no dispone todavía de tres temporadas anteriores con suficiente estadística de equipo, y utiliza una separación temporal por bloques de inicio de partido: sigue siendo un prototipo, aunque existan mapas de tiros de tres temporadas anteriores. Ninguna de estas mejoras convierte las predicciones en resultados garantizados.


## Escenario provisional de LaLiga

Un encuentro aplazado puede simularse sin conocer su nueva fecha. El calendario importado marca el Rayo–Athletic como cancelado y no publica un sustituto; la simulación estricta permanece sin publicar. La interfaz ofrece, por decisión expresa del usuario, un escenario provisional que supone que ese emparejamiento se disputará como pendiente para completar los 38 partidos.

`football.provisional` utiliza las tasas guardadas para el resto del calendario y el modelo Poisson local ya entrenado para el encuentro supuesto. El descanso desconocido se pasa como valor ausente al imputador ajustado durante el entrenamiento. No se asigna ni confirma una nueva fecha, no se reentrena y no se cambian partidos ni resultados en las tablas de origen. El informe conserva `simulation=null` y almacena el escenario separado en `provisional_simulation`, con `kind`, supuestos y encuentros asumidos. Se puede ocultar en la interfaz.

Las zonas de clasificación actual y proyectada comparten las bandas BSD verificadas de 2026–27. Diferencian Champions directa/previa, Europa League, previa de Conference, permanencia directa/promoción y ascenso directo/playoff. Las plazas europeas son orientativas mientras las copas y las plazas adicionales UEFA sigan sin resolverse; no se trasladan estas bandas al archivo histórico. La fuente y la fecha se conservan en `web/src/lib/football-zones-current.json`.

## xG propio en mapas de tiros

El selector «Fuente de calidad del tiro» de `FootballShotMap` alterna entre proveedor y modelo propio en partidos y perfiles: cambia puntos, detalle, repetición, tabla y suma de probabilidades filtradas. La suma indica cobertura y no sustituye al xG oficial del partido. El rótulo externo del perfil conserva su agregado identificado como «xG proveedor».

`football.export_shots` exporta el pipeline ajustado a `web/src/lib/football-xg-model.json`; el entrenamiento regenera esta exportación. La web aplica la misma mediana, normalización, categorías one-hot y función logística sin un servicio Python. El JSON identifica el SHA-256 del artefacto y su temporada. Las referencias sintéticas de `football-xg-reference.json`, calculadas por sklearn, comprueban paridad con TypeScript a doce decimales; no contienen tiros reales de entrenamiento.

Autogoles, tandas, coordenadas inválidas y tipos no admitidos quedan sin predicción; nunca se sustituyen por el proveedor. El resultado solo delimita tipos compatibles y no entra como variable. Categorías desconocidas y minutos ausentes siguen el pipeline. Se conserva la geometría aproximada a la portería más cercana y sus limitaciones; sin defensor ni dirección confirmada. El exportador rechaza otros estimadores: si una futura validación selecciona boosting hay que implementar y validar su formato antes de actualizar la web.


## Evaluación visual y comparación emparejada

Laboratorio → Cómo funcionan muestra MAE/Brier frente a referencias, medias estimadas/observadas y calibración interactiva. Las frecuencias incluyen intervalos descriptivos Wilson del 95 %, sin corregir la dependencia entre tiros del mismo partido. Los gráficos tienen ejes y tabla alternativa. NBA utiliza el mismo componente de calibración con sus propios metadatos de evaluación.

`football.refresh_evidence --publish` reconstruye los ajustes de evaluación con las particiones originales y comprueba identidad de muestra y MAE/Brier antes de añadir diagnósticos. No modifica los pesos de producción. Las futuras ejecuciones de `football.train` generan estos diagnósticos directamente. El resumen agregado está en [evidencia-2026.json](football/evidencia-2026.json).

Comparar xG utiliza solo tiros de test con valores válidos de ambas fuentes. Se puede agrupar por distancia, ángulo de apertura de portería y situación. No usa el modelo reajustado de producción sobre tiros que ya vio: vuelve al ajuste anterior al test. Las dos fuentes se puntúan sobre la misma muestra dentro de cada grupo. En la prueba actual hay 8.924 tiros emparejados y el proveedor tiene menor Brier; se desconoce su entrenamiento, por lo que no se afirma independencia ni superioridad universal.

## Historial prospectivo de fútbol

`football_prediction_history` conserva la primera emisión de cada versión por partido: emisión, instantánea del modelo como límite de corte, versión, probabilidades, goles medios e identidad de los equipos. Solo se insertan futuros partidos admitidos cuyo emparejamiento y fecha siguen coincidiendo con el calendario importado. Se rechazan emisiones sin zona horaria, instantáneas futuras y partidos ya iniciados, resueltos, cancelados o movidos respecto a la instantánea. `ON CONFLICT DO NOTHING` conserva el registro original.

`football.train --publish` registra los pronósticos al publicar. `football.history --season 2026` permite registrar los informes existentes con la fecha real de ejecución, sin backdating. La web muestra la primera emisión por partido y se une al resultado importado solo si este corresponde a los mismos equipos y su inicio es posterior a la emisión. No fabrica resultados para emisiones pendientes. Las métricas se calculan sobre la selección resuelta: Brier multiclase (suma de tres errores), log loss y MAE de goles por equipo.

El sincronizador publica el registro de forma acumulativa, sin borrar emisiones existentes ni sobrescribir las que tengan la misma clave. El rol público solo recibe SELECT sobre la nueva tabla. El historial comienza con 1.428 emisiones registradas el 4 de diciembre de 2026; todavía no constituye una evaluación prospectiva concluida. Las métricas crecerán al actualizar los resultados, sin que haga falta reconstruir el pasado.
