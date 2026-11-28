# Marcador: referencias y propuesta visual

Estado: aprobado por el usuario el 28 de noviembre de 2026, con combinación claro/oscuro.

## Objetivo
Una mejora visible de composición, jerarquía y exploración para fútbol y NBA. Conservar funcionalidad y datos reales. Mantener el carácter elegante, tecnológico moderado y creativo elegido previamente. Base de lectura clara con paneles de análisis oscuros (elección aprobada).

## Referencias examinadas

| Referencia | Evidencia revisada | Adaptación propuesta |
|---|---|---|
| [Mobbin · Sites](https://mobbin.com/discover/sites/latest) y [Polar en Mobbin](https://mobbin.com/sites/polar-e6959e43-ef61-48b6-b185-0fa76965cd21/3c4c7db2-c158-4124-85e4-07690174bdfc/preview) | Galería pública, miniaturas y ficha Dark/Minimal. El acceso completo a esta ficha muestra Pro. | Curación de composiciones, contraste entre zonas y jerarquía. No se ha accedido a material restringido. |
| [Polar](https://polar.sh/) | Página original, vista visual y demostraciones de paneles. | Contenedores limpios, superficies por niveles, divisores finos y gráficos destacados. |
| [Linear](https://linear.app/) | Página original, interfaz de producto mostrada y cabecera visual. | Tipografía y espaciado coherentes; navegación compacta y transiciones breves. |
| [FotMob](https://www.fotmob.com/) | Página original en navegador: ligas, selector de fecha, filtros y filas de partidos. | Priorizar próximos partidos, búsqueda visible y acceso directo al análisis; adaptar estados a datos importados de Marcador. |
| [Dunks & Threes · EPM](https://dunksandthrees.com/epm) | Tabla original, búsqueda, escala de percentiles y gráfico lateral. | Rankings más legibles y un punto seleccionado conectado a su fila/ficha, usando las métricas propias disponibles. |
| [Sofascore](https://www.sofascore.com/) | Estructura pública de deportes, filtros y favoritos consultada en web. | Contexto de deporte/liga y filtros explícitos de resultados/próximos/favoritos. |
| [NBA Stats](https://www.nba.com/stats/players/traditional) | Organización pública por jugadores/equipos y estadísticas. | Agrupación comprensible de métricas; no copiar su navegación extensa. |

## Diagnóstico de la web actual
La ficha NBA muestra una cabecera de jugador, migas, navegación global y navegación interna antes de las métricas. En escritorio estas zonas ocupan casi la primera pantalla. Hay gráficos interactivos ya implementados; el salto debe venir de coordinarlos y darles prioridad, no de añadir efectos sin función.

## Diseño propuesto

1. **Estructura compacta**: navegación principal lateral en escritorio; acceso móvil compacto. Cabecera de entidad más baja con logo, nombre, contexto y acción de seguir/comparar. Primeras estadísticas y comienzo del gráfico visibles desde el inicio.
2. **Identidad por deporte**: fútbol con tinta verde bosque, acento verde y fondos minerales; NBA con azul noche, cobre y superficies claras cálidas. Un único sistema de tamaños, bordes y tipografía para ambos.
3. **Composición**: 4 cifras principales en una fila; gráfico central protagonista; panel lateral de contexto. Los detalles secundarios se agrupan por vistas, evitando una sucesión de muchas tarjetas iguales.
4. **Interacción conectada**: pulsar un partido en la evolución selecciona su detalle y permite abrir su análisis; en el mapa de jugadores, seleccionar un punto muestra una ficha contextual persistente con acción de comparar; los filtros se resumen y pueden restablecerse.
5. **Mapas deportivos**: controles visibles de resultado/periodo y detalle al tocar un tiro. Añadir vista de densidad solo donde los datos y la muestra lo permitan. Conservar geometría original de fútbol y explicación de xG.
6. **Comparadores**: selección de métricas y contexto común, resaltar diferencias sin depender solo del color; ofrecer los valores exactos y denominadores.
7. **Simulador**: probabilidades en barras legibles, escenario base frente a escenario elegido y cambios expresados en puntos porcentuales; acciones de escenario fáciles de deshacer. Mantener honestidad sobre lo que calcula el modelo.
8. **Movimiento**: transiciones funcionales breves, respuesta a selección y filtros; respetar movimiento reducido, uso táctil y teclado. Mantener alternativas tabulares.

## Orden propuesto
- Ficha NBA y mapa comparativo de jugadores como pantallas piloto.
- Adaptación a ficha de fútbol y centro de partidos.
- Comparadores, tablas de liga y simulador.
- Verificación en móvil, teclado, rendimiento y cobertura de datos; publicación tras revisión del diseño.

## Opciones
- Recomendación: mezcla de superficies claras para datos y oscuras para análisis. Prioriza lectura y conserva identidades deportivas.
- Alternativa: todo oscuro. Mayor sensación de sala de análisis, pero exige revisar todos los contrastes y escalas de gráficos.

## Guía de diseño usada
ui-ux-pro-max: la búsqueda confirmó la utilidad de paneles densos, selección de puntos y alternativas tabulares. Su generador propuso además una estructura de ventas Enterprise Gateway, que no encaja con Marcador y se descarta. No se adopta automáticamente su paleta genérica. La consulta específica de scatter confirmó tablas, formas y controles de rango como alternativa a depender del ratón.
