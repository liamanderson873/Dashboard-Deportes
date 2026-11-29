# Rediseño "Retransmisión": plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** dar a Marcador el estilo de una retransmisión deportiva: fondo grafito con el color de cada club, tablas en rótulos y un mapa de tiros sobre un campo real con repetición en perspectiva.

**Arquitectura:**
- Los nombres de los tokens CSS no cambian (`--bg`, `--card`, `--fg`, …); cambian sus valores.
- La raíz pasa a ser oscura. Los paneles blancos (`.bg-card`, `.rotulo`) redefinen dentro de su ámbito los tokens de texto, con el mismo patrón que ya usa `.analysis-panel`. Así los 124 usos de `bg-card` siguen funcionando sin reescribir clases.
- La geometría del tiro y la cámara son módulos puros con tests. Los componentes solo dibujan.

**Tecnología:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Vitest y Testing Library.

**Especificación:** `docs/historial/especificaciones/2026-11-29-rediseno-retransmision-design.md`.

**Maqueta de referencia:** `.superpowers/brainstorm/17886-1795962922/content/maquetas-v9.html`. No está en git; la genera `gen-maquetas-v5.cjs`. La maqueta solo sirve para ver el aspecto: los valores que mandan son los de este plan y de la especificación.

Todos los comandos se ejecutan en `01-dashboard-deportes/web`.

## Restricciones globales

- No hay consultas SQL, ingestas ni API nuevas. Solo se leen campos que ya llegan en `bsd_matches.stats->'shotmap'`.
- Paleta:
  - Fondo y líneas: `--bg #17191c`, `--line #2a2e34`.
  - Texto sobre fondo: `--on-bg #f2f3f5`, secundario `--sub #9aa1ab`.
  - Panel: `#ffffff`, con texto `#121418` y secundario `#5c6470`.
  - Resultados: V `#1f9d55`, E `#9aa1ab`, D `#d23a3a`.
- Tipografía única: Saira con `font-stretch: 87%`. Títulos y cifras clave en cursiva 800. Números con `tabular-nums`.
- Etiquetas en minúscula normal: sin `text-transform: uppercase` y sin `letter-spacing` amplio. Sin " · " como separador en títulos.
- Inclinación de los rótulos: `skewX(-8deg)` en el panel y `skewX(8deg)` en su contenido. Las tablas de muchas columnas (Estadísticas, Jugadores, plantillas) nunca se inclinan.
- Contraste mínimo de 4,5:1 en texto. Un color de club que no llegue se usa solo como franja o fondo, nunca como texto.
- Objetivos táctiles de al menos 44 px. Sin desbordamiento horizontal a 375 px. Foco visible.
- Todas las animaciones respetan `prefers-reduced-motion`. Con esa preferencia se muestra directamente el estado final.
- Nunca se ejecuta `npm run build` mientras `next dev` corre en la misma carpeta. Hay un servidor de desarrollo en el puerto 3200: hay que pararlo antes del build.
- Los commits no llevan atribución a Claude.
- Los tests existentes siguen pasando. Si un test comprueba una clase o un texto que cambia, se adapta, pero sigue verificando lo mismo.

## Puntos de revisión

1. **Jugador o partido sin tiros localizados:** debe salir el estado vacío actual, sin campo vacío ni panel de repetición. Test en la tarea 8.
2. **Tiro parado o bloqueado sin `block`:** el final pasa a `gm` si existe. Si tampoco hay `gm`, se dibuja solo el punto, sin línea, y ese tiro no ofrece repetición. Test en la tarea 1.
3. **Tiro lejano (más de 30 m) o muy escorado:** todo el recorrido debe quedar dentro del encuadre de la repetición. Test en la tarea 2.
4. **Tiro por encima del larguero (`gm.z` > 38):** el final queda por encima de 2,44 m y la trayectoria se describe como "Por encima del larguero". Test en la tarea 1.
5. **Club sin color en la tabla, o con un color amarillo poco legible sobre blanco:** se usa el color de la competición, y el amarillo nunca se usa como texto. Test en la tarea 4.

---

### Tarea 1: geometría del tiro

**Archivos:**
- Crear: `src/lib/shot-geometry.ts`
- Test: `src/lib/shot-geometry.test.ts`

**Interfaces:**
- Produce:
  ```ts
  export type Point3 = { x: number; d: number; z: number }; // metros: x a lo ancho 0–68 (crece a la derecha del tirador), d distancia a la línea de gol, z altura
  export type Trajectory = "raso" | "media-altura" | "arriba" | "sobre-larguero" | "fuera-lado" | "parado";
  export type ShotPath = { start: Point3; end: Point3 | null; trajectory: Trajectory | null };
  export const GOAL_HALF_WIDTH = 3.66; export const CROSSBAR = 2.44;
  export function shotStart(pos: { x: number; y: number }): Point3;        // d = x*11/11.5, x = y/100*68, z = 0
  export function goalCrossing(gm: { y: number; z: number }): Point3;      // x = 34 - (gm.y-50)/4.8*3.66, d = 0, z = max(0.1, gm.z/38*2.44)
  export function blockPoint(block: { x: number; y: number }): Point3;     // x = block.y/100*68, d = block.x*11/11.5, z = 0.3
  export function shotPath(s: { outcome: string; x: number; y: number; gm: { y: number; z: number } | null; block: { x: number; y: number } | null }): ShotPath;
  export function distanceMetres(p: Point3): number;                       // hasta el centro de la portería (34, 0)
  ```
- Regla del final:
  - `goal`, `post` y `miss` terminan en `goalCrossing(gm)`.
  - `save`, `block` y `blocked-off-line` terminan en `blockPoint(block)`. Si no hay `block`, en `goalCrossing(gm)`.
  - Sin ninguno de los dos, `end` y `trajectory` son `null`.
- `trajectory`: la primera regla que se cumpla, en este orden:
  1. Termina en `block`: "parado".
  2. `|x−34| > 3.66`: "fuera-lado".
  3. `z > 2.44`: "sobre-larguero".
  4. `z < 0.5`: "raso".
  5. `z < 1.6`: "media-altura".
  6. En otro caso: "arriba".

- [ ] **Paso 1: escribir los tests que fallan**

```ts
it("places penalties at 11 m", () => expect(shotStart({ x: 11.5, y: 50 }).d).toBeCloseTo(11));
it("mirrors the goal-mouth frame", () => {
  expect(goalCrossing({ y: 45.2, z: 0 }).x).toBeCloseTo(34 + 3.66, 1);
  expect(goalCrossing({ y: 54.8, z: 0 }).x).toBeCloseTo(34 - 3.66, 1);
});
it("scales height to the crossbar", () => expect(goalCrossing({ y: 50, z: 38 }).z).toBeCloseTo(2.44));
it("ends saved shots at the block point", () =>
  expect(shotPath({ outcome: "save", x: 10, y: 50, gm: { y: 50, z: 5 }, block: { x: 1, y: 50 } }).end?.d).toBeCloseTo(0.957, 2));
it("falls back to the goal mouth when a save has no block", () =>
  expect(shotPath({ outcome: "save", x: 10, y: 50, gm: { y: 50, z: 5 }, block: null }).end?.d).toBe(0));
it("has no end without gm or block", () =>
  expect(shotPath({ outcome: "miss", x: 10, y: 50, gm: null, block: null }).end).toBeNull());
it("labels shots over the bar", () =>
  expect(shotPath({ outcome: "miss", x: 20, y: 50, gm: { y: 50, z: 45 }, block: null }).trajectory).toBe("sobre-larguero"));
it("labels wide shots", () =>
  expect(shotPath({ outcome: "miss", x: 20, y: 50, gm: { y: 40, z: 5 }, block: null }).trajectory).toBe("fuera-lado"));
```

- [ ] **Paso 2:** ejecutar `npx vitest run src/lib/shot-geometry.test.ts`. Resultado esperado: FAIL, porque el módulo no existe.
- [ ] **Paso 3:** implementar las funciones con las fórmulas de arriba.
- [ ] **Paso 4:** ejecutar el mismo comando. Resultado esperado: PASS.
- [ ] **Paso 5:** hacer commit con `feat: add verified football shot geometry`.

### Tarea 2: cámara de la repetición

**Archivos:**
- Crear: `src/lib/shot-camera.ts`
- Test: `src/lib/shot-camera.test.ts`

**Interfaces:**
- Consume: `Point3` y `shotStart` de la tarea 1.
- Produce:
  ```ts
  export type Camera = { project(p: Point3): [number, number] | null }; // null si el punto queda detrás de la cámara
  export function shooterCamera(start: Point3, width: number, height: number): Camera;
  export function ballArc(start: Point3, end: Point3, t: number): Point3; // t en [0,1]; parábola en z con pico = max(start.z, end.z) + 0.4 * distancia / 20
  ```
- Fórmulas de la cámara, ya verificadas en la maqueta. Los vectores van en el orden (x, d, z):
  - `dl = max(1, hypot(sx−34, sd))`.
  - Posición: `cam = [sx + (sx−34)/dl*10, sd + sd/dl*10, 3.6]`.
  - Objetivo: `target = [(sx+34)/2, sd*0.42, 0.7]`.
  - Vectores: `f = normalize(target − cam)`, `r = normalize(cross([0,0,1], f))`, `u = cross(f, r)`.
  - Focal: `F = clamp(9000/(sd+16), 420, 900) * width/960`.
  - Proyección de un punto `p`: con `v = p − cam` y `z = dot(v,f)`, la pantalla es `[W/2 + F*dot(v,r)/z, H*0.55 − F*dot(v,u)/z]`. Si `z ≤ 0.1`, devuelve `null`.

- [ ] **Paso 1: tests que fallan**

```ts
const W = 960, H = 540;
it("keeps the shooter's right on the image right", () => {
  const cam = shooterCamera(shotStart({ x: 12, y: 50 }), W, H);
  expect(cam.project({ x: 34 + 3, d: 0, z: 1 })![0]).toBeGreaterThan(cam.project({ x: 34 - 3, d: 0, z: 1 })![0]);
});
it.each([[11.5, 50], [32, 50], [20, 5], [20, 95], [6, 30]])("frames the whole path from (%d,%d)", (x, y) => {
  const s = shotStart({ x, y }), cam = shooterCamera(s, W, H);
  for (const p of [s, { x: 34 - 3.66, d: 0, z: 2.44 }, { x: 34 + 3.66, d: 0, z: 0 }]) {
    const [px, py] = cam.project(p)!;
    expect(px).toBeGreaterThanOrEqual(0); expect(px).toBeLessThanOrEqual(W);
    expect(py).toBeGreaterThanOrEqual(0); expect(py).toBeLessThanOrEqual(H);
  }
});
it("starts and ends the arc on its endpoints", () => {
  const a = { x: 30, d: 15, z: 0 }, b = { x: 35, d: 0, z: 1 };
  expect(ballArc(a, b, 0)).toEqual(a); expect(ballArc(a, b, 1)).toEqual(b);
});
```

- [ ] **Paso 2:** ejecutar `npx vitest run src/lib/shot-camera.test.ts`. Resultado esperado: FAIL.
- [ ] **Paso 3:** implementar.
  - Si algún caso de "frames the whole path" falla con estas constantes, solo se puede ajustar el retroceso (10 m) o la altura (3,6 m).
  - El ajuste se anota en un comentario.
- [ ] **Paso 4:** ejecutar el mismo comando. Resultado esperado: PASS.
- [ ] **Paso 5:** hacer commit con `feat: add shooter-perspective camera for shot replays`.

### Tarea 3: ampliar el parser de tiros

**Archivos:**
- Modificar: `src/lib/football-events.ts` (`FootballShot` y `footballShots`)
- Test: `src/lib/football-events.test.ts`

**Interfaces:**
- Produce: `FootballShot` añade tres campos. El resto del tipo no cambia.
  - `gm: { y: number; z: number } | null`.
  - `block: { x: number; y: number } | null`.
  - `situation: string | null`, leído de `sit`.

- [ ] **Paso 1: test que falla.**
  - Un tiro con `gm: { y: 47, z: 10 }`, `block: { x: 3, y: 52 }` y `sit: "corner"` se parsea con esos valores.
  - Un `gm` sin números finitos da `null`.
- [ ] **Paso 2:** ejecutar `npx vitest run src/lib/football-events.test.ts`. Resultado esperado: FAIL.
- [ ] **Paso 3:** leer los campos con los helpers `object` y `finite`, que ya existen en el archivo.
- [ ] **Paso 4:** ejecutar `npx vitest run src/lib/football-events.test.ts` y `npm run typecheck`. Resultado esperado: PASS.
- [ ] **Paso 5:** hacer commit con `feat: expose goal-mouth and block points on football shots`.

### Tarea 4: colores de club y de competición

**Archivos:**
- Crear: `src/lib/club-colors.ts`
- Test: `src/lib/club-colors.test.ts`

**Interfaces:**
- Produce:
  ```ts
  type TeamKey = { id?: number | string | null; name?: string | null };
  export function clubColor(sport: "football" | "nba", team: TeamKey): string | null;
  export function competitionColor(slug: string): string; // "pd", "pl", "sa", "bl1", "fl1", "nba"
  export function accentFor(sport: "football" | "nba", team: TeamKey | null, competition: string): string; // club, o competición si no hay
  export function contrastRatio(a: string, b: string): number; // fórmula WCAG
  export function readableOn(color: string, background: string): boolean; // contrastRatio >= 4.5
  ```
- Claves:
  - Fútbol: id de football-data, las mismas claves que `team-logos.json`.
  - NBA: id de nba.com.
  - Por nombre, para los partidos de BSD: se pliegan con `foldTableName` de `TableToolbar` y se comparan con una lista de alias por club.
- Valores fijos de la maqueta:

  | Club | Color |
  |---|---|
  | Barça | `#a50044` |
  | Madrid | `#d4a72c` |
  | Atleti | `#cb3524` |
  | Betis | `#00954c` |
  | Real Sociedad | `#0067b1` |
  | Racing | `#009b3a` |

  El implementador pone el color oficial reconocible del resto de clubes de las cinco ligas y de los 30 equipos NBA.
- `contrastRatio` se mueve aquí desde `design-tokens.test.ts`, que pasa a importarla.

- [ ] **Paso 1: tests que fallan**
  - `clubColor("football", { id: 81 })` devuelve `#a50044`, igual que `clubColor("football", { name: "FC Barcelona" })`.
  - Un club desconocido da `null`, y `accentFor` devuelve `competitionColor("pd")`.
  - `readableOn("#d4a72c", "#ffffff")` es `false`.
  - Todos los valores de la tabla cumplen `/^#[0-9a-f]{6}$/i`.
- [ ] **Paso 2:** ejecutar `npx vitest run src/lib/club-colors.test.ts`. Resultado esperado: FAIL.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** ejecutar el mismo comando. Resultado esperado: PASS.
- [ ] **Paso 5:** hacer commit con `feat: add club and competition colour lookup`.

### Tarea 5: tokens grafito y tipografía Saira

**Archivos:**
- Modificar: `src/app/globals.css` (`:root`, `:root:has([data-sport="nba"])`, `.analysis-panel` y `body`)
- Modificar: `src/app/layout.tsx` (fuentes)
- Modificar: `src/lib/design-tokens.test.ts`

**Interfaces:**
- Produce:
  - Tokens en `:root`:
    - Fondo y superficies: `--bg #17191c`, `--surface-2 #202328`, `--border #2a2e34`, `--card #ffffff`, `--ink #0f1113`.
    - Texto: `--fg #f2f3f5`, `--muted #9aa1ab`, `--subtle #9aa1ab`.
    - Resultados: `--win #1f9d55`, `--loss #d23a3a` y `--draw`, un gris que dé 4,5:1 con texto blanco.
  - `--accent: var(--club, <color de competición>)`. Las páginas fijan `--club` con `style={{ "--club": color }}` en su contenedor.
  - Ámbito de panel:
    ```css
    .bg-card, .rotulo {
      --fg: #121418; --muted: #5c6470; --subtle: #5c6470;
      --border: #d9dce1; --border-strong: #b4bac3; --surface-2: #f1f2f4;
      --accent: var(--club-ink, #121418);
      color: var(--fg);
    }
    ```
    `--club-ink` vale el color del club cuando `readableOn(club, "#ffffff")`; si no, no se fija.
  - NBA: mismos valores de grafito. Solo cambia el color de competición que sirve de respaldo.
  - `.analysis-panel` sigue siendo la superficie oscura, ahora con valores de grafito.
  - Fuente: Saira de `next/font/google`, con `axes: ["wdth"]` y la variable `--font-saira`.
    - `--font-sans` y `--font-display` apuntan a ella. `--font-mono` pasa a `ui-monospace, monospace`.
    - Se quitan Archivo, Inter y JetBrains Mono.
  - `.display`: `font-style: italic`, `font-weight: 800` y `font-stretch: 87%`.

- [ ] **Paso 1: actualizar `design-tokens.test.ts`.**
  - Pares de texto sobre fondo: fg, muted y subtle sobre bg y sobre surface-2.
  - Pares de texto sobre panel: los mismos tokens, leídos del bloque `.bg-card, .rotulo {`, sobre `#ffffff`.
  - Texto blanco sobre win, draw y loss.
  - Se mantiene el test de `.analysis-panel`.
  - Ejecutar `npx vitest run src/lib/design-tokens.test.ts`. Resultado esperado: FAIL.
- [ ] **Paso 2:** cambiar los tokens y las fuentes. Ejecutar el mismo comando. Resultado esperado: PASS.
- [ ] **Paso 3:** con el servidor de desarrollo, abrir `/pd/2026` y `/nba` a 1440 px.
  - No debe quedar texto oscuro sobre el grafito.
  - No debe quedar texto claro dentro de un `bg-card`.
  - Lo que falle se corrige con clases, no con tokens nuevos.
- [ ] **Paso 4:** ejecutar `npm test`, `npm run lint` y `npm run typecheck`. Resultado esperado: todo en verde.
- [ ] **Paso 5:** hacer commit con `feat: switch to graphite broadcast palette and Saira`.

### Tarea 6: piezas de retransmisión y cabeceras

**Archivos:**
- Crear: `src/components/ScoreBug.tsx` y `src/components/LowerThird.tsx`
- Modificar: `src/app/globals.css`.
  - Añadir `.rotulo`, `.rotulo > *` y `.score-bug`.
  - Borrar las reglas `.tool-nav*`, que ya no tienen componente.
- Modificar: `LeagueHeader.tsx`, `NbaHeader.tsx`, `TeamHeader.tsx` y `SiteBand.tsx`.
- Modificar: las páginas de equipo, jugador y partido, que fijan `--club` con `accentFor`.
- Test: `src/components/components.test.tsx`

**Interfaces:**
- Consume: `accentFor` y `clubColor` de la tarea 4.
- Produce:
  ```tsx
  type BugTeam = { name: string; crest: string | null; tla: string | null; color: string | null };
  export function ScoreBug(p: { competition: string; home: BugTeam; away: BugTeam; score: [number, number] | null; status: string }): JSX.Element;
  export function LowerThird(p: { crest: string | null; tla: string | null; title: string; color: string | null; figures: { label: string; value: string }[] }): JSX.Element; // 2–3 cifras
  ```
- `.rotulo`:
  - Panel blanco con `skewX(-8deg)`, contenido con `skewX(8deg)` y franja izquierda de 6 px en `var(--club)`.
  - Al pasar el ratón o con el foco: `translateX(6px)` en 120 ms. Sin movimiento si hay `prefers-reduced-motion`.
- `ScoreBug`:
  - Pinta los dos colores de club en franjas.
  - Sustituye a `sport-hero` en el centro de partido.
- Las cabeceras de liga y de club usan el mismo lenguaje: título en `.display` y subtítulo en `--muted`.

- [ ] **Paso 1: tests que fallan**
  - `ScoreBug` muestra los dos nombres y "2–1".
  - Sin resultado, `ScoreBug` muestra el estado del partido.
  - `LowerThird` muestra cada cifra con su etiqueta.
  - Ningún `h1` de cabecera contiene " · ".
- [ ] **Paso 2:** ejecutar `npx vitest run src/components/components.test.tsx`. Resultado esperado: FAIL.
- [ ] **Paso 3:** implementar y cambiar las cabeceras.
- [ ] **Paso 4:** ejecutar `npm test`. Resultado esperado: PASS. A 375 px, la cabecera no desborda.
- [ ] **Paso 5:** hacer commit con `feat: add broadcast score bug, lower third and headers`.

### Tarea 7: clasificación en rótulos

**Archivos:**
- Modificar: `src/components/StandingsTable.tsx`, `FormDots.tsx` y `PointsBar.tsx`
- Test: `src/components/components.test.tsx`

**Interfaces:**
- Consume: `clubColor` (tarea 4) y `.rotulo` (tarea 6).
- Filas:
  - Cada fila es un rótulo con la franja del color de su club (`style={{ "--club": … }}`).
  - Columnas: posición, escudo, nombre, PJ, DG, puntos en `.display` y forma.
  - La fila entera enlaza a la ficha del equipo.
- Forma: barras V/E/D con los colores de resultado. Cada barra tiene una etiqueta accesible, porque el resultado no puede depender solo del color.
- Se mantienen:
  - La ordenación y el buscador de `TableToolbar`.
  - Las marcas de zona.
  - Las columnas LG/MD ocultas en móvil.
- La cabecera de la tabla pierde `uppercase tracking-[0.08em]`.

- [ ] **Paso 1: tests que fallan**
  - La fila del Barça lleva `--club: #a50044`.
  - Las barras de forma tienen las etiquetas "Victoria", "Empate" y "Derrota".
  - Se adapta el test existente de ordenación por puntos y sigue pasando.
- [ ] **Paso 2:** ejecutar `npx vitest run src/components/components.test.tsx`. Resultado esperado: FAIL.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** ejecutar `npm test`. Resultado esperado: PASS. Hacer capturas de `/pd/2026` a 375 y 1440 px.
- [ ] **Paso 5:** hacer commit con `feat: broadcast standings rows with club colours`.

### Tarea 8: mapa de tiros sobre campo real

**Archivos:**
- Crear: `src/components/FootballPitch.tsx`, el SVG de media pista sin datos.
- Reescribir: `src/components/FootballShotMap.tsx`.
- Modificar: `src/components/FootballPlayerActivity.tsx`, que filtra los autogoles.
- Test: `src/components/FootballAnalysis.test.tsx`.

**Interfaces:**
- Consume: `shotPath` y `distanceMetres` (tarea 1), y `FootballShot` con `gm`, `block` y `situation` (tarea 3).
- Produce:
  ```tsx
  export function FootballPitch(p: { children?: React.ReactNode; ariaLabel: string }): JSX.Element; // viewBox "0 0 68 40", portería arriba (d = 0 en y = 0), césped a franjas, líneas de cal
  export type Side = { name: string; color: string | null };
  export function FootballShotMap(p: { shots: MappedShot[]; coverage: string; sides?: { home: Side; away: Side } }): JSX.Element;
  ```
  `MappedShot` y `shotOutcome` siguen exportados con la misma forma, para que `MatchCentre` y los tests no cambien de import.
- Dibujo:
  - El SVG dibuja cada punto en `(x, d)`.
  - Gol: línea blanca continua y punto final relleno.
  - Parado o poste: línea `#ffd35a` y punto hueco.
  - Fuera o bloqueado: línea discontinua.
  - Radio del punto de disparo: `0.6 + 1.6*sqrt(xg ?? 0.05)`.
- Filtro:
  - El `select` "Resultado del tiro" tiene cuatro opciones: "Todos", "Goles", "A puerta" (gol, parado o poste) y "Fuera o bloqueados".
  - Su reinicio al cambiar de partido no cambia: lo cubre un test existente.
- Densidad:
  - Se quitan el estado `view`, el botón de densidad y el import de `shot-density`.
  - `shot-density.ts` **se conserva**, porque lo usa `NbaShotMap`. Es un ajuste a la especificación, que pedía borrarlo pensando solo en fútbol.
- Selección:
  - Cada tiro es un `<g role="button" tabIndex={0} aria-pressed>` con `aria-label` "Minuto {m}: {resultado}".
  - Se selecciona con clic, Enter o espacio.
  - El tiro seleccionado se engrosa y el resto baja a opacidad 0,25. Escape quita la selección.
- Tabla alternativa en un `<details>` "Ver tiros en tabla", con minuto, jugador, partido, resultado, xG y distancia en metros.
- Tiros que no se dibujan:
  - Con `outcome === "unknown"` o sin coordenadas: no salen en el campo y sí en la tabla.
  - Autogoles: se filtran (`ownGoal`) en `FootballPlayerActivity`.
- Sin tiros: estado vacío con el texto de `coverage`, sin campo.

- [ ] **Paso 1: tests que fallan**
  - Dos tiros, gol y fuera, dibujan dos `role="button"`.
    - La línea del gol tiene `stroke="#ffffff"`.
    - La del tiro fuera tiene `stroke-dasharray`.
  - Enter sobre un tiro lo deja con `aria-pressed="true"`.
  - Con el filtro "Goles" queda un solo botón.
  - Una lista vacía no dibuja ningún `svg`.
  - Un tiro con `outcome: "unknown"` aparece en la tabla y no en el SVG.
  - El texto "Densidad de tiros" ya no aparece.
  - El test "clears an unavailable outcome…" sigue pasando sin cambios.
- [ ] **Paso 2:** ejecutar `npx vitest run src/components/FootballAnalysis.test.tsx`. Resultado esperado: FAIL.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** ejecutar `npm test`. Resultado esperado: PASS. En `/pd/2026/jugador/2332` (Yassir Zabiri), los 12 goles terminan dentro de la portería.
- [ ] **Paso 5:** hacer commit con `feat: real-pitch football shot map with shot lines`.

### Tarea 9: repetición en perspectiva

**Archivos:**
- Crear: `src/components/ShotReplay.tsx`.
- Modificar: `src/components/FootballShotMap.tsx`, que monta `ShotReplay` cuando el tiro seleccionado tiene `end !== null`.
- Test: `src/components/ShotReplay.test.tsx`.

**Interfaces:**
- Consume: `shooterCamera` y `ballArc` (tarea 2), y `shotPath` y `distanceMetres` (tarea 1).
- Produce:
  ```tsx
  export function ShotReplay(p: { shot: MappedShot; rival: string | null; venue: "Casa" | "Fuera" | null; onClose: () => void }): JSX.Element;
  ```
- SVG con `viewBox="0 0 960 540"`.
- Escena:
  - Grada: dos franjas de `#202328`.
  - Césped a franjas desde el horizonte.
  - Líneas del área y portería con red, proyectadas con la cámara.
  - Si el tiro tiene `block`, una silueta simple en ese punto.
- Animación:
  - El balón y su rastro recorren `ballArc` en 900 ms, con `requestAnimationFrame` y `easeOutCubic`.
  - Si `matchMedia("(prefers-reduced-motion: reduce)")` se cumple, se dibuja `t = 1` desde el principio.
  - "Repetir tiro" reinicia la animación.
- Ficha en una lista `<dl>`:
  - Resultado y minuto.
  - Rival, y si fue en casa o fuera.
  - Situación:

    | Valor de `sit` | Texto |
    |---|---|
    | `regular` | Jugada |
    | `corner` | Córner |
    | `set-piece` | Balón parado |
    | `fast-break` | Contraataque |
    | `penalty` | Penalti |
    | `free-kick` | Falta directa |

    Cualquier otro valor se muestra tal cual.
  - Parte del cuerpo, con la traducción que ya existe en `players-es`.
  - Distancia en metros, con un decimal.
  - xG.
  - Trayectoria:

    | Valor | Texto |
    |---|---|
    | `raso` | Raso |
    | `media-altura` | A media altura |
    | `arriba` | Arriba |
    | `sobre-larguero` | Por encima del larguero |
    | `fuera-lado` | Fuera por un lado |
    | `parado` | Parado antes de la línea |
- Cerrar y foco:
  - El panel se cierra con su botón o con Escape.
  - Al abrir, el foco va al título del panel. Al cerrar, vuelve al tiro.

- [ ] **Paso 1: tests que fallan**
  - Con un penalti, la ficha muestra "11,0 m" y "Penalti".
  - Con `matchMedia` simulado en modo reducido, el `cx` del balón en el primer render coincide con el final proyectado.
  - Hay un botón con el nombre accesible "Repetir tiro".
  - Escape llama a `onClose`.
- [ ] **Paso 2:** ejecutar `npx vitest run src/components/ShotReplay.test.tsx`. Resultado esperado: FAIL.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** ejecutar `npm test`. Resultado esperado: PASS.
  - En la ficha de Zabiri, revisar a mano un penalti, un tiro lejano y uno por encima del larguero.
  - A 375 px, el panel queda debajo del campo.
- [ ] **Paso 5:** hacer commit con `feat: shooter-perspective shot replay`.

### Tarea 10: centro de partido

**Archivos:**
- Modificar: `src/components/MatchCentre.tsx` y `src/app/[competition]/[season]/partido/[matchId]/page.tsx`.
- Test: `src/components/FootballAnalysis.test.tsx`.

**Interfaces:**
- Consume: `ScoreBug` (tarea 6), `FootballShotMap` con `sides` (tarea 8) y `clubColor` (tarea 4).
- Cabecera:
  - Pasa a ser `ScoreBug`.
  - La página fija `--club` con el color del local.
- Mapa de tiros:
  - `FootballShotMap` recibe `sides`.
  - El punto de disparo se rellena con el color de su lado. La línea mantiene la codificación por resultado.
  - Se añade el selector "Ambos / {local} / {visitante}" como grupo de botones con `aria-pressed`.
  - Los autogoles se dibujan hacia la portería, con el color del lado que se beneficia.

- [ ] **Paso 1: tests que fallan**
  - Con tiros de los dos lados, el botón del local deja solo los tiros con `home: true`.
  - El punto de un tiro visitante lleva el color del visitante.
- [ ] **Paso 2:** ejecutar `npx vitest run src/components/FootballAnalysis.test.tsx`. Resultado esperado: FAIL.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** ejecutar `npm test`. Resultado esperado: PASS. Abrir un partido con mapa a 375 y 1440 px.
- [ ] **Paso 5:** hacer commit con `feat: broadcast match centre with two-team shot map`.

### Tarea 11: tablas de Estadísticas y Jugadores

**Archivos:**
- Modificar: `StatisticsResults.tsx`, `PlayerTable.tsx`, `PlayerWorkbench.tsx`, `ScorersTable.tsx`, `SquadList.tsx`, `TeamPlayerStats.tsx` y `TableToolbar.tsx`.
- Test: los tests existentes de esos componentes.

**Interfaces:**
- Tablas rectas, sin inclinación, sobre `bg-card`.
- Cabecera pegajosa (`sticky top-0`), sin mayúsculas.
- La columna ordenada lleva `aria-sort` y fondo `--surface-2`.
- Al pasar el ratón, la fila muestra una franja de 3 px con el color de su club.
- Cifras con `tabular-nums`, alineadas a la derecha.

- [ ] **Paso 1: test que falla.** La columna ordenada tiene `aria-sort="descending"` y ninguna otra tiene `aria-sort`.
- [ ] **Paso 2:** ejecutar `npm test`. Resultado esperado: FAIL.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** ejecutar `npm test`. Resultado esperado: PASS.
  - En `/pd/2026/estadisticas` y `/pd/2026/jugadores` a 375 px, la página no desborda.
  - La tabla hace scroll dentro de su contenedor.
- [ ] **Paso 5:** hacer commit con `feat: broadcast styling for statistics and player tables`.

### Tarea 12: NBA

**Archivos:**
- Modificar: `NbaShotMap.tsx`, `NbaStandings.tsx`, `NbaGameCards.tsx`, `NbaPage.tsx` y `NbaProfile.tsx`, y el CSS de `.nba-court`.
- Test: los tests NBA existentes y `src/lib/nba-visuals.test.ts`.

**Interfaces:**
- Consume: `clubColor("nba", …)` (tarea 4), y `.rotulo` y `LowerThird` (tarea 6).
- Cancha:
  - Media cancha con parqué en franjas `#c99a62` y `#bf8f58`.
  - Líneas blancas.
  - La zona, con el color del equipo al 35 %.
- Tiros:
  - Acierto: punto relleno blanco. Fallo: aspa `#9aa1ab`.
  - La vista de densidad NBA se mantiene, recoloreada con el acento.
  - No hay repetición en perspectiva.
- La clasificación NBA usa los rótulos de la tarea 7.

- [ ] **Paso 1:** antes de tocar nada, comprobar que los tests NBA existentes pasan con `npx vitest run src/lib/nba-visuals.test.ts src/components`.
- [ ] **Paso 2:** implementar.
- [ ] **Paso 3:** ejecutar `npm test`. Resultado esperado: PASS. Capturas de `/nba` y de un perfil NBA a 375 y 1440 px.
- [ ] **Paso 4:** hacer commit con `feat: broadcast styling for NBA pages and court`.

### Tarea 13: resto de páginas y revisión final

**Archivos:**
- Modificar solo lo necesario de: `MatchList.tsx`, `UpcomingMatchCards.tsx`, `TeamMatchList.tsx`, `CompareTable.tsx`, `CompareForm.tsx`, `PersonalPage.tsx`, `acerca/page.tsx`, `KpiStrip.tsx`, `StatGrid.tsx`, `SportScene.tsx` y `PrimaryNav.tsx`.

- [ ] **Paso 1:** recorrer a 375 y 1440 px partidos, resultados, equipo, comparar, Mi espacio, Acerca y el resto de páginas NBA.
  - Las listas de partidos pasan a rótulos.
  - `grep -rn "uppercase\|tracking-\[" src --include=*.tsx` no debe dar resultados fuera de los tests.
- [ ] **Paso 2:** pasar la skill `no-ai-design-slop` (prueba de eliminación) por la clasificación, la ficha de jugador y el centro de partido, y corregir lo que señale.
- [ ] **Paso 3:** comprobar la consola de cada página: ni errores ni avisos de hidratación.
- [ ] **Paso 4:** parar el servidor de desarrollo del puerto 3200. Después ejecutar `npm test`, `npm run lint`, `npm run typecheck` y `npm run build`. Resultado esperado: todo en verde.
- [ ] **Paso 5:** hacer commit con `feat: finish broadcast redesign across remaining pages`.
