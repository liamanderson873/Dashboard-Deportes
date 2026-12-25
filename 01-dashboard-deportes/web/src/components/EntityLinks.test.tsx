// @vitest-environment jsdom
import {afterEach,expect,it,vi} from "vitest";
import {cleanup,render,screen} from "@testing-library/react";
import {Comparison} from "./PlayerCompare";
import {LineupPitch} from "./LineupPitch";
import {aggregatePlayers,type PlayerData} from "@/lib/player-analytics";
import {EMPTY_PERSONAL} from "@/lib/personal-state";
import {LeagueHeader} from "./LeagueHeader";
import {COMPETITIONS} from "@/lib/competitions";
import {SquadList} from "./SquadList";
import type {MatchRow} from "@/lib/matches";
vi.mock('next/navigation',()=>({usePathname:()=>location.pathname,useSearchParams:()=>new URLSearchParams(location.search)}));
// jsdom has no matchMedia; buttons with motion ask for it.
vi.stubGlobal('matchMedia',()=>({matches:true,addEventListener(){},removeEventListener(){}}));
afterEach(cleanup);
const data:PlayerData={ready:true,imported:null,teams:[],matches:[],appearances:[],players:[{id:45,name:"Jugador conocido",position:"G",birth:null,nationality:null,teamIds:[]},{id:46,name:"Otro jugador",position:"G",birth:null,nationality:null,teamIds:[]}]};
// jsdom loads no fonts; the painted name of the league waits for them.
Object.defineProperty(document,'fonts',{value:{ready:Promise.resolve()}});
it("opens both players from a football comparison",()=>{
 const rows=aggregatePlayers(data.players,data.appearances),side={base:"/pd/2026",league:"LaLiga",club:{localId:null,name:"Sin equipo"}};
 render(<Comparison one={rows[0]} two={rows[1]} mode="total" aspect="" onAspect={()=>{}} cohort={rows} minimum={0} sides={[side,side]}/>);
 expect(screen.getByRole('link',{name:'Jugador conocido'}).getAttribute('href')).toBe('/pd/2026/jugador/45');
 expect(screen.getByRole('link',{name:'Otro jugador'}).getAttribute('href')).toBe('/pd/2026/jugador/46');
});
it("keeps lineup selection separate from the selected player's profile link",()=>{
 render(<LineupPitch data={data} state={{...EMPTY_PERSONAL,eleven:[45,...EMPTY_PERSONAL.eleven.slice(1)]}} update={()=>{}} base="/pd/2026"/>);
 expect(screen.getByRole('button',{name:/Jugador conocido/})).toBeTruthy();
 expect(screen.getByRole('link',{name:'Ver ficha de Jugador conocido'}).getAttribute('href')).toBe('/pd/2026/jugador/45');
});
it("offers a filtered ranking return in the shared header used by team profiles",()=>{
 const target='/pd/2026/estadisticas?view=teams&metric=xg';
 window.history.pushState(null,'',`/pd/2026/equipo/81?from=${encodeURIComponent(target)}`);
 render(<LeagueHeader context={{competition:COMPETITIONS[0],season:2026,seasons:[2026],seasonsByCompetition:{PD:[2026]}}} section={null} title="Equipo" subtitle="Perfil de equipo" />);
 expect(screen.getByRole('link',{name:'Volver al ranking filtrado'}).getAttribute('href')).toBe(target);
});
it("offers search for a legacy squad name instead of guessing a BSD profile id",()=>{
 render(<SquadList base="/pd/2026" on={new Date('2026-11-01')} players={[{id:45,name:'Jugador conocido',position:'Goalkeeper',nationality:null,dateOfBirth:null}]} />);
 expect(screen.getByRole('link',{name:/Jugador conocido/}).getAttribute('href')).toBe('/pd/2026/jugadores?q=Jugador%20conocido&min=0');
});
it("the results on the board open the match they show, or its matchday when it has no page",()=>{
 const side=(id:number)=>({id,name:`Club ${id}`,shortName:`Club ${id}`,tla:null,crest:null});
 const row=(id:number)=>({id,matchday:17,stage:null,utcDate:new Date('2026-12-20'),status:'FINISHED',home:side(id),away:side(id+100),homeGoals:2,awayGoals:1,homeHtGoals:null,awayHtGoals:null}) as MatchRow;
 render(<LeagueHeader context={{competition:COMPETITIONS[0],season:2026,seasons:[2026],seasonsByCompetition:{PD:[2026]},latest:[row(1),row(2)],matchPages:{1:500}}} section="clasificacion" subtitle="Temporada" />);
 expect(screen.getByRole('link',{name:/Club 1 2-1/}).getAttribute('href')).toBe('/pd/2026/partido/500');
 expect(screen.getByRole('link',{name:/Club 2 2-1/}).getAttribute('href')).toBe('/pd/2026/resultados/17');
});
