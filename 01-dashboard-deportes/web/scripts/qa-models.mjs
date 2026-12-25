import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import AxeBuilder from "@axe-core/playwright";
const base = process.argv[2] ?? "http://localhost:3000";
const out = path.resolve(process.argv[3] ?? "artifacts/qa");
const widths = process.argv[4]?.split(",").map(Number) ?? [390, 768, 1440];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ??
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const routes = [
  "/pd/2026",
  "/sd/2026",
  "/pd/2026/estadisticas",
  "/pd/2026/jugadores",
  "/pd/2026/jugador/2163",
  "/pd/2026/equipo/81",
  "/pd/2026/partidos",
  "/pd/2026/partido/215745",
  "/pd/2026/comparar",
  "/pd/2026/modelos",
  "/pd/2026/seguimiento",
  "/nba/2026",
  "/nba/2026/jugadores",
  "/nba/2026/jugador/1643407",
  "/nba/2026/partido/0022600055",
  "/nba/2026/modelos",
  "/nba/2026/quinteto",
  "/estado",
  "/acerca",
];
const report = {
  created: new Date().toISOString(),
  base,
  routes: [],
  links: [],
  interactions: [],
  visualRegression:
    "INCONCLUSIVE: no matching committed baselines for these viewport/state combinations",
  fieldPerformance:
    "Not measured. LCP/CLS are synthetic observations; INP requires field/user interactions.",
};
const links = new Set();
try {
  for (const width of widths) {
    const context = await browser.newContext({
      viewport: { width, height: 1000 },
      reducedMotion: "reduce",
    });
    for (const route of routes) {
      const page = await context.newPage();
      const errors = [];
      const network = [];
      await page.addInitScript(() => {
        window.__qa = { lcp: null, cls: 0 };
        try {
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) window.__qa.lcp = e.startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((list) => {
            for (const e of list.getEntries())
              if (!e.hadRecentInput) window.__qa.cls += e.value;
          }).observe({ type: "layout-shift", buffered: true });
        } catch {}
      });
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.text().includes("Content Security Policy")) errors.push(m.text());
      });
      page.on("response", (r) => {
        if (r.status() >= 400)
          network.push({ status: r.status(), url: r.url() });
      });
      const response = await page.goto(base + route);
      await page.locator("h1").first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth > innerWidth,
        width: document.documentElement.scrollWidth,
      }));
      const audit = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      const id = route.replaceAll("/", "-").slice(1) + "-" + width;
      await page.screenshot({ path: path.join(out, id + ".png") });
      for (const href of await page
        .locator("nav a[href]")
        .evaluateAll((els) => els.map((e) => e.getAttribute("href"))))
        if (
          href?.startsWith("/") &&
          !href.startsWith("//") &&
          !href.includes("#")
        )
          links.add(href);
      const row = {
        route,
        width,
        status: response.status(),
        overflow,
        errors,
        network,
        performance: await page.evaluate(() => window.__qa),
        violations: audit.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          nodes: v.nodes
            .map((n) => ({ target: n.target, summary: n.failureSummary }))
            .slice(0, 8),
        })),
      };
      report.routes.push(row);
      console.log(
        JSON.stringify({
          route,
          width,
          status: row.status,
          overflow: overflow.page,
          violations: row.violations.map((v) => v.id),
          errors: errors.length,
        }),
      );
      if (route === "/pd/2026/modelos") {
        for (const state of ["Cómo funcionan", "Comparar xG", "Historial"]) {
          await page.getByRole("button", { name: state, exact: true }).click();
          if (state === "Cómo funcionan") {
            await page
              .getByText("Calidad del tiro · xG", { exact: true })
              .click();
            await page
              .getByRole("button", { name: /Grupo 2:/ })
              .first()
              .press("Enter");
          }
          const check = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
            .analyze();
          const stateOverflow = await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          );
          report.routes.push({
            route: route + "#" + state,
            width,
            status: 200,
            overflow: { page: stateOverflow },
            errors: [],
            network: [],
            violations: check.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              nodes: v.nodes
                .map((n) => ({ target: n.target, summary: n.failureSummary }))
                .slice(0, 8),
            })),
          });
          console.log(
            JSON.stringify({
              state,
              width,
              overflow: stateOverflow,
              violations: check.violations.map((v) => v.id),
            }),
          );
          await page.screenshot({
            path: path.join(
              out,
              id + "-" + state.replaceAll(" ", "-") + ".png",
            ),
          });
        }
      }
      if (route === "/nba/2026/modelos") {
        await page
          .locator("summary")
          .filter({ hasText: "Metodología y evaluación" })
          .click();
        for (const item of await page
          .locator("summary")
          .filter({ hasText: "Ver calibración:" })
          .all())
          await item.click();
        const check = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        report.routes.push({
          route: route + "#evaluacion",
          width,
          status: 200,
          overflow: {
            page: await page.evaluate(
              () => document.documentElement.scrollWidth > innerWidth,
            ),
          },
          errors: [],
          network: [],
          violations: check.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes
              .map((n) => ({ target: n.target, summary: n.failureSummary }))
              .slice(0, 8),
          })),
        });
      }
      await page.close();
    }
    await context.close();
  }
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  await page.goto(base + "/pd/2026/modelos");
  await page
    .getByRole("button", { name: "Cómo funcionan", exact: true })
    .click();
  await page.getByText("Calidad del tiro · xG", { exact: true }).click();
  await page
    .getByRole("button", { name: /Grupo 2:/ })
    .first()
    .press("Enter");
  report.interactions.push("Calibration point selected using keyboard");
  await page.getByRole("button", { name: "Comparar xG", exact: true }).click();
  await page
    .getByLabel("Agrupar por", { exact: true })
    .selectOption("situation");
  const options = await page
    .getByLabel("Grupo", { exact: true })
    .locator("option")
    .all();
  await page
    .getByLabel("Grupo", { exact: true })
    .selectOption(await options[1].getAttribute("value"));
  report.interactions.push("Paired xG grouping changed");
  await page.getByRole("button", { name: "Historial", exact: true }).click();
  await page.getByLabel("Estado del pronóstico").selectOption("resolved");
  const empty = page.getByText("Todavía no hay resultados importados");
  const table = page.getByRole("table", { name: /Pronósticos prepartido/ });
  if ((await empty.count()) === (await table.count()))
    throw new Error("Resolved history must show results or say there are none");
  if ((await table.count()) && (await table.getByText("Pendiente").count()))
    throw new Error("Pending forecasts listed as resolved");
  report.interactions.push("Resolved history matches its results");
  await page.goto(base + "/pd/2026/partido/215745");
  await page.getByLabel("Fuente de calidad del tiro").selectOption("model");
  report.interactions.push("Shot source switched to own model");
  const sitemap = await (await page.request.get(base + "/sitemap.xml")).text();
  for (const [, url] of sitemap.matchAll(/<loc>(.*?)<\/loc>/g))
    links.add(new URL(url).pathname);
  for (const href of links) {
    const r = await page.request.get(base + href);
    const html = await r.text();
    report.links.push({
      href,
      status: r.status(),
      notFound: html.includes("NEXT_HTTP_ERROR_FALLBACK;404"),
    });
  }
  console.log("Checked navigation links:", report.links.length);
} finally {
  writeFileSync(path.join(out, "qa.json"), JSON.stringify(report, null, 2));
  await browser.close();
}
