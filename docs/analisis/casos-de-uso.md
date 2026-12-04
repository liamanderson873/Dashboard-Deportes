# Casos de uso

[Índice de análisis](README.md) · [Dominio](modelo-del-dominio.md) · [Prototipado](prototipado.md)

## Actores y catálogo

**Visitante:** consulta y personaliza la aplicación sin iniciar sesión. **Mantenedor:** ejecuta tareas de datos y modelos con configuración de servidor. Los proveedores son sistemas colaboradores de la ingesta, no usuarios con permisos en la interfaz.

| ID | Actor | Objetivo | Punto de entrada |
|---|---|---|---|
| CU-01 | Visitante | Consultar clasificación y ficha de equipo | Liga → equipo |
| CU-02 | Visitante | Explorar rankings y estadísticas | Estadísticas |
| CU-03 | Visitante | Consultar perfil y actividad de un jugador | Jugadores → perfil |
| CU-04 | Visitante | Analizar un partido y sus tiros | Partidos → partido |
| CU-05 | Visitante | Comparar jugadores o equipos de fútbol | Jugadores / Comparar |
| CU-06 | Visitante | Comparar jugadores NBA mediante métricas y condiciones | Jugadores NBA → mapa |
| CU-07 | Visitante | Consultar predicciones y simulación de fútbol | Laboratorio de fútbol |
| CU-08 | Visitante | Explorar escenarios de temporada y eliminatorias NBA | Laboratorio NBA |
| CU-09 | Visitante | Guardar favoritos y revisar su seguimiento | Mi espacio / Mi NBA |
| CU-10 | Visitante | Construir un once o quinteto personal | Mi espacio → alineación |
| CU-11 | Mantenedor | Actualizar datos y sincronizar la demo | Procesos de ingesta y sincronización |
| CU-12 | Mantenedor | Entrenar, evaluar y publicar modelos derivados | Procesos de modelos |

![Casos de uso de Marcador](diagramas/casos-de-uso.svg)

[Editar fuente PlantUML](diagramas/casos-de-uso.puml)

El diagrama UML relaciona cada actor con sus objetivos. Las asociaciones no implican una secuencia entre casos ni una relación `include` o `extend`; los flujos detallados siguientes describen las dependencias.

## CU-01 · Consultar clasificación y equipo

**Actor y objetivo:** visitante; conocer la situación de la liga y profundizar en un equipo.

**Precondiciones:** competición y temporada válidas, con datos importados para la consulta.

**Flujo principal:**
1. Selecciona deporte, liga y temporada.
2. Consulta clasificación, balance, puntos, forma y leyenda de posiciones.
3. Busca un equipo o cambia la ordenación.
4. Abre el equipo y revisa sus datos, jugadores y partidos relacionados.

**Alternativas:** búsqueda sin coincidencias; temporada sin cobertura; zonas europeas o de descenso no verificadas; fotografía no disponible. Se conserva el acceso a otras selecciones y no se inventan registros o bandas de clasificación.

**Postcondición:** ve datos de la edición elegida y puede continuar hacia un jugador o partido.

**Aceptación:** la búsqueda acota filas; un enlace de equipo mantiene competición/temporada; las bandas tienen una explicación escrita y no dependen solo del color.

**Trazabilidad:** [StandingsTable](../../01-dashboard-deportes/web/src/components/StandingsTable.tsx), [zonas de fútbol](../../01-dashboard-deportes/web/src/lib/football-zones.ts). **Prototipo:** P-01.

## CU-02 · Explorar estadísticas

**Actor y objetivo:** visitante; identificar líderes según una métrica y una base comparable.

**Precondiciones:** dispone de estadísticas importadas con su cobertura.

**Flujo principal:**
1. Abre Estadísticas y elige jugadores o equipos.
2. Selecciona categoría, métrica y modalidad admitida: total, por partido o por 90 minutos.
3. Aplica búsqueda, equipo, posición o mínimo de participación, según la vista.
4. Consulta podio, gráfico y tabla bajo los mismos filtros y abre una entidad.

**Alternativas:** no hay resultados para los filtros; la métrica carece de datos; la modalidad no aplica. Los porcentajes conservan su significado y no se dividen otra vez por partidos o minutos.

**Postcondición:** obtiene un ranking interpretable para la selección actual.

**Aceptación:** filtros coherentes en las tres representaciones; ausencia visible de dato; por 90 usa minutos como denominador y solo donde está disponible; una entidad enlazable abre su ficha.

**Trazabilidad:** [StatisticsExplorer](../../01-dashboard-deportes/web/src/components/StatisticsExplorer.tsx), [métricas](../../01-dashboard-deportes/web/src/lib/statistics.ts). **Prototipo:** P-02.

## CU-03 · Consultar un jugador

**Actor y objetivo:** visitante; estudiar producción, forma y actividad de un jugador.

**Precondiciones:** perfil válido en la temporada seleccionada.

**Flujo principal:**
1. Busca por nombre en el listado o sigue un enlace desde equipo, ranking o partido.
2. Consulta estadísticas y las secciones disponibles en la ficha.
3. Cambia el periodo o los partidos incluidos en la forma reciente y la actividad.
4. Explora tiros y, en fútbol, contadores de pases; puede abrir el partido asociado.

**Alternativas:** no hay actuaciones, tiros o datos de una métrica; un jugador no tiene suficientes minutos para una comparación fiable. La interfaz indica cobertura y no convierte un mapa vacío en cero tiros reales.

**Postcondición:** permanece en el contexto de la edición y dispone de enlaces para continuar.

**Aceptación:** cifras y gráficos corresponden al periodo; ejes y detalle permiten leer valores; los pases intentados/completados no se presentan como un mapa de coordenadas inexistente.

**Trazabilidad:** [PlayerProfile](../../01-dashboard-deportes/web/src/components/PlayerProfile.tsx), [actividad de fútbol](../../01-dashboard-deportes/web/src/components/FootballPlayerActivity.tsx), [rutas NBA](../../01-dashboard-deportes/web/src/app/nba). **Prototipos:** P-02 → perfil; P-03 para sus tiros.

## CU-04 · Analizar un partido y alternar la fuente de xG

**Actor y objetivo:** visitante; entender el partido y consultar la calidad estimada de sus ocasiones.

**Precondiciones:** partido importado; el detalle y el mapa requieren cobertura adicional del proveedor.

**Flujo principal:**
1. Abre un encuentro desde Partidos, una ficha o un enlace de actividad.
2. Revisa comparativa, alineaciones e incidencias disponibles.
3. En el mapa, filtra equipo, jugador o resultado del tiro.
4. En fútbol, alterna «xG del proveedor» y «Probabilidad de gol · nuestro modelo».
5. Selecciona un tiro y consulta valor, contexto, detalle comparado y repetición si hay trayectoria.

**Alternativas:** sin coordenadas no hay mapa; sin trayectoria no hay repetición; tipos no admitidos por el modelo propio quedan sin estimación. Una fuente ausente no se sustituye por la otra. Las tandas quedan fuera del mapa de fútbol.

**Postcondición:** observa las estimaciones de una fuente identificada sin cambiar el resultado real.

**Aceptación:** el selector cambia tamaño de los puntos, valor en tabla y repetición; mantiene el tiro elegido; el detalle permite distinguir los dos valores. La probabilidad no se describe como gol asegurado. En NBA se utiliza su modelo y controles propios, sin afirmar que exista el mismo selector de proveedores.

**Trazabilidad:** [MatchCentre](../../01-dashboard-deportes/web/src/components/MatchCentre.tsx), [FootballShotMap](../../01-dashboard-deportes/web/src/components/FootballShotMap.tsx), [ShotReplay](../../01-dashboard-deportes/web/src/components/ShotReplay.tsx). **Prototipo:** P-03.

## CU-05 · Comparar jugadores o equipos de fútbol

**Actor y objetivo:** visitante; contrastar dos entidades en un contexto común.

**Precondiciones:** hay entidades y estadísticas consultables en la edición.

**Flujo principal:**
1. Accede al comparador de jugadores o al de equipos.
2. Selecciona las dos entidades; utiliza búsqueda por nombre cuando se ofrece.
3. Consulta las métricas y gráficos comparativos; para equipos, sus enfrentamientos disponibles.
4. Abre una ficha para profundizar.

**Alternativas:** selección incompleta, entidad sin datos o cobertura distinta. Se conserva el aviso o estado incompleto y no se presenta ausencia como rendimiento nulo.

**Postcondición:** obtiene una comparación identificando las entidades y la edición.

**Aceptación:** las etiquetas dejan claro qué serie corresponde a cada entidad; se muestran unidades y cobertura; se puede volver al listado.

**Trazabilidad:** [PlayerWorkbench](../../01-dashboard-deportes/web/src/components/PlayerWorkbench.tsx), [comparación de equipos](../../01-dashboard-deportes/web/src/lib/compare.ts). **Prototipo:** recorrido desde P-02; las comparativas completas se consultan en la aplicación.

## CU-06 · Explorar el mapa de jugadores NBA

**Actor y objetivo:** visitante; encontrar jugadores destacados al combinar rendimiento y eficiencia.

**Precondiciones:** estadísticas NBA de temporada disponibles.

**Flujo principal:**
1. Abre Jugadores NBA y entra en su mapa comparativo.
2. Elige métricas horizontal y vertical, por ejemplo puntos por partido y TS%.
3. Ajusta mínimos y condiciones disponibles.
4. Selecciona un punto para identificar al jugador y abrir su perfil.

**Alternativas:** filtros sin jugadores o métricas no disponibles para parte de la muestra. Se explica la muestra representada y se permite modificar filtros.

**Postcondición:** identifica jugadores dentro de unas condiciones explícitas.

**Aceptación:** ejes rotulados, unidades reconocibles y selección accesible; un filtro no cambia el valor original de una estadística; el enlace lleva al perfil de temporada.

**Trazabilidad:** [NbaWorkbench](../../01-dashboard-deportes/web/src/components/NbaWorkbench.tsx). **Referencia visual:** captura NBA en [Prototipado](prototipado.md#referencias-de-la-interfaz-implementada).

## CU-07 · Consultar modelos y simulación de fútbol

**Actor y objetivo:** visitante; conocer previsiones de partidos y posibles clasificaciones finales.

**Precondiciones:** informe de modelos publicado en la base consultada. Una simulación completa requiere un calendario válido o un escenario provisional identificable.

**Flujo principal:**
1. Abre Laboratorio en la liga y temporada.
2. Consulta próximos partidos o la simulación de liga.
3. Revisa posición proyectada, V–E–D, puntos medios y probabilidades por objetivo.
4. Consulta «Cómo funcionan» para conocer variables, muestra y evaluación.

**Alternativas:** no hay informe; calendario incompleto; existe un partido cancelado asumido como pendiente. El último caso muestra el supuesto y permite ocultar el escenario provisional; no confirma una fecha nueva.

**Postcondición:** entiende qué proyección está consultando y sus limitaciones.

**Aceptación:** las cifras medias pueden tener decimales; posición media y puesto por puntos se distinguen; bandas orientativas con leyenda; la vista no aparenta recalcular escenarios arbitrarios del visitante si consume un informe ya generado.

**Trazabilidad:** [FootballModels](../../01-dashboard-deportes/web/src/components/FootballModels.tsx), [tabla de proyección](../../01-dashboard-deportes/web/src/components/FootballProjectionTable.tsx), [escenario provisional](../../01-dashboard-deportes/src/sports_dashboard/football/provisional.py). **Prototipo:** P-04.

## CU-08 · Simular escenarios NBA

**Actor y objetivo:** visitante; explorar probabilidades de clasificación, avance y título bajo distintos resultados.

**Precondiciones:** configuración y datos de modelos NBA disponibles para la temporada.

**Flujo principal:**
1. Abre el Laboratorio NBA y la competición o fase de interés.
2. Consulta la simulación y las aproximaciones indicadas.
3. Fija resultados admitidos para crear un escenario condicional.
4. Solicita el cálculo y compara probabilidades y proyecciones.

**Alternativas:** calendario parcial, escenario inválido, solicitud limitada o error de servicio. Se muestra el estado correspondiente sin presentar una ejecución fallida como resultado actualizado. NBA Cup tiene aproximaciones documentadas.

**Postcondición:** dispone del resultado para ese escenario; no se modifica el calendario real.

**Aceptación:** el resultado corresponde a los supuestos activos; muestra carga/error cuando procede; las probabilidades se distinguen de resultados confirmados.

**Trazabilidad:** [API NBA](../../01-dashboard-deportes/web/src/app/api/nba), [simulador web](../../01-dashboard-deportes/web/src/lib/nba-simulator.ts), [método y límites](../nba/laboratorio.md). **Referencia visual:** laboratorio NBA en Prototipado.

## CU-09 · Gestionar favoritos

**Actor y objetivo:** visitante; volver fácilmente a equipos y jugadores de interés.

**Precondiciones:** navegador con almacenamiento local disponible para persistir las preferencias.

**Flujo principal:**
1. Marca un equipo o jugador como favorito.
2. Abre Mi espacio o Mi NBA.
3. Consulta el seguimiento disponible y abre una entidad o partido relacionado.
4. Desmarca una entidad para retirarla de favoritos.

**Alternativas:** no hay favoritos; el almacenamiento está vacío, es incompatible o no está disponible. Las preferencias no se comparten automáticamente con otro navegador.

**Postcondición:** las preferencias válidas quedan guardadas localmente cuando el navegador lo permite.

**Aceptación:** alternar una marca actualiza la selección; fútbol y NBA mantienen sus propios estados; borrar datos del navegador puede eliminar los favoritos.

**Trazabilidad:** [estado de fútbol](../../01-dashboard-deportes/web/src/lib/personal-state.ts), [estado NBA](../../01-dashboard-deportes/web/src/lib/nba-personal.ts), [PersonalPage](../../01-dashboard-deportes/web/src/components/PersonalPage.tsx). **Prototipo:** acceso lateral en P-01 a P-04; formulario específico fuera de las cuatro maquetas.

## CU-10 · Crear una alineación personal

**Actor y objetivo:** visitante; escoger un once de fútbol o quinteto NBA.

**Precondiciones:** hay jugadores elegibles y plazas definidas para el deporte.

**Flujo principal:**
1. Abre Mi once o el quinteto desde el espacio personal.
2. Selecciona una plaza del campo o cancha.
3. Busca y elige un jugador compatible.
4. Repite la selección o retira una asignación.

**Alternativas:** jugador repetido, posición incompatible o sin coincidencias. Se impide la asignación no válida; no es obligatorio arrastrar.

**Postcondición:** se conserva la alineación personal válida, que puede estar incompleta.

**Aceptación:** fútbol tiene once plazas y NBA cinco; no hay duplicados; la búsqueda se puede usar con teclado; no se altera una plantilla deportiva real.

**Trazabilidad:** [reglas de once](../../01-dashboard-deportes/web/src/lib/personal-state.ts), [reglas de quinteto](../../01-dashboard-deportes/web/src/lib/nba-personal.ts). **Prototipo:** destino del recorrido de Mi espacio; no representado como pantalla independiente en este conjunto.

## CU-11 · Actualizar datos y sincronizar la demo

**Actor y objetivo:** mantenedor; renovar la información disponible de forma controlada.

**Precondiciones:** fuentes y conexiones configuradas fuera del repositorio; permisos sobre las bases implicadas.

**Flujo principal:**
1. Ejecuta la importación correspondiente y conserva identificadores, fases y procedencia.
2. Revisa registros, cobertura y errores de actualización.
3. Ejecuta la sincronización validada hacia la base de la demo cuando corresponda.
4. Comprueba que la aplicación lee la información esperada.

**Alternativas:** límite o fallo del proveedor, temporada ausente, credenciales incorrectas o validación fallida. No se debe declarar una sincronización completada sin verificar su resultado.

**Postcondición:** los datos disponibles corresponden a la importación completada; código y datos tienen ciclos de publicación distintos.

**Aceptación:** una consulta pública no requiere claves del proveedor; se conserva fecha/procedencia; la sincronización no se confunde con un entrenamiento ni con un push.

**Trazabilidad:** [ingesta](../../01-dashboard-deportes/src/sports_dashboard), [sincronización](../../01-dashboard-deportes/scripts/sync_demo.py). **Prototipo:** no aplica; operación fuera de la interfaz pública.

## CU-12 · Entrenar y publicar resultados de modelos

**Actor y objetivo:** mantenedor; generar estimaciones reproducibles y mostrar su evaluación.

**Precondiciones:** datos compatibles, cobertura suficiente y entorno de entrenamiento configurado.

**Flujo principal:**
1. Construye variables a partir de los datos permitidos para cada objetivo.
2. Separa entrenamiento, validación y prueba temporalmente.
3. Ajusta modelos, compara las alternativas previstas y registra métricas frente a referencias.
4. Guarda artefactos e informes; para el xG propio de fútbol exporta los parámetros compatibles con la web.
5. Publica los resultados derivados y verifica la coherencia de inferencia entre Python y web.

**Alternativas:** muestra insuficiente, variables ausentes o modelo no compatible con el exportador. La limitación debe ser explícita; no se fabrican métricas ni se reemplaza un modelo nuevo por coeficientes antiguos presentándolos como actuales.

**Postcondición:** existen artefactos e informes versionados; solo los resultados publicados llegan al entorno correspondiente.

**Aceptación:** no se elige el modelo usando la prueba reservada; el resultado del tiro no es una variable de entrada de su probabilidad; se documentan límites de coordenadas y cobertura; la simulación conserva sus supuestos.

**Trazabilidad:** [modelos fútbol](../../01-dashboard-deportes/docs/football-models.md), [metodología NBA](../nba/metodologia.md). **Prototipo:** P-04 muestra cómo consulta el visitante los informes; no existe un botón público para entrenar.
