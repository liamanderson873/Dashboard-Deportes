import { expect, it } from "vitest";
import { evidenceBins, historyScore, wilson, type FootballHistoryRow } from "./model-evidence";

it("keeps valid probability bins and rejects missing or out-of-range observations",()=>{
 expect(evidenceBins([{n:5,predicted:.2,observed:.4},{n:0,predicted:.1,observed:0},{n:2,predicted:2,observed:.4},null])).toHaveLength(1);
 expect(evidenceBins([{n:2,predicted:12,observed:14}],false)).toHaveLength(1);
});
it("Wilson intervals cover extreme frequencies and shrink as evidence grows",()=>{
 expect(wilson(0,10)[0]).toBe(0);
 expect(wilson(1,10)[1]).toBe(1);
 expect(wilson(.2,1000)[1]-wilson(.2,1000)[0]).toBeLessThan(wilson(.2,10)[1]-wilson(.2,10)[0]);
 expect(()=>wilson(.5,0)).toThrow();
});
it("scores only resolved games, with multiclass Brier rather than a shot-score proxy",()=>{
 const row={p_home:.5,p_draw:.3,p_away:.2,home_rate:1.5,away_rate:1,home_goals:2,away_goals:0} as FootballHistoryRow;
 expect(historyScore([{...row,home_goals:null,away_goals:null}])).toBeNull();
 const score=historyScore([row,{...row,home_goals:null,away_goals:null}])!;
 expect(score.n).toBe(1);expect(score.brier).toBeCloseTo(.38);expect(score.mae).toBe(.75);
});
