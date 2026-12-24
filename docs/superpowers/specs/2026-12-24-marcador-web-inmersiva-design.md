# Marcador: pasar la maqueta 5 a la web real

Fecha: 24 de diciembre de 2026. Diseño aprobado sobre la maqueta interactiva; este documento fija cómo entra en la web.

## Objetivo

La web real gana la presentación con el estadio, las cabeceras con foto y las piezas interactivas de la maqueta, con datos de la base. Nada de lo que ya funciona se quita: filtros, enlaces con estado, fichas, cobertura de datos, tablas accesibles y simulador NBA siguen donde estaban.

## Fuera de alcance

- Publicar la demo, abrir un PR o cambiar las fotos de clubes.
- Nuevos modelos o datos nuevos en el ETL.
- El botón «Guía» de la maqueta: era una ayuda para revisarla. Sus entradas pasan al menú «Explorar».

## Enfoques considerados

1. **Sustituir las páginas por las de la maqueta.** Rápido de ver, pero pierde filtros, enlaces y accesibilidad. Descartado.
2. **Añadir piezas a las páginas actuales y crear solo la portada nueva.** Elegido: cada pieza es un componente aislado con sus estilos en un ámbito propio (`.mk`).
3. **Incrustar la maqueta en un iframe.** No comparte estado ni navegación. Descartado.

## Qué entra en cada página

| Página | Se añade | Se mantiene |
|---|---|---|
| `/` | Recorrido 3D, cinta de resultados, carrera de la temporada, partido en directo reconstruido, pronósticos, cromos, simulación y enlaces | El estado vacío sin datos |
| Todas | Foto del estadio y cifra en la cabecera, modo noche, barrido entre secciones | Cabecera, migas, navegación |
| Liga | Repetir la temporada, puesto final simulado, gráfico de puntos | Buscador, orden, zonas, resumen |
| Partidos | Quiniela (tú antes que el modelo), repetición en el campo | Calendario y resultados |
| Estadísticas | Lupa de tiros, media de la liga, dispersión de ataque y defensa | Explorador completo con su enlace |
| Jugadores | Vista álbum con mapa de tiros, selección para comparar, radar | Filtros, tabla y comparador |
| Laboratorio | 10.000 ligas en vivo, «¿Y si pasa esto?» | Las cinco secciones actuales |
| NBA | Tira tú, zonas, tiros por jugador, parqué | Conferencias y simulador |
| Mi espacio | Álbum de seguidos, pronósticos guardados, mantener para vaciar | Seguimiento y once |

## Datos

- Todo sale de `getSql()`, también con `MARCADOR_SNAPSHOT=1`. Ninguna cifra va escrita a mano.
- Los tiros (25.347 de fútbol y 75.935 de NBA hoy) viajan en binario Int16 desde `/api/shots/...`, con caché pública.
- Los mapas de un jugador se piden al abrirlo, no con la lista.
- Sin informe de modelo para una temporada, no hay histograma, quiniela ni simulación: se explica o se omite la pieza.
- La simulación en el navegador usa los goles esperados del informe guardado y los resultados reales. Un partido ya jugado no se vuelve a jugar.

## Restricciones

- `prefers-reduced-motion`: sin escena en movimiento ni barridos; el contenido queda en su estado final.
- Móvil de 390 px sin desbordes. Objetivos táctiles de 44 px.
- Three y ECharts se cargan solo donde se usan.
- `globals.css` conserva sus reglas; lo nuevo va en `immersive.css` y `landing.css`.
- CSP sin cambios: imágenes propias, sin servicios externos.

## A criterio de quien construye

Nombres internos, reparto en archivos y tiempos de animación, siempre que se parezcan a la maqueta.
