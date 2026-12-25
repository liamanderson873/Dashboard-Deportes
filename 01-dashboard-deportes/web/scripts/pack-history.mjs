/**
 * Writes demo-data/season-history.json: the results of every First Division team in past seasons, match by match.
 * It reads the CSV files of football-data.co.uk kept in ../data/external. Those files, and this summary, stay out of Git.
 *   node scripts/pack-history.mjs
 */
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const LEAGUES = { SP1: "PD", E0: "PL", I1: "SA", D1: "BL1", F1: "FL1" };
const SOURCE = "../data/external/football-data-co-uk", TARGET = "demo-data/season-history.json";
const plain = (name) => name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const rowsOf = (csv) => {
  const [head, ...lines] = csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean).map((line) => line.split(","));
  return lines.map((cells) => Object.fromEntries(head.map((name, i) => [name, cells[i]])));
};

const db = await PGlite.create({ loadDataDir: new Blob([await readFile("demo-data/snapshot.tar.gz")]) });
const { rows: teams } = await db.query("SELECT id, name, short_name FROM teams WHERE id < 1000000000");
const { rows: [{ season: current }] } = await db.query("SELECT max(season)::int AS season FROM matches");
await db.close();
const known = new Map((await readFile("../data/team_aliases.csv", "utf8")).split(/\r?\n/).slice(1).filter(Boolean)
  .map((line) => line.split(",")).map(([alias, id]) => [plain(alias), Number(id)]));

/** An alias, the exact name, or the only team that has all those words. */
function idOf(name) {
  const wanted = plain(name);
  if (known.has(wanted)) return known.get(wanted);
  const names = (team) => [team.name, team.short_name ?? ""].map(plain);
  let found = teams.filter((team) => names(team).includes(wanted));
  if (!found.length) found = teams.filter((team) => names(team).some((full) => wanted.split(" ").every((word) => full.split(" ").includes(word))));
  if (found.length !== 1) throw new Error(`«${name}» no corresponde a un solo equipo. Añádelo a data/team_aliases.csv.`);
  known.set(wanted, found[0].id);
  return found[0].id;
}

const history = {};
for (const folder of (await readdir(SOURCE)).filter((name) => /^\d{4}$/.test(name)).sort()) {
  const season = 2000 + Number(folder.slice(0, 2));
  if (season >= current) continue;
  for (const [file, code] of Object.entries(LEAGUES)) {
    const csv = await readFile(join(SOURCE, folder, `${file}.csv`), "utf8").catch(() => null);
    if (!csv) continue;
    const day = (row) => row.Date.split("/").reverse().join("") + (row.Time ?? "");
    const games = rowsOf(csv).filter((row) => row.FTHG && row.FTAG).sort((a, b) => day(a).localeCompare(day(b)));
    const results = {};
    for (const { HomeTeam, AwayTeam, FTHG, FTAG } of games) {
      const gap = Math.sign(FTHG - FTAG), home = idOf(HomeTeam), away = idOf(AwayTeam);
      results[home] = (results[home] ?? "") + "LDW"[gap + 1];
      results[away] = (results[away] ?? "") + "LDW"[1 - gap];
    }
    (history[code] ??= {})[season] = results;
  }
}
await writeFile(TARGET, JSON.stringify(history));
for (const [code, seasons] of Object.entries(history)) console.log(code, Object.entries(seasons).map(([y, r]) => `${y}: ${Object.keys(r).length} equipos`).join(", "));
