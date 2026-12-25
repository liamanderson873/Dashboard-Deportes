# Historial de fútbol y cobertura

La ampliación usa BSD/Bzzoiro como fuente de resultados y estadísticas. Su licencia permite guardar datos para investigación, entrenar y evaluar modelos y publicar resultados derivados; no permite redistribuir grandes cantidades de datos crudos como conjunto de datos o API independiente. [Licencia de la fuente](https://sports.bzzoiro.com/docs/api-license/).

## Alcance verificado el 4 de diciembre de 2026

| Competición | Temporadas anunciadas e importadas | Primera | Última |
| --- | ---: | --- | --- |
| LaLiga | 58 | 1969–70 | 2026–27 |
| Premier League | 35 | 1992–93 | 2026–27 |
| Serie A | 62 | 1965–66 | 2026–27 |
| Bundesliga | 57 | 1970–71 | 2026–27 |
| Ligue 1 | 57 | 1970–71 | 2026–27 |
| Segunda División | 19 | 2008–09 | 2026–27 |

Se han guardado 101.199 registros de partidos en 288 combinaciones competición/temporada. El recuento incluye partidos programados, aplazados, cancelados y fases adicionales: **no significa 101.199 partidos terminados de liga regular**. El manifiesto de importación ofrece el desglose de estados y fases. El contenido es el publicado por el proveedor y puede contener lagunas o correcciones; importar un listado completo no certifica que todos los datos históricos sean correctos.

De esos registros, 99.611 figuran como terminados y 99.420 como terminados de fase regular (`regular-season` o `league-phase`). La carga inicial de detalle añadió 1.200 partidos, para un total de 1.793 encuentros con actuaciones: 76.911 filas y 6.150 identidades de jugadores. Las filas incluyen suplentes sin minutos y no equivalen a partidos disputados.

| Temporada de inicio | Tiros individuales guardados |
| --- | ---: |
| 2023 | 8.143 |
| 2024 | 8.875 |
| 2025 | 9.262 |
| 2026 | 21.786 |

Los 48.066 tiros corresponden a una selección parcial de partidos, no a todas las temporadas importadas. Se reservó una muestra de tres temporadas completas en el calendario para poder evaluar xG por fechas; no implica que esas tres temporadas tengan todos sus tiros. La recopilación de listados consumió 608 peticiones y los lotes de detalle 4.800, más las consultas puntuales de auditoría. No se contrató ningún plan de pago.

## Resultados y detalle son capas distintas

La primera pasada obtiene los listados de partidos de todas las temporadas disponibles, sin un límite artificial de diez años. Los mapas de tiros, alineaciones, incidentes y estadísticas individuales se recopilan después en lotes finitos y reanudables, con prioridad para la temporada actual y distribución entre ligas y parejas de temporadas recientes. Así podemos ampliar el historial detallado sin consumir la cuota indefinidamente.

Cada métrica debe informar su cobertura. Un mapa de tiros vacío no significa que no hubiera remates; una estadística ausente no se transforma en cero. Las filas de suplentes sin minutos no cuentan como actuaciones para medias de jugadores. Las muestras antiguas pueden tener solo resultados, mientras que las recientes pueden incluir tiros individuales.

## Identidades, fases y plantillas

- Se conservan los identificadores BSD en sus tablas y el mapeo explícito de equipos ya revisado. Equipos y partidos nuevos usan un espacio de identificadores reservado al incorporarlos a las tablas generales de la web; no se unen clubes por parecido del nombre.
- `data/bsd_team_map.json` guarda las parejas revisadas. El importador también las aplica a los clubes de temporadas anteriores. Si BSD trajo un club antes que football-data, el club queda duplicado: añade la pareja al archivo y ejecuta `python -m sports_dashboard.bsd --mapping-file data/bsd_team_map.json --merge-clubs`. El comando pasa todos sus partidos al club de football-data, borra los repetidos y conserva los que solo tiene BSD. Sin `--merge-clubs` avisa y no cambia nada.
- Un resultado resuelto en los despachos (`AWARDED`) se queda como lo publica football-data. BSD no tiene ese estado.
- Las asociaciones de partidos se guardan en `bsd_matches.core_match_id` para conservar identidad cuando cambia la fecha. Repetir una importación actualiza los registros, sin volver a crear una copia.
- La fase original se conserva en `stage`: los playoffs y otras fases no deben sumarse automáticamente a la clasificación regular. Los sistemas históricos de puntuación y desempate pueden variar; las tablas reconstruidas con resultados no certifican sanciones administrativas.
- No se utiliza el endpoint de plantilla actual para rellenar temporadas antiguas. La pertenencia histórica de jugadores procede de actuaciones y alineaciones de cada partido.
- Las fotografías de la temporada 2026–27 no deben utilizarse como imágenes de otras temporadas. Esta importación no descarga ni modifica fotografías.

## Reanudación y trazabilidad

`football_history_runs` registra temporadas con listado completado; `football_detail_attempts` registra detalles consultados, incluso si estaban vacíos, para evitar reintentos sin fin. Un corte de red o un error 5xx del proveedor no se registra, así que ese partido se vuelve a pedir en la siguiente ejecución. Los manifiestos JSON de `data/external/football-history/` describen cobertura, fecha, peticiones y estado de la ejecución y están excluidos de Git junto a los datos crudos. Si se agota presupuesto o el proveedor rechaza acceso/cuota, se detiene la ejecución conservando lo importado.

Los datos que recibe un modelo se eligen por cobertura y se dividen por fechas. Disponer de todas las temporadas no obliga a entrenar siempre con todas: el fútbol cambia y la utilidad del historial debe compararse sobre una prueba posterior que no haya participado en el ajuste.
