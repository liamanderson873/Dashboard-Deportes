# Prototipado y recorridos de interfaz

[Índice de análisis](README.md) · [Casos de uso](casos-de-uso.md) · [Criterios visuales](../diseno/sistema-visual.md)

Estas maquetas de fidelidad media explican la estructura y las interacciones principales de Marcador. **Sus nombres y cifras son ilustrativos.** No proponen reemplazar el diseño de la aplicación ni constituyen resultados deportivos. Los SVG se ven directamente en GitHub; los flujos detallados están en los casos de uso.

También hay un [prototipo HTML autónomo](prototipos/recorridos.html) con navegación entre las cuatro pantallas. Al descargar ese único archivo y abrirlo en un navegador se pueden cambiar las vistas, también con teclado. GitHub muestra su código fuente, no ejecuta la maqueta. Los filtros y gráficos del HTML son esquemáticos: la interacción disponible es la navegación entre pantallas.

## P-01 · Clasificación y entrada a equipos

![Maqueta de clasificación con búsqueda, filas deportivas y leyenda](prototipos/p01-clasificacion.svg)

**Casos:** CU-01. **Objetivo:** encontrar un club y comprender su posición sin perder la liga y temporada.

| Elemento | Interacción prevista en la aplicación |
|---|---|
| Selector de deporte, liga y temporada | Cambia el contexto; la interfaz identifica la selección. |
| Resumen y clasificación | Muestra indicadores y filas con escudo, identidad de equipo y puntos. |
| Búsqueda y ordenación | Acotan la lista y permiten recuperar la vista inicial. |
| Nombre del equipo | Abre la ficha, desde la que se accede a jugadores y partidos. |
| Leyenda de posiciones | Explica las bandas según liga y edición; no depende solo del color. |

**Estados:** cargando, datos disponibles, sin equipos para el filtro, error o temporada sin cobertura. Una edición histórica no hereda automáticamente las zonas ni las fotografías actuales.

## P-02 · Estadísticas y descubrimiento de jugadores

![Maqueta de estadísticas con filtros compartidos, podio y barras rotuladas](prototipos/p02-estadisticas.svg)

**Casos:** CU-02, CU-03 y acceso a CU-05. **Objetivo:** comparar valores bajo condiciones conocidas y llegar a las fichas.

| Elemento | Interacción prevista en la aplicación |
|---|---|
| Vista, métrica y medida | Selecciona jugadores/equipos y una modalidad compatible. |
| Búsqueda y filtros de participación | Reduce la muestra sin modificar los datos de origen. |
| Podio, gráfico y tabla | Representan el mismo conjunto filtrado. |
| Nombres enlazados | Abren el perfil de la entidad seleccionada. |
| Cobertura y unidades | Diferencian conteos, tasas, porcentajes y ausencias. |

**Estados:** resultados disponibles, filtros sin coincidencias, métrica no cubierta y modalidad no aplicable. La maqueta representa una tasa por 90 minutos de fútbol; no aplica esa unidad a NBA.

## P-03 · Tiros: proveedor frente a modelo propio

![Maqueta de mapa de tiros y detalle con las dos fuentes de calidad](prototipos/p03-tiros.svg)

**Casos:** CU-04 y actividad del jugador en CU-03. **Objetivo:** interpretar la probabilidad sin confundir su fuente con el resultado real.

| Elemento | Interacción prevista en la aplicación |
|---|---|
| Fuente de calidad | Alterna xG proveedor y probabilidad de nuestra logística en fútbol. |
| Puntos del campo | El tamaño representa el valor de la fuente elegida; seleccionar muestra detalle. |
| Contexto del tiro | Identifica jugador, partido, minuto y resultado. |
| Valores comparados | Presenta ambas fuentes cuando existen, sin sustituir una ausente por la otra. |
| Tabla y repetición | Alternativa de lectura y reconstrucción del tiro si existe trayectoria; no es vídeo. |

**Estados:** sin tiros, tiro sin estimación de una fuente, trayectoria ausente, selección activa y filtros sin puntos. El modo propio conserva sus limitaciones de coordenadas; no incluye tracking defensivo. La misma función se usa en mapas de partidos y perfiles.

![Estados de interacción del mapa de tiros](diagramas/estados-mapa-tiros.svg)

[Editar fuente PlantUML](diagramas/estados-mapa-tiros.puml)

## P-04 · Laboratorio de fútbol

![Maqueta de laboratorio con pestañas, supuesto provisional y clasificación proyectada](prototipos/p04-laboratorio.svg)

**Casos:** CU-07 y consulta de los resultados de CU-12. **Objetivo:** distinguir previsión, supuesto y evaluación.

| Elemento | Interacción prevista en la aplicación |
|---|---|
| Próximos partidos / Simulación / Cómo funcionan | Cambia entre previsiones, proyecciones y evidencia. |
| Aviso provisional | Explica el partido supuesto como pendiente y permite ocultar ese escenario. |
| Clasificación proyectada | Ordena por puntos medios y muestra V–E–D y posición media por separado. |
| Objetivo de probabilidad | Consulta opciones admitidas por la competición. |
| Evaluación y fecha | Muestra variables, muestra, separación temporal y vigencia del informe. |

**Estados:** informe disponible, ausencia de modelo, calendario insuficiente y escenario provisional explícito. No hay un botón público para entrenar. La NBA tiene su laboratorio propio con escenarios recalculables; no se atribuye esa misma operación al informe precalculado de fútbol.

## Mapa de navegación

![Mapa de navegación de Marcador](diagramas/navegacion.svg)

[Editar fuente PlantUML](diagramas/navegacion.puml)

Los nodos son destinos funcionales. Algunos se presentan como secciones dentro de una ficha o como pestañas y no como páginas independientes. El contexto se conserva mediante rutas y enlaces; la navegación secundaria ofrece vuelta a la liga, al equipo o al listado.

## Referencias de la interfaz implementada

Las siguientes capturas existentes ayudan a relacionar las maquetas con el producto. Su aspecto corresponde a la fecha en que se tomaron y puede preceder a funciones recientes; no se presentan como una prueba nueva de despliegue.

| Fútbol | NBA |
|---|---|
| ![Clasificación implementada](../../01-dashboard-deportes/docs/img/marcador-liga.webp) | ![Mapa de jugadores NBA implementado](../../01-dashboard-deportes/docs/img/marcador-nba-mapa.webp) |
| ![Estadísticas implementadas](../../01-dashboard-deportes/docs/img/marcador-estadisticas.webp) | ![Laboratorio NBA implementado](../../01-dashboard-deportes/docs/img/marcador-nba-laboratorio.webp) |

La [maqueta histórica de clasificación](../diseno/maquetas/clasificacion.html) se conserva como referencia anterior. La [demo pública](https://marcador-xi.vercel.app) permite explorar la versión desplegada; las maquetas documentales no requieren cuentas ni bases de datos.

## Criterios para revisar la interacción

1. Se reconoce deporte, liga, temporada y destino actual; hay una salida comprensible de cada ficha.
2. Los controles tienen etiqueta, foco visible y alternativas de teclado; las tablas complementan los gráficos.
3. Las cifras muestran unidad, denominador y cobertura; ausencias y ceros se distinguen.
4. Los cambios de filtro afectan a todas las representaciones relacionadas; fuente y supuestos quedan visibles.
5. En móvil no se pierde información: los controles se reorganizan y las tablas pueden desplazarse dentro de su contenedor.

Estos criterios sirven de guía de revisión. No equivalen a afirmar conformidad integral con una norma de accesibilidad ni a una evaluación de usabilidad con participantes.
