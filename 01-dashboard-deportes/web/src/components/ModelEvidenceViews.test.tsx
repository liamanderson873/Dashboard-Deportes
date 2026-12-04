// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { EvaluationChart } from "./EvaluationChart";
import { XgComparison } from "./FootballEvidence";
import { FootballForecastHistory } from "./FootballForecastHistory";
import type { FootballHistoryRow } from "@/lib/model-evidence";
afterEach(cleanup);
it("has labelled axes, a keyboard-selectable group and a table alternative",()=>{
 render(<EvaluationChart bins={[{n:100,predicted:.1,observed:.12},{n:3,predicted:.8,observed:.33}]} />);
 fireEvent.keyDown(screen.getByRole("button",{name:/Grupo 2/}),{key:"Enter"});
 expect(screen.getByText(/Muestra pequeña/)).toBeTruthy();
 fireEvent.click(screen.getByText("Ver valores de evaluación en tabla"));
 expect(screen.getByRole("table")).toBeTruthy();expect(screen.getByText("Probabilidad estimada")).toBeTruthy();
});
it("keeps the paired xG sample explicit and changes the metric sample with the group",()=>{
 const own={brier:.12,calibration:[{n:5,predicted:.2,observed:.2}]},provider={brier:.15,calibration:[{n:5,predicted:.3,observed:.2}]};
 const overall={n:5,own,provider,difference:.1,mean_own:.2,mean_provider:.3,observed:.2};
 render(<XgComparison model={{provider_comparison:{total:9,paired:5,overall,groups:[{...overall,n:2,dimension:"distance",label:"0–10 m"}]}}} />);
 fireEvent.change(screen.getByLabelText("Grupo"),{target:{value:"0–10 m"}});
 expect(screen.getByText(/Muestra pequeña;/)).toBeTruthy();expect(screen.getByText("5 de 9 tiros de prueba emparejados.")).toBeTruthy();
});
it("shows no invented outcomes for a newly started ledger and filters pending rows",()=>{
 const row={match_id:1,home:"A",away:"B",kickoff:"2026-12-10T20:00:00Z",issued_at:"2026-12-04T00:00:00Z",data_cutoff:"2026-12-03T00:00:00Z",model_version:"version",home_rate:1,away_rate:1,p_home:.4,p_draw:.3,p_away:.3,home_goals:null,away_goals:null} satisfies FootballHistoryRow;
 render(<FootballForecastHistory rows={[row]} base="/pd/2026" />);
 expect(screen.getByText(/Todavía no hay resultados importados/)).toBeTruthy();
 fireEvent.change(screen.getByLabelText("Estado del pronóstico"),{target:{value:"resolved"}});
 expect(screen.queryByRole("table")).toBeNull();expect(screen.getByText(/No hay pronósticos registrados/)).toBeTruthy();
});
