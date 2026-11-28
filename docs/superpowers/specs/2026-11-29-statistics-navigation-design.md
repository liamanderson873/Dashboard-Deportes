# Estadísticas y navegación de entidades en Marcador

Estado: propuesta para aprobación. Fecha: 2026-11-29.

## Intención

El usuario encuentra nombres de jugadores sin acceso a sus fichas y una sección aislada de goleadores donde espera explorar también asistencias, tarjetas y xG. Quiere descubrir las capacidades de Marcador sin conocer de antemano su estructura. Ha pedido brainstorming y ha indicado continuar tras recomendar un centro de estadísticas con jugadores y equipos.

## Enfoques considerados

1. Ampliar Jugadores para incluir todos los rankings: menor cambio, pero mezcla la búsqueda de personas con la exploración estadística.
2. Crear Estadísticas: rankings por categoría, separados del directorio de jugadores. Recomendado por facilitar descubrimiento y admitir rankings de equipos.

Se desarrolla la segunda opción como propuesta; «continúa» permite concretarla, pero este documento aún requiere aprobación antes del código. Conservar Next.js, PostgreSQL, componentes y paletas existentes es decisión del implementador.

## Alcance

- Centro de estadísticas de fútbol por liga y temporada, para jugadores y equipos.
- Enlaces coherentes a jugadores, equipos y partidos en ambas áreas deportivas, fútbol y NBA.
- Preservar búsquedas, comparadores, seguimiento, alineaciones, perfiles y enlaces históricos.
- No añadir APIs de pago, modelos, ingestas ni datos simulados. La estructura nueva de rankings se aplica al fútbol; NBA mantiene sus herramientas existentes y recibe la revisión de enlaces.

## Navegación

Menú principal de fútbol: Liga · Partidos · Estadísticas · Jugadores · Mi espacio.

Estadísticas será un destino principal, accesible también desde perfiles y el explorador. Mi espacio reúne Seguimiento y Mi once, ambos visibles dentro de esa sección. Sus URLs actuales siguen funcionando. Clasificación permanece en Liga; calendario y jornadas en Partidos. Comparar equipos y comparar jugadores se mantienen como herramientas relacionadas con etiquetas explícitas, sin repetir el mismo conjunto de enlaces en varios niveles consecutivos.

Estadísticas tendrá dos vistas: Jugadores y Equipos. Debajo se selecciona una categoría y una métrica; una tabla y su gráfico representan la misma muestra filtrada. Cambiar de liga conserva la vista y métrica cuando exista; en caso contrario se muestra un aviso y una selección válida. Liga y temporada son siempre visibles.

## Rankings de jugadores

Fuente principal: actuaciones importadas BSD, usando sus IDs canónicos, los agregados existentes y sus reglas de cobertura. No construir rankings generales reordenando los 50 registros de goleadores de otra fuente.

- Ataque: goles, asistencias, tiros, tiros a puerta, xG, xA.
- Creación: pases y pases clave.
- Defensa y portería: entradas, intercepciones, duelos ganados y paradas.
- Disciplina: amarillas y rojas. La etiqueta explica que se cuentan las actuaciones importadas; no garantiza incluir tarjetas del banquillo sin actuación registrada.

Filtros: nombre, equipo, posición y minutos mínimos. Totales y por 90 minutos; el cálculo por 90 usa los minutos cubiertos por esa métrica, como el cálculo existente. Temporada completa en esta primera entrega. Las ventanas recientes de las fichas se conservan, sin añadirlas al nuevo ranking inicialmente.

Decisiones del implementador: mínimo inicial 0 en totales y 180 minutos cubiertos por la métrica en modo por 90, siempre editable y visible. Ausentes fuera del ranking con un contador «sin dato»; un cero observado participa. Valores empatados comparten puesto; nombre e ID dan orden estable sin romper el empate. Orden inverso se permite, pero se etiqueta «menor a mayor», sin llamar mejores a los jugadores con más tarjetas. Mostrar nombre, equipo, valor, minutos y partidos cubiertos/actuaciones del jugador. Al filtrar por equipo se agregan solo sus actuaciones con ese equipo, también para futbolistas traspasados.

Métricas sin datos no generan rankings vacíos engañosos: selector deshabilitado con «sin datos importados», conservando el nombre y explicación de la categoría. Si desaparecen todos los datos de una métrica seleccionada mediante URL, mostrar ese estado y un acceso a una métrica disponible.

## Rankings de equipos

Dos grupos con procedencia explícita:

- Resultados de liga: puntos, victorias, goles a favor, goles en contra y diferencia, calculados con las reglas actuales de clasificación, incluyendo su tratamiento de partidos concedidos.
- Análisis de partidos BSD: tiros, tiros a puerta, xG a favor/en contra, pases, precisión y posesión, únicamente cuando estén presentes en estadísticas de equipo del partido. No sumar actuaciones de jugadores para inventar estadísticas de equipo ni rellenar ausencias con cero.

Las métricas de resultados usan temporada completa y totales. Las métricas avanzadas ofrecen total y por partido para conteos; posesión usa media de porcentajes válidos. Precisión de pases usa suma de pases completados/suma de intentados de partidos con ambos datos válidos; no una media simple de porcentajes. No se ofrece un total de porcentajes. Explicar menor/mayor para goles en contra y xG en contra.

Cada fila avanzada indica partidos cubiertos/partidos finalizados del equipo. El puesto depende solo de la métrica seleccionada y la muestra importada; no se presenta como clasificación oficial. xG estimado y xG de proveedor no se mezclan en un mismo ranking sin identificar el origen: selector de origen y cobertura separada, omitiendo los de origen desconocido. Las fuentes de resultados y análisis no se combinan silenciosamente. Mapeos de equipo existentes permiten ir a su ficha; si falta correspondencia, ofrecer la búsqueda de equipo con contexto.

## Nombres y enlaces

Auditar tablas, líderes, tarjetas de partidos, alineaciones, comparadores, favoritos, jugadores parecidos y detalles de tiros. En fútbol BSD y NBA, usar el identificador de esa fuente en la URL de perfil. Nombres enlazados con una apariencia consistente y foco visible; botones de selección de un gráfico conservan esa función y muestran un enlace separado «Ver ficha».

Los identificadores de football-data.org de la página histórica de goleadores no son IDs BSD. Solo enlazar directamente si existe correspondencia explícita verificada. La implementación puede resolver candidatos por nombre normalizado, equipo mapeado, temporada y fecha de nacimiento cuando esté disponible, pero no convertir una coincidencia aproximada en una identidad confirmada. En los casos restantes ofrecer «Buscar ficha» con el nombre precargado; nunca dirigir a un perfil incorrecto ni hacer que el nombre parezca un enlace inerte.

La ruta histórica /goleadores redirige al centro Estadísticas, métrica goles. Su listado de fuente football-data.org sigue accesible en un bloque secundario «Goleadores según football-data.org», con límite y fuente visibles y sin selector de asistencias. Así se conserva la consulta anterior sin presentarla como ranking general de todas las métricas. No se afirma que ambas fuentes tengan los mismos totales.

## Interacción y presentación

Se conservan la base clara, superficies de análisis oscuras y las identidades deportivas aprobadas. Encabezado explica la métrica elegida; tarjetas de líderes se actualizan con filtros y modo. Un gráfico de barras horizontal de los primeros diez incluye valores exactos; la tabla contiene todos los elegibles con paginación o carga adicional. La selección no sustituye el acceso al perfil. No depender de color ni hover.

Controles con etiquetas y teclado, estados vacíos con causa y restablecimiento. En móvil, cinco accesos principales, controles apilados y nombre fijo al desplazar tablas. Filtros, categoría, vista, métrica, modo y origen se guardan en URL; atrás/adelante restaura el estado. Volver de una ficha conserva el enlace al ranking filtrado cuando el usuario vino de él, sin aceptar destinos externos como URL de retorno.

## Criterios de aceptación

- Desde un perfil se llega a Estadísticas y se cambia entre goles, asistencias, tarjetas y xG sin volver al inicio.
- Cada nombre con ID conocido abre la ficha correcta en la misma liga/temporada; nombres ambiguos muestran búsqueda explícita.
- Asistencias se ordena entre todos los jugadores elegibles importados, no solo los 50 goleadores.
- Filtros, modo y métrica actualizan tabla, líderes y gráfico conjuntamente; empates y ausencias se tratan como se describe arriba.
- No hay enlaces rotos por confundir proveedores ni se muestran ausencias como ceros.
- Resultados de equipos y métricas avanzadas declaran fuente, cobertura, unidades y origen de xG.
- URLs históricas, comparadores, seguimiento, once y favoritos siguen utilizables.
- Pruebas de cálculo/estado y navegación, lint, tipos, build y revisión visual en móvil/escritorio. Publicación por el flujo GitHub/Vercel ya autorizado, después de implementación y verificación.

## Fuera de alcance y decisiones del constructor

Sin nuevos gráficos de pases espaciales, métricas sin fuente, rankings mundiales multiliga ni cambios del simulador NBA. Ubicación exacta de archivos, paginación, consultas eficientes y componentes son decisiones del constructor. Reutilizar contratos existentes y añadir únicamente los necesarios para cobertura, agregación de equipos y enlaces de entidades.
