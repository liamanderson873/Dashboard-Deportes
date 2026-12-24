// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {cleanup,render,screen,within,fireEvent} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StatisticsExplorer } from "./StatisticsExplorer";
import { StatisticsContextLink } from "./StatisticsContextLink";
import type { PlayerData } from "@/lib/player-analytics";

// jsdom has no matchMedia; rows that move ask for it.
vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
afterEach(cleanup);
vi.mock('next/navigation',()=>({useSearchParams:()=>new URLSearchParams('metric=assists&view=players')}));
const data:PlayerData={ready:true,imported:null,teams:[{id:10,name:"A",localId:1}],matches:[],players:[1,2].map(id=>({id,name:`Jugador ${id}`,position:"F",birth:null,nationality:null,teamIds:[10]})),appearances:[{playerId:1,teamId:10,matchId:1,date:"2026-11-01",minutes:90,metrics:{goals:2,assists:0}},{playerId:2,teamId:10,matchId:1,date:"2026-11-01",minutes:90,metrics:{goals:0,assists:3}}]};
it("updates chart, leaders and table together and preserves a safe profile return",async()=>{
 const user=userEvent.setup();render(<StatisticsExplorer data={data} standings={[]} observations={[]} base="/pd/2026" initial={{}} />);
 await user.selectOptions(screen.getByLabelText("Métrica"),"assists");
 const table=within(screen.getByRole("table",{name:/Ranking/}));
 expect(within(table.getAllByRole("row")[1]).getByRole("link",{name:"Jugador 2"})).toBeTruthy();
 expect(screen.getByRole("figure",{name:"Primeros diez del ranking"}).textContent).toContain("Jugador 2");
 expect(screen.getByRole("region",{name:"Líderes de la muestra"}).textContent).toContain("Jugador 2");
 expect(table.getByRole("link",{name:"Jugador 2"}).getAttribute("href")).toContain("/jugador/2?from=%2Fpd%2F2026%2Festadisticas");
 expect(new URLSearchParams(location.search).get("metric")).toBe("assists");
});
it("restores filters on popstate and explains unavailable xG without substituting zero",async()=>{
 render(<StatisticsExplorer data={data} standings={[]} observations={[]} base="/pd/2026" initial={{}} />);
 window.history.pushState(null,"","/pd/2026/estadisticas?metric=xg&q=Jugador");fireEvent.popState(window);
 expect((screen.getByLabelText("Buscar nombre") as HTMLInputElement).value).toBe("Jugador");
 expect(screen.getByText(/No hay datos importados para esta métrica/)).toBeTruthy();
 expect(screen.queryByRole("table",{name:/Ranking/})).toBeNull();
});
it("keeps league links aligned with current filters and does not warn after a valid view change",async()=>{
 const user=userEvent.setup();render(<><StatisticsContextLink href="/pl/2026/estadisticas">Premier League</StatisticsContextLink><StatisticsExplorer data={data} standings={[]} observations={[]} base="/pd/2026" initial={{metric:'assists'}} /></>);
 await user.selectOptions(screen.getByLabelText('Vista'),'teams');
 expect(screen.getByRole('link',{name:'Premier League'}).getAttribute('href')).toContain('view=teams');
 expect(screen.queryByText(/La métrica del enlace no existe/)).toBeNull();
});
it("allows estimated team xG even when no provider xG is imported",async()=>{
 const user=userEvent.setup();render(<StatisticsExplorer data={data} standings={[]} observations={[{teamId:10,matchId:1,metrics:{xg:2},origin:'estimated',againstOrigin:'unknown'}]} base="/pd/2026" initial={{view:'teams',metric:'xg'}} />);
 expect((screen.getByRole('option',{name:/^xG a favor/}) as HTMLOptionElement).disabled).toBe(false);
 await user.selectOptions(screen.getByLabelText('Origen xG'),'estimated');
 expect(screen.getByRole('table',{name:/Ranking/})).toBeTruthy();
});

it("offers per-game player rankings and updates the linked measure",async()=>{
 const user=userEvent.setup();const expanded={...data,appearances:[data.appearances[0],{...data.appearances[0],matchId:2,date:"2026-11-02",metrics:{goals:2}},{...data.appearances[1],metrics:{goals:3}}]};
 render(<StatisticsExplorer data={expanded} standings={[]} observations={[]} base="/pd/2026" initial={{metric:'goals'}} />);
 await user.selectOptions(screen.getByLabelText("Medida"),"game");
 const table=within(screen.getByRole("table",{name:/Ranking/}));
 expect(within(table.getAllByRole("row")[1]).getByRole("link",{name:"Jugador 2"})).toBeTruthy();
 expect(new URLSearchParams(location.search).get("mode")).toBe("game");
 expect((screen.getByLabelText("Medida") as HTMLSelectElement).value).toBe("game");
});
it("keeps team points per game selectable and labels them consistently",async()=>{
 const user=userEvent.setup();const standing={teamId:1,team:'A',position:1,shortName:'A',tla:null,crest:null,played:4,won:2,drawn:1,lost:1,goalsFor:5,goalsAgainst:7,goalDifference:-2,points:7,form:[]};
 render(<StatisticsExplorer data={data} standings={[standing]} observations={[]} base="/pd/2026" initial={{view:'teams',metric:'points'}} />);
 await user.selectOptions(screen.getByLabelText("Medida"),"game");
 expect((screen.getByLabelText("Medida") as HTMLSelectElement).value).toBe("game");
 expect(screen.getByRole("table",{name:"Ranking de Puntos (por partido)"}).textContent).toContain("1,75");
});
