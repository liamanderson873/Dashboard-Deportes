const VERTEX = "attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }";

export const linear = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

function program(gl: WebGLRenderingContext, fragment: string) {
  const made = gl.createProgram()!;
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null;
}

/** Puts a picture in a slot of the shader. Until it is there the slot holds plain grey, in a texture that it returns. */
export function picture(gl: WebGLRenderingContext, slot: number, source?: TexImageSource) {
  const { TEXTURE_2D: flat } = gl;
  gl.activeTexture(gl.TEXTURE0 + slot);
  if (!source) {
    const texture = gl.createTexture();
    gl.bindTexture(flat, texture);
    gl.texImage2D(flat, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    return texture;
  }
  gl.texImage2D(flat, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  const { width, height } = source as HTMLCanvasElement, tiles = [width, height].every((n) => n > 1 && !(n & (n - 1)));
  if (tiles) gl.generateMipmap(flat);
  gl.texParameteri(flat, gl.TEXTURE_MIN_FILTER, tiles ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(flat, side, tiles ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE);
  return null;
}

/** The photo of real blades that every pitch uses, in slot 0. */
export function grassPhoto(gl: WebGLRenderingContext, at: (name: string) => WebGLUniformLocation | null, again: () => void) {
  picture(gl, 0);
  gl.uniform1i(at("photo"), 0);
  const photo = new Image();
  photo.onload = () => { picture(gl, 0, photo); again(); };
  photo.src = "/immersive/turf-detail.jpg";
}

/**
 * Runs a fragment shader on a canvas and returns its cleanup. The shader may use
 * `size`, `time`, `hand` and `press` (pointer), `grain` (pixel scale), `roll` (page
 * scroll) and `night`. It rests when hidden and holds still with reduced motion.
 * What `setup` returns runs each time the canvas changes size.
 */
export function paint(canvas: HTMLCanvasElement, fragment: string, setup: (gl: WebGLRenderingContext, at: (name: string) => WebGLUniformLocation | null, again: () => void) => void | (() => void)) {
  const gl = typeof WebGLRenderingContext === "undefined" ? null : canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  const made = gl && program(gl, fragment);
  if (!gl || !made) return () => {};
  const at = (name: string) => gl.getUniformLocation(made, name);
  gl.useProgram(made);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(made, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const size = at("size"), time = at("time"), hand = at("hand"), press = at("press"), grain = at("grain"), roll = at("roll"), night = at("night");

  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mouse = { x: 0, y: 0, toX: 0, toY: 0, on: 0, toOn: 0 };
  let frame = 0, last = 0, seen = true, scrolled = 0, over = false;
  const draw = (now: number) => {
    if (over) return;
    for (const [k, to] of [["x", "toX"], ["y", "toY"]] as const) mouse[k] += (mouse[to] - mouse[k]) * 0.14;
    mouse.on += (mouse.toOn - mouse.on) * 0.08;
    gl.uniform1f(time, still ? 4 : now / 1000);
    gl.uniform2f(hand, mouse.x, mouse.y);
    gl.uniform1f(press, mouse.on);
    gl.uniform1f(roll, still ? 0 : (scrolled / canvas.clientHeight) * 2);
    gl.uniform1f(night, root.hasAttribute("data-night") ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const fitted = setup(gl, at, () => draw(last));
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // Thirty frames are plenty and leave room for the charts; only scrolling asks for all of them.
    if (now - last < 30 && (!roll || scrollY === scrolled)) return;
    last = now;
    scrolled = scrollY;
    draw(now);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (!still && seen && !document.hidden) frame = requestAnimationFrame(loop);
  };
  const fit = () => {
    const scale = Math.min(1, 1500 / canvas.clientWidth) * Math.min(1.25, devicePixelRatio);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform1f(grain, Math.max(1, scale * 1.4));
    fitted?.();
    draw(last);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const box = canvas.getBoundingClientRect();
    mouse.toX = ((e.clientX - box.left - box.width / 2) / box.height) * 2;
    mouse.toY = (-(e.clientY - box.top - box.height / 2) / box.height) * 2;
    if (!mouse.toOn) { mouse.x = mouse.toX; mouse.y = mouse.toY; }
    mouse.toOn = 1;
  };
  const leave = () => { mouse.toOn = 0; };
  const resize = new ResizeObserver(fit);
  const view = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); });
  const theme = new MutationObserver(() => draw(last));
  resize.observe(canvas);
  view.observe(canvas);
  theme.observe(root, { attributes: true, attributeFilter: ["data-night"] });
  document.addEventListener("visibilitychange", run);
  if (!still) {
    window.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
  }
  run();
  return () => {
    over = true;
    cancelAnimationFrame(frame);
    resize.disconnect();
    view.disconnect();
    theme.disconnect();
    document.removeEventListener("visibilitychange", run);
    window.removeEventListener("pointermove", move);
    root.removeEventListener("pointerleave", leave);
    gl.deleteProgram(made);
  };
}
