import { mkdirSync, writeFileSync, renameSync, existsSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://localhost:3000",
  mode = process.argv[3] ?? "--rehearse";
const recording = mode === "--record";
const out = path.resolve("public/demo");
if (recording) mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ??
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: "reduce",
  ...(recording
    ? { recordVideo: { dir: out, size: { width: 1440, height: 1000 } } }
    : {}),
});
const page = await context.newPage();
const video = page.video();
const start = Date.now();
const chapters = [];
await page.addInitScript(() => {
  addEventListener("DOMContentLoaded", () => {
    const cursor = document.createElement("div");
    cursor.id = "demo-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML =
      '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M5 3L19 12L12 13L9 20Z" fill="white" stroke="black" stroke-width="1.5"/></svg>';
    cursor.style.cssText =
      "position:fixed;z-index:999999;pointer-events:none;left:0;top:0;width:24px;height:24px";
    document.body.appendChild(cursor);
    document.addEventListener("mousemove", (e) => {
      cursor.style.left = e.clientX + "px";
      cursor.style.top = e.clientY + "px";
    });
  });
});
const pause = async (ms = 4500) => {
  if (recording) await page.waitForTimeout(ms);
};
async function go(route) {
  await page.goto(base + route);
  await page.locator("h1").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}
async function click(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw Error("Missing target");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps: 16,
  });
  await locator.click();
}
async function chapter(label, fn) {
  chapters.push({ start: (Date.now() - start) / 1000, label });
  await fn();
  console.log((recording ? "RECORDED " : "REHEARSED ") + label);
  await pause();
}
try {
  await chapter("Clasificación, forma e identidad deportiva", async () => {
    await go("/pd/2026");
    await page
      .getByPlaceholder("Escribe un nombre...")
      .count()
      .catch(() => 0);
    await page
      .getByRole("table")
      .first()
      .scrollIntoViewIfNeeded()
      .catch(() => {});
  });
  await chapter(
    "Estadísticas con filtros y cifras por 90 minutos",
    async () => {
      await go("/pd/2026/estadisticas");
      await page
        .getByPlaceholder("Nombre o apellido", { exact: true })
        .fill("Raphinha");
      await page
        .getByRole("combobox", { name: /^Medida/ })
        .selectOption({ label: "Por 90 minutos" });
    },
  );
  await chapter(
    "Tiros: proveedor y probabilidad de nuestro modelo",
    async () => {
      await go("/pd/2026/partido/215745");
      await page.getByLabel("Fuente de calidad del tiro").selectOption("model");
      const picker = page.getByLabel("Explorar un tiro");
      await picker.selectOption(
        await picker.locator("option").nth(1).getAttribute("value"),
      );
      await page
        .getByRole("heading", { name: "Dónde se generan las ocasiones" })
        .scrollIntoViewIfNeeded();
    },
  );
  await chapter(
    "Evaluación histórica: calibración y tamaño de muestra",
    async () => {
      await go("/pd/2026/modelos");
      await click(
        page.getByRole("button", { name: "Cómo funcionan", exact: true }),
      );
      await click(page.getByText("Calidad del tiro · xG", { exact: true }));
      await page
        .getByRole("group", {
          name: /Probabilidad estimada frente a frecuencia real. Ejes/,
        })
        .scrollIntoViewIfNeeded();
    },
  );
  await chapter("xG comparado sobre los mismos tiros de prueba", async () => {
    await click(page.getByRole("button", { name: "Comparar xG", exact: true }));
    await page
      .getByLabel("Agrupar por", { exact: true })
      .selectOption("distance");
    await page.getByLabel("Grupo", { exact: true }).selectOption("10–20 m");
    await page
      .getByRole("heading", { name: "Nuestro xG frente al proveedor" })
      .scrollIntoViewIfNeeded();
  });
  await chapter(
    "Historial prepartido: pendiente de resultados reales",
    async () => {
      await click(page.getByRole("button", { name: "Historial", exact: true }));
      await page.getByLabel("Buscar equipo en historial").fill("Racing");
      await page
        .getByRole("heading", {
          name: "Predicciones registradas antes del partido",
        })
        .scrollIntoViewIfNeeded();
    },
  );
  await chapter(
    "NBA: comparación de jugadores en dos dimensiones",
    async () => {
      await go("/nba/2026/jugadores");
      await click(
        page.getByRole("button", { name: "Mapa de jugadores", exact: true }),
      );
    },
  );
  await chapter(
    "Caso de estudio: arquitectura, resultados y decisiones",
    async () => {
      await go("/acerca");
      await page
        .getByRole("heading", { name: "Tecnologías y decisiones del proyecto" })
        .scrollIntoViewIfNeeded();
    },
  );
  if (recording) {
    await page.screenshot({ path: path.join(out, "marcador-poster.png") });
  }
} finally {
  const end = (Date.now() - start) / 1000;
  await context.close();
  await browser.close();
  if (recording) {
    const recorded = await video.path();
    const destination = path.join(out, "marcador-recorrido.webm");
    if (existsSync(destination))
      throw Error(
        "Video already exists; choose a fresh target before replacing a deliverable",
      );
    renameSync(recorded, destination);
    const stamp = (n) => {
      const ms = Math.round(n * 1000);
      return `${String(Math.floor(ms / 3600000)).padStart(2, "0")}:${String(Math.floor(ms / 60000) % 60).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
    };
    writeFileSync(
      path.join(out, "marcador-recorrido.vtt"),
      "WEBVTT\n\n" +
        chapters
          .map(
            (c, i) =>
              `${i + 1}\n${stamp(c.start)} --> ${stamp(chapters[i + 1]?.start ?? end)}\n${c.label}\n`,
          )
          .join("\n"),
    );
    writeFileSync(
      path.join(out, "recorrido.json"),
      JSON.stringify(
        { created: new Date().toISOString(), durationSeconds: end, chapters },
        null,
        2,
      ),
    );
  }
}
