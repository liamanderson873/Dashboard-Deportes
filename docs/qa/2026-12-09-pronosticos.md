# Primer cierre prospectivo de fútbol · 9 de diciembre de 2026

Se actualizaron calendarios y resultados de las seis competiciones de 2026–27 mediante el importador existente, con 20 peticiones al proveedor por pasada. La operación no entrena modelos, no cambia sus informes y no reescribe las predicciones. Las estadísticas detalladas de jugadores y tiros tienen otra fecha de actualización.

## Resultado observado

De 1.428 emisiones registradas, 55 partidos tienen resultado final completo importado: LaLiga 9, Segunda 11, Premier 10, Serie A 9, Bundesliga 8 y Ligue 1 8.

| Medida | Modelo | Referencia uniforme 1X2 |
|---|---|---|
| Brier multiclase | 0,6597 | 0,6667 |
| Log loss | 1,0883 | 1,0986 |
| MAE de goles por equipo | 1,0403 | No se define con esta referencia de resultados |

Son resultados de una primera muestra prospectiva pequeña. No constituyen una nueva evaluación reservada de entrenamiento ni demuestran una ventaja estable. Hay variación entre ligas; no se presenta la media como garantía. [Valores completos y huella del registro](2026-12-09-pronosticos.json).

## Contrato de evaluación

Se conserva la primera emisión real de cada partido. El corte de datos no puede ser posterior a la emisión y esta debe ser anterior al inicio previsto. Para puntuar, la fuente debe conservar competición, temporada y ambos equipos, tener un resultado final con los dos marcadores y un inicio real posterior a la emisión y no situado en el futuro.

La consulta compartida clasifica los casos como evaluables, con fecha futura, en espera de resultado o excluidos por cancelación, sustitución o cambios de identidad/fecha. Si un aplazamiento mueve el inicio al futuro, se utiliza la fecha actual para clasificar la espera, conservando la fecha original del pronóstico.

El contador global del laboratorio no depende de la búsqueda o paginación del historial. Las métricas del historial sí describen los partidos resueltos de la selección. Los encuentros pendientes o excluidos no reciben resultados inventados.

## Archivos y comprobaciones

La actualización ligera utiliza `actualizar-resultados.cmd` y el modo `-SoloResultados` del coordinador existente. Este modo importa calendarios y marcadores, conserva los modelos y sincroniza con Neon. La sincronización rechaza tanto detalles de partido antiguos como calendarios más antiguos que los ya publicados.

La página de Next.js pide la consulta `getFootballForecastStatus` y presenta sus datos mediante `FootballDataStatus`. El historial y los contadores usan el mismo contrato SQL de resultados. La guía [Marcador por dentro](../guia-explicada.md) recorre esta funcionalidad para explicar qué ejecuta cada parte.

Las pruebas cubren primeras emisiones, marcadores parciales, resultados futuros, aplazamientos con nueva fecha, equipos distintos, cancelaciones, registros ausentes y conservación de las probabilidades anteriores. También comprueban que una consulta reciente del calendario no se confunde con una importación reciente de detalle y que no puede sobrescribirse un calendario público más reciente.

Verificación local: **186 pruebas Python y 416 pruebas web correctas**, Ruff, ESLint, tipos y compilación correctos. Las seis páginas de laboratorio se comprobaron con sus respectivos contadores y filtros de resultados; axe no detectó incidencias automáticas en esas vistas. La vista móvil no desborda horizontalmente. Las interacciones se verificaron con el navegador en la zona de Nueva York y fechas de presentación de Madrid, sin errores de ejecución capturados. Esto no sustituye una auditoría completa de accesibilidad ni pruebas con usuarios.

Se ejecutó el coordinador real en modo de solo resultados, incluida la sincronización con Neon: 16 tablas y 58.686 filas verificadas. Las huellas del registro de pronósticos y de los informes de modelos permanecieron idénticas antes y después de esa pasada.
