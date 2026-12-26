/**
 * Records the tour of /acerca from the running site: node scripts/record-demo.mjs [url] [--rehearse|--record] [folder] [scene...]
 *
 * --rehearse plays every scene without recording. --record saves the frames of each scene in the folder and joins them
 * into marcador-recorrido.webm with its captions and poster. Naming scenes records only those again and joins them all.
 * The camera is off while a page loads, so the tour has no loading times in it.
 */
import { spawn } from "node:child_process";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const [base = "http://localhost:3000", mode = "--rehearse", out = path.join(tmpdir(), "marcador-demo"), ...only] = process.argv.slice(2);
const recording = mode === "--record", FPS = 30, SIZE = { width: 1440, height: 810 };
if (recording) mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: SIZE });
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).slice(0, 160)));
await page.addInitScript(() => {
  addEventListener("DOMContentLoaded", () => {
    const cursor = document.createElement("div");
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 3L19 12L12 13L9 20Z" fill="white" stroke="black" stroke-width="1.5"/></svg>';
    cursor.style.cssText = "position:fixed;z-index:999999;pointer-events:none;left:-40px;top:0";
    document.body.append(cursor);
    addEventListener("mousemove", (e) => { cursor.style.left = `${e.clientX - 5}px`; cursor.style.top = `${e.clientY - 3}px`; }, true);
  });
});

const wait = (ms) => page.waitForTimeout(recording ? ms : Math.min(ms, 300));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
let at = [720, 420];
/** Moves the pointer the way a hand does: slow at both ends. */
async function glide(x, y, ms = 700) {
  const [fromX, fromY] = at, start = Date.now();
  for (let t = 0; t < 1;) {
    t = recording ? Math.min(1, (Date.now() - start) / ms) : 1;
    await page.mouse.move(fromX + (x - fromX) * ease(t), fromY + (y - fromY) * ease(t));
    await page.waitForTimeout(8);
  }
  at = [x, y];
}
async function press(target, ms) {
  const box = await target.boundingBox();
  if (!box) throw new Error(`No se ve ${target}`);
  await glide(box.x + box.width / 2, box.y + box.height / 2, ms);
  await wait(150);
  await page.mouse.down();
  await page.mouse.up();
}
/** Scrolls until the element is `gap` pixels from the top; with 0 ms it jumps. */
const scrollTo = (selector, gap, ms = 0) => page.locator(selector).first().evaluate(async (element, [gap, ms]) => {
  const from = scrollY, start = performance.now(), curve = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  for (let t = 0; t < 1;) {
    await new Promise(requestAnimationFrame);
    t = ms ? Math.min(1, (performance.now() - start) / ms) : 1;
    const to = element.getBoundingClientRect().top + scrollY - gap;
    window.scrollTo({ top: from + (to - from) * curve(t), behavior: "instant" });
  }
}, [gap, recording ? ms : 0]);
/** Lands on a part of a page that may load only when it is near, below others that are still growing. */
async function land(selector, gap) {
  for (let i = 0; i < 20 && !(await page.locator(selector).count()); i++) { await page.evaluate(() => scrollBy({ top: innerHeight, behavior: "instant" })); await page.waitForTimeout(400); }
  for (let i = 0; i < 4; i++) { await scrollTo(selector, gap); await page.waitForTimeout(350); }
}
const button = (name) => page.getByRole("button", { name, exact: true }).first();
const player = (name) => page.getByRole("combobox", { name, exact: true });
async function pick(field, text) {
  await press(player(field));
  await player(field).press("Control+a");
  await player(field).pressSequentially(text, { delay: recording ? 70 : 0 });
  await wait(350);
  await press(page.getByRole("listbox").getByRole("option").first(), 350);
}

/** `ready` runs with the camera off; `play` is what the video shows. */
const SCENES = {
  portada: {
    route: "/", label: "Portada: de un tiro a todos los de la temporada, y los de la NBA",
    ready: () => page.waitForTimeout(4500),
    async play() {
      const part = async (n, ms) => { await scrollTo(`.mk-tour-stop:nth-of-type(${n})`, 0, ms); await wait(1500); };
      await wait(2200); await press(button("Empezar"), 900); await wait(2000);
      for (let i = 0; i < 3; i++) { await press(button("Chutar"), i ? 60 : 700); await wait(500); }
      await wait(300); await glide(1130, 300, 500); await part(3, 2600); await part(4, 2000); await part(5, 2400);
    },
  },
  liga: {
    route: "/pd/2026", label: "LaLiga: la clasificación, jornada a jornada",
    ready: () => page.waitForTimeout(2000),
    async play() { await wait(900); await scrollTo("button:text('Ver la temporada')", 130, 900); await press(button("Ver la temporada"), 500); await wait(4200); },
  },
  equipo: {
    route: "/pd/2026/equipo/81", label: "Equipo: fotos de la temporada y plantilla por puestos",
    ready: () => page.waitForTimeout(2500),
    async play() { await wait(1900); await scrollTo(".room", 185, 1500); await press(page.locator(".room button:has-text('Yamal')").first(), 700); await wait(1800); },
  },
  jugador: {
    route: "/pd/2026/jugador/745", label: "Jugador: sus tiros, uno a uno y en 3D",
    async ready() { await land(".ficha-stage", 110); await page.waitForSelector(".ficha-stage[data-ready]"); await page.waitForTimeout(1200); await scrollTo("body", 0); await page.waitForTimeout(1500); },
    async play() { await wait(1500); await scrollTo(".ficha-stage", 110, 1300); await press(button("Ver los tiros uno a uno"), 600); await wait(4200); },
  },
  comparar: {
    route: "/pd/2026/jugadores?tab=comparar&a=745", label: "Comparar: dos jugadores de ligas distintas, cara a cara",
    async ready() { await page.waitForSelector(".duel-stage [role=combobox]"); await page.getByLabel("Liga del segundo jugador").selectOption("pl"); await page.waitForSelector(".duel-ideas button"); await page.waitForTimeout(1500); },
    async play() { await wait(500); await pick("Segundo jugador", "haaland"); await page.waitForSelector(".duel-table"); await wait(1700); await scrollTo(".duel-table", 330, 1400); await wait(2000); },
  },
  jornada: {
    route: "/pd/2026/partidos", label: "Partidos: una jornada entera a la vez",
    async ready() { await land("#jornada .round", 110); await page.waitForSelector(".round-field[data-ready]"); await page.waitForTimeout(1500); },
    async play() { await wait(2600); await press(page.locator(".round-field li:nth-child(4) button"), 700); await wait(3400); },
  },
  estadisticas: {
    route: "/pd/2026/estadisticas", label: "Estadísticas: cuántos tiros entran desde cada sitio",
    async ready() { await land("#lupa", 110); await page.waitForSelector("#lupa button:text('Ver un gol desde aquí'):enabled"); await page.waitForTimeout(1200); },
    async play() {
      const { x, y, width, height } = await page.locator("#lupa canvas").first().boundingBox(), spot = (a, b) => [x + width * a, y + height * b];
      await glide(...spot(0.5, 0.18), 700); await wait(1000);
      await glide(...spot(0.3, 0.42), 1200); await wait(700);
      await glide(...spot(0.62, 0.5), 1200); await wait(900);
    },
  },
  partido: {
    route: "/pd/2026/partido/215673", label: "Partido: la calidad de cada tiro según nuestro modelo",
    async ready() { await land("#ficha-tiros", 125); await page.waitForTimeout(2500); },
    async play() {
      const source = page.getByLabel("Fuente de calidad del tiro"), box = await source.boundingBox();
      await wait(1500); await glide(box.x + box.width / 2, box.y + box.height / 2, 800); await source.selectOption("model"); await wait(1300);
      await glide(box.x - 160, box.y + 300, 900); await wait(1200);
    },
  },
  laboratorio: {
    route: "/pd/2026/modelos", label: "Laboratorio: lo que el modelo estimó y lo que pasó",
    async ready() { await button("Cómo funcionan").click(); await land("summary:has-text('Calidad del tiro')", 200); },
    async play() { await wait(600); await press(page.locator("summary", { hasText: "Calidad del tiro" }), 600); await wait(1000); await scrollTo("h4:text('Probabilidad estimada'), h3:text('Probabilidad estimada')", 140, 1200); await wait(2600); },
  },
  nba: {
    route: "/nba/2026", label: "NBA: tira a canasta y mira cuánto vale cada zona",
    async ready() { await land("#tira", 110); await page.waitForTimeout(1200); },
    async play() {
      await wait(700); await press(button("Triple frontal"), 700); await wait(1500); await press(button("Bajo el aro"), 600); await wait(1500);
      await press(button("Zonas"), 800); await wait(2600);
    },
  },
};
const names = Object.keys(SCENES), chosen = only.length ? only : names;
const file = (name) => path.join(out, `${name}.mjpeg`), marks = path.join(out, "escenas.json");
const frames = existsSync(marks) ? JSON.parse(readFileSync(marks, "utf8")) : {};

/** Turns what the browser paints, at its own pace, into a steady number of frames per second. */
async function film(name, play) {
  const session = await page.context().newCDPSession(page), stream = createWriteStream(file(name));
  let first, held, count = 0, painted = 0;
  const fill = (time) => { while (held && count < (time - first) * FPS) { stream.write(held); count++; } };
  session.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    void session.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    first ??= metadata.timestamp;
    fill(metadata.timestamp);
    held = Buffer.from(data, "base64");
    painted++;
  });
  await session.send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 1 });
  await play();
  fill(Date.now() / 1000);
  await session.send("Page.stopScreencast");
  await new Promise((done) => stream.end(done));
  frames[name] = count;
  console.log(`${name}: ${(count / FPS).toFixed(1)} s, ${(painted / count * FPS).toFixed(0)} imágenes distintas por segundo`);
}

for (const name of chosen) {
  const { route, ready, play } = SCENES[name];
  await page.goto(base + route);
  await page.evaluate(() => document.fonts.ready);
  await ready();
  await page.mouse.move(...at);
  if (recording) await film(name, play);
  else { await play(); console.log(`${name}: ensayada`); }
  if (recording && name === names[0]) { await page.goto(base); await page.waitForTimeout(4500); await page.screenshot({ path: path.join(out, "marcador-poster.jpg"), type: "jpeg", quality: 85 }); }
}
await browser.close();
if (errors.length) console.log("Errores de la página:", errors);

if (recording) {
  writeFileSync(marks, JSON.stringify(frames));
  const missing = names.filter((name) => !frames[name]);
  if (missing.length) { console.log("Faltan escenas:", missing.join(", ")); process.exit(); }
  // Playwright brings a small ffmpeg that reads JPEG and writes VP9.
  const tools = path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright"), folder = existsSync(tools) && readdirSync(tools).findLast((name) => name.startsWith("ffmpeg-"));
  const ffmpeg = process.env.FFMPEG_PATH ?? path.join(tools, folder || "", "ffmpeg-win64.exe");
  const encoder = spawn(ffmpeg, ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", `${FPS}`, "-i", "pipe:0",
    "-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-g", "150", "-deadline", "good", "-cpu-used", "3", "-row-mt", "1", "-threads", "8", "-pix_fmt", "yuv420p", path.join(out, "marcador-recorrido.webm")], { stdio: ["pipe", "inherit", "inherit"] });
  const ended = new Promise((done, fail) => encoder.on("error", fail).on("exit", (code) => (code ? fail(new Error(`ffmpeg ${code}`)) : done())));
  for (const name of names) for await (const part of createReadStream(file(name))) if (!encoder.stdin.write(part)) await new Promise((done) => encoder.stdin.once("drain", done));
  encoder.stdin.end();
  await ended;
  const stamp = (count) => new Date(count / FPS * 1000).toISOString().slice(11, 23);
  let from = 0;
  const cues = names.map((name, i) => `${i + 1}\n${stamp(from)} --> ${stamp(from += frames[name])}\n${SCENES[name].label}\n`);
  writeFileSync(path.join(out, "marcador-recorrido.vtt"), `WEBVTT\n\n${cues.join("\n")}`);
  console.log(`Vídeo de ${(from / FPS).toFixed(1)} s en ${out}`);
}
