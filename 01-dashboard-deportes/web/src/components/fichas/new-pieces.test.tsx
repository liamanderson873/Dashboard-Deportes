// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GoalClockData } from "@/lib/goal-clock";
import { aggregatePlayers, type Appearance, type Metric, type Player } from "@/lib/player-analytics";
import { sheetField } from "@/lib/player-sheet";
import type { ReplayShot } from "@/lib/replay";
import type { Round } from "@/lib/round";
import { packKind, type LensData } from "@/lib/shot-lens";
import type { RoomPlayer } from "@/lib/squad-room";
import type { UpcomingForecast } from "@/lib/upcoming";
import { PicksWheel } from "../immersive/PicksWheel";
import { ShotLens } from "../immersive/ShotLens";
import { AlikeSection } from "./Alike";
import { GoalClock } from "./GoalClock";
import { PlayerSheet } from "./PlayerSheet";
import { RoundStage } from "./RoundStage";
import { SquadRoom } from "./SquadRoom";

beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  // Without motion everything lands in its place at once.
  window.matchMedia = ((query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof matchMedia;
});
beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const answer = (body: unknown, ok = true) => vi.stubGlobal("fetch", vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body })));

it("el reloj de goles cuenta el tramo elegido y, con un club, separa los que marca", async () => {
  const user = userEvent.setup();
  const data: GoalClockData = {
    teams: [1, 2].map((id) => ({ id, localId: null, name: `Club ${id}`, short: `C${id}` })),
    matches: [{ id: 10, home: 0, away: 1, score: [2, 1] }],
    goals: [[5, 0, 0, 1, 0, "Ana Ruiz"], [80, 0, 0, 1, 0, "Ana Ruiz"], [85, 0, 0, 0, 0, "Bea Gil"]],
  };
  // The places in the list are the ids the goals refer to.
  data.teams = data.teams.map((t, id) => ({ ...t, id }));
  render(<GoalClock data={data} base="/pd/2026" league="LaLiga" />);
  const face = () => screen.getByRole("img").getAttribute("aria-label");
  expect(face()).toBe("Los 3 goles de LaLiga en el minuto en que cayeron. del 76′ al 90′: 2 goles");
  await user.click(screen.getByRole("button", { name: "Al empezar" }));
  expect(face()).toMatch(/del 1′ al 15′: 1 gol$/);
  await user.selectOptions(screen.getByLabelText("De quién"), "C2");
  await user.click(screen.getByRole("button", { name: "En el último cuarto" }));
  expect(face()).toMatch(/de los partidos de C2 .*: 1 gol$/);
  expect(screen.getByText("Gil")).toBeTruthy();
});

const forecast = (id: number, home: string, away: string): UpcomingForecast => ({
  id, date: "2026-12-28T20:00:00Z", probabilities: { home: 0.6, draw: 0.25, away: 0.15 },
  home: { localId: null, name: home, short: home }, away: { localId: null, name: away, short: away },
});
it("la ruleta deja rellenar solo el partido de delante y guarda lo elegido en el boleto", async () => {
  const user = userEvent.setup();
  render(<PicksWheel forecasts={[forecast(1, "Uno", "Dos"), forecast(2, "Tres", "Cuatro"), forecast(3, "Cinco", "Seis")]} />);
  const cards = () => screen.getAllByRole("article", { hidden: true }), slip = within(screen.getByRole("list", { name: "Tu boleto" }));
  const front = () => cards().filter((c) => !c.hasAttribute("inert")).map((c) => c.getAttribute("aria-label"));
  expect(front()).toEqual(["Uno – Dos"]);
  await user.click(within(cards()[0]).getByRole("button", { name: "empate" }));
  expect(slip.getByRole("button", { name: "Uno – Dos: empate" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Partido anterior" }));
  // It never ends: before the first comes the last.
  expect(front()).toEqual(["Cinco – Seis"]);
  await user.click(slip.getByRole("button", { name: "Tres – Cuatro: sin elegir" }));
  expect(front()).toEqual(["Tres – Cuatro"]);
});

const lens: LensData = {
  teams: [{ localId: null, name: "Casa", short: "Casa", league: "pd" }, { localId: null, name: "Visita", short: "Visita", league: "pd" }],
  matches: [[10, 0, 1]], players: [[7, "Ana Ruiz"], [8, "Bea Gil"]], goals: 1,
  x: [0, 0, 0, 0], y: [1300, 1300, 1250, 3000], xg: [500, 100, 100, 20],
  kind: [packKind(true, "right-foot", "assisted"), packKind(false, "head", "corner"), packKind(true, "left-foot", "regular"), packKind(true, "head", "regular")],
  match: [0, 0, 0, 0], player: [0, 1, 0, 1], n: [0, 1, 2, 3], mouth: [[0, 100]],
};
it("la lupa lee los tiros de alrededor, los filtra y compara dos sitios", async () => {
  answer(lens);
  const user = userEvent.setup();
  render(<ShotLens season={2026} league="pd" leagueName="LaLiga" />);
  const says = () => screen.getByText(/acabó en gol|acabaron en gol|no ha tirado/).textContent;
  expect(await screen.findByText(/acabó en gol/)).toBeTruthy();
  expect(says()).toMatch(/De 3 tiros, 1 acabó en gol.* Son pocos para fiarse/);
  expect(screen.getByRole("link", { name: /Ruiz/ }).getAttribute("href")).toBe("/pd/2026/jugador/7");
  await user.click(screen.getByRole("button", { name: "Comparar con otro sitio" }));
  const field = screen.getByRole("application");
  // jsdom has no sizes: ten pixels a metre.
  Object.defineProperties(field, { clientWidth: { value: 680 }, clientHeight: { value: 400 } });
  for (let i = 0; i < 4; i++) fireEvent.keyDown(field, { key: "ArrowRight" });
  expect(screen.getByText("En uno de los dos sitios no ha tirado nadie.", { exact: false })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Dejar de comparar" }));
  expect(screen.queryByText(/En uno de los dos sitios/)).toBeNull();
});
it("la lupa dice que no ha podido cargar los tiros", async () => {
  answer(null, false);
  render(<ShotLens season={2026} league="pd" leagueName="LaLiga" />);
  expect(await screen.findByText(/No se han podido cargar los tiros/)).toBeTruthy();
});

const goal = (time: number, home: boolean): ReplayShot => ({ time, label: `${time}′`, home, goal: true, own: false, outcome: "goal", xg: 0.2, x: 90, y: 50, player: "Ana Ruiz" });
const round = (day: number, id: number, shots: ReplayShot[]): Round => ({
  day, matches: [{ id, shots, home: { localId: null, name: "Casa", short: "Casa", code: "CAS" }, away: { localId: null, name: "Visita", short: "Visita", code: "VIS" } }],
});
it("la jornada sin 3D es una lista con marcador, y cada partido lleva a su página", async () => {
  answer(round(3, 31, [goal(5, false), goal(50, false)]));
  const user = userEvent.setup();
  render(<RoundStage days={[4, 3]} first={round(4, 41, [goal(20, true)])} source="/api/jornada/pd/2026" base="/pd/2026" />);
  expect(screen.getByRole("link", { name: "Casa 1-0 Visita. Abrir el partido" }).getAttribute("href")).toBe("/pd/2026/partido/41");
  fireEvent.change(screen.getByRole("slider", { name: "Minuto" }), { target: { value: "10" } });
  expect(screen.getByRole("link", { name: "Casa 0-0 Visita. Abrir el partido" })).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Jornada"), "3");
  expect((await screen.findByRole("link", { name: "Casa 0-2 Visita. Abrir el partido" })).getAttribute("href")).toBe("/pd/2026/partido/31");
});
it("si una jornada no carga, lo dice y deja la que había", async () => {
  answer(null, false);
  const user = userEvent.setup();
  render(<RoundStage days={[4, 3]} first={round(4, 41, [goal(20, true)])} source="/x" base="/pd/2026" />);
  await user.selectOptions(screen.getByLabelText("Jornada"), "3");
  expect((await screen.findByRole("alert")).textContent).toMatch(/No se ha podido cargar/);
  expect((screen.getByLabelText("Jornada") as HTMLSelectElement).value).toBe("4");
});

it("el tablero del jugador dice su puesto, cambia de aspecto y lo compara", async () => {
  const user = userEvent.setup();
  const player = (id: number): Player => ({ id, name: `Nombre Apellido${id}`, position: "F", birth: null, nationality: null, teamIds: [1] });
  const season = (playerId: number, goals: number, passes: number): Appearance[] => Array.from({ length: 6 }, (_, matchId) => ({ matchId, playerId, teamId: 1, date: `2026-09-0${matchId + 1}`, minutes: 90, metrics: { goals, passes } }));
  const rows = aggregatePlayers([1, 2, 3].map(player), [...season(1, 1, 30), ...season(2, 2, 10), ...season(3, 0, 20)]);
  function Board() {
    const [metric, setMetric] = useState<Metric>("goals");
    return <PlayerSheet row={rows.find((r) => r.player.id === 1)!} club={{ name: "Club", localId: null }} field={sheetField(rows, [{ id: 1, name: "Club", localId: null }])} mode="total" recent={false} metric={metric} onMetric={setMetric} base="/pd/2026" />;
  }
  render(<Board />);
  expect(screen.getByText("2.º de 3 delanteros")).toBeTruthy();
  await user.click(within(screen.getByRole("group", { name: "Aspecto del juego" })).getByRole("button", { name: "Pase" }));
  await user.click(screen.getByRole("button", { name: /^Pases: 180, 1\.º de 3/ }));
  expect(screen.getByText("1.º de 3 delanteros")).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Comparar con"), "Nombre Apellido3, Club");
  expect(screen.getByRole("link", { name: "Comparar todo" }).getAttribute("href")).toBe("/pd/2026/jugadores?tab=comparar&a=1&b=3");
});

it("la plantilla abre con quien más juega y se ordena por lo que se pulse", async () => {
  const user = userEvent.setup();
  const one = (id: number, name: string, minutes: number, goals: number, country: string, age: number | null = 25): RoomPlayer => ({ id, name, number: id, position: "F", age, country, minutes, matches: 3, stats: { goals } });
  render(<SquadRoom players={[one(1, "Ana Ruiz", 100, 4, "España"), one(2, "Bea Gil", 900, 1, "Francia"), one(3, "Cloe Paz", 0, 0, "España", null)]} color="#a50044" trim={null} base="/pd/2026" />);
  const card = () => screen.getByRole("complementary");
  expect(within(card()).getByRole("link", { name: "Abrir su ficha" }).getAttribute("href")).toBe("/pd/2026/jugador/2");
  await user.click(within(card()).getByRole("button", { name: /^Goles/ }));
  expect(screen.getByRole("button", { name: "Ana Ruiz, dorsal 1, 4 goles" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: /^Cloe Paz/ }));
  expect(within(card()).getByText("Todavía no ha jugado en la liga.")).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Destacar"), "España");
  expect(screen.getByRole("button", { name: /^Bea Gil/ }).hasAttribute("data-away")).toBe(true);
});

it("los jugadores similares se buscan en la liga o en todas, y cada uno abre su ficha en su liga", async () => {
  const user = userEvent.setup();
  const peer = (id: number, name: string, team: number) => ({
    row: { player: { id, name, position: "F", birth: null, nationality: null, teamIds: [team] }, teamIds: [team] },
    score: 80, metrics: [], traits: [{ metric: "goals", own: 1, peer: 1, ownPlace: 50, peerPlace: 50 }],
  }) as unknown as Parameters<typeof AlikeSection>[0]["similar"][number];
  answer({ peers: { season: [peer(9, "Eva Sanz", 30)], five: [] }, teams: [{ id: 30, name: "Club inglés", localId: null, league: "pl" }] });
  render(<AlikeSection id={1} name="Ana Ruiz" team={null} period="season" base="/pd/2026" similar={[peer(2, "Bea Gil", 20)]} teams={[{ id: 20, name: "Club vecino", localId: null }]} />);
  expect(screen.getByRole("link", { name: "Abrir la ficha de Gil" }).getAttribute("href")).toBe("/pd/2026/jugador/2");
  expect(fetch).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Todas las ligas" }));
  expect((await screen.findByRole("link", { name: "Abrir la ficha de Sanz" })).getAttribute("href")).toBe("/pl/2026/jugador/9");
  expect(fetch).toHaveBeenCalledWith("/api/similares/2026/1", expect.anything());
  expect(screen.getByText(/Premier League/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Comparar todo" }).getAttribute("href")).toBe("/pd/2026/jugadores?tab=comparar&a=1&b=9&lb=pl");
});

it("avisa si no llegan los jugadores de las otras ligas", async () => {
  const user = userEvent.setup();
  answer({}, false);
  render(<AlikeSection id={1} name="Ana Ruiz" team={null} period="season" base="/pd/2026" similar={[]} teams={[]} />);
  expect(screen.getByText(/No hay una muestra suficiente/)).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Todas las ligas" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(/no han llegado/i);
});
