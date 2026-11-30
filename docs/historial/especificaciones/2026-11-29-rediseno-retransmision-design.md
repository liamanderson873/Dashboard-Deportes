# Rediseño "Retransmisión" de Marcador

Estado: dirección aprobada por el usuario en maquetas (opción 3, paleta "Grafito y color del club"). Fecha: 2026-11-29.
Maqueta de referencia: `.superpowers/brainstorm/.../content/maquetas-v9.html` (generada por `gen-maquetas-v5.cjs`, fuera del repositorio).

## Intención

El usuario ve la web correcta pero sosa, con piezas que parecen bocetos (el mapa de tiros de la ficha de jugador). Quiere que entrar en Marcador se sienta como entrar en un estadio o ver un partido por la tele: que llame la atención, que se note la pasión por el fútbol y la NBA, y que las tablas y gráficos sean interactivos. También quiere que no "se note que es IA": nada de recursos genéricos de plantilla.

De las tres direcciones probadas (videomarcador LED, césped claro, retransmisión de tele) eligió **la retransmisión**: el lenguaje de los rótulos de televisión (marcador de esquina, faldones, filas inclinadas). De tres paletas eligió **grafito con el color del club**.

## Objetivos

- Un sistema visual único, de retransmisión deportiva, aplicado a todas las páginas de fútbol y NBA.
- El color viene de los equipos: cada club pone su color en sus filas, rótulos y gráficos. El fondo es neutro.
- Tablas interactivas: ordenar, resaltar la fila al pasar, acceso a la ficha con un clic.
- Mapa de tiros de fútbol rehecho como un campo real, con la línea de cada tiro y una **repetición en perspectiva** al hacer clic.
- Que funcione igual de bien en móvil (375 px) que en escritorio (1440 px).

## No objetivos

- No se añaden datos, ingestas, API ni modelos nuevos. Todo sale de lo que ya hay en PostgreSQL.
- No hay datos en directo (la retransmisión es una estética, no un "en vivo").
- No se rehace la lógica de rankings, filtros ni consultas; solo su presentación.
- No hay modo claro alternativo en esta entrega (ver Decisiones).
- La NBA no recibe repetición en 3D de tiros en esta entrega; su mapa de tiros adopta el nuevo estilo.

## Anti-objetivos (sería un fracaso aunque funcione)

- Recursos genéricos de diseño generado: fondo negro con un único neón, cristal difuminado, resplandores decorativos, etiquetas en MAYÚSCULAS sobre cada bloque, frases unidas con " · ", flechas pegadas a los enlaces, tarjetas idénticas para todo, círculos de colores en lugar de escudos, textos de relleno.
- Datos inventados o mal colocados: un tiro tiene que ir exactamente hacia donde fue.
- Perder legibilidad de las tablas por el estilo inclinado.
- Animaciones que retrasen la lectura o ignoren `prefers-reduced-motion`.

## Restricciones

- Next.js 16 (App Router, componentes de servidor que leen PostgreSQL), React 19, TypeScript, Tailwind CSS 4. Leer `01-dashboard-deportes/web/AGENTS.md`.
- Tokens actuales en `src/app/globals.css`; tipografías cargadas con `next/font` en `src/app/layout.tsx` (hoy Archivo, Inter, JetBrains Mono).
- Escudos locales ya existentes en `public/logos/football` y `public/logos/nba`, indexados por `src/lib/team-logos.json`.
- Accesibilidad: contraste mínimo 4,5:1 en texto, foco visible, navegación por teclado, tablas como alternativa a los gráficos, `prefers-reduced-motion`.
- Sin desbordamiento horizontal de página a 375 px; los objetivos táctiles miden al menos 44 px.
- Tests existentes (Vitest, 251; pytest, 145) deben seguir pasando; lint, tipos y build en verde.

## Enfoques considerados

1. **Videomarcador** (panel LED ámbar sobre oscuro). Identidad fuerte y ligada al nombre, pero el riesgo de "oscuro con un solo neón" era alto y los números LED pierden legibilidad en tablas largas.
2. **Césped** (claro, franjas de corte, líneas de cal). Fresco y legible, pero menos espectacular.
3. **Retransmisión** (rótulos de tele inclinados, marcador de esquina, faldones). **Elegido por el usuario.** Transmite partido y emoción y deja que el color lo pongan los clubes.

Para la vista del tiro se consideraron tres formas:
- a) Solo la vista frontal de la portería (dónde entró).
- b) Perspectiva real en 3D con una librería (three.js).
- c) **Perspectiva calculada a mano en SVG** con una cámara virtual. **Elegida:** reproduce la jugada desde detrás del jugador sin dependencias nuevas, se anima ligera y funciona en móvil. La a) se queda corta para lo que pidió el usuario y la b) añade peso y complejidad sin ganancia visible.

## Sistema visual

### Paleta "Grafito y color del club" (decidida)

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#17191c` | Fondo de página |
| `--panel` | `#ffffff` | Rótulos y paneles de lectura |
| `--ink` | `#121418` | Texto sobre panel |
| `--muted` | `#5c6470` | Texto secundario sobre panel |
| `--line` | `#2a2e34` | Separadores sobre fondo |
| `--on-bg` | `#f2f3f5` | Texto sobre fondo |
| `--sub` | `#9aa1ab` | Texto secundario sobre fondo |
| `--accent` | color del contexto | Ver regla abajo |
| Resultado | V `#1f9d55`, E `#9aa1ab`, D `#d23a3a` | Forma reciente |

Regla de acento: en páginas de un club, jugador o partido, el acento es el color del club protagonista. En páginas de liga, un color propio de cada competición. En NBA, igual con sus equipos. Hace falta una tabla de colores por equipo (fútbol y NBA) y por competición; los valores concretos son decisión del constructor, buscando los colores oficiales reconocibles y comprobando contraste.

### Tipografía

- **Saira** semicondensada (`font-stretch: 87%`), por `next/font`.
  - Títulos y cifras clave: cursiva 800.
  - Texto y etiquetas: 500/700.
- Sustituye a Archivo, Inter y JetBrains Mono, salvo que el constructor encuentre un caso que necesite monoespaciada; los números tabulares usan `font-variant-numeric: tabular-nums`.
- Etiquetas en minúscula normal; sin `text-transform: uppercase` en etiquetas ni seguimiento amplio.

### Lenguaje de componentes

- **Rótulo:** panel blanco con `transform: skewX(-8deg)` y contenido contrainclinado. Para filas de clasificación, listas de jugadores y faldones. Al pasar el ratón se desplaza 6 px; la franja izquierda lleva el color del club.
- **Marcador de esquina:** bloque inclinado con competición (acento), escudos y resultado, y estado del partido. Sustituye a la cabecera actual (`sport-hero`) en las páginas.
- **Faldón:** rótulo bajo un gráfico con escudo, nombre y dos o tres cifras grandes (por ejemplo, goles y xG).
- **Tablas:** cabecera sobre fondo; filas como rótulos o tabla clásica sobre panel, según la densidad. Siempre ordenables donde hoy lo son, con fila resaltada al pasar y enlace a la ficha.
- La inclinación se usa en rótulos y cabeceras, **nunca** en tablas de muchas columnas (estadísticas, jugadores), que deben leerse rectas.

## Mapa de tiros de fútbol

Sustituye a `FootballShotMap.tsx` donde se usa hoy: ficha de jugador (`FootballPlayerActivity.tsx`) y centro de partido (`MatchCentre.tsx`). La ficha de equipo no recibe mapa de tiros en esta entrega: haría falta una consulta nueva y eso es un no objetivo (mi decisión).

Datos: `footballShots()` se amplía para exponer `gm`, `block` y `sit`, que ya llegan en el `shotmap` que leen las consultas. Es lectura de datos ya cargados, no una consulta nueva (mi decisión). Autogoles: se dibujan como gol hacia la portería propia en el centro de partido y no aparecen en la ficha del jugador que lo marcó. Tiros con resultado desconocido o sin coordenadas de portería: fuera del dibujo, presentes en la tabla alternativa.

Centro de partido (mi decisión): los dos equipos atacan la misma portería en una sola media pista. El punto de disparo lleva el color de su club; la línea mantiene la codificación por resultado. Un selector "Ambos / local / visitante" filtra. El marcador de esquina muestra los colores de los dos clubes; el acento de la página es el del local.

### Datos y conversión (verificados con toda la liga, 2026)

Cada tiro de `bsd_matches.stats->'shotmap'` trae `pos` (x, y), `gm` (y, z), `block` (x, y) opcional, `xg`, `type`, `min`, `body`, `sit`, `home`.

- Distancia a la línea de gol: `D = pos.x × 11 / 11.5` metros. Los 156 penaltis tienen `pos.x = 11.5` exacto.
- Posición a lo ancho: `X = pos.y / 100 × 68` metros. X crece hacia la derecha del que dispara.
- Cruce de la línea de gol: `X = 34 − (gm.y − 50) / 4.8 × 3.66` metros. **El eje de `gm.y` está en espejo** respecto a `pos.y`. Prolongar 5.426 tiros bloqueados hasta la línea de gol coincide con la versión en espejo (diferencia media 1,38 frente a 2,52), y las etiquetas `gml` del proveedor ("low-right" 45,3–48,1; "low-left" 51,8–54,6) lo confirman. Los postes del proveedor (45,2 y 54,8) pasan a 34 ± 3,66 m.
- Altura del cruce: `Z = max(0.1, gm.z / 38 × 2.44)` metros (larguero hacia z = 38).
- Punto de bloqueo o parada: `X = block.y / 100 × 68`, `D = block.x × 11 / 11.5`.
- Fin del recorrido: gol, palo y fuera terminan en el cruce de la línea de gol; parada, bloqueado y despejado bajo palos terminan en `block`.
- Comprobación en Zabiri (39 tiros): mediana de 0,12 m entre el punto de bloqueo y la línea del tiro (0,70 m con la conversión antigua). Los 12 goles caen dentro de la portería.

Esta conversión debe vivir en un módulo puro con tests (penalti a 11 m, espejo de la portería, goles dentro del marco).

### Campo y codificación

- Media pista con la portería arriba, a escala real (68 m de ancho), recortada a unos 40 m; césped con franjas de corte y líneas de cal.
- Cada tiro es una línea del disparo a su final:
  - Gol: blanca y continua, con punto relleno al final.
  - Parada o palo: amarilla, con punto hueco.
  - Fuera o bloqueado: discontinua.
- El punto de disparo crece con la raíz del xG.
- Filtros: todos, goles, a puerta, fuera o bloqueados. Se mantienen los filtros que ya existan (partido, periodo).
- Se elimina la vista "Densidad de tiros" del mapa de fútbol (decidido por el usuario). `shot-density.ts` se conserva porque lo usa el mapa NBA.
- Al pasar el ratón o con el foco, la línea se engrosa. Al seleccionar un tiro, el resto se atenúa.
- Cada tiro es enfocable con teclado (Enter o espacio para seleccionar) y tiene etiqueta accesible ("Minuto 8: Gol"). Tabla alternativa con los mismos tiros.

### Repetición en perspectiva

Al seleccionar un tiro se abre un panel con la jugada vista desde detrás del jugador y una ficha del tiro.

- Cámara virtual de proyección simple:
  - Posición: 10 m por detrás del tirador, en la línea portería–tirador, a 3,6 m de altura.
  - Apunta al punto medio entre tirador y portería, a 0,7 m de altura.
  - Focal: `clamp(420, 9000 / (distancia + 16), 900)`.
  - Vector derecho: `cross(up, forward)`. Así la derecha del tirador sale a la derecha de la imagen.
- Escena: grada simple, césped desde el horizonte, líneas del área, portería con red y el recorrido del balón como un arco suave hasta su final. El portero o el defensa aparecen en el punto de bloqueo cuando lo hay.
- Animación del balón y del rastro en unos 900 ms. Con `prefers-reduced-motion` se muestra directamente el estado final. Botón "Repetir tiro".
- Ficha: resultado y minuto, rival, en casa o fuera, situación, parte del cuerpo, distancia en metros, xG y trayectoria (raso, a media altura, arriba, por encima del larguero, fuera por un lado o parado antes de la línea).
- En las 8 muestras comprobadas, todo el recorrido queda dentro del encuadre. El constructor debe confirmarlo con todos los tiros de un jugador con muchos tiros lejanos.

## NBA

Mismo sistema: fondo grafito, rótulos, color del equipo. El mapa de tiros NBA (`NbaShotMap.tsx`) adopta el estilo: media cancha realista con parqué y líneas, y la misma codificación de acierto/fallo. No lleva repetición en perspectiva en esta entrega.

## Alcance por páginas

Cabecera, navegación y sistema en todas. Primero las que el usuario ve más:

1. Clasificación de liga (fútbol) y portada NBA.
2. Ficha de jugador de fútbol (mapa de tiros nuevo).
3. Centro de partido de fútbol.
4. Estadísticas y Jugadores (tablas ordenables, sin inclinación).
5. Resto: partidos, equipos, comparadores, Mi espacio, NBA restantes, Acerca.

La navegación conserva lo aprobado en la limpieza anterior: barra inferior en móvil, menú Explorar, sin "Explora más".

Despliegue (mi decisión): todo el rediseño va en una rama y se publica de una vez. Los tokens conservan sus nombres y cambian de valor. La raíz pasa a grafito y los paneles blancos (`.bg-card`, `.rotulo`) redefinen los tokens de texto en su ámbito, como ya hace `.analysis-panel`. Se elimina el tema claro actual y se actualiza `design-tokens.test.ts`. No se mantienen los dos sistemas a la vez.

## Verificación

- Tests unitarios del módulo de conversión de coordenadas y de la cámara (que un punto a la derecha del tirador quede a la derecha de la imagen).
- Tests existentes en verde; los que comprueben textos o clases que cambien se adaptan, sin perder lo que verifican.
- Capturas a 375 y 1440 px de las páginas del alcance. Sin desbordamiento, sin errores en consola ni de hidratación.
- Contraste de los colores de club sobre grafito y sobre blanco; si un color no llega a 4,5:1 como texto, se usa solo como franja o fondo.
- Revisión final con `no-ai-design-slop` antes de dar cada página por terminada.

## Decisiones y lo que queda al constructor

Decidido por el usuario:
- La dirección de retransmisión.
- La paleta de grafito con el color del club.
- El campo real con línea por tiro.
- La repetición desde la perspectiva del jugador.

Decidido por mí (puede corregirse):
- La fórmula de cámara.
- Saira como tipografía única.
- Sin inclinación en tablas densas.
- Sin modo claro en esta entrega, porque la paleta elegida es oscura y mantener dos temas duplicaría el trabajo de contraste.
- El orden de páginas.

Queda al constructor:
- La tabla exacta de colores por club y por competición.
- Cómo partir los componentes.
- La tabla alternativa accesible del mapa de tiros.
- El estilo de la media cancha NBA.
