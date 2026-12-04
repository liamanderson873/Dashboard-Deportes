// @vitest-environment jsdom
import {afterEach,expect,it} from "vitest";
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {renderToString} from "react-dom/server";
import {FootballModels} from "./FootballModels";
import {footballReport,type FootballModelReport,type ProvisionalFootballSimulation} from "@/lib/football-models";
afterEach(cleanup);
const provisional:ProvisionalFootballSimulation={kind:"provisional",runs:10000,tie_break_warning:"DG",assumptions:["No hay fecha confirmada"],assumed_fixtures:[{match_id:1,home_team_id:1,away_team_id:2,home:"Rayo",away:"Athletic",home_rate:1.2,away_rate:1.1}],teams:[{team_id:1,name:"Rayo",expected_points:40,expected_wins:10,expected_draws:10,expected_losses:18,expected_position:1.5,champion:.5,relegation:0},{team_id:2,name:"Athletic",expected_points:40,expected_wins:10,expected_draws:10,expected_losses:18,expected_position:1.5,champion:.5,relegation:0}]};
const report:FootballModelReport={source:"BSD",created:"2026-12-04T00:00:00Z",status:"experimental",coverage:{matches:10,shots:30,seasons:[2026]},goals:null,remates:null,shots:null,fixtures:[],simulation:null,provisional_simulation:provisional,simulation_unavailable_reason:"Calendario real incompleto",warnings:[]};
it("offers the provisional table with a visible assumption and can hide it",()=>{
 render(<FootballModels report={report} segunda={false} base="/pd/2026" />);
 expect(screen.getByRole("note",{name:"Supuesto de la simulación provisional"}).textContent).toContain("Rayo–Athletic");
 expect(screen.getByRole("table",{name:/Clasificación proyectada al final/})).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"Ocultar escenario provisional"}));
 expect(screen.queryByRole("table")).toBeNull();
 expect(screen.getByText("Calendario real incompleto")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"Mostrar escenario provisional"}));
 expect(screen.getByRole("table")).toBeTruthy();
});
it("does not accept an unlabelled provisional forecast as a regular simulation",()=>{
 expect(footballReport(report)).not.toBeNull();
 expect(footballReport({...report,provisional_simulation:{...provisional,kind:"confirmed"}})).toBeNull();
 expect(footballReport({...report,provisional_simulation:{...provisional,assumptions:[]}})).toBeNull();
});

it("renders the same simulation date across server and browser default timezones",()=>{
 const previous=process.env.TZ;
 const dated={...report,created:"2026-12-04T23:30:00Z",provisional_simulation:{...provisional,simulated_at:"2026-12-04T23:30:00Z"}};
 try {
  process.env.TZ="UTC";
  const server=renderToString(<FootballModels report={dated} segunda={false} base="/pd/2026" />);
  process.env.TZ="America/New_York";
  const browser=renderToString(<FootballModels report={dated} segunda={false} base="/pd/2026" />);
  expect(browser).toBe(server);
  expect(server).toContain("5/12/2026");
  expect(server).toContain("0:30:00");
 } finally { if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous; }
});
